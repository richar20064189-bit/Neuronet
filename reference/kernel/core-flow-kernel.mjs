import { randomUUID } from "node:crypto";
import { CoreFlowError, requireNonEmptyString } from "./core-flow-error.mjs";

export class CoreFlowKernel {
  constructor({ registry, discovery, invocation, evidence, idFactory = randomUUID, clock = () => new Date().toISOString() }) {
    Object.assign(this, { registry, discovery, invocation, evidence, idFactory, clock });
  }

  async execute(flow) {
    const request = validateFlow(flow);
    for (const agent of request.agents) {
      const registered = await this.registry.register(agent);
      await this.evidence.append({
        correlation_id: request.correlation_id,
        operation_id: this.idFactory(),
        event_type: "agent.registered",
        data: { agent_id: registered.agent_id },
      });
    }

    const candidates = await this.discovery.search({ capability: request.requested_capability, aip_version: "aip/0.1" });
    await this.evidence.append({
      correlation_id: request.correlation_id,
      event_type: "discovery.queried",
      data: { capability: request.requested_capability, candidate_count: candidates.length },
    });
    if (candidates.length === 0) {
      await this.evidence.append({
        correlation_id: request.correlation_id,
        event_type: "discovery.no_candidate",
        data: { capability: request.requested_capability },
      });
      throw new CoreFlowError("capability_unavailable", `No available agent supports ${request.requested_capability}`);
    }

    const selected = candidates[0];
    await this.evidence.append({
      correlation_id: request.correlation_id,
      event_type: "candidate.selected",
      data: { agent_id: selected.agent_id, reason: "capability_match_and_available" },
    });
    const task = {
      invocation_id: this.idFactory(),
      task_id: this.idFactory(),
      agent_id: selected.agent_id,
      aip_version: "aip/0.1",
      goal: request.goal,
      requested_capability: request.requested_capability,
      correlation_id: request.correlation_id,
      created_at: this.clock(),
    };
    await this.evidence.append({
      correlation_id: request.correlation_id,
      invocation_id: task.invocation_id,
      event_type: "task.invoked",
      data: { task_id: task.task_id, agent_id: task.agent_id },
    });
    let result;
    try {
      result = await this.invocation.invoke(task);
    } catch (error) {
      if (error instanceof CoreFlowError) {
        await this.evidence.append({
          correlation_id: request.correlation_id,
          invocation_id: task.invocation_id,
          event_type: "task.invocation_failed",
          data: {
            task_id: task.task_id,
            agent_id: task.agent_id,
            error_code: error.code,
          },
        });
      }
      throw error;
    }
    const resultEvent = await this.evidence.append({
      correlation_id: request.correlation_id,
      invocation_id: task.invocation_id,
      event_type: "task.result_received",
      data: { task_id: result.task_id, status: result.status },
    });
    return {
      result,
      evidence_references: [resultEvent.event_id],
      correlation_id: request.correlation_id,
      invocation_id: task.invocation_id,
    };
  }
}

function validateFlow(flow) {
  if (!flow || typeof flow !== "object") throw new CoreFlowError("invalid_flow", "flow must be an object");
  if (!Array.isArray(flow.agents) || flow.agents.length !== 2) {
    throw new CoreFlowError("invalid_flow", "exactly two agents are required");
  }
  return {
    agents: flow.agents,
    goal: requireNonEmptyString(flow.goal, "invalid_flow", "goal"),
    requested_capability: requireNonEmptyString(flow.requested_capability, "invalid_flow", "requested_capability"),
    correlation_id: requireNonEmptyString(flow.correlation_id, "invalid_flow", "correlation_id"),
  };
}
