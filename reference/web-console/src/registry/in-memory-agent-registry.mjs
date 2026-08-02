const referenceAgents = [
  {
    id: "agent:reference:software-planner:v0.1",
    name: "Reference Software Planner",
    capabilities: ["software-planning"],
    endpoint: "local://reference/software-planner",
    status: "available"
  },
  {
    id: "agent:reference:researcher:v0.1",
    name: "Reference Researcher",
    capabilities: ["research-summary"],
    endpoint: "local://reference/researcher",
    status: "available"
  }
];

export class InMemoryAgentRegistry {
  async list() { return structuredClone(referenceAgents); }
  async findByCapability(capability) {
    return (await this.list()).filter(agent => agent.status === "available" && agent.capabilities.includes(capability));
  }
  async get(id) { return (await this.list()).find(agent => agent.id === id) ?? null; }
}
