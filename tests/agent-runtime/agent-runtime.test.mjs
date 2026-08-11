import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { AgentRuntime } from "../../reference/agent-runtime/agent-runtime.mjs";
import { validateAutomation } from "../../reference/agent-runtime/automation-model.mjs";
import { createReferenceToolRegistry } from "../../reference/agent-runtime/reference-tools.mjs";
import { InMemoryAgentRunStore, JsonAgentRunStore } from "../../reference/agent-runtime/run-store.mjs";
import { AgentRuntimeRouter } from "../../reference/agent-runtime/runtime-router.mjs";
import { SkillRegistry } from "../../reference/agent-runtime/skill-registry.mjs";
import { ToolRegistry } from "../../reference/agent-runtime/tool-registry.mjs";

function deterministic() {
  let id = 0;
  let tick = 0;
  return {
    idFactory: () => `id-${++id}`,
    clock: () => new Date(Date.UTC(2026, 7, 8, 12, 0, tick++)).toISOString(),
  };
}

function skillRegistry({ id = "test-skill", allowedTools = ["test.step"] } = {}) {
  return new SkillRegistry().register({
    id,
    name: "Test Skill",
    description: "Deterministic test-only skill",
    instructions_path: "/reference/test-skill.md",
    allowed_tools: allowedTools,
    version: "0.1.0",
  });
}

function toolRegistry({ name = "test.step", risk = "low", execute = async (input) => ({ observed: input.value ?? true }) } = {}) {
  return new ToolRegistry().register({
    name,
    description: "Deterministic test tool",
    input_schema: { type: "object" },
    risk_level: risk,
    execute,
  });
}

function scriptedPlanner(decisions) {
  return {
    async next({ run }) {
      return decisions[Math.min(run.observations.length, decisions.length - 1)];
    },
  };
}

function runtimeFor({ planner, tools = toolRegistry(), skills = skillRegistry(), store = new InMemoryAgentRunStore(), now, ...options }) {
  return new AgentRuntime({ planner, tools, skills, store, ...deterministic(), ...(now ? { now } : {}), ...options });
}

const call = (value = true) => ({ type: "tool_call", tool: "test.step", input: { value }, summary: "Execute the next deterministic step." });
const complete = { type: "complete", summary: "Done", result: { status: "completed", summary: "All steps completed" } };

test("product-research completes the full reference agent loop with multiple observations", async () => {
  const runtime = new AgentRuntime({ ...deterministic() });
  const run = await runtime.start({
    goal: "Busca computadora Dell en Kemik https://www.kemik.gt/",
    deterministic_test: true,
  });
  assert.equal(run.status, "completed");
  assert.deepEqual(run.tool_calls.map((entry) => entry.tool), ["browser.open", "browser.navigate", "browser.type", "browser.read"]);
  assert.equal(run.observations.length, 4);
  assert.equal(run.result.external_request_performed, false);
  assert.equal(run.result.products[0].supplier, "Kemik");
  assert.ok(run.evidence.some((event) => event.event_type === "planning.event"));
  assert.ok(run.evidence.some((event) => event.event_type === "final.result"));
  assert.equal(JSON.stringify(run.evidence).includes("chain-of-thought"), false);
});

test("product-research extracts a concise product query from a natural-language goal", async () => {
  const runtime = new AgentRuntime({ ...deterministic() });
  const run = await runtime.start({ goal: "Research a Dell computer at Kemik and summarize candidates without purchasing." });
  assert.equal(run.status, "completed");
  assert.equal(run.result.query, "computadora Dell");
  assert.equal(run.result.products[0].name, "Computadora Dell de referencia");
});

test("runtime router selects live and reference drivers without changing the Agent Runtime contract", async () => {
  const store = new InMemoryAgentRunStore();
  const reference = new AgentRuntime({ store, driverMode: "reference" });
  const live = new AgentRuntime({ store, driverMode: "live" });
  const router = new AgentRuntimeRouter({ runtimes: { reference, live }, defaultMode: "live" });
  const liveRun = await router.start({ goal: "Research a Dell computer", driver_mode: "live" });
  const referenceRun = await router.start({ goal: "Research a Dell computer", driver_mode: "reference" });
  assert.equal(liveRun.driver_mode, "live");
  assert.equal(referenceRun.driver_mode, "reference");
  assert.deepEqual(router.driverModes, ["reference", "live"]);
  assert.equal((await router.list()).length, 2);
  await assert.rejects(() => router.start({ goal: "No implicit driver", driver_mode: "unknown" }), { code: "invalid_driver_mode" });
});

test("tool failure becomes a safe failed observation and terminal run", async () => {
  const error = Object.assign(new Error("password=do-not-expose"), { code: "tool_crashed", details: { token: "private", safe: "diagnostic" } });
  const runtime = runtimeFor({
    planner: scriptedPlanner([call()]),
    tools: toolRegistry({ execute: async () => { throw error; } }),
  });
  const run = await runtime.start({ goal: "Run a safe failing test", skill_id: "test-skill" });
  assert.equal(run.status, "failed");
  assert.equal(run.observations[0].status, "failed");
  assert.equal(run.error.code, "tool_crashed");
  assert.equal(JSON.stringify(run).includes("do-not-expose"), false);
  assert.equal(JSON.stringify(run).includes("private"), false);
  assert.equal(Object.hasOwn(run.error, "stack"), false);
});

test("runtime enforces timeout before executing another step", async () => {
  let calls = 0;
  const runtime = runtimeFor({ planner: scriptedPlanner([call()]), now: () => calls++ === 0 ? 0 : 200 });
  const run = await runtime.start({ goal: "Timeout safely", skill_id: "test-skill", timeout_ms: 100 });
  assert.equal(run.status, "failed");
  assert.equal(run.error.code, "agent_run_timeout");
  assert.equal(run.tool_calls.length, 0);
});

test("runtime enforces maximum tool-call steps", async () => {
  const runtime = runtimeFor({ planner: scriptedPlanner([call()]) });
  const run = await runtime.start({ goal: "Reach the step limit", skill_id: "test-skill", max_steps: 2 });
  assert.equal(run.status, "failed");
  assert.equal(run.error.code, "agent_run_step_limit");
  assert.equal(run.observations.length, 2);
});

test("a running tool can be paused and resumed without duplicate execution", async () => {
  let release;
  let executions = 0;
  const tools = toolRegistry({ execute: () => new Promise((resolve) => { executions += 1; release = resolve; }) });
  const runtime = runtimeFor({ planner: scriptedPlanner([call(), complete]), tools });
  const pending = runtime.start({ goal: "Pause and resume", skill_id: "test-skill" });
  while (!release) await new Promise((resolve) => setImmediate(resolve));
  const paused = await runtime.pause("id-1");
  assert.equal(paused.status, "paused");
  release({ observed: true });
  assert.equal((await pending).status, "paused");
  const completedRun = await runtime.resume("id-1");
  assert.equal(completedRun.status, "completed");
  assert.equal(executions, 1);
});

test("a running tool can be cancelled and does not resume after its observation", async () => {
  let release;
  const tools = toolRegistry({ execute: () => new Promise((resolve) => { release = resolve; }) });
  const runtime = runtimeFor({ planner: scriptedPlanner([call(), complete]), tools });
  const pending = runtime.start({ goal: "Cancel safely", skill_id: "test-skill" });
  while (!release) await new Promise((resolve) => setImmediate(resolve));
  const cancelled = await runtime.cancel("id-1");
  release({ observed: true });
  assert.equal(cancelled.status, "cancelled");
  assert.equal((await pending).status, "cancelled");
  assert.equal((await runtime.get("id-1")).result, null);
});

test("high-risk tools wait for explicit approval before execution", async () => {
  let executions = 0;
  const runtime = runtimeFor({
    planner: scriptedPlanner([call(), complete]),
    tools: toolRegistry({ risk: "high", execute: async () => ({ executions: ++executions }) }),
  });
  const waiting = await runtime.start({ goal: "Approval test", skill_id: "test-skill" });
  assert.equal(waiting.status, "waiting_for_approval");
  assert.equal(executions, 0);
  const approved = await runtime.approve(waiting.id);
  assert.equal(approved.status, "completed");
  assert.equal(executions, 1);
  assert.equal(approved.approvals[0].status, "approved");
});

test("rejected high-risk tools never execute", async () => {
  let executions = 0;
  const runtime = runtimeFor({
    planner: scriptedPlanner([call()]),
    tools: toolRegistry({ risk: "high", execute: async () => ({ executions: ++executions }) }),
  });
  const waiting = await runtime.start({ goal: "Reject test", skill_id: "test-skill" });
  const rejected = await runtime.reject(waiting.id);
  assert.equal(rejected.status, "cancelled");
  assert.equal(rejected.error.code, "approval_rejected");
  assert.equal(executions, 0);
  assert.equal(rejected.approvals[0].status, "rejected");
});

test("skill tool allowlists block planner attempts outside the skill", async () => {
  const tools = toolRegistry().register({ name: "test.blocked", description: "Blocked", input_schema: {}, risk_level: "low", execute: async () => ({}) });
  const planner = { async next() { return { type: "tool_call", tool: "test.blocked", input: {}, summary: "Attempt a blocked tool" }; } };
  const runtime = runtimeFor({ planner, tools });
  const run = await runtime.start({ goal: "Respect skill restrictions", skill_id: "test-skill" });
  assert.equal(run.status, "failed");
  assert.equal(run.error.code, "tool_not_allowed");
  assert.equal(run.observations.length, 0);
});

test("agent.invoke performs an AIP Core handoff and preserves identifiers in evidence", async () => {
  const values = deterministic();
  const tools = createReferenceToolRegistry(values);
  const skills = skillRegistry({ id: "handoff", allowedTools: ["agent.invoke"] });
  const planner = scriptedPlanner([
    { type: "tool_call", tool: "agent.invoke", input: { agent_id: "agent-b", capability: "research", goal: "Research the requested topic" }, summary: "Delegate research through AIP Core." },
    complete,
  ]);
  const runtime = new AgentRuntime({ planner, tools, skills, ...values });
  const run = await runtime.start({ goal: "Delegate a research task", skill_id: "handoff" });
  assert.equal(run.status, "completed");
  const output = run.observations[0].output;
  assert.equal(output.correlation_id, run.correlation_id);
  assert.ok(output.task_id);
  assert.ok(output.message_id);
  assert.deepEqual(output.aip_messages.map((message) => message.message_type), ["task.request", "task.accepted", "task.result"]);
  const evidenceMessages = run.evidence.filter((event) => event.event_type === "aip.message");
  assert.equal(evidenceMessages.length, 3);
  assert.ok(evidenceMessages.every((event) => event.correlation_id === run.correlation_id));
});

test("runtime sanitizes sensitive keys and nested values from observations and evidence", async () => {
  const runtime = runtimeFor({
    planner: scriptedPlanner([call(), complete]),
    tools: toolRegistry({ execute: async () => ({ safe: "visible", secret: "hidden", nested: [{ note: "token=hidden" }, { password: "hidden" }] }) }),
  });
  const run = await runtime.start({ goal: "Sanitize tool output", skill_id: "test-skill" });
  const serialized = JSON.stringify(run);
  assert.equal(run.observations[0].output.safe, "visible");
  assert.equal(serialized.includes("hidden"), false);
  assert.equal(serialized.includes("token="), false);
  assert.equal(Object.hasOwn(run.observations[0].output, "secret"), false);
});

test("JSON run store persists AgentRun state across runtime instances", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-agent-runs-"));
  const file = path.join(directory, "runs.json");
  const first = runtimeFor({ planner: scriptedPlanner([call(), complete]), store: new JsonAgentRunStore({ file }) });
  const run = await first.start({ goal: "Persist this run", skill_id: "test-skill" });
  const second = runtimeFor({ planner: scriptedPlanner([complete]), store: new JsonAgentRunStore({ file }) });
  assert.deepEqual(await second.get(run.id), run);
  assert.equal((await second.list()).length, 1);
});

test("Automation model validates future scheduling without starting a scheduler", () => {
  const automation = validateAutomation({
    id: "daily-research",
    name: "Daily research",
    goal: "Research a product",
    schedule: { type: "daily", time: "08:00", timezone: "America/Guatemala" },
    skill: "product-research",
    enabled: false,
    approval_policy: "per_run",
    last_run: null,
    next_run: null,
  });
  assert.equal(automation.enabled, false);
  assert.equal(automation.approval_policy, "per_run");
});
