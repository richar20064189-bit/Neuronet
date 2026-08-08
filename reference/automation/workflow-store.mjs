import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export class AutomationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AutomationError";
    this.code = code;
  }
}

export class JsonWorkflowStore {
  #writeQueue = Promise.resolve();

  constructor({ definitionsFile, historyFile }) {
    this.definitionsFile = definitionsFile;
    this.historyFile = historyFile;
  }

  async listWorkflows() {
    const document = await readJson(this.definitionsFile);
    if (document?.schema_version !== "workflow-definitions/0.1" || !Array.isArray(document.workflows)) {
      throw new AutomationError("invalid_workflow_store", "Workflow definitions are invalid");
    }
    return document.workflows.map(validateWorkflow).map(clone);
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
    this.#writeQueue = this.#writeQueue.then(async () => {
      const executions = await this.listHistory();
      const index = executions.findIndex((entry) => entry.execution_id === record.execution_id);
      if (index === -1) executions.unshift(record);
      else executions[index] = record;
      await atomicWrite(this.historyFile, {
        schema_version: "workflow-history/0.1",
        executions,
      });
    });
    await this.#writeQueue;
    return clone(record);
  }
}

function validateWorkflow(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AutomationError("invalid_workflow", "Workflow must be an object");
  }
  const id = nonEmpty(value.id, "workflow.id");
  const name = nonEmpty(value.name ?? value.id, "workflow.name");
  if (!Array.isArray(value.steps) || value.steps.length === 0) {
    throw new AutomationError("invalid_workflow", `Workflow ${id} must contain at least one step`);
  }
  const steps = value.steps.map((step, index) => {
    if (!step || typeof step !== "object" || Array.isArray(step)) {
      throw new AutomationError("invalid_workflow", `Workflow ${id} step ${index + 1} must be an object`);
    }
    return {
      agent: nonEmpty(step.agent, `workflow.steps[${index}].agent`),
      capability: nonEmpty(step.capability, `workflow.steps[${index}].capability`),
    };
  });
  return { id, name, steps };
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
