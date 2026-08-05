import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import Ajv2020 from "ajv/dist/2020.js";
import { AipCoreAdapter } from "../../reference/aip/aip-core-adapter.mjs";
import { sanitize } from "../../reference/aip/sanitize.mjs";

const fixedTime = "2026-08-05T00:00:00.000Z";
const payloads = {
  "capability.query": { capability: "software-planning", aip_version: "aip/0.1" }, "capability.result": { capability: "software-planning", aip_version: "aip/0.1", candidates: [] },
  "task.request": { goal: "Plan", requested_capability: "software-planning", input_references: [] }, "task.accepted": { status: "accepted" },
  "task.result": { status: "completed", summary: "Done", limitations: [], output_references: [] }, "task.error": { code: "invocation_failed", summary: "Failed", recoverable: false },
  "task.cancel": { reason: "user_requested" }, "protocol.error": { code: "invalid_envelope", summary: "Invalid", recoverable: false },
};
const taskRequired = new Set(["task.accepted", "task.result", "task.error", "task.cancel"]);
const message = (type, extra = {}) => ({ aip_version: "aip/0.1", message_id: extra.message_id ?? `m-${type}`, correlation_id: extra.correlation_id ?? "corr-vector", message_type: type, sent_at: fixedTime, sender: "agent:test", recipient: "agent:reference", ...(taskRequired.has(type) ? { task_id: extra.task_id ?? `task-${type}` } : {}), ...extra, payload: structuredClone(extra.payload ?? payloads[type]) });
const isUtcDateTime = (value) => typeof value === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?Z$/.test(value) && !Number.isNaN(Date.parse(value));

async function validators() {
  const envelope = JSON.parse(await readFile("specs/aip/0.1/envelope.schema.json", "utf8")); const ajv = new Ajv2020({ strict: false }); ajv.addFormat("date-time", isUtcDateTime); ajv.addSchema(envelope); const map = new Map();
  for (const type of Object.keys(payloads)) map.set(type, ajv.compile(JSON.parse(await readFile(`specs/aip/0.1/messages/${type}.schema.json`, "utf8"))));
  return map;
}
function instrumented({ pending = false, fail = false } = {}) { const effects = { invocations: 0, events: [] }; const invocation = { async invoke(request) { effects.invocations++; if (fail) throw new Error("failed"); if (pending) return { task_id: request.task_id, status: "pending" }; return { task_id: request.task_id, status: "completed", summary: "Done", limitations: [], output_references: [] }; } }; const evidence = { async append(event) { effects.events.push(structuredClone(event)); return { event_id: `e-${effects.events.length}`, ...event }; } }; return { adapter: new AipCoreAdapter({ invocation, evidence, clock: () => fixedTime }), effects }; }
function check(condition, text) { if (!condition) throw new Error(text); return text; }

export async function runConformance() {
  const schema = await validators();
  const handlers = [
    async () => { const a = new AipCoreAdapter({ clock: () => fixedTime }); const r = await a.handle(message("capability.query")); return [check(r[0].message_type === "capability.result", "capability.result emitted")]; },
    async () => { const m = message("capability.result"); return [check(schema.get("capability.result")(m), "empty capability.result schema accepted"), check((await new AipCoreAdapter().handle(m)).length === 0, "adapter processed result")]; },
    async () => { const m = message("capability.result", { payload: { ...payloads["capability.result"], candidates: [{ agent_id: "a", name: "A", aip_versions: ["aip/0.1"], capabilities: ["x"], availability: "available", endpoint: "local://a" }] } }); return [check(schema.get("capability.result")(m), "candidate schema accepted"), check((await new AipCoreAdapter().handle(m)).length === 0, "adapter processed candidate")]; },
    async () => { const r = await new AipCoreAdapter({ clock: () => fixedTime }).handle(message("task.request")); return [check(r[0].message_type === "task.accepted", "request accepted"), check(r[0].task_id && r[0].task_id === r[1].task_id, "task_id created and preserved")]; },
    async () => { const r = await new AipCoreAdapter({ clock: () => fixedTime }).handle(message("task.request", { task_id: "provided" })); return [check(r[0].task_id === "provided" && r[1].task_id === "provided", "provided task_id preserved")]; },
    async () => { const m = message("task.accepted"); return [check(schema.get("task.accepted")(m), "task.accepted valid"), check((await new AipCoreAdapter().handle(m))[0].message_type === "task.error", "adapter rejects out-of-order accepted")]; },
    async () => { const m = message("task.result"); return [check(schema.get("task.result")(m), "task.result valid"), check((await new AipCoreAdapter().handle(m))[0].payload.code === "invalid_task_state", "out-of-order result rejected")]; },
    async () => { const m = message("task.error"); return [check(schema.get("task.error")(m), "task.error valid"), check((await new AipCoreAdapter().handle(m))[0].payload.code === "invalid_task_state", "out-of-order error rejected")]; },
    async () => { const m = message("protocol.error"); return [check(schema.get("protocol.error")(m), "protocol.error valid"), check((await new AipCoreAdapter().handle(m)).length === 0, "protocol.error processed")]; },
    async () => { const { adapter } = instrumented({ pending: true }); const accepted = await adapter.handle(message("task.request", { message_id: "r10" })); const r = await adapter.handle(message("task.cancel", { message_id: "c10", task_id: accepted[0].task_id })); return [check(r[0].message_type === "task.cancel", "accepted task cancelled"), check(r[0].task_id === accepted[0].task_id, "task_id preserved")]; },
    async () => { const r = await new AipCoreAdapter().handle({ ...message("capability.query"), aip_version: "aip/9.9" }); return [check(r[0].payload.code === "unsupported_aip_version", "unsupported version rejected")]; },
    async () => { const r = await new AipCoreAdapter().handle({}); return [check(r[0].message_type === "protocol.error", "invalid envelope rejected")]; },
    async () => { const r = await new AipCoreAdapter().handle(message("capability.query", { payload: { capability: "", aip_version: "aip/0.1" } })); return [check(r[0].payload.code === "invalid_request", "invalid payload rejected")]; },
    async () => { const m = message("capability.query"); delete m.sender; const r = await new AipCoreAdapter().handle(m); return [check(r[0].payload.code === "invalid_envelope", "missing required field rejected")]; },
    async () => { const r = await new AipCoreAdapter().handle({ ...message("capability.query"), provider: true }); return [check(r[0].payload.code === "invalid_envelope", "unknown field rejected")]; },
    async () => { const m = { ...message("capability.query"), "x-trace": "ok", payload: { ...payloads["capability.query"], "x-data": true } }; return [check(schema.get("capability.query")(m), "x- extensions accepted"), check((await new AipCoreAdapter().handle(m))[0].message_type === "capability.result", "extended message processed")]; },
    async () => { const r = await new AipCoreAdapter().handle(message("task.request", { correlation_id: "preserved" })); return [check(r.every((x) => x.correlation_id === "preserved"), "correlation_id preserved")]; },
    async () => { const { adapter, effects } = instrumented(); const m = message("task.request", { message_id: "dup" }); const a = await adapter.handle(m); const b = await adapter.handle(structuredClone(m)); return [check(JSON.stringify(a) === JSON.stringify(b), "cached response returned"), check(effects.invocations === 1, "invocation not repeated"), check(effects.events.length === 1, "evidence not duplicated")]; },
    async () => { const { adapter, effects } = instrumented(); const m = message("task.request", { message_id: "conflict" }); const first = await adapter.handle(m); const state = structuredClone(adapter.states.get(first[0].task_id)); const r = await adapter.handle({ ...m, payload: { ...m.payload, goal: "Other" } }); return [check(r[0].payload.code === "message_id_conflict", "conflict returned"), check(effects.invocations === 1 && effects.events.length === 1, "conflict has no effects"), check(JSON.stringify(adapter.states.get(first[0].task_id)) === JSON.stringify(state), "state unchanged")]; },
    async () => { const r = await new AipCoreAdapter().handle(message("task.result", { task_id: "unknown" })); return [check(r[0].payload.code === "invalid_task_state", "invalid transition rejected")]; },
    async () => { const { adapter, effects } = instrumented({ pending: true }); const accepted = await adapter.handle(message("task.request", { message_id: "r21" })); await adapter.handle(message("task.cancel", { message_id: "c21", task_id: accepted[0].task_id })); const r = await adapter.handle(message("task.result", { message_id: "result21", task_id: accepted[0].task_id })); return [check(r[0].payload.code === "invalid_task_state", "result after cancellation rejected"), check(effects.events.length === 0, "no result evidence")]; },
    async () => { const r = await new AipCoreAdapter().handle(message("task.request", { message_id: "flow22" })); return [check(r.map((x) => x.message_type).join(",") === "task.accepted,task.result", "request accepted result sequence")]; },
    async () => { const { adapter } = instrumented({ fail: true }); const r = await adapter.handle(message("task.request", { message_id: "flow23" })); return [check(r.map((x) => x.message_type).join(",") === "task.accepted,task.error", "request accepted error sequence")]; },
    async () => { const r = await new AipCoreAdapter().handle(message("task.cancel", { message_id: "c24", task_id: "unknown" })); return [check(r[0].payload.code === "invalid_task_state", "unknown cancellation rejected")]; },
    async () => { const { adapter, effects } = instrumented(); const m = message("task.request", { message_id: "evidence25" }); await adapter.handle(m); await adapter.handle(structuredClone(m)); return [check(effects.events.length === 1, "duplicate creates one evidence event"), check(effects.invocations === 1, "duplicate invokes once")]; },
  ];
  const results = [];
  for (let index = 0; index < handlers.length; index++) { const started = performance.now(); try { const assertions = await handlers[index](); results.push({ vector_id: `V-${String(index + 1).padStart(2, "0")}`, executed: true, passed: true, duration_ms: Number((performance.now() - started).toFixed(3)), assertions }); } catch (error) { results.push({ vector_id: `V-${String(index + 1).padStart(2, "0")}`, executed: true, passed: false, duration_ms: Number((performance.now() - started).toFixed(3)), assertions: [], error: sanitize({ message: error.message }).message }); } }
  const passed = results.filter((result) => result.executed && result.passed).length; const failed = results.length - passed;
  return { aip_version: "aip/0.1", generated_at: new Date().toISOString(), status: results.length === 25 && results.every((result) => result.executed && result.passed) ? "passed" : "failed", total: results.length, passed, failed, runtime: { node: process.version, ajv: "8.17.1" }, categories: { structure: 16, behavior: 9 }, failures: results.filter((result) => !result.passed), requirements: results, implementation_commit: commit() };
}
function commit() { try { return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch { return null; } }
export async function writeReport() { const report = await runConformance(); await mkdir("conformance/reports", { recursive: true }); await writeFile("conformance/reports/latest.json", `${JSON.stringify(report, null, 2)}\n`); return report; }
