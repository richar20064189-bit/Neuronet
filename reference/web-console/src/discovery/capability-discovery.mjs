export class CapabilityDiscovery {
  constructor(registry) { this.registry = registry; }
  async find({ capability }) {
    return this.registry.findByCapability(capability);
  }
}
