import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { validateBrowserUrl, validateRecordedActions } from "./browser/browser-policy.mjs";
import { validateMacPlan } from "./mac/mac-policy.mjs";
import { validateComputerPlan } from "./computer/computer-policy.mjs";
import { AutomationError } from "./automation-error.mjs";

export { AutomationError } from "./automation-error.mjs";

export class JsonWorkflowStore {
  #writeQueue = Promise.resolve();

  constructor({ definitionsFile, userDefinitionsFile, historyFile }) {
    this.definitionsFile = definitionsFile;
    this.userDefinitionsFile = userDefinitionsFile;
    this.historyFile = historyFile;
  }

  async listWorkflows() {
    const document = await readJson(this.definitionsFile);
    if (document?.schema_version !== "workflow-definitions/0.1" || !Array.isArray(document.workflows)) {
      throw new AutomationError("invalid_workflow_store", "Workflow definitions are invalid");
    }
    const bundled = document.workflows.map((workflow) => validateWorkflow({ ...workflow, status: workflow.status ?? "active", source: "bundled" }));
    const taught = this.userDefinitionsFile ? await this.#readUserWorkflows() : [];
    return [...bundled, ...taught].map(clone);
  }

  async getWorkflow(workflowId) {
    const id = nonEmpty(workflowId, "workflow_id");
    return (await this.listWorkflows()).find((workflow) => workflow.id === id) ?? null;
  }

  async listHistory() {
    try {
      const document = await readJson(this.historyFile);
      if (document?.schema_version !== "workflow-history/0.1" || !Array.isArray(document.executions)) {
        throw new AutomationError("invalid_workflow_history", "Workflow history is invalid");
      }
      return document.executions.map(clone);
    } catch (error) {
      if (error?.code === "ENOENT") return [];
      throw error;
    }
  }

  async putExecution(execution) {
    const record = clone(execution);
    if (!record?.execution_id) throw new AutomationError("invalid_execution", "execution_id is required");
    await this.#enqueue(async () => {
      const executions = await this.listHistory();
      const index = executions.findIndex((entry) => entry.execution_id === record.execution_id);
      if (index === -1) executions.unshift(record);
      else executions[index] = record;
      await atomicWrite(this.historyFile, {
        schema_version: "workflow-history/0.1",
        executions,
      });
    });
    return clone(record);
  }

  async saveWorkflow(workflow) {
    if (!this.userDefinitionsFile) throw new AutomationError("workflow_store_read_only", "Taught workflow storage is not configured");
    const record = validateWorkflow({ ...workflow, source: "taught" });
    await this.#enqueue(async () => {
      const bundled = await this.listWorkflows();
      const taught = await this.#readUserWorkflows();
      if (bundled.some((entry) => entry.id === record.id)) {
        throw new AutomationError("duplicate_workflow_id", `Workflow ${record.id} already exists`);
      }
      await atomicWrite(this.userDefinitionsFile, {
        schema_version: "taught-workflows/0.1",
        workflows: [...taught, record],
      });
    });
    return clone(record);
  }

  async setWorkflowStatus(workflowId, status) {
    if (!this.userDefinitionsFile) throw new AutomationError("workflow_store_read_only", "Taught workflow storage is not configured");
    const id = nonEmpty(workflowId, "workflow_id");
    if (!['draft', 'active'].includes(status)) throw new AutomationError("invalid_workflow_status", "Workflow status is invalid");
    let updated;
    await this.#enqueue(async () => {
      const workflows = await this.#readUserWorkflows();
      const index = workflows.findIndex((workflow) => workflow.id === id);
      if (index === -1) throw new AutomationError("workflow_not_found", `Taught workflow ${id} was not found`);
      updated = validateWorkflow({ ...workflows[index], status, source: "taught" });
      workflows[index] = updated;
      await atomicWrite(this.userDefinitionsFile, {
        schema_version: "taught-workflows/0.1",
        workflows,
      });
    });
    return clone(updated);
  }

  async #enqueue(operation) {
    const pending = this.#writeQueue.then(operation, operation);
    this.#writeQueue = pending.catch(() => {});
    return pending;
  }

  async #readUserWorkflows() {
    try {
      const document = await readJson(this.userDefinitionsFile);
      if (document?.schema_version !== "taught-workflows/0.1" || !Array.isArray(document.workflows)) {
        throw new AutomationError("invalid_workflow_store", "Taught workflow definitions are invalid");
      }
      return document.workflows.map((workflow) => validateWorkflow({ ...workflow, source: "taught" }));
    } catch (error) {
      if (error?.code === "ENOENT") return [];
      throw error;
    }
  }
}

function validateWorkflow(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AutomationError("invalid_workflow", "Workflow must be an object");
  }
  const id = nonEmpty(value.id, "workflow.id");
  const name = nonEmpty(value.name ?? value.id, "workflow.name");
  const status = value.status ?? "active";
  if (!["draft", "active"].includes(status)) throw new AutomationError("invalid_workflow", `Workflow ${id} has an invalid status`);
  if (!Array.isArray(value.steps) || value.steps.length === 0) {
    throw new AutomationError("invalid_workflow", `Workflow ${id} must contain at least one step`);
  }
  const steps = value.steps.map((step, index) => {
    if (!step || typeof step !== "object" || Array.isArray(step)) {
      throw new AutomationError("invalid_workflow", `Workflow ${id} step ${index + 1} must be an object`);
    }
    const action = validateAction(step.action, id, index);
    return {
      agent: nonEmpty(step.agent, `workflow.steps[${index}].agent`),
      capability: nonEmpty(step.capability, `workflow.steps[${index}].capability`),
      ...(action ? { action } : {}),
    };
  });
  return {
    id,
    name,
    status,
    source: value.source === "taught" ? "taught" : "bundled",
    ...(value.created_at ? { created_at: nonEmpty(value.created_at, "workflow.created_at") } : {}),
    ...(value.schedule ? { schedule: validateSchedule(value.schedule, id) } : {}),
    ...(value.ai_generation ? { ai_generation: validateAiGeneration(value.ai_generation, id) } : {}),
    steps,
  };
}

function validateAiGeneration(value, workflowId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AutomationError("invalid_workflow", `Workflow ${workflowId} has invalid AI provenance`);
  }
  if (!/^[a-f0-9]{64}$/.test(value.instruction_sha256 ?? "")) {
    throw new AutomationError("invalid_workflow", `Workflow ${workflowId} has invalid AI instruction evidence`);
  }
  return {
    provider: nonEmpty(value.provider, "workflow.ai_generation.provider"),
    model: nonEmpty(value.model, "workflow.ai_generation.model"),
    generated_at: nonEmpty(value.generated_at, "workflow.ai_generation.generated_at"),
    instruction_sha256: value.instruction_sha256,
    summary: shortText(value.summary, "workflow.ai_generation.summary", 500),
    assumptions: shortTextList(value.assumptions, "workflow.ai_generation.assumptions"),
    risks: shortTextList(value.risks, "workflow.ai_generation.risks"),
  };
}

function shortTextList(value, field) {
  if (!Array.isArray(value) || value.length > 8) throw new AutomationError("invalid_workflow", `${field} is invalid`);
  return value.map((entry) => shortText(entry, field, 300));
}

function shortText(value, field, maximum) {
  const normalized = nonEmpty(value, field);
  if (normalized.length > maximum) throw new AutomationError("invalid_workflow", `${field} is too long`);
  return normalized;
}

function validateAction(value, workflowId, index) {
  if (value === undefined) return null;
  if (!value || typeof value !== "object" || Array.isArray(value) || !["web.read", "browser.replay", "mac.perform", "computer.perform"].includes(value.type)) {
    throw new AutomationError("invalid_workflow", `Workflow ${workflowId} step ${index + 1} has an invalid action`);
  }
  if (value.type === "browser.replay") {
    const plan = value.plan;
    if (!plan || typeof plan !== "object" || plan.schema_version !== "browser-plan/0.1") {
      throw new AutomationError("invalid_workflow", `Workflow ${workflowId} step ${index + 1} has an invalid browser plan`);
    }
    return {
      type: "browser.replay",
      plan: {
        schema_version: "browser-plan/0.1",
        start_url: validateBrowserUrl(plan.start_url).href,
        actions: validateRecordedActions(plan.actions),
        expected: {
          final_url: nonEmpty(plan.expected?.final_url ?? plan.start_url, "browser.plan.expected.final_url"),
          title: String(plan.expected?.title ?? "").trim().slice(0, 300),
          excerpt: String(plan.expected?.excerpt ?? "").trim().slice(0, 1_000),
        },
      },
    };
  }
  if (value.type === "mac.perform") {
    return { type: "mac.perform", plan: validateMacPlan(value.plan) };
  }
  if (value.type === "computer.perform") {
    return { type: "computer.perform", plan: validateComputerPlan(value.plan) };
  }
  return {
    type: "web.read",
    url: nonEmpty(value.url, `workflow.steps[${index}].action.url`),
    match: typeof value.match === "string" ? value.match.trim().slice(0, 200) : "",
  };
}

function validateSchedule(value, workflowId) {
  if (!value || typeof value !== "object" || value.kind !== "daily" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time)) {
    throw new AutomationError("invalid_workflow", `Workflow ${workflowId} has an invalid daily schedule`);
  }
  const timezone = nonEmpty(value.timezone, "workflow.schedule.timezone");
  try { new Intl.DateTimeFormat("en", { timeZone: timezone }).format(); } catch {
    throw new AutomationError("invalid_workflow", `Workflow ${workflowId} has an invalid timezone`);
  }
  return { kind: "daily", time: value.time, timezone };
}

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

async function atomicWrite(file, document) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(document, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, file);
}

function nonEmpty(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new AutomationError("invalid_workflow", `${field} must be a non-empty string`);
  }
  return value.trim();
}

function clone(value) {
  return structuredClone(value);
}
