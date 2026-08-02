import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { CoreFlowError } from "../../reference/kernel/core-flow-error.mjs";
import { createCoreFlow } from "../../reference/kernel/create-core-flow.mjs";
import { InMemoryAgentRegistry } from "../../reference/registry/in-memory-agent-registry.mjs";
import { CapabilityDiscovery } from "../../reference/discovery/capability-discovery.mjs";
import { LocalAgentInvoker } from "../../reference/invocation/local-agent-invoker.mjs";

const agentA = { agent_id: "agent-a", name: "Agent A", aip_versions: ["aip/0.1"], capabilities: ["software-planning"], availability: "available", endpoint: "local://agent-a" };
const agentB = { agent_id: "agent-b", name: "Agent B", aip_versions: ["aip/0.1"], capabilities: ["research"], availability: "available", endpoint: "local://agent-b" };
const unavailable = { ...agentB, agent_id: "agent-unavailable", availability: "unavailable", capabilities: ["software-planning"] };

test("registers Agent A and Agent B", async () => {
  const registry = new InMemoryAgentRegistry();
  await registry.register(agentA);
  await registry.register(agentB);
  assert.deepEqual((await registry.list()).map((agent) => agent.agent_id), ["agent-a", "agent-b"]);
});

test("rejects a duplicate agent id", async () => {
  const registry = new InMemoryAgentRegistry();
  await registry.register(agentA);
  await assert.rejects(() => registry.register(agentA), hasCode("duplicate_agent_id"));
});

test("discovers an existing capability and returns no unavailable candidate", async () => {
  const registry = new InMemoryAgentRegistry();
  await registry.register(agentA);
  await registry.register(unavailable);
  const discovery = new CapabilityDiscovery(registry);
  assert.deepEqual((await discovery.search({ capability: "software-planning", aip_version: "aip/0.1" })).map((agent) => agent.agent_id), ["agent-a"]);
});

test("returns no candidate when a capability is absent", async () => {
  const registry = new InMemoryAgentRegistry();
  await registry.register(agentA);
  const discovery = new CapabilityDiscovery(registry);
  assert.deepEqual(await discovery.search({ capability: "translation", aip_version: "aip/0.1" }), []);
});

test("records an auditable discovery attempt when no candidate exists", async () => {
  const app = createCoreFlow();
  await assert.rejects(() => app.kernel.execute({ agents: [agentA, agentB], goal: "Translate", requested_capability: "translation", correlation_id: "corr-no-candidate" }), hasCode("capability_unavailable"));
  assert.deepEqual((await app.evidence.listByCorrelation("corr-no-candidate")).map((event) => event.event_type), ["agent.registered", "agent.registered", "discovery.queried", "discovery.no_candidate"]);
});

test("invokes an available local agent and returns a StructuredResult", async () => {
  const registry = new InMemoryAgentRegistry();
  await registry.register(agentA);
  const result = await new LocalAgentInvoker(registry).invoke(invocationFor("agent-a"));
  assert.deepEqual(Object.keys(result).sort(), ["limitations", "output_references", "status", "summary", "task_id"]);
  assert.equal(result.status, "completed");
  assert.equal("evidence_references" in result, false);
});

test("rejects an unavailable agent during invocation", async () => {
  const registry = new InMemoryAgentRegistry();
  await registry.register(unavailable);
  await assert.rejects(() => new LocalAgentInvoker(registry).invoke(invocationFor("agent-unavailable")), hasCode("agent_unavailable"));
});

test("records invocation failure evidence and preserves the original kernel error", async () => {
  const app = createCoreFlow();
  app.kernel.invocation = {
    async invoke() {
      throw new CoreFlowError("invocation_failed", "local agent adapter failed");
    },
  };
  await assert.rejects(() => app.kernel.execute({ agents: [agentA, agentB], goal: "Create a plan", requested_capability: "software-planning", correlation_id: "corr-invocation-failure" }), hasCode("invocation_failed"));
  const events = await app.evidence.listByCorrelation("corr-invocation-failure");
  const failure = events.find((event) => event.event_type === "task.invocation_failed");
  const selection = events.find((event) => event.event_type === "candidate.selected");
  assert.ok(selection);
  assert.ok(failure);
  assert.equal(failure.correlation_id, "corr-invocation-failure");
  assert.ok(failure.invocation_id);
  assert.equal(failure.data.agent_id, "agent-a");
  assert.equal(failure.data.error_code, "invocation_failed");
  assert.equal("stack" in failure.data, false);
  assert.equal(events.some((event) => event.event_type === "task.result_received"), false);
});

test("fails closed when writing invocation failure evidence fails", async () => {
  const events = [];
  const app = createCoreFlow({
    evidence: {
      store: {
        async append(event) {
          if (event.event_type === "task.invocation_failed") throw new Error("evidence store unavailable");
          events.push(event);
        },
        async list() { return events; },
      },
    },
  });
  app.kernel.invocation = { async invoke() { throw new CoreFlowError("invocation_failed", "local agent adapter failed"); } };
  await assert.rejects(() => app.kernel.execute({ agents: [agentA, agentB], goal: "Create a plan", requested_capability: "software-planning", correlation_id: "corr-failure-evidence-write" }), hasCode("evidence_write_failed"));
});

test("executes the full flow with correct correlation and append-only evidence", async () => {
  const app = createCoreFlow();
  const response = await app.kernel.execute({ agents: [agentA, agentB], goal: "Create a plan", requested_capability: "software-planning", correlation_id: "corr-001" });
  assert.equal(response.correlation_id, "corr-001");
  assert.ok(response.invocation_id);
  assert.equal(response.result.task_id.length > 0, true);
  assert.equal(response.evidence_references.length, 1);
  const events = await app.evidence.listByCorrelation("corr-001");
  assert.deepEqual(events.map((event) => event.event_type), ["agent.registered", "agent.registered", "discovery.queried", "candidate.selected", "task.invoked", "task.result_received"]);
  assert.ok(events.slice(0, 4).every((event) => event.invocation_id === undefined));
  assert.ok(events.slice(4).every((event) => event.invocation_id === response.invocation_id));
  assert.ok(events.slice(0, 2).every((event) => event.operation_id));
});

test("fails closed when evidence cannot be written", async () => {
  const app = createCoreFlow({ evidence: { store: { append: async () => { throw new Error("disk unavailable"); }, list: async () => [] } } });
  await assert.rejects(() => app.kernel.execute({ agents: [agentA, agentB], goal: "Create a plan", requested_capability: "software-planning", correlation_id: "corr-write-failure" }), hasCode("evidence_write_failed"));
});

test("keeps the core local and dependency-free", async () => {
  const sources = await Promise.all([
    "../../reference/kernel/core-flow-kernel.mjs",
    "../../reference/registry/in-memory-agent-registry.mjs",
    "../../reference/discovery/capability-discovery.mjs",
    "../../reference/invocation/local-agent-invoker.mjs",
    "../../reference/evidence/append-only-evidence-log.mjs",
  ].map((file) => readFile(new URL(file, import.meta.url), "utf8")));
  for (const source of sources) {
    assert.doesNotMatch(source, /node:(http|https|net|tls|dns)|\bfetch\s*\(/);
    const imports = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
    assert.ok(imports.every((specifier) => specifier.startsWith("node:") || specifier.startsWith(".")));
  }
});

function invocationFor(agent_id) {
  return { invocation_id: "inv-001", task_id: "task-001", agent_id, aip_version: "aip/0.1", goal: "Create a plan", requested_capability: "software-planning", correlation_id: "corr-001", created_at: "2026-08-02T00:00:00.000Z" };
}

function hasCode(code) {
  return (error) => error instanceof CoreFlowError && error.code === code;
}
