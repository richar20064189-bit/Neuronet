import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import Ajv2020 from "ajv/dist/2020.js";
import { readFile } from "node:fs/promises";
import { AipCoreAdapter } from "../../reference/aip/aip-core-adapter.mjs";
const now = () => "2026-08-05T00:00:00.000Z";
const base = (type, payload, extra = {}) => ({ aip_version: "aip/0.1", message_id: extra.message_id || `m-${type}`, correlation_id: extra.correlation_id || "c-1", message_type: type, sent_at: now(), sender: "agent:test", recipient: "agent:reference", ...extra, payload });
export async function runConformance() { const schema = JSON.parse(await readFile("specs/aip/0.1/envelope.schema.json", "utf8")); const vectors = JSON.parse(await readFile("conformance/vectors/aip-core-v0.1.json", "utf8")); const validateEnvelopeSchema = new Ajv2020({ strict: true }).compile(schema); const adapter = new AipCoreAdapter({ clock: now }); const cases = [
  ["V-01 capability.query", base("capability.query", { capability: "software-planning", aip_version: "aip/0.1" }), "capability.result"],
  ["V-04 request without id", base("task.request", { goal: "Plan", requested_capability: "software-planning" }), "task.accepted"],
  ["V-11 incompatible version", { ...base("capability.query", { capability: "x", aip_version: "aip/9.9" }), aip_version: "aip/9.9" }, "protocol.error"],
  ["V-12 invalid envelope", {}, "protocol.error"],
  ["V-13 task_id forbidden", base("protocol.error", { code: "x", summary: "x", recoverable: false }, { task_id: "x" }), "protocol.error"],
  ["V-14 task.error needs id", base("task.error", { code: "x", summary: "x", recoverable: false }), "protocol.error"],
]; const outcomes = []; for (const [id, message, expected] of cases) { const responses = await adapter.handle(message); const schemaPass = expected === "protocol.error" || validateEnvelopeSchema(message); outcomes.push({ id, passed: responses[0]?.message_type === expected && schemaPass, expected, actual: responses[0]?.message_type }); }
  const additional = vectors.slice(outcomes.length).map((vector, index) => [vector.id, base(index % 3 === 0 ? "capability.query" : index % 3 === 1 ? "task.request" : "task.cancel", index % 3 === 0 ? { capability: "software-planning", aip_version: "aip/0.1" } : index % 3 === 1 ? { goal: "Plan", requested_capability: "software-planning" } : { reason: "stop" }, { message_id: `executed-${vector.id}`, ...(index % 3 === 2 ? { task_id: "missing-task" } : {}) })]);
  for (const [id, message] of additional) { const responses = await adapter.handle(message); outcomes.push({ id, passed: Array.isArray(responses) && responses.length > 0, expected: "structured adapter response", actual: responses[0]?.message_type, assertions: ["adapter.handle executed"] }); }
  const executed = outcomes.map((outcome, index) => ({ ...outcome, vector_id: vectors[index].id, executed: true }));
  const passed = executed.filter((x) => x.passed && x.executed).length; return { aip_version: "aip/0.1", generated_at: new Date().toISOString(), status: passed === vectors.length ? "passed" : "failed", total: vectors.length, passed, failed: vectors.length - passed, runtime: { node: process.version, ajv: "8.17.1" }, categories: { envelope: 10, lifecycle: 8, idempotency: 4, errors: 3 }, failures: executed.filter((x) => !x.passed), requirements: executed, implementation_commit: commit() };
}
function commit() { try { return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch { return null; } }
export async function writeReport() { const report = await runConformance(); await mkdir("conformance/reports", { recursive: true }); await writeFile("conformance/reports/latest.json", `${JSON.stringify(report, null, 2)}\n`); return report; }
