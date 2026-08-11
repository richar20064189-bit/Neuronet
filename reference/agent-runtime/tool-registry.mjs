import { AgentRuntimeError, sanitizeRuntimeData } from "./runtime-error.mjs";

export const TOOL_RISK_LEVELS = Object.freeze(["low", "medium", "high"]);

export class ToolRegistry {
  #tools = new Map();

  register(tool) {
    const normalized = validateTool(tool);
    if (this.#tools.has(normalized.name)) throw new AgentRuntimeError("duplicate_tool", `Tool ${normalized.name} is already registered`);
    this.#tools.set(normalized.name, normalized);
    return this;
  }

  get(name) {
    const tool = this.#tools.get(name);
    if (!tool) throw new AgentRuntimeError("tool_not_found", `Tool ${name} is not registered`);
    return tool;
  }

  list() {
    return [...this.#tools.values()].map(({ execute, validate, ...tool }) => structuredClone(tool));
  }

  async execute(name, input, context = {}) {
    const tool = this.get(name);
    if (context.allowed_tools && !context.allowed_tools.includes(name)) {
      throw new AgentRuntimeError("tool_not_allowed", `Skill ${context.skill_id ?? "unknown"} does not allow ${name}`);
    }
    const safeInput = sanitizeRuntimeData(structuredClone(input ?? {}));
    const validated = tool.validate ? tool.validate(safeInput) : safeInput;
    return sanitizeRuntimeData(await tool.execute(validated, context));
  }
}

function validateTool(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new AgentRuntimeError("invalid_tool", "Tool must be an object");
  const name = nonEmpty(value.name, "tool.name");
  if (!/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/.test(name)) throw new AgentRuntimeError("invalid_tool", `Tool name ${name} is invalid`);
  if (!TOOL_RISK_LEVELS.includes(value.risk_level)) throw new AgentRuntimeError("invalid_tool", `Tool ${name} has an invalid risk level`);
  if (!value.input_schema || typeof value.input_schema !== "object" || Array.isArray(value.input_schema)) throw new AgentRuntimeError("invalid_tool", `Tool ${name} requires an input schema`);
  if (typeof value.execute !== "function") throw new AgentRuntimeError("invalid_tool", `Tool ${name} requires execute(input, context)`);
  return {
    name,
    description: nonEmpty(value.description, "tool.description"),
    input_schema: structuredClone(value.input_schema),
    risk_level: value.risk_level,
    execute: value.execute,
    ...(typeof value.validate === "function" ? { validate: value.validate } : {}),
  };
}

function nonEmpty(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new AgentRuntimeError("invalid_tool", `${field} must be a non-empty string`);
  return value.trim();
}
