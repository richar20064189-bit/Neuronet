import { CoreFlowError, requireNonEmptyString } from "../kernel/core-flow-error.mjs";

export class CapabilityDiscovery {
  constructor(registry) {
    this.registry = registry;
  }

  async search(query) {
    if (!query || typeof query !== "object") {
      throw new CoreFlowError("invalid_query", "query must be an object");
    }
    const capability = requireNonEmptyString(query.capability, "invalid_query", "capability");
    const aipVersion = requireNonEmptyString(query.aip_version, "invalid_query", "aip_version");
    const agents = await this.registry.findByCapability(capability);
    return agents
      .filter((agent) => agent.availability === "available" && agent.aip_versions.includes(aipVersion))
      .sort((left, right) => left.agent_id.localeCompare(right.agent_id));
  }
}
