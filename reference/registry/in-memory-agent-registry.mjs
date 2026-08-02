import { CoreFlowError, copy, requireNonEmptyString } from "../kernel/core-flow-error.mjs";

export class InMemoryAgentRegistry {
  #agents = new Map();

  async register(agent) {
    const record = validateAgent(agent);
    if (this.#agents.has(record.agent_id)) {
      throw new CoreFlowError("duplicate_agent_id", `Agent ${record.agent_id} is already registered`);
    }
    this.#agents.set(record.agent_id, copy(record));
    return copy(record);
  }

  async get(agentId) {
    const id = requireNonEmptyString(agentId, "invalid_agent_id", "agent_id");
    const agent = this.#agents.get(id);
    return agent ? copy(agent) : null;
  }

  async list() {
    return [...this.#agents.values()].map(copy);
  }

  async findByCapability(capability) {
    const requested = requireNonEmptyString(capability, "invalid_capability", "capability");
    return (await this.list()).filter((agent) => agent.capabilities.includes(requested));
  }
}

function validateAgent(agent) {
  if (!agent || typeof agent !== "object") {
    throw new CoreFlowError("invalid_agent", "agent must be an object");
  }
  const record = {
    agent_id: requireNonEmptyString(agent.agent_id, "invalid_agent", "agent_id"),
    name: requireNonEmptyString(agent.name, "invalid_agent", "name"),
    aip_versions: validateStringList(agent.aip_versions, "aip_versions"),
    capabilities: validateStringList(agent.capabilities, "capabilities"),
    availability: agent.availability,
    endpoint: requireNonEmptyString(agent.endpoint, "invalid_agent", "endpoint"),
  };
  if (!record.aip_versions.includes("aip/0.1")) {
    throw new CoreFlowError("invalid_agent", "aip_versions must include aip/0.1");
  }
  if (!["available", "unavailable"].includes(record.availability)) {
    throw new CoreFlowError("invalid_agent", "availability must be available or unavailable");
  }
  return record;
}

function validateStringList(value, field) {
  if (!Array.isArray(value) || value.length === 0 || value.some((entry) => typeof entry !== "string" || !entry.trim())) {
    throw new CoreFlowError("invalid_agent", `${field} must contain at least one non-empty string`);
  }
  return value.map((entry) => entry.trim());
}
