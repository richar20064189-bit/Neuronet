export const workflowDraftSchema = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["supported", "unsupported_reason", "name", "summary", "schedule", "steps", "assumptions", "risks"],
  properties: {
    supported: { type: "boolean" },
    unsupported_reason: { type: ["string", "null"], maxLength: 500 },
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
      minItems: 0,
      maxItems: 5,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["agent", "capability", "action"],
        properties: {
          agent: { type: "string", pattern: "^[a-z][a-z0-9-]{0,63}$" },
          capability: { type: "string", enum: ["software-planning", "research", "web.read", "browser.operate", "mac.operate"] },
          action: {
            type: "object",
            additionalProperties: false,
            required: ["type", "url", "match", "app", "content"],
            properties: {
              type: { type: "string", enum: ["none", "web.read", "browser.play_media", "mac.write_document"] },
              url: { type: ["string", "null"] },
              match: { type: ["string", "null"] },
              app: { type: ["string", "null"], enum: ["Microsoft Word", "TextEdit", null] },
              content: { type: ["string", "null"], maxLength: 5000 },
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
- browser-operator with capability browser.operate and action type browser.play_media, only to open a public HTTPS page and play its primary HTML video element.
- mac-operator with capability mac.operate and action type mac.write_document, only to create a local document and open it in Microsoft Word or TextEdit with model-generated text. Set url and match to null, and set app and content.

Agent selection:
- You MAY use a short descriptive agent id such as amazon-search-agent for web.read or public-video-agent for browser.play_media.
- You MAY use a descriptive agent id such as mammals-writer for mac.write_document.
- NeuroNet will provision that agent only when the requested capability is backed by one of the real safe executors above.

Rules:
- Return JSON only, matching the supplied schema.
- Use at most five sequential steps.
- Set supported to true only when the available steps will perform the outcome the user requested. Planning or research is not a substitute for opening an app, writing a file, sending a message or producing another external effect.
- When the outcome cannot be performed, set supported to false, explain why in unsupported_reason, and return an empty steps array. Never create a misleading workflow.
- For supported workflows, set unsupported_reason to null and include at least one step.
- Never invent arbitrary browser clicks, passwords, login steps, purchases, messages, destructive actions, desktop actions outside mac.write_document or system commands.
- mac.write_document always requires human approval before execution. It creates a local document for review but never sends it automatically.
- Use a daily schedule only when the user explicitly requests a daily time; otherwise use manual with null time.
- Do not claim the workflow has executed or that external facts were verified.
- Put uncertainties in assumptions and security or feasibility concerns in risks.`;
