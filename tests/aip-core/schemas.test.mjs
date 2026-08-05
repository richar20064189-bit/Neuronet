import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import Ajv2020 from "ajv/dist/2020.js";

const types = ["capability.query", "capability.result", "task.request", "task.accepted", "task.result", "task.error", "task.cancel", "protocol.error"];
const requiredTask = new Set(["task.accepted", "task.result", "task.error", "task.cancel"]);
const forbiddenTask = new Set(["capability.query", "capability.result", "protocol.error"]);
const isUtcDateTime = (value) => typeof value === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?Z$/.test(value) && !Number.isNaN(Date.parse(value));
const createAjv = () => {
  const ajv = new Ajv2020({ strict: false });
  ajv.addFormat("date-time", isUtcDateTime);
  return ajv;
};
const payloads = {
  "capability.query": { capability: "software-planning", aip_version: "aip/0.1" },
  "capability.result": { capability: "software-planning", aip_version: "aip/0.1", candidates: [] },
  "task.request": { goal: "Plan", requested_capability: "software-planning", input_references: [] },
  "task.accepted": { status: "accepted" },
  "task.result": { status: "completed", summary: "Done", limitations: [], output_references: [] },
  "task.error": { code: "invocation_failed", summary: "Failed", recoverable: false },
  "task.cancel": { reason: "user_requested" },
  "protocol.error": { code: "invalid_envelope", summary: "Invalid", recoverable: false },
};
const make = (type) => ({ aip_version: "aip/0.1", message_id: `m-${type}`, correlation_id: "corr-schema", message_type: type, sent_at: "2026-08-05T00:00:00.000Z", sender: "agent:a", recipient: "agent:b", ...(requiredTask.has(type) ? { task_id: `t-${type}` } : {}), payload: structuredClone(payloads[type]) });

const envelope = JSON.parse(await readFile(new URL("../../specs/aip/0.1/envelope.schema.json", import.meta.url), "utf8"));

test("base envelope enforces Core identifiers, timestamp, version and extension policy", () => {
  assert.equal(envelope.$schema, "https://json-schema.org/draft/2020-12/schema");
  const validate = createAjv().compile(envelope);
  const valid = make("task.request");
  assert.equal(validate(valid), true, JSON.stringify(validate.errors));
  assert.equal(validate({ ...valid, aip_version: "aip/9.9" }), false);
  assert.equal(validate({ ...valid, unknown: true }), false);
  assert.equal(validate({ ...valid, "x-extension": true }), true, JSON.stringify(validate.errors));
  for (const key of ["message_id", "correlation_id", "sender", "recipient"]) assert.equal(validate({ ...valid, [key]: "" }), false);
  assert.equal(validate({ ...valid, sent_at: "not-a-date" }), false);
  assert.equal(validate({ ...valid, sent_at: "2026-99-99T99:99:99Z" }), false);
});

for (const type of types) {
  const schema = JSON.parse(await readFile(new URL(`../../specs/aip/0.1/messages/${type}.schema.json`, import.meta.url), "utf8"));
  test(`${type} schema validates full envelope and extension rules`, () => {
    assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
    const ajv = createAjv(); ajv.addSchema(envelope); const validate = ajv.compile(schema);
    const valid = make(type); assert.equal(validate(valid), true, JSON.stringify(validate.errors));
    assert.equal(validate({ ...valid, aip_version: "aip/9.9" }), false);
    assert.equal(validate({ ...valid, unknown: true }), false);
    assert.equal(validate({ ...valid, "x-test": { enabled: true }, payload: { ...valid.payload, "x-payload": true } }), true, JSON.stringify(validate.errors));
    assert.equal(validate({ ...valid, task_id: "" }), false);
    if (requiredTask.has(type)) { const without = structuredClone(valid); delete without.task_id; assert.equal(validate(without), false); }
    if (forbiddenTask.has(type)) assert.equal(validate({ ...valid, task_id: "forbidden" }), false);
    if (type === "task.request") assert.equal(validate({ ...valid, task_id: "optional" }), true);
    if (type === "task.error" || type === "protocol.error") {
      assert.equal(validate({ ...valid, payload: { ...valid.payload, retry_after: "2026-08-05T01:00:00.000Z" } }), true, JSON.stringify(validate.errors));
      assert.equal(validate({ ...valid, payload: { ...valid.payload, retry_after: "not-a-date" } }), false);
    }
  });
}
