export const workflowDraftSchema = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["name", "summary", "schedule", "steps", "assumptions", "risks"],
  properties: {
    name: { type: "string", minLength: 1, maxLength: 100 },
    summary: { type: "string", minLength: 1, maxLength: 500 },
    schedule: {
      type: "object",
      additionalProperties: false,
      required: ["kind", "time"],
      properties: {
        kind: { type: "string", enum: ["manual", "daily"] },
        time: { type: ["string", "null"], description: "HH:MM for daily schedules; null for manual tasks." },
      },
    },
    steps: {
      type: "array",
      minItems: 1,
      maxItems: 5,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["agent", "capability", "action"],
        properties: {
          agent: { type: "string", enum: ["agent-a", "agent-b", "web-reader"] },
          capability: { type: "string", enum: ["software-planning", "research", "web.read"] },
          action: {
            type: "object",
            additionalProperties: false,
            required: ["type", "url", "match"],
            properties: {
              type: { type: "string", enum: ["none", "web.read"] },
              url: { type: ["string", "null"] },
              match: { type: ["string", "null"] },
            },
          },
        },
      },
    },
    assumptions: { type: "array", maxItems: 8, items: { type: "string", maxLength: 300 } },
    risks: { type: "array", maxItems: 8, items: { type: "string", maxLength: 300 } },
  },
});

export const workflowPlannerInstructions = `You are the NeuroNet Workflow Copilot. Convert the user's instruction into a safe draft for the existing local workflow engine.

Available steps:
- agent-a with capability software-planning, action type none.
- agent-b with capability research, action type none.
- web-reader with capability web.read, only for a public HTTPS URL. Set url and optional match.

Rules:
- Return JSON only, matching the supplied schema.
- Use at most five sequential steps.
- Never invent browser clicks, passwords, login steps, purchases, messages, destructive actions, or system commands.
- Use a daily schedule only when the user explicitly requests a daily time; otherwise use manual with null time.
- Do not claim the workflow has executed or that external facts were verified.
- Put uncertainties in assumptions and security or feasibility concerns in risks.`;
