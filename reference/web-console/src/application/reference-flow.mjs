import { randomUUID } from "node:crypto";

const stages = ["Usuario", "Registro de Agentes", "Discovery", "Negociación", "Invocación", "Respuesta", "Registro de Evidencia"];

export class ReferenceFlow {
  constructor({ discovery, negotiator, invoker, evidenceLog, runStore }) {
    Object.assign(this, { discovery, negotiator, invoker, evidenceLog, runStore });
  }
  async execute({ goal }) {
    const id = randomUUID();
    const trace = [];
    const record = async (stage, data) => {
      trace.push({ stage, data });
      return this.evidenceLog.append({ runId: id, stage, data });
    };
    await record(stages[0], { goal });
    await record(stages[1], { registry: "in-memory", registeredAgentCount: 2 });
    const candidates = await this.discovery.find({ capability: "software-planning" });
    await record(stages[2], { requestedCapability: "software-planning", candidates: candidates.map(({ id, name }) => ({ id, name })) });
    const proposal = await this.negotiator.propose({ goal, candidates });
    await record(stages[3], proposal);
    if (!proposal.accepted) throw new Error(proposal.reason);
    const invocation = await this.invoker.invoke({ agentId: proposal.selectedAgent.id, goal });
    await record(stages[4], { invocationId: invocation.invocationId, agentId: invocation.agentId });
    await record(stages[5], invocation.response);
    const evidence = await record(stages[6], { eventCount: trace.length + 1, persistence: "local JSON evidence log" });
    const run = { id, status: "completed", createdAt: new Date().toISOString(), goal, trace, evidenceEventId: evidence.id, response: invocation.response };
    await this.runStore.save(run);
    return run;
  }
}
