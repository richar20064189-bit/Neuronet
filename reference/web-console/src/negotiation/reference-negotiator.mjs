export class ReferenceNegotiator {
  async propose({ goal, candidates }) {
    const selectedAgent = candidates[0];
    if (!selectedAgent) return { accepted: false, reason: "No agent satisfies the requested capability." };
    return {
      accepted: true,
      selectedAgent,
      terms: {
        scope: "One deterministic local planning response",
        inputs: ["goal"],
        outputs: ["summary", "recommended_next_step"],
        simulation: true,
        goal
      }
    };
  }
}
