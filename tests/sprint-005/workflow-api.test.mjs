import assert from "node:assert/strict";
import { copyFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createDefaultAutomationService } from "../../reference/automation/automation-service.mjs";
import { startConsoleServer } from "../../reference/web-console/server.mjs";

async function runningServer(context, files) {
  const automationService = createDefaultAutomationService(files);
  const started = await startConsoleServer({
    port: 0,
    host: "127.0.0.1",
    logger: () => {},
    automationService,
    snapshotLoader: async () => ({ schema_version: "console-snapshot/test" }),
  });
  context.after(() => new Promise((resolve, reject) => {
    if (!started.server.listening) return resolve();
    started.server.closeAllConnections();
    started.server.close((error) => error ? reject(error) : resolve());
  }));
  return started;
}

async function fixture() {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-api-"));
  const definitionsFile = path.join(directory, "workflows.json");
  const historyFile = path.join(directory, "history.json");
  await copyFile(new URL("../../reference/automation/data/workflows.json", import.meta.url), definitionsFile);
  return { definitionsFile, historyFile };
}

function parseNdjson(text) {
  return text.trim().split("\n").map((line) => JSON.parse(line));
}

test("workflow API lists definitions and empty durable history", async (context) => {
  const files = await fixture();
  const { url } = await runningServer(context, files);
  const [workflowsResponse, historyResponse] = await Promise.all([
    fetch(`${url}/workflows`),
    fetch(`${url}/workflows/history`),
  ]);
  assert.equal(workflowsResponse.status, 200);
  assert.equal(historyResponse.status, 200);
  const workflows = await workflowsResponse.json();
  const history = await historyResponse.json();
  assert.deepEqual(workflows.workflows.map((workflow) => workflow.id), ["core-flow-demo", "research-planning-cycle"]);
  assert.deepEqual(history.history, []);
  assert.deepEqual(history.metrics, {
    running: 0,
    completed_today: 0,
    failed_today: 0,
    average_duration_ms: 0,
    last_execution: null,
  });
});

test("POST /workflows/run streams a real timeline and persists its result", async (context) => {
  const files = await fixture();
  const { url } = await runningServer(context, files);
  const response = await fetch(`${url}/workflows/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ workflow_id: "core-flow-demo" }),
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^application\/x-ndjson/);
  const records = parseNdjson(await response.text());
  const events = records.filter((record) => record.type === "event").map((record) => record.event);
  const completed = records.at(-1);
  assert.equal(completed.type, "complete");
  assert.equal(completed.execution.status, "completed");
  assert.equal(events[0].event_type, "workflow.started");
  assert.equal(events.at(-1).event_type, "workflow.completed");
  assert.equal(events.filter((event) => event.event_type === "task.request").length, 2);
  assert.equal(events.filter((event) => event.event_type === "task.accepted").length, 2);
  assert.equal(events.filter((event) => event.event_type === "task.result").length, 2);

  const history = await (await fetch(`${url}/workflows/history`)).json();
  assert.equal(history.history.length, 1);
  assert.equal(history.history[0].execution_id, completed.execution.execution_id);
});

test("workflow API validates method, JSON body and workflow id", async (context) => {
  const files = await fixture();
  const { url } = await runningServer(context, files);
  const wrongMethod = await fetch(`${url}/workflows/run`);
  assert.equal(wrongMethod.status, 405);
  const invalidJson = await fetch(`${url}/workflows/run`, { method: "POST", body: "{" });
  assert.equal(invalidJson.status, 400);
  const missing = await fetch(`${url}/workflows/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ workflow_id: "missing" }),
  });
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error.code, "workflow_not_found");
});

test("persisted history remains available after the HTTP server restarts", async (context) => {
  const files = await fixture();
  const first = await runningServer(context, files);
  await fetch(`${first.url}/workflows/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ workflow_id: "research-planning-cycle" }),
  }).then((response) => response.text());
  first.server.closeAllConnections();
  await new Promise((resolve, reject) => first.server.close((error) => error ? reject(error) : resolve()));

  const second = await runningServer(context, files);
  const view = await (await fetch(`${second.url}/workflows/history`)).json();
  assert.equal(view.history.length, 1);
  assert.equal(view.history[0].workflow_id, "research-planning-cycle");
  assert.equal(view.history[0].status, "completed");
});
