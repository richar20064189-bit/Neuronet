import { randomUUID } from "node:crypto";

export class ReferenceAgentInvoker {
  constructor(registry) { this.registry = registry; }
  async invoke({ agentId, goal }) {
    const agent = await this.registry.get(agentId);
    if (!agent) throw new Error("Selected agent no longer exists in the registry.");
    return {
      invocationId: randomUUID(),
      agentId: agent.id,
      response: {
        summary: `Propuesta de referencia para: ${goal}`,
        recommended_next_step: "Convertir esta propuesta en requisitos verificables antes de integrar servicios externos.",
        limitations: ["Respuesta determinista local.", "No utiliza modelos, pagos, reputación ni fuentes externas."]
      }
    };
  }
}
