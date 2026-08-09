import assert from "node:assert/strict";
import { copyFile, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createDefaultAutomationService } from "../../reference/automation/automation-service.mjs";
import { AiWorkflowCopilot, validateGeneratedDraft } from "../../reference/ai/ai-workflow-copilot.mjs";
import { InMemoryAiCredentialVault } from "../../reference/ai/credential-vault.mjs";

async function automationFixture() {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-ai-copilot-"));
  const definitionsFile = path.join(directory, "workflows.json");
  await copyFile(new URL("../../reference/automation/data/workflows.json", import.meta.url), definitionsFile);
  return {
    service: createDefaultAutomationService({ definitionsFile, userDefinitionsFile: path.join(directory, "taught.json"), historyFile: path.join(directory, "history.json") }),
    taughtFile: path.join(directory, "taught.json"),
  };
}

test("AI copilot validates and persists a reviewable draft with provider provenance", async () => {
  const { service, taughtFile } = await automationFixture();
  const vault = new InMemoryAiCredentialVault({ environment: {} });
  vault.configure({ provider: "openrouter", api_key: "free-key" });
  const router = {
    async generateWorkflow() {
      return {
        provider: "openrouter",
        model: "openrouter/free",
        draft: {
          supported: true,
          unsupported_reason: null,
          name: "Daily inventory",
          summary: "Check a public inventory page.",
          schedule: { kind: "daily", time: "09:30" },
          steps: [{ agent: "web-reader", capability: "web.read", action: { type: "web.read", url: "https://example.com/inventory", match: "In stock" } }],
          assumptions: ["The inventory page is public."],
          risks: ["Content may change."],
        },
      };
    },
  };
  const copilot = new AiWorkflowCopilot({ automationService: service, vault, router, clock: () => "2026-08-08T16:00:00.000Z", idFactory: () => "abcdef12-rest" });
  const result = await copilot.createDraft({ instruction: "Check inventory every day at 09:30 on the public page", timezone: "America/Guatemala" });
  assert.equal(result.workflow.status, "draft");
  assert.equal(result.workflow.schedule.timezone, "America/Guatemala");
  assert.equal(result.workflow.ai_generation.provider, "openrouter");
  assert.equal(result.workflow.ai_generation.instruction_sha256.length, 64);
  const persisted = JSON.parse(await readFile(taughtFile, "utf8"));
  assert.equal(persisted.workflows[0].ai_generation.model, "openrouter/free");
  assert.equal(JSON.stringify(persisted).includes("Check inventory every day"), false);
});

test("AI draft validator blocks invented actions, unsafe capabilities and non-HTTPS reads", () => {
  const base = {
    supported: true,
    unsupported_reason: null,
    name: "Unsafe draft",
    summary: "Unsafe generated plan.",
    schedule: { kind: "manual", time: null },
    assumptions: [],
    risks: [],
  };
  assert.throws(() => validateGeneratedDraft({ ...base, steps: [{ agent: "browser-operator", capability: "browser.operate", action: { type: "click", url: null, match: null } }] }), { code: "invalid_ai_draft" });
  assert.throws(() => validateGeneratedDraft({ ...base, steps: [{ agent: "web-reader", capability: "web.read", action: { type: "web.read", url: "http://example.com", match: null } }] }), { code: "invalid_web_url" });
  assert.throws(() => validateGeneratedDraft({ ...base, steps: [{ agent: "agent-a", capability: "research", action: { type: "none", url: null, match: null } }] }), { code: "invalid_ai_draft" });
});

test("AI draft validator converts safe public video playback into a constrained browser plan", () => {
  const draft = validateGeneratedDraft({
    supported: true,
    unsupported_reason: null,
    name: "Play a cat video",
    summary: "Open the public video page and play its primary video.",
    schedule: { kind: "manual", time: null },
    steps: [{ agent: "browser-operator", capability: "browser.operate", action: { type: "browser.play_media", url: "https://www.youtube.com/watch?v=cat", match: null } }],
    assumptions: [],
    risks: ["The page may require consent."],
  });
  assert.equal(draft.steps[0].action.type, "browser.replay");
  assert.deepEqual(draft.steps[0].action.plan.actions, [{ type: "play_media", selector: "video", label: "Play primary video", requires_confirmation: false }]);
  assert.throws(() => validateGeneratedDraft({
    supported: false,
    unsupported_reason: "No desktop application agent is installed.",
    name: "Open Word",
    summary: "Cannot operate Word.",
    schedule: { kind: "manual", time: null },
    steps: [],
    assumptions: [],
    risks: [],
  }), { code: "ai_capability_unavailable" });
});

test("AI draft validator accepts descriptive agents only for real executable capabilities", () => {
  const draft = validateGeneratedDraft({
    supported: true,
    unsupported_reason: null,
    name: "Amazon sale search",
    summary: "Read public Amazon search results.",
    schedule: { kind: "manual", time: null },
    steps: [{ agent: "amazon-search-agent", capability: "web.read", action: { type: "web.read", url: "https://www.amazon.com/s?k=computers+on+sale", match: "" } }],
    assumptions: [],
    risks: ["Amazon may return a CAPTCHA."],
  });
  assert.equal(draft.steps[0].agent, "amazon-search-agent");
  assert.throws(() => validateGeneratedDraft({
    supported: true,
    unsupported_reason: null,
    name: "Invent unsafe agent",
    summary: "Attempt an unsupported effect.",
    schedule: { kind: "manual", time: null },
    steps: [{ agent: "invented-agent", capability: "research", action: { type: "none", url: null, match: null } }],
    assumptions: [],
    risks: [],
  }), { code: "invalid_ai_draft" });
});

test("AI draft validator converts document writing into a confirmed typed Mac plan", () => {
  const draft = validateGeneratedDraft({
    supported: true,
    unsupported_reason: null,
    name: "Mammals summary",
    summary: "Create a mammals summary in Word.",
    schedule: { kind: "manual", time: null },
    steps: [{
      agent: "mammals-writer",
      capability: "mac.operate",
      action: {
        type: "mac.write_document",
        url: null,
        match: null,
        app: "Microsoft Word",
        content: "Los mamíferos son animales vertebrados de sangre caliente.",
      },
    }],
    assumptions: ["Microsoft Word is installed."],
    risks: ["The document remains unsaved."],
  });
  assert.equal(draft.steps[0].action.type, "mac.perform");
  assert.equal(draft.steps[0].action.plan.actions[0].requires_confirmation, true);
  assert.equal(draft.steps[0].action.plan.actions[0].app, "Microsoft Word");
  assert.throws(() => validateGeneratedDraft({
    supported: true,
    unsupported_reason: null,
    name: "Terminal command",
    summary: "Run a command.",
    schedule: { kind: "manual", time: null },
    steps: [{ agent: "terminal-agent", capability: "mac.operate", action: { type: "mac.write_document", url: null, match: null, app: "Terminal", content: "whoami" } }],
    assumptions: [],
    risks: [],
  }), { code: "invalid_ai_draft" });
});

test("AI draft validator converts allowlisted computer operations and blocks unsafe desktop control", () => {
  const draft = validateGeneratedDraft({
    supported: true,
    unsupported_reason: null,
    name: "Open browser and notes",
    summary: "Open a public page and type a local note.",
    schedule: { kind: "manual", time: null },
    steps: [{
      agent: "report-computer-controller",
      capability: "computer.control",
      action: {
        type: "computer.control",
        operations: [
          { type: "open_url", app: "Safari", url: "https://example.com", text: null, x: null, y: null, duration_ms: null },
          { type: "open_app", app: "TextEdit", url: null, text: null, x: null, y: null, duration_ms: null },
          { type: "type_text", app: "TextEdit", url: null, text: "Informe local seguro", x: null, y: null, duration_ms: null },
        ],
      },
    }],
    assumptions: ["Safari and TextEdit are installed."],
    risks: ["The user must approve the actions."],
  });
  assert.equal(draft.steps[0].action.type, "computer.perform");
  assert.equal(draft.steps[0].action.plan.actions.length, 3);
  assert.ok(draft.steps[0].action.plan.actions.every((action) => action.requires_confirmation));

  const unsafeBase = {
    supported: true,
    unsupported_reason: null,
    name: "Unsafe desktop",
    summary: "Unsafe desktop request.",
    schedule: { kind: "manual", time: null },
    assumptions: [],
    risks: [],
  };
  assert.throws(() => validateGeneratedDraft({
    ...unsafeBase,
    steps: [{ agent: "terminal-controller", capability: "computer.control", action: { type: "computer.control", operations: [{ type: "open_app", app: "Terminal" }] } }],
  }), { code: "computer_app_not_allowed" });
  assert.throws(() => validateGeneratedDraft({
    ...unsafeBase,
    steps: [{ agent: "secret-controller", capability: "computer.control", action: { type: "computer.control", operations: [{ type: "type_text", app: "TextEdit", text: "password=hunter2" }] } }],
  }), { code: "computer_secret_blocked" });
});
