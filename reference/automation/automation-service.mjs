import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateHttpsUrlSyntax } from "./web-reader.mjs";
import { AutomationError, JsonWorkflowStore } from "./workflow-store.mjs";
import { WorkflowEngine } from "./workflow-engine.mjs";

const automationRoot = path.dirname(fileURLToPath(import.meta.url));

export class AutomationService {
  #active = new Map();

  constructor({ store, engine, clock = () => new Date().toISOString(), idFactory = randomUUID }) {
    this.store = store;
    this.engine = engine;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  async listWorkflows() {
    return this.store.listWorkflows();
  }

  async getWorkflow(workflowId) {
    return this.store.getWorkflow(workflowId);
  }

  async run(workflowId, options = {}) {
    const token = Symbol(workflowId);
    this.#active.set(token, { workflow_id: workflowId, started_at: this.clock() });
    try {
      return await this.engine.execute(workflowId, options);
    } finally {
      this.#active.delete(token);
    }
  }

  isRunning(workflowId) {
    return [...this.#active.values()].some((execution) => execution.workflow_id === workflowId);
  }

  async teach({ name, url, match = "", schedule_time: scheduleTime, timezone }) {
    const title = required(name, "name").slice(0, 100);
    const safeUrl = validateHttpsUrlSyntax(url).href;
    const time = required(scheduleTime, "schedule_time");
    const zone = required(timezone, "timezone");
    const id = `${slug(title)}-${this.idFactory().slice(0, 8)}`;
    return this.store.saveWorkflow({
      id,
      name: title,
      status: "draft",
      created_at: this.clock(),
      schedule: { kind: "daily", time, timezone: zone },
      steps: [{
        agent: "web-reader",
        capability: "web.read",
        action: { type: "web.read", url: safeUrl, match: String(match ?? "").trim().slice(0, 200) },
      }],
    });
  }

  async learnBrowserTask({ name, plan, schedule_time: scheduleTime, timezone }) {
    const title = required(name, "name").slice(0, 100);
    const id = `${slug(title)}-${this.idFactory().slice(0, 8)}`;
    const requiresConfirmation = plan.actions.some((action) => action.requires_confirmation || action.secret_required);
    return this.store.saveWorkflow({
      id,
      name: title,
      status: "draft",
      created_at: this.clock(),
      ...(!requiresConfirmation ? { schedule: { kind: "daily", time: required(scheduleTime, "schedule_time"), timezone: required(timezone, "timezone") } } : {}),
      steps: [{
        agent: "browser-operator",
        capability: "browser.operate",
        action: { type: "browser.replay", plan },
      }],
    });
  }

  async createAiDraft({ name, summary, steps, schedule, assumptions = [], risks = [], provider, model, generated_at: generatedAt, instruction_sha256: instructionSha256, id_suffix: idSuffix }) {
    const title = required(name, "name").slice(0, 100);
    const suffix = typeof idSuffix === "string" && /^[a-zA-Z0-9-]{1,24}$/.test(idSuffix) ? idSuffix : this.idFactory().slice(0, 8);
    return this.store.saveWorkflow({
      id: `${slug(title)}-${suffix}`,
      name: title,
      status: "draft",
      created_at: generatedAt ?? this.clock(),
      ...(schedule ? { schedule } : {}),
      steps,
      ai_generation: {
        provider,
        model,
        generated_at: generatedAt ?? this.clock(),
        instruction_sha256: instructionSha256,
        summary,
        assumptions,
        risks,
      },
    });
  }

  async test(workflowId, options = {}) {
    return this.run(workflowId, { ...options, trigger: "test" });
  }

  async approve(workflowId) {
    const workflow = await this.getWorkflow(workflowId);
    if (!workflow) throw new AutomationError("workflow_not_found", `Workflow ${workflowId} was not found`);
    if (workflow.source !== "taught") throw new AutomationError("workflow_not_teachable", "Bundled workflows do not require approval");
    const history = await this.store.listHistory();
    const passed = history.some((execution) => execution.workflow_id === workflowId && execution.trigger === "test" && execution.status === "completed");
    if (!passed) throw new AutomationError("workflow_test_required", "Workflow must pass a test before approval");
    return this.store.setWorkflowStatus(workflowId, "active");
  }

  async historyView() {
    const history = await this.store.listHistory();
    return {
      history,
      metrics: metrics(history, this.#active.size, this.clock()),
    };
  }
}

export function createDefaultAutomationService(options = {}) {
  const definitionsFile = options.definitionsFile ?? path.join(automationRoot, "data/workflows.json");
  const userDefinitionsFile = options.userDefinitionsFile ?? (options.definitionsFile
    ? path.join(path.dirname(definitionsFile), "taught-workflows.json")
    : path.join(automationRoot, "data/taught-workflows.json"));
  const historyFile = options.historyFile ?? path.join(automationRoot, "data/history.json");
  const { clock, idFactory, agents, adapterFactory, webReader, browserRunner, macRunner, computerController, agentProvisioner } = options;
  const store = new JsonWorkflowStore({ definitionsFile, userDefinitionsFile, historyFile });
  const engine = new WorkflowEngine({ store, clock, idFactory, agents, adapterFactory, webReader, browserRunner, macRunner, computerController, agentProvisioner });
  return new AutomationService({ store, engine, clock, idFactory });
}

function metrics(history, running, nowValue) {
  const now = new Date(nowValue);
  const day = Number.isNaN(now.valueOf()) ? "" : now.toISOString().slice(0, 10);
  const today = history.filter((execution) => execution.started_at?.slice(0, 10) === day);
  const terminal = history.filter((execution) => Number.isFinite(execution.duration_ms));
  const totalDuration = terminal.reduce((sum, execution) => sum + execution.duration_ms, 0);
  return {
    running,
    completed_today: today.filter((execution) => execution.status === "completed").length,
    failed_today: today.filter((execution) => execution.status === "failed").length,
    average_duration_ms: terminal.length ? Math.round(totalDuration / terminal.length) : 0,
    last_execution: history[0]?.started_at ?? null,
  };
}

function required(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new AutomationError("invalid_teach_request", `${field} is required`);
  return value.trim();
}

function slug(value) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "workflow";
}
