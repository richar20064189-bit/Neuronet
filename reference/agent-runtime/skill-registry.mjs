import { fileURLToPath } from "node:url";
import { AgentRuntimeError } from "./runtime-error.mjs";

export class SkillRegistry {
  #skills = new Map();

  register(skill) {
    const normalized = validateSkill(skill);
    if (this.#skills.has(normalized.id)) throw new AgentRuntimeError("duplicate_skill", `Skill ${normalized.id} is already registered`);
    this.#skills.set(normalized.id, normalized);
    return this;
  }

  get(id) {
    const skill = this.#skills.get(id);
    if (!skill) throw new AgentRuntimeError("skill_not_found", `Skill ${id} is not registered`);
    return structuredClone(skill);
  }

  list() {
    return [...this.#skills.values()].map((skill) => structuredClone(skill));
  }
}

export function createDefaultSkillRegistry() {
  return new SkillRegistry().register({
    id: "product-research",
    name: "Product Research",
    description: "Research a product through reference browser observations and summarize candidates without purchasing.",
    instructions_path: fileURLToPath(new URL("./skills/product-research.md", import.meta.url)),
    allowed_tools: ["browser.open", "browser.navigate", "browser.type", "browser.read"],
    version: "0.1.0",
  });
}

export function validateSkill(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new AgentRuntimeError("invalid_skill", "Skill must be an object");
  const id = nonEmpty(value.id, "skill.id");
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(id)) throw new AgentRuntimeError("invalid_skill", `Skill id ${id} is invalid`);
  if (!Array.isArray(value.allowed_tools) || value.allowed_tools.length === 0 || value.allowed_tools.some((tool) => typeof tool !== "string" || !tool.trim())) {
    throw new AgentRuntimeError("invalid_skill", `Skill ${id} must allow at least one tool`);
  }
  return {
    id,
    name: nonEmpty(value.name, "skill.name"),
    description: nonEmpty(value.description, "skill.description"),
    instructions_path: nonEmpty(value.instructions_path, "skill.instructions_path"),
    allowed_tools: [...new Set(value.allowed_tools.map((tool) => tool.trim()))],
    version: nonEmpty(value.version, "skill.version"),
  };
}

function nonEmpty(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new AgentRuntimeError("invalid_skill", `${field} must be a non-empty string`);
  return value.trim();
}
