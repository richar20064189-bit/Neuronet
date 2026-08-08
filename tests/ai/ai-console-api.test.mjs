import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { startConsoleServer } from "../../reference/web-console/server.mjs";

function fakeStatus(configured = false) {
  return {
    status: configured ? "ready" : "not_configured",
    persistence: "memory_only",
    providers: [{ id: "openrouter", label: "OpenRouter Free", default_model: "openrouter/free", model: "openrouter/free", free_tier: "Free", configured, credential_source: configured ? "session" : null }],
  };
}

test("Console AI API configures a session key and creates a draft without returning the key", async (context) => {
  let configured = false;
  const aiCopilot = {
    status() { return fakeStatus(configured); },
    configure(input) { configured = true; return { configuration: { provider: input.provider, label: "OpenRouter Free", model: input.model, configured: true }, status: fakeStatus(true) }; },
    remove() { configured = false; return fakeStatus(false); },
    async createDraft() { return { workflow: { id: "ai-draft-1", status: "draft" }, analysis: { summary: "Safe draft", assumptions: [], risks: [] }, provider: { id: "openrouter", model: "openrouter/free" } }; },
  };
  const automationService = { async listWorkflows() { return []; }, async historyView() { return { history: [], metrics: {} }; }, async getWorkflow() { return null; } };
  const learningService = { async status() { return { status: "idle", session: null }; }, async close() {} };
  const scheduler = { start() {}, stop() {} };
  const started = await startConsoleServer({ port: 0, host: "127.0.0.1", logger: () => {}, automationService, learningService, aiCopilot, scheduler, snapshotLoader: async () => ({}) });
  context.after(() => new Promise((resolve) => { started.server.closeAllConnections(); started.server.close(resolve); }));

  const secret = "do-not-return-this";
  const configuredResponse = await fetch(`${started.url}/ai/configure`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider: "openrouter", model: "openrouter/free", api_key: secret }) });
  assert.equal(configuredResponse.status, 200);
  assert.equal((await configuredResponse.clone().text()).includes(secret), false);
  assert.equal((await configuredResponse.json()).status.status, "ready");

  const draftResponse = await fetch(`${started.url}/ai/workflows/draft`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ instruction: "Create a safe public web check", provider: "auto", timezone: "UTC" }) });
  assert.equal(draftResponse.status, 201);
  assert.equal((await draftResponse.json()).workflow.status, "draft");
});

test("Console UI exposes cloud AI settings and same-origin workflow generation", async () => {
  const [html, script, styles] = await Promise.all([
    readFile(new URL("../../reference/web-console/index.html", import.meta.url), "utf8"),
    readFile(new URL("../../reference/web-console/app.js", import.meta.url), "utf8"),
    readFile(new URL("../../reference/web-console/styles.css", import.meta.url), "utf8"),
  ]);
  for (const phrase of ["NeuroNet AI Copilot", "Generate AI Draft", "Free AI providers", "Connect Provider", "memory for this session only"]) assert.match(`${html}\n${script}`, new RegExp(phrase));
  for (const endpoint of ["/ai/status", "/ai/configure", "/ai/workflows/draft"]) assert.match(script, new RegExp(endpoint.replaceAll("/", "\\/")));
  assert.match(styles, /\.ai-copilot-panel/);
  assert.match(styles, /\.ai-provider-grid/);
  assert.doesNotMatch(`${html}\n${script}`, /fetch\(["']https?:\/\//i);
  assert.doesNotMatch(script, /localStorage|sessionStorage/);
});
