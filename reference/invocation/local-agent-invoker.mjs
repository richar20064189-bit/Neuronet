import { CoreFlowError, requireNonEmptyString } from "../kernel/core-flow-error.mjs";

export class LocalAgentInvoker {
  constructor(registry) {
    this.registry = registry;
  }

  async invoke(request) {
    const invocation = validateInvocation(request);
    const agent = await this.registry.get(invocation.agent_id);
    if (!agent) throw new CoreFlowError("agent_not_found", `Agent ${invocation.agent_id} was not found`);
    if (agent.availability !== "available") throw new CoreFlowError("agent_unavailable", `Agent ${agent.agent_id} is unavailable`);
    if (!agent.capabilities.includes(invocation.requested_capability)) {
      throw new CoreFlowError("invocation_failed", `Agent ${agent.agent_id} does not support ${invocation.requested_capability}`);
    }
    return {
      task_id: invocation.task_id,
      status: "completed",
      summary: `${agent.name} completed the local task: ${invocation.goal}`,
      limitations: ["Reference implementation: local deterministic result only."],
      output_references: [],
    };
  }
}

function validateInvocation(request) {
  if (!request || typeof request !== "object") throw new CoreFlowError("invalid_request", "request must be an object");
  const required = ["invocation_id", "task_id", "agent_id", "aip_version", "goal", "requested_capability", "correlation_id", "created_at"];
  const invocation = {};
  for (const field of required) invocation[field] = requireNonEmptyString(request[field], "invalid_request", field);
  if (invocation.aip_version !== "aip/0.1") throw new CoreFlowError("invalid_request", "aip_version must be aip/0.1");
  return invocation;
}
