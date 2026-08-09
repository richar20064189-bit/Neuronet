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
