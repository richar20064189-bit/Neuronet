import path from "node:path";
import { fileURLToPath } from "node:url";
import { JsonWorkflowStore } from "./workflow-store.mjs";
import { WorkflowEngine } from "./workflow-engine.mjs";

const automationRoot = path.dirname(fileURLToPath(import.meta.url));

export class AutomationService {
  #active = new Map();

  constructor({ store, engine, clock = () => new Date().toISOString() }) {
    this.store = store;
    this.engine = engine;
    this.clock = clock;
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

  async historyView() {
    const history = await this.store.listHistory();
    return {
      history,
      metrics: metrics(history, this.#active.size, this.clock()),
    };
  }
}

export function createDefaultAutomationService({
  definitionsFile = path.join(automationRoot, "data/workflows.json"),
  historyFile = path.join(automationRoot, "data/history.json"),
  clock,
  idFactory,
  agents,
  adapterFactory,
} = {}) {
  const store = new JsonWorkflowStore({ definitionsFile, historyFile });
  const engine = new WorkflowEngine({ store, clock, idFactory, agents, adapterFactory });
  return new AutomationService({ store, engine, clock });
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
