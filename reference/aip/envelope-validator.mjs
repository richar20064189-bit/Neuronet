export const TYPES = new Set(["capability.query", "capability.result", "task.request", "task.accepted", "task.result", "task.error", "task.cancel", "protocol.error"]);
const NO_TASK = new Set(["capability.query", "capability.result", "protocol.error"]);
const NEED_TASK = new Set(["task.accepted", "task.result", "task.error", "task.cancel"]);
const required = ["aip_version", "message_id", "correlation_id", "message_type", "sent_at", "sender", "recipient", "payload"];
export function validateEnvelope(message) {
  if (!message || typeof message !== "object" || Array.isArray(message)) return fail("invalid_envelope", "Message must be an object");
  for (const key of required) if (!(key in message) || (key !== "payload" && !nonEmpty(message[key]))) return fail("invalid_envelope", `Missing or invalid ${key}`);
  for (const key of Object.keys(message)) if (!required.includes(key) && key !== "task_id" && !key.startsWith("x-")) return fail("invalid_envelope", `Unknown field ${key}`);
  if (message.aip_version !== "aip/0.1") return fail("unsupported_aip_version", "Unsupported AIP version");
  if (!TYPES.has(message.message_type)) return fail("unsupported_message_type", "Unsupported message type");
  if (!isIso(message.sent_at)) return fail("invalid_envelope", "sent_at must be ISO 8601 UTC");
  if (!message.payload || typeof message.payload !== "object" || Array.isArray(message.payload)) return fail("invalid_envelope", "payload must be an object");
  if (NO_TASK.has(message.message_type) && "task_id" in message) return fail("invalid_envelope", "task_id is not allowed");
  if (NEED_TASK.has(message.message_type) && !nonEmpty(message.task_id)) return fail("invalid_envelope", "task_id is required");
  return { valid: true };
}
export function validatePayload(message) {
  const p = message.payload; const type = message.message_type;
  const string = (key) => nonEmpty(p[key]); const array = (key) => Array.isArray(p[key]);
  if (type === "capability.query" && (!string("capability") || !string("aip_version") || p.aip_version !== "aip/0.1")) return fail("invalid_request", "Invalid capability.query payload");
  if (type === "capability.result" && (!string("capability") || !string("aip_version") || !array("candidates"))) return fail("invalid_request", "Invalid capability.result payload");
  if (type === "task.request" && (!string("goal") || !string("requested_capability") || ("input_references" in p && !array("input_references")))) return fail("invalid_request", "Invalid task.request payload");
  if (type === "task.accepted" && p.status !== "accepted") return fail("invalid_request", "Invalid task.accepted payload");
  if (type === "task.result" && (p.status !== "completed" || !string("summary") || !array("limitations") || !array("output_references"))) return fail("invalid_request", "Invalid task.result payload");
  if ((type === "task.error" || type === "protocol.error") && (!string("code") || !string("summary") || typeof p.recoverable !== "boolean")) return fail("invalid_request", "Invalid error payload");
  if (type === "task.cancel" && !string("reason")) return fail("invalid_request", "Invalid task.cancel payload");
  return { valid: true };
}
function nonEmpty(v) { return typeof v === "string" && v.trim().length > 0; }
function isIso(v) { return typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(v) && !Number.isNaN(Date.parse(v)); }
function fail(code, summary) { return { valid: false, code, summary }; }
