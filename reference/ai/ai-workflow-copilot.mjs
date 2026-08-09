import { createHash, randomUUID } from "node:crypto";
import { validateHttpsUrlSyntax } from "../automation/web-reader.mjs";
import { validateComputerPlan } from "../automation/computer/computer-policy.mjs";
import { CloudAiRouter } from "./cloud-ai-router.mjs";
import { InMemoryAiCredentialVault } from "./credential-vault.mjs";

const AGENT_CAPABILITIES = Object.freeze({
  "agent-a": "software-planning",
  "agent-b": "research",
  "web-reader": "web.read",
  "browser-operator": "browser.operate",
  "mac-operator": "mac.operate",
  "computer-controller": "computer.control",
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
  if (value.supported !== true) {
    const reason = typeof value.unsupported_reason === "string" && value.unsupported_reason.trim()
      ? value.unsupported_reason.trim().slice(0, 500)
      : "The requested outcome is not supported by the currently installed NeuroNet agents";
    throw capabilityUnavailable(reason);
  }
  if (value.unsupported_reason !== null) throw invalidDraft("A supported AI draft must set unsupported_reason to null");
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
  const type = step.action?.type;
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(agent)) throw invalidDraft(`Step ${index + 1} has an invalid agent id`);
  if (type === "web.read") {
    if (capability !== "web.read") throw invalidDraft(`Step ${index + 1} must request web.read`);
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
  if (type === "browser.play_media") {
    if (capability !== "browser.operate") throw invalidDraft(`Step ${index + 1} must request browser.operate`);
    if (type !== "browser.play_media") throw invalidDraft(`Step ${index + 1} must define a browser.play_media action`);
    const url = validateHttpsUrlSyntax(step.action.url).href;
    return {
      agent,
      capability,
      action: {
        type: "browser.replay",
        plan: {
          schema_version: "browser-plan/0.1",
          start_url: url,
          actions: [{
            type: "play_media",
            selector: "video",
            label: "Play primary video",
            requires_confirmation: false,
          }],
          expected: { final_url: url, title: "", excerpt: "" },
        },
      },
    };
  }
  if (type === "mac.write_document") {
    if (capability !== "mac.operate") throw invalidDraft(`Step ${index + 1} must request mac.operate`);
    const app = ["Microsoft Word", "TextEdit"].includes(step.action.app) ? step.action.app : null;
    if (!app) throw invalidDraft(`Step ${index + 1} must use an approved document application`);
    const content = text(step.action.content, `steps[${index}].action.content`, 5_000);
    return {
      agent,
      capability,
      action: {
        type: "mac.perform",
        plan: {
          schema_version: "mac-plan/0.1",
          actions: [{
            type: "write_document",
            app,
            content,
            label: `Write document in ${app}`,
            requires_confirmation: true,
          }],
        },
      },
    };
  }
  if (type === "computer.control") {
    if (capability !== "computer.control") throw invalidDraft(`Step ${index + 1} must request computer.control`);
    if (!Array.isArray(step.action.operations) || step.action.operations.length < 1 || step.action.operations.length > 12) {
      throw invalidDraft(`Step ${index + 1} must define between one and twelve computer operations`);
    }
    const actions = step.action.operations.map((operation, operationIndex) => generatedComputerAction(operation, operationIndex));
    return {
      agent,
      capability,
      action: {
        type: "computer.perform",
        plan: validateComputerPlan({ schema_version: "computer-plan/0.1", actions }),
      },
    };
  }
  if (!AGENT_CAPABILITIES[agent] || AGENT_CAPABILITIES[agent] !== capability) throw invalidDraft(`Step ${index + 1} uses an unavailable agent capability`);
  if (type !== "none") throw invalidDraft(`Step ${index + 1} cannot execute an AI-generated action`);
  return { agent, capability };
}

function generatedComputerAction(operation, index) {
  if (!operation || typeof operation !== "object" || Array.isArray(operation)) throw invalidDraft(`Computer operation ${index + 1} is invalid`);
  const type = String(operation.type ?? "");
  const label = computerActionLabel(type, index);
  if (type === "open_app") return { type, app: operation.app, label };
  if (type === "open_url") return { type, app: operation.app, url: operation.url, label };
  if (type === "type_text") return { type, app: operation.app, text: operation.text, label };
  if (type === "click") return { type, app: operation.app, x: operation.x, y: operation.y, label };
  if (type === "wait") return { type, duration_ms: operation.duration_ms, label };
  if (type === "capture") return { type, label };
  throw invalidDraft(`Computer operation ${index + 1} is unsupported`);
}

function computerActionLabel(type, index) {
  const labels = {
    open_app: "Open approved application",
    open_url: "Open approved HTTPS page",
    type_text: "Type approved text",
    click: "Click approved coordinates",
    wait: "Wait for application",
    capture: "Capture local screen observation",
  };
  return labels[type] ?? `Computer action ${index + 1}`;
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

function capabilityUnavailable(message) {
  const error = new Error(message);
  error.code = "ai_capability_unavailable";
  return error;
}
