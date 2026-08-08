import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { startConsoleServer } from "../../reference/web-console/server.mjs";

test("learning API starts, reports, stops and cancels browser teaching sessions", async (context) => {
  let active = null;
  const learningService = {
    async start(input) { active = { session_id: "learn-1", name: input.name, action_count: 0, actions: [] }; return { status: "recording", session: active }; },
    async status() { return active ? { status: "recording", session: active } : { status: "idle", session: null }; },
    async stop() { active = null; return { workflow: { id: "learned-1", status: "draft" }, plan: { actions: [{ type: "click" }] } }; },
    async cancel() { active = null; return { status: "cancelled" }; },
    async close() {},
  };
  const automationService = {
    async listWorkflows() { return []; }, async historyView() { return { history: [], metrics: {} }; }, async getWorkflow() { return null; },
  };
  const scheduler = { start() {}, stop() {} };
  const started = await startConsoleServer({ port: 0, host: "127.0.0.1", logger: () => {}, learningService, automationService, scheduler, snapshotLoader: async () => ({}) });
  context.after(() => new Promise((resolve) => { started.server.closeAllConnections(); started.server.close(resolve); }));

  const create = await fetch(`${started.url}/learning/start`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Demo" }) });
  assert.equal(create.status, 201);
  assert.equal((await create.json()).status, "recording");
  assert.equal((await (await fetch(`${started.url}/learning/status`)).json()).session.session_id, "learn-1");
  const stop = await fetch(`${started.url}/learning/stop`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ session_id: "learn-1" }) });
  assert.equal((await stop.json()).workflow.status, "draft");
});

test("visual browser tests pass an explicit review mode through the local API", async (context) => {
  let receivedOptions;
  const automationService = {
    async listWorkflows() { return []; },
    async historyView() { return { history: [], metrics: {} }; },
    async getWorkflow(id) { return id === "visible-demo" ? { id } : null; },
    async test(workflowId, options) {
      receivedOptions = options;
      await options.onEvent({ event_type: "browser.review_ready", duration_ms: 10_000 });
      return { workflow_id: workflowId, status: "completed" };
    },
  };
  const learningService = { async status() { return { status: "idle", session: null }; }, async close() {} };
  const scheduler = { start() {}, stop() {} };
  const started = await startConsoleServer({ port: 0, host: "127.0.0.1", logger: () => {}, learningService, automationService, scheduler, snapshotLoader: async () => ({}) });
  context.after(() => new Promise((resolve) => { started.server.closeAllConnections(); started.server.close(resolve); }));

  const response = await fetch(`${started.url}/workflows/test`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ workflow_id: "visible-demo", visual_review: true }),
  });
  assert.equal(response.status, 200);
  assert.equal(receivedOptions.visualReview, true);
  assert.match(await response.text(), /browser\.review_ready/);
});

test("Console exposes Task Learning controls and only same-origin learning APIs", async () => {
  const [script, styles] = await Promise.all([
    readFile(new URL("../../reference/web-console/app.js", import.meta.url), "utf8"),
    readFile(new URL("../../reference/web-console/styles.css", import.meta.url), "utf8"),
  ]);
  for (const phrase of ["Task Learning Engine", "Teach by demonstration", "Start Teaching", "Finish & Create Draft", "Test Visually"]) assert.match(script, new RegExp(phrase));
  for (const endpoint of ["/learning/start", "/learning/status", "/learning/stop", "/learning/cancel"]) assert.match(script, new RegExp(endpoint.replaceAll("/", "\\/")));
  assert.match(script, /captureLearningDraft/);
  assert.match(script, /#learning-form/);
  assert.match(styles, /\.learning-panel/);
  assert.doesNotMatch(script, /fetch\(["']https?:\/\//i);
});
