import assert from "node:assert/strict";
import { copyFile, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createDefaultAutomationService } from "../../reference/automation/automation-service.mjs";
import { startConsoleServer } from "../../reference/web-console/server.mjs";

async function runningServer(context) {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-teach-api-"));
  const definitionsFile = path.join(directory, "workflows.json");
  await copyFile(new URL("../../reference/automation/data/workflows.json", import.meta.url), definitionsFile);
  const service = createDefaultAutomationService({
    definitionsFile,
    userDefinitionsFile: path.join(directory, "taught.json"),
    historyFile: path.join(directory, "history.json"),
    webReader: {
      async read({ url, match }) {
        return { url, title: "Daily Site", checked_at: new Date().toISOString(), match, match_found: true, occurrences: 1, excerpt: "Target is available", content_sha256: "b".repeat(64), bytes: 19 };
      },
    },
  });
  const started = await startConsoleServer({ port: 0, host: "127.0.0.1", logger: () => {}, automationService: service, snapshotLoader: async () => ({}) });
  context.after(() => new Promise((resolve, reject) => {
    if (!started.server.listening) return resolve();
    started.server.closeAllConnections();
    started.server.close((error) => error ? reject(error) : resolve());
  }));
  return started;
}

test("Teach API creates, tests and approves a persisted web workflow", async (context) => {
  const { url } = await runningServer(context);
  const createdResponse = await fetch(`${url}/workflows/teach`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Daily website", url: "https://example.com/status", match: "available", schedule_time: "08:00", timezone: "UTC" }),
  });
  assert.equal(createdResponse.status, 201);
  const created = (await createdResponse.json()).workflow;
  assert.equal(created.status, "draft");

  const testResponse = await fetch(`${url}/workflows/test`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ workflow_id: created.id }),
  });
  assert.equal(testResponse.status, 200);
  const records = (await testResponse.text()).trim().split("\n").map(JSON.parse);
  assert.equal(records.at(-1).execution.status, "completed");
  assert.equal(records.at(-1).execution.steps[0].output.match_found, true);

  const approvedResponse = await fetch(`${url}/workflows/approve`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ workflow_id: created.id }),
  });
  assert.equal(approvedResponse.status, 200);
  assert.equal((await approvedResponse.json()).workflow.status, "active");
  const workflows = await (await fetch(`${url}/workflows`)).json();
  assert.equal(workflows.workflows.find((workflow) => workflow.id === created.id).status, "active");
});

test("Teach API rejects unsafe website destinations", async (context) => {
  const { url } = await runningServer(context);
  const response = await fetch(`${url}/workflows/teach`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Unsafe", url: "https://127.0.0.1/admin", schedule_time: "08:00", timezone: "UTC" }),
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, "blocked_web_destination");
});

test("Workflow Studio exposes teaching, testing, approval, scheduling and verified output", async () => {
  const [html, script, styles] = await Promise.all([
    readFile(new URL("../../reference/web-console/index.html", import.meta.url), "utf8"),
    readFile(new URL("../../reference/web-console/app.js", import.meta.url), "utf8"),
    readFile(new URL("../../reference/web-console/styles.css", import.meta.url), "utf8"),
  ]);
  for (const phrase of ["Teach NeuroNet", "Create Draft", "Test Draft", "Approve & Schedule", "Latest verified output"]) assert.match(script, new RegExp(phrase));
  for (const endpoint of ["/workflows/teach", "/workflows/test", "/workflows/approve"]) assert.match(script, new RegExp(endpoint.replaceAll("/", "\\/")));
  assert.match(script, /captureTeachDraft/);
  assert.match(script, /isTeachFormActive\(\)/);
  assert.match(script, /state\.teachDraft\[field\.name\] = field\.value/);
  assert.match(styles, /\.teach-panel/);
  assert.match(styles, /\.web-result/);
  assert.doesNotMatch(`${html}\n${script}`, /fetch\(["']https?:\/\//i);
});
