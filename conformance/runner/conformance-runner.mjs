import Ajv2020 from "ajv/dist/2020.js";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const schemaRoot = path.join(root, "specs", "aip", "0.1");
const messageTypes = ["capability.query", "capability.result", "task.request", "task.accepted", "task.result", "task.error", "protocol.error", "task.cancel"];

export async function runConformance({ vectorsDirectory = path.join(root, "conformance", "vectors") } = {}) {
  const validators = await loadValidators();
  const vectors = await loadJsonFiles(vectorsDirectory);
  const outcomes = vectors.map((vector) => evaluateVector(vector, validators));
  return { total: outcomes.length, passed: outcomes.filter((outcome) => outcome.passed).length, failed: outcomes.filter((outcome) => !outcome.passed).length, outcomes };
}

export async function loadValidators() {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  const envelope = await readJson(path.join(schemaRoot, "envelope.schema.json"));
  ajv.addSchema(envelope);
  const validators = new Map();
  for (const type of messageTypes) {
    const schema = await readJson(path.join(schemaRoot, "messages", `${type}.schema.json`));
    validators.set(type, ajv.compile(schema));
  }
  return validators;
}

export function evaluateVector(vector, validators) {
  const actual = vector.kind === "sequence" ? validateSequence(vector.messages, validators) : validateMessage(vector.message, validators);
  const passed = actual.valid === vector.expected.valid;
  return { id: vector.id, passed, expected: vector.expected.valid, actual: actual.valid, errors: actual.errors };
}

export function validateMessage(message, validators) {
  const validator = validators.get(message?.message_type);
  if (!validator) return { valid: false, errors: ["unsupported_message_type"] };
  if (!validator(message)) return { valid: false, errors: validator.errors.map((error) => `${error.instancePath || "/"} ${error.message}`) };
  if (message.aip_version !== "aip/0.1") return { valid: false, errors: ["unsupported_aip_version"] };
  return { valid: true, errors: [] };
}

export function validateSequence(messages, validators) {
  const states = new Map();
  const seen = new Map();
  for (const message of messages) {
    const structural = validateMessage(message, validators);
    if (!structural.valid) return structural;
    const fingerprint = stableJson(message);
    const previous = seen.get(message.message_id);
    if (previous && previous !== fingerprint) return { valid: false, errors: ["message_id_conflict"] };
    if (previous) continue;
    seen.set(message.message_id, fingerprint);
    if (message.message_type === "task.request") {
      if (message.task_id) states.set(message.task_id, { state: "requested", correlationId: message.correlation_id });
      continue;
    }
    if (!message.message_type.startsWith("task.")) continue;
    const task = states.get(message.task_id);
    if (!task || task.correlationId !== message.correlation_id) return { valid: false, errors: ["invalid_task_state"] };
    if (message.message_type === "task.accepted" && task.state === "requested") task.state = "accepted";
    else if (message.message_type === "task.result" && task.state === "accepted") task.state = "completed";
    else if (message.message_type === "task.error" && ["requested", "accepted"].includes(task.state)) task.state = "failed";
    else if (message.message_type === "task.cancel" && ["requested", "accepted"].includes(task.state)) task.state = "cancelled";
    else return { valid: false, errors: ["invalid_task_state"] };
  }
  return { valid: true, errors: [] };
}

async function loadJsonFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.flatMap((entry) => entry.isDirectory() ? loadJsonFiles(path.join(directory, entry.name)) : entry.name.endsWith(".json") ? [readJson(path.join(directory, entry.name))] : []));
  return files.flat();
}

async function readJson(file) { return JSON.parse(await readFile(file, "utf8")); }

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}
