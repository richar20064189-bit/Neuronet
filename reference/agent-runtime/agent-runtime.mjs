import { randomUUID } from "node:crypto";
import { DeterministicPlanner } from "./deterministic-planner.mjs";
import { AgentRuntimeError, safeRuntimeError, sanitizeRuntimeData } from "./runtime-error.mjs";
import { InMemoryAgentRunStore } from "./run-store.mjs";
import { createDefaultSkillRegistry } from "./skill-registry.mjs";
import { createReferenceToolRegistry } from "./reference-tools.mjs";

const TERMINAL = new Set(["completed", "failed", "cancelled"]);
const secretPattern = /\b(password|passcode|token|access[_ -]?token|authorization|credential|secret|api[_ -]?key|system[_ -]?prompt)\b/i;

export class AgentRuntime {
  #runs = new Map();
  #active = new Map();

  constructor({
    planner = new DeterministicPlanner(),
    tools = createReferenceToolRegistry(),
    skills = createDefaultSkillRegistry(),
    store = new InMemoryAgentRunStore(),
    idFactory = randomUUID,
    clock = () => new Date().toISOString(),
    now = () => Date.now(),
    defaultMaxSteps = 12,
    defaultTimeoutMs = 30_000,
    driverMode = "reference",
  } = {}) {
    this.planner = planner;
    this.tools = tools;
    this.skills = skills;
    this.store = store;
    this.idFactory = idFactory;
    this.clock = clock;
    this.now = now;
    this.defaultMaxSteps = defaultMaxSteps;
    this.defaultTimeoutMs = defaultTimeoutMs;
    this.driverMode = driverMode;
  }

  async start({ goal, skill_id: skillId = "product-research", max_steps: maxSteps = this.defaultMaxSteps, timeout_ms: timeoutMs = this.defaultTimeoutMs, deterministic_test: deterministicTest = false } = {}) {
    const normalizedGoal = validateGoal(goal);
    const skill = this.skills.get(skillId);
    for (const tool of skill.allowed_tools) this.tools.get(tool);
    const limits = validateLimits(maxSteps, timeoutMs);
    const id = this.idFactory();
    const createdAt = this.clock();
    const run = {
      id,
      goal: normalizedGoal,
      skill_id: skill.id,
      skill_version: skill.version,
      status: "queued",
      created_at: createdAt,
      started_at: null,
      completed_at: null,
      current_step: 0,
      current_tool: null,
      max_steps: limits.maxSteps,
      timeout_ms: limits.timeoutMs,
      deadline_at: new Date(this.now() + limits.timeoutMs).toISOString(),
      deterministic_test: Boolean(deterministicTest),
      driver_mode: this.driverMode,
      tool_calls: [],
      observations: [],
      approvals: [],
      evidence: [],
      result: null,
      error: null,
      correlation_id: `agent-run:${id}`,
    };
    this.#runs.set(id, run);
    this.#event(run, "run.created", { goal: normalizedGoal, skill_id: skill.id });
    run.status = "running";
    run.started_at = this.clock();
    this.#event(run, "run.started", { max_steps: run.max_steps, timeout_ms: run.timeout_ms });
    await this.#save(run);
    return this.#drive(run, skill);
  }

  async get(id) {
    const run = await this.#load(id);
    return run ? structuredClone(run) : null;
  }

  async list() {
    const stored = await this.store.list();
    const merged = new Map(stored.map((run) => [run.id, run]));
    for (const run of this.#runs.values()) merged.set(run.id, structuredClone(run));
    return [...merged.values()].sort((left, right) => right.created_at.localeCompare(left.created_at));
  }

  async pause(id) {
    const run = await this.#requireRun(id);
    if (TERMINAL.has(run.status) || run.status === "paused") throw new AgentRuntimeError("invalid_agent_run_state", `Agent run cannot pause from ${run.status}`);
    run.paused_from = run.status;
    run.status = "paused";
    this.#event(run, "run.paused", { current_step: run.current_step, current_tool: run.current_tool });
    await this.#save(run);
    return structuredClone(run);
  }

  async resume(id) {
    const run = await this.#requireRun(id);
    if (run.status !== "paused") throw new AgentRuntimeError("invalid_agent_run_state", `Agent run cannot resume from ${run.status}`);
    const previous = run.paused_from;
    delete run.paused_from;
    run.status = previous === "waiting_for_approval" ? "waiting_for_approval" : "running";
    this.#event(run, "run.resumed", { current_step: run.current_step });
    await this.#save(run);
    if (run.status === "waiting_for_approval") return structuredClone(run);
    return this.#drive(run, this.skills.get(run.skill_id));
  }

  async cancel(id) {
    const run = await this.#requireRun(id);
    if (TERMINAL.has(run.status)) throw new AgentRuntimeError("invalid_agent_run_state", `Agent run cannot cancel from ${run.status}`);
    run.status = "cancelled";
    run.current_tool = null;
    run.completed_at = this.clock();
    run.error = { code: "cancelled", summary: "Agent run was cancelled" };
    this.#event(run, "run.cancelled", { current_step: run.current_step });
    await this.#save(run);
    return structuredClone(run);
  }

  async approve(id) {
    const run = await this.#requireRun(id);
    if (run.status !== "waiting_for_approval") throw new AgentRuntimeError("invalid_agent_run_state", `Agent run cannot approve from ${run.status}`);
    if (this.#isTimedOut(run)) return this.#fail(run, "agent_run_timeout", "Agent run exceeded its timeout before approval");
    const approval = run.approvals.findLast((candidate) => candidate.status === "pending");
    const toolCall = run.tool_calls.find((candidate) => candidate.id === approval?.tool_call_id);
    if (!approval || !toolCall) throw new AgentRuntimeError("approval_not_found", "Pending approval was not found");
    approval.status = "approved";
    approval.responded_at = this.clock();
    this.#event(run, "approval.response", { approval_id: approval.id, tool_call_id: toolCall.id, decision: "approved" });
    run.status = "running";
    await this.#save(run);
    await this.#executeTool(run, toolCall, this.skills.get(run.skill_id));
    if (run.status !== "running") return structuredClone(run);
    return this.#drive(run, this.skills.get(run.skill_id));
  }

  async reject(id) {
    const run = await this.#requireRun(id);
    if (run.status !== "waiting_for_approval") throw new AgentRuntimeError("invalid_agent_run_state", `Agent run cannot reject from ${run.status}`);
    const approval = run.approvals.findLast((candidate) => candidate.status === "pending");
    const toolCall = run.tool_calls.find((candidate) => candidate.id === approval?.tool_call_id);
    if (!approval || !toolCall) throw new AgentRuntimeError("approval_not_found", "Pending approval was not found");
    approval.status = "rejected";
    approval.responded_at = this.clock();
    toolCall.status = "rejected";
    toolCall.completed_at = this.clock();
    run.status = "cancelled";
    run.current_tool = null;
    run.completed_at = this.clock();
    run.error = { code: "approval_rejected", summary: `Approval for ${toolCall.tool} was rejected` };
    this.#event(run, "approval.response", { approval_id: approval.id, tool_call_id: toolCall.id, decision: "rejected" });
    this.#event(run, "run.cancelled", { reason: "approval_rejected" });
    await this.#save(run);
    return structuredClone(run);
  }

  async #drive(run, skill) {
    if (this.#active.has(run.id)) return this.#active.get(run.id);
    const active = this.#driveInternal(run, skill).finally(() => this.#active.delete(run.id));
    this.#active.set(run.id, active);
    return active;
  }

  async #driveInternal(run, skill) {
    while (run.status === "running") {
      if (this.#isTimedOut(run)) return this.#fail(run, "agent_run_timeout", "Agent run exceeded its configured timeout");
      if (run.current_step >= run.max_steps) return this.#fail(run, "agent_run_step_limit", "Agent run reached its maximum number of tool calls");
      let decision;
      try {
        decision = sanitizeRuntimeData(await this.planner.next({ run: structuredClone(run), skill: structuredClone(skill), tools: this.tools.list() }));
      } catch (error) {
        return this.#fail(run, error?.code ?? "planner_failed", error instanceof Error ? error.message : "Planner failed");
      }
      if (!decision || !["tool_call", "complete"].includes(decision.type)) return this.#fail(run, "invalid_planner_decision", "Planner returned an invalid decision");
      this.#event(run, "planning.event", { summary: String(decision.summary ?? "Next operational step selected").slice(0, 500), decision: decision.type });
      if (decision.type === "complete") {
        run.status = "completed";
        run.current_tool = null;
        run.completed_at = this.clock();
        run.result = sanitizeRuntimeData(decision.result ?? { status: "completed", summary: decision.summary ?? "Agent run completed" });
        this.#event(run, "final.result", { result: run.result });
        await this.#save(run);
        return structuredClone(run);
      }

      let tool;
      try {
        tool = this.tools.get(decision.tool);
      } catch (error) {
        return this.#fail(run, error.code, error.message);
      }
      if (!skill.allowed_tools.includes(tool.name)) return this.#fail(run, "tool_not_allowed", `Skill ${skill.id} does not allow ${tool.name}`);
      const toolCall = {
        id: this.idFactory(),
        tool: tool.name,
        input: sanitizeRuntimeData(decision.input ?? {}),
        risk_level: tool.risk_level,
        status: "planned",
        created_at: this.clock(),
        started_at: null,
        completed_at: null,
      };
      run.tool_calls.push(toolCall);
      run.current_step += 1;
      run.current_tool = tool.name;
      const requiresApproval = tool.risk_level === "high" || decision.requires_approval === true;
      if (requiresApproval) {
        const approval = {
          id: this.idFactory(),
          tool_call_id: toolCall.id,
          tool: tool.name,
          risk_level: tool.risk_level,
          status: "pending",
          requested_at: this.clock(),
          responded_at: null,
        };
        run.approvals.push(approval);
        toolCall.status = "waiting_for_approval";
        toolCall.approval_id = approval.id;
        run.status = "waiting_for_approval";
        this.#event(run, "approval.request", { approval_id: approval.id, tool_call_id: toolCall.id, tool: tool.name, risk_level: tool.risk_level });
        await this.#save(run);
        return structuredClone(run);
      }
      await this.#executeTool(run, toolCall, skill);
    }
    return structuredClone(run);
  }

  async #executeTool(run, toolCall, skill) {
    if (run.status === "cancelled") return;
    toolCall.status = "running";
    toolCall.started_at = this.clock();
    run.status = "waiting_for_tool";
    this.#event(run, "tool.call", { tool_call_id: toolCall.id, tool: toolCall.tool, risk_level: toolCall.risk_level, input: toolCall.input });
    await this.#save(run);
    let observation;
    try {
      const output = await this.tools.execute(toolCall.tool, toolCall.input, {
        run_id: run.id,
        correlation_id: run.correlation_id,
        skill_id: skill.id,
        allowed_tools: skill.allowed_tools,
      });
      toolCall.status = "completed";
      toolCall.completed_at = this.clock();
      observation = {
        tool_call_id: toolCall.id,
        tool: toolCall.tool,
        started_at: toolCall.started_at,
        completed_at: toolCall.completed_at,
        status: "completed",
        output: sanitizeRuntimeData(output),
        screenshot_reference: output?.screenshot_reference ?? null,
        error: null,
        metadata: { risk_level: toolCall.risk_level, skill_id: skill.id },
      };
      run.observations.push(observation);
      this.#event(run, "tool.observation", { observation });
      for (const message of output?.aip_messages ?? []) this.#event(run, "aip.message", { message });
      if (run.status === "waiting_for_tool") run.status = "running";
      run.current_tool = run.status === "running" ? null : run.current_tool;
      await this.#save(run);
    } catch (error) {
      toolCall.status = "failed";
      toolCall.completed_at = this.clock();
      const safeError = safeRuntimeError(error, "tool_execution_failed");
      observation = {
        tool_call_id: toolCall.id,
        tool: toolCall.tool,
        started_at: toolCall.started_at,
        completed_at: toolCall.completed_at,
        status: "failed",
        output: null,
        screenshot_reference: null,
        error: safeError,
        metadata: { risk_level: toolCall.risk_level, skill_id: skill.id },
      };
      run.observations.push(observation);
      this.#event(run, "tool.observation", { observation });
      await this.#fail(run, safeError.code, safeError.summary);
    }
  }

  async #fail(run, code, summary) {
    run.status = "failed";
    run.current_tool = null;
    run.completed_at = this.clock();
    run.error = safeRuntimeError(new AgentRuntimeError(code, summary));
    this.#event(run, "run.failed", { error: run.error });
    await this.#save(run);
    return structuredClone(run);
  }

  #event(run, eventType, detail = {}) {
    run.evidence.push({
      id: this.idFactory(),
      sequence: run.evidence.length + 1,
      event_type: eventType,
      recorded_at: this.clock(),
      correlation_id: run.correlation_id,
      data: sanitizeRuntimeData(detail),
    });
  }

  #isTimedOut(run) {
    return this.now() >= Date.parse(run.deadline_at);
  }

  async #save(run) {
    this.#runs.set(run.id, run);
    await this.store.put(run);
  }

  async #load(id) {
    if (this.#runs.has(id)) return this.#runs.get(id);
    const stored = await this.store.get(id);
    if (stored) this.#runs.set(id, stored);
    return stored;
  }

  async #requireRun(id) {
    const run = await this.#load(id);
    if (!run) throw new AgentRuntimeError("agent_run_not_found", `Agent run ${id} was not found`);
    return run;
  }
}

function validateGoal(value) {
  if (typeof value !== "string" || !value.trim()) throw new AgentRuntimeError("invalid_agent_goal", "Agent goal must be a non-empty string");
  const goal = value.trim();
  if (goal.length > 4_000) throw new AgentRuntimeError("invalid_agent_goal", "Agent goal must not exceed 4,000 characters");
  if (secretPattern.test(goal)) throw new AgentRuntimeError("secret_input_blocked", "Agent goals must not contain credentials, tokens or private prompts");
  return goal;
}

function validateLimits(maxSteps, timeoutMs) {
  const steps = Number(maxSteps);
  const timeout = Number(timeoutMs);
  if (!Number.isInteger(steps) || steps < 1 || steps > 100) throw new AgentRuntimeError("invalid_agent_limits", "max_steps must be between 1 and 100");
  if (!Number.isInteger(timeout) || timeout < 100 || timeout > 300_000) throw new AgentRuntimeError("invalid_agent_limits", "timeout_ms must be between 100 and 300000");
  return { maxSteps: steps, timeoutMs: timeout };
}
