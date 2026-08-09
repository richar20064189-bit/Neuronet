import { createHash, randomUUID } from "node:crypto";
import { validateHttpsUrlSyntax } from "../automation/web-reader.mjs";
import { CloudAiRouter } from "./cloud-ai-router.mjs";
import { InMemoryAiCredentialVault } from "./credential-vault.mjs";

const AGENT_CAPABILITIES = Object.freeze({
  "agent-a": "software-planning",
  "agent-b": "research",
  "web-reader": "web.read",
});

export class AiWorkflowCopilot {
  constructor({ automationService, vault = new InMemoryAiCredentialVault(), router, clock = () => new Date().toISOString(), idFactory = randomUUID } = {}) {
    if (!automationService) throw new TypeError("automationService is required");
    this.automationService = automationService;
    this.vault = vault;
    this.router = router ?? new CloudAiRouter({ vault });
    this.clock = clock;
    this.idFactory = idFactory;
  }

  status() {
    return this.vault.status();
  }

  configure(input) {
    return { configuration: this.vault.configure(input), status: this.status() };
  }

  remove(provider) {
    return this.vault.remove(provider);
  }

  async createDraft({ instruction, provider = "auto", timezone = "UTC" } = {}) {
    const generated = await this.router.generateWorkflow({ instruction, provider });
    const draft = validateGeneratedDraft(generated.draft, timezone);
    const workflow = await this.automationService.createAiDraft({
      ...draft,
      provider: generated.provider,
      model: generated.model,
      generated_at: this.clock(),
      instruction_sha256: createHash("sha256").update(String(instruction).trim()).digest("hex"),
      id_suffix: this.idFactory().slice(0, 8),
    });
    return {
      workflow,
      analysis: {
        summary: draft.summary,
        assumptions: draft.assumptions,
        risks: draft.risks,
      },
      provider: { id: generated.provider, model: generated.model },
    };
  }
}

export function validateGeneratedDraft(value, timezone = "UTC") {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalidDraft("AI draft must be an object");
  const name = text(value.name, "name", 100);
  const summary = text(value.summary, "summary", 500);
  if (!Array.isArray(value.steps) || value.steps.length < 1 || value.steps.length > 5) throw invalidDraft("AI draft must contain between one and five steps");
  const steps = value.steps.map((step, index) => validateStep(step, index));
  const schedule = validateSchedule(value.schedule, timezone);
  return {
    name,
    summary,
    steps,
    ...(schedule ? { schedule } : {}),
    assumptions: textArray(value.assumptions, "assumptions"),
    risks: textArray(value.risks, "risks"),
  };
}

function validateStep(step, index) {
  if (!step || typeof step !== "object" || Array.isArray(step)) throw invalidDraft(`Step ${index + 1} is invalid`);
  const agent = String(step.agent ?? "").trim();
  const capability = String(step.capability ?? "").trim();
  if (!AGENT_CAPABILITIES[agent] || AGENT_CAPABILITIES[agent] !== capability) throw invalidDraft(`Step ${index + 1} uses an unavailable agent capability`);
  const type = step.action?.type;
  if (agent === "web-reader") {
    if (type !== "web.read") throw invalidDraft(`Step ${index + 1} must define a web.read action`);
    return {
      agent,
      capability,
      action: {
        type: "web.read",
        url: validateHttpsUrlSyntax(step.action.url).href,
        match: typeof step.action.match === "string" ? step.action.match.trim().slice(0, 200) : "",
      },
    };
  }
  if (type !== "none") throw invalidDraft(`Step ${index + 1} cannot execute an AI-generated action`);
  return { agent, capability };
}

function validateSchedule(value, timezone) {
  if (!value || typeof value !== "object" || value.kind === "manual") return null;
  if (value.kind !== "daily" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time)) throw invalidDraft("Daily AI draft schedule is invalid");
  const zone = text(timezone, "timezone", 100);
  try { new Intl.DateTimeFormat("en", { timeZone: zone }).format(); } catch { throw invalidDraft("AI draft timezone is invalid"); }
  return { kind: "daily", time: value.time, timezone: zone };
}

function textArray(value, field) {
  if (!Array.isArray(value) || value.length > 8) throw invalidDraft(`${field} must be an array`);
  return value.map((entry) => text(entry, field, 300));
}

function text(value, field, maximum) {
  if (typeof value !== "string" || !value.trim()) throw invalidDraft(`${field} is required`);
  return value.trim().slice(0, maximum);
}

function invalidDraft(message) {
  const error = new Error(message);
  error.code = "invalid_ai_draft";
  return error;
}
