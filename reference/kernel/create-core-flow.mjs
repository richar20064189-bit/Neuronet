import { CapabilityDiscovery } from "../discovery/capability-discovery.mjs";
import { AppendOnlyEvidenceLog } from "../evidence/append-only-evidence-log.mjs";
import { LocalAgentInvoker } from "../invocation/local-agent-invoker.mjs";
import { InMemoryAgentRegistry } from "../registry/in-memory-agent-registry.mjs";
import { CoreFlowKernel } from "./core-flow-kernel.mjs";

export function createCoreFlow(options = {}) {
  const registry = new InMemoryAgentRegistry();
  const discovery = new CapabilityDiscovery(registry);
  const invocation = new LocalAgentInvoker(registry);
  const evidence = new AppendOnlyEvidenceLog(options.evidence);
  const kernel = new CoreFlowKernel({ registry, discovery, invocation, evidence, ...options.kernel });
  return { kernel, registry, discovery, invocation, evidence };
}
