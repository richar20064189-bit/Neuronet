import assert from "node:assert/strict";
import test from "node:test";
import { AipCoreAdapter } from "../../reference/aip/aip-core-adapter.mjs";
import { TaskStateStore } from "../../reference/aip/task-state-store.mjs";
import { sanitize } from "../../reference/aip/sanitize.mjs";

const clock = () => "2026-08-05T00:00:00.000Z";
const message = (type, payload, extra = {}) => ({ aip_version: "aip/0.1", message_id: extra.message_id ?? `m-${type}`, correlation_id: extra.correlation_id ?? "corr-1", message_type: type, sent_at: clock(), sender: "agent:caller", recipient: "agent:reference", ...extra, payload });

function instrumented({ pending = false, failure = false } = {}) {
  const effects = { invocations: 0, events: [] };
  const invocation = { async invoke(request) { effects.invocations += 1; if (failure) throw new Error("adapter secret"); if (pending) return { task_id: request.task_id, status: "pending" }; return { task_id: request.task_id, status: "completed", summary: "Done", limitations: [], output_references: [] }; } };
  const evidence = { async append(event) { const stored = structuredClone(event); effects.events.push(stored); return { event_id: `event-${effects.events.length}`, ...stored }; } };
  return { adapter: new AipCoreAdapter({ invocation, evidence, clock }), effects };
}

test("equivalent task.request reuses response without invocation, evidence, task or state changes", async () => {
  const { adapter, effects } = instrumented();
  const request = message("task.request", { goal: "Plan", requested_capability: "software-planning" }, { message_id: "same-request" });
  const first = await adapter.handle(request); const taskId = first[0].task_id; const state = structuredClone(adapter.states.get(taskId));
  const second = await adapter.handle(structuredClone(request));
  assert.deepEqual(second, first); assert.equal(second[0].task_id, taskId); assert.equal(effects.invocations, 1); assert.equal(effects.events.length, 1); assert.deepEqual(adapter.states.get(taskId), state);
});

test("message_id conflict has no task side effects and preserves cached response", async () => {
  const { adapter, effects } = instrumented();
  const request = message("task.request", { goal: "Plan", requested_capability: "software-planning" }, { message_id: "conflict" });
  const first = await adapter.handle(request); const taskId = first[0].task_id; const state = structuredClone(adapter.states.get(taskId));
  const conflict = await adapter.handle({ ...request, payload: { ...request.payload, goal: "Different" } });
  assert.equal(conflict[0].message_type, "protocol.error"); assert.equal(conflict[0].payload.code, "message_id_conflict"); assert.equal(effects.invocations, 1); assert.equal(effects.events.length, 1); assert.deepEqual(adapter.states.get(taskId), state); assert.deepEqual(await adapter.handle(request), first);
});

test("adapter accepts a pending task and cancels it without result evidence", async () => {
  const { adapter, effects } = instrumented({ pending: true });
  const accepted = await adapter.handle(message("task.request", { goal: "Plan", requested_capability: "software-planning" }, { message_id: "pending" }));
  assert.deepEqual(accepted.map((item) => item.message_type), ["task.accepted"]); const taskId = accepted[0].task_id;
  const cancelled = await adapter.handle(message("task.cancel", { reason: "user_requested" }, { message_id: "cancel", task_id: taskId }));
  assert.equal(cancelled[0].message_type, "task.cancel"); assert.equal(cancelled[0].task_id, taskId); assert.equal(adapter.states.get(taskId).state, "cancelled"); assert.equal(effects.events.length, 0); assert.equal(cancelled.some((item) => item.message_type === "task.result"), false);
  const again = await adapter.handle(message("task.cancel", { reason: "again" }, { message_id: "cancel-again", task_id: taskId })); assert.equal(again[0].payload.code, "invalid_task_state");
});

test("unknown and completed tasks cannot be cancelled", async () => {
  const pending = instrumented({ pending: true });
  const unknown = await pending.adapter.handle(message("task.cancel", { reason: "stop" }, { message_id: "unknown", task_id: "absent" })); assert.equal(unknown[0].payload.code, "invalid_task_state");
  const complete = instrumented(); const result = await complete.adapter.handle(message("task.request", { goal: "Plan", requested_capability: "software-planning" }, { message_id: "complete" })); const taskId = result[0].task_id;
  const after = await complete.adapter.handle(message("task.cancel", { reason: "late" }, { message_id: "late", task_id: taskId })); assert.equal(after[0].payload.code, "invalid_task_state"); assert.equal(complete.adapter.states.get(taskId).state, "completed");
});

test("task state store accepts every allowed transition and rejects terminal/out-of-order transitions", () => {
  const valid = [["requested", "accepted"], ["requested", "failed"], ["requested", "cancelled"], ["accepted", "completed"], ["accepted", "failed"], ["accepted", "cancelled"]];
  for (const [from, to] of valid) { const store = new TaskStateStore(); store.create("t", "c"); if (from === "accepted") assert.equal(store.transition("t", "c", ["requested"], "accepted"), true); assert.equal(store.transition("t", "c", [from], to), true); assert.equal(store.get("t").state, to); }
  for (const [from, to] of [["failed", "completed"], ["cancelled", "completed"], ["completed", "cancelled"], ["completed", "failed"], ["cancelled", "accepted"], ["failed", "accepted"]]) { const store = new TaskStateStore(); store.create("t", "c"); if (from === "completed") { store.transition("t", "c", ["requested"], "accepted"); store.transition("t", "c", ["accepted"], "completed"); } else store.transition("t", "c", ["requested"], from); const before = structuredClone(store.get("t")); assert.equal(store.transition("t", "c", ["requested", "accepted"], to), false); assert.deepEqual(store.get("t"), before); }
  assert.equal(new TaskStateStore().transition("missing", "c", ["requested"], "accepted"), false);
});

test("recursive sanitizer removes sensitive keys from objects and arrays", () => {
  const dirty = { stack: "x", token: "x", nested: [{ password: "x", safe: "ok", deeper: { api_key: "x", prompt: "x" } }], authorization: "x", credential: "x", secret: "x", access_token: "x", system_prompt: "x" };
  const clean = sanitize(dirty); const serialized = JSON.stringify(clean).toLowerCase();
  for (const key of ["stack", "token", "password", "api_key", "prompt", "authorization", "credential", "secret", "access_token", "system_prompt"]) assert.equal(serialized.includes(key), false);
  assert.equal(clean.nested[0].safe, "ok");
});

test("sanitization protects protocol errors, task errors and evidence", async () => {
  const { adapter, effects } = instrumented();
  const request = message("task.request", { goal: "Plan", requested_capability: "software-planning" }, { task_id: "safe-task" });
  const protocolError = adapter.protocolError({ ...request, stack: "leak", token: "leak" }, "invalid_envelope", "Safe summary");
  const taskError = adapter.taskError(request, "invocation_failed", "Safe summary");
  await adapter.appendEvidence({
    correlation_id: "corr-1",
    event_type: "safe.event",
    data: { safe: true, password: "leak", nested: [{ api_key: "leak", value: "ok" }] },
  });
  const serialized = JSON.stringify({ protocolError, taskError, events: effects.events }).toLowerCase();
  for (const key of ["stack", "token", "password", "api_key", "authorization", "credential", "secret", "access_token", "system_prompt"]) {
    assert.equal(serialized.includes(key), false);
  }
  assert.equal(effects.events[0].data.safe, true);
  assert.equal(effects.events[0].data.nested[0].value, "ok");
});

test("failed task paths preserve terminal state without result evidence", async () => {
  const failedInvocation = instrumented({ failure: true });
  const request = message("task.request", { goal: "Plan", requested_capability: "software-planning" }, { message_id: "failed-invocation", task_id: "failed-task" });
  const response = await failedInvocation.adapter.handle(request);
  assert.deepEqual(response.map((item) => item.message_type), ["task.accepted", "task.error"]);
  assert.equal(response[1].task_id, "failed-task");
  assert.equal(response[1].payload.code, "invocation_failed");
  assert.equal(failedInvocation.adapter.states.get("failed-task").state, "failed");
  assert.equal(failedInvocation.effects.events.length, 0);

  const unavailable = new AipCoreAdapter({ agents: [], clock });
  const unavailableResponse = await unavailable.handle(message("task.request", { goal: "Plan", requested_capability: "missing" }, { message_id: "missing-capability", task_id: "missing-task" }));
  assert.equal(unavailableResponse[0].message_type, "task.error");
  assert.equal(unavailableResponse[0].payload.code, "capability_unavailable");
  assert.equal(unavailable.states.get("missing-task").state, "failed");
});

test("terminal and out-of-order lifecycle messages return structured errors without side effects", async () => {
  const completed = instrumented();
  await completed.adapter.handle(message("task.request", { goal: "Plan", requested_capability: "software-planning" }, { message_id: "complete-seed", task_id: "completed-task" }));
  const completedEffects = { invocations: completed.effects.invocations, events: completed.effects.events.length };
  for (const type of ["task.cancel", "task.error"]) {
    const response = await completed.adapter.handle(message(type, structuredClone(payloadFor(type)), { message_id: `completed-${type}`, task_id: "completed-task" }));
    assert.equal(response[0].message_type, "task.error");
    assert.equal(response[0].payload.code, "invalid_task_state");
    assert.equal(completed.adapter.states.get("completed-task").state, "completed");
    assert.deepEqual({ invocations: completed.effects.invocations, events: completed.effects.events.length }, completedEffects);
  }

  const cancelled = instrumented({ pending: true });
  await cancelled.adapter.handle(message("task.request", { goal: "Plan", requested_capability: "software-planning" }, { message_id: "cancel-seed", task_id: "cancelled-task" }));
  await cancelled.adapter.handle(message("task.cancel", { reason: "user_requested" }, { message_id: "cancel-seed-command", task_id: "cancelled-task" }));
  const cancelledEffects = { invocations: cancelled.effects.invocations, events: cancelled.effects.events.length };
  for (const type of ["task.result", "task.accepted"]) {
    const response = await cancelled.adapter.handle(message(type, structuredClone(payloadFor(type)), { message_id: `cancelled-${type}`, task_id: "cancelled-task" }));
    assert.equal(response[0].message_type, "task.error");
    assert.equal(response[0].payload.code, "invalid_task_state");
    assert.equal(cancelled.adapter.states.get("cancelled-task").state, "cancelled");
    assert.deepEqual({ invocations: cancelled.effects.invocations, events: cancelled.effects.events.length }, cancelledEffects);
  }

  const failed = instrumented({ failure: true });
  await failed.adapter.handle(message("task.request", { goal: "Plan", requested_capability: "software-planning" }, { message_id: "failure-seed", task_id: "failed-terminal-task" }));
  const failedEffects = { invocations: failed.effects.invocations, events: failed.effects.events.length };
  for (const type of ["task.result", "task.accepted"]) {
    const response = await failed.adapter.handle(message(type, structuredClone(payloadFor(type)), { message_id: `failed-${type}`, task_id: "failed-terminal-task" }));
    assert.equal(response[0].message_type, "task.error");
    assert.equal(response[0].payload.code, "invalid_task_state");
    assert.equal(failed.adapter.states.get("failed-terminal-task").state, "failed");
    assert.deepEqual({ invocations: failed.effects.invocations, events: failed.effects.events.length }, failedEffects);
  }

  const outOfOrder = instrumented();
  const response = await outOfOrder.adapter.handle(message("task.result", payloadFor("task.result"), { message_id: "out-of-order", task_id: "unknown-task" }));
  assert.equal(response[0].message_type, "task.error");
  assert.equal(response[0].payload.code, "invalid_task_state");
  assert.equal(outOfOrder.adapter.states.get("unknown-task"), null);
  assert.deepEqual(outOfOrder.effects, { invocations: 0, events: [] });
});

function payloadFor(type) {
  if (type === "task.accepted") return { status: "accepted" };
  if (type === "task.result") return { status: "completed", summary: "Done", limitations: [], output_references: [] };
  if (type === "task.error") return { code: "invocation_failed", summary: "Failed", recoverable: false };
  return { reason: "user_requested" };
}
