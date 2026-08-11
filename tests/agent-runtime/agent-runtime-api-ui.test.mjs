import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AgentRuntime } from "../../reference/agent-runtime/agent-runtime.mjs";
import { InMemoryAgentRunStore } from "../../reference/agent-runtime/run-store.mjs";
import { startConsoleServer } from "../../reference/web-console/server.mjs";

async function runningServer(context, agentRuntime = new AgentRuntime({ store: new InMemoryAgentRunStore() })) {
  const started = await startConsoleServer({
    port: 0,
    host: "127.0.0.1",
    logger: () => {},
    agentRuntime,
    scheduler: { start() {}, stop() {} },
    snapshotLoader: async () => ({ schema_version: "console-snapshot/test" }),
  });
  context.after(() => new Promise((resolve, reject) => {
    if (!started.server.listening) return resolve();
    started.server.closeAllConnections();
    started.server.close((error) => error ? reject(error) : resolve());
  }));
  return started;
}

test("Agent Runtime API lists the reference skill and generic tool contracts", async (context) => {
  const { url } = await runningServer(context);
  const response = await fetch(`${url}/agent-runs`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.runs, []);
  assert.equal(body.driver_mode, "reference");
  assert.deepEqual(body.skills.map((skill) => skill.id), ["product-research"]);
  assert.ok(body.tools.some((tool) => tool.name === "browser.read"));
  assert.ok(body.tools.some((tool) => tool.name === "agent.invoke"));
  assert.ok(body.tools.every((tool) => ["low", "medium", "high"].includes(tool.risk_level)));
});

test("POST /agent-runs executes and exposes a persisted reference loop", async (context) => {
  const { url } = await runningServer(context);
  const response = await fetch(`${url}/agent-runs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      goal: "Busca computadora Dell en Kemik https://www.kemik.gt/",
      skill_id: "product-research",
      deterministic_test: true,
    }),
  });
  assert.equal(response.status, 201);
  const created = (await response.json()).run;
  assert.equal(created.status, "completed");
  assert.equal(created.observations.length, 4);
  assert.equal(created.result.external_request_performed, false);

  const storedResponse = await fetch(`${url}/agent-runs/${encodeURIComponent(created.id)}`);
  assert.equal(storedResponse.status, 200);
  const stored = (await storedResponse.json()).run;
  assert.equal(stored.id, created.id);
  assert.equal(stored.correlation_id, created.correlation_id);
  assert.deepEqual(stored.tool_calls.map((entry) => entry.tool), ["browser.open", "browser.navigate", "browser.type", "browser.read"]);
});

test("Agent Runtime API rejects invalid goals, unknown runs and unsafe methods", async (context) => {
  const { url } = await runningServer(context);
  const invalid = await fetch(`${url}/agent-runs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ goal: "" }),
  });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error.code, "invalid_agent_goal");
  assert.equal((await fetch(`${url}/agent-runs/missing`)).status, 404);
  assert.equal((await fetch(`${url}/agent-runs/missing/pause`, { method: "POST" })).status, 404);
  assert.equal((await fetch(`${url}/agent-runs/missing`, { method: "DELETE" })).status, 405);
});

test("Console exposes Agent Runs navigation, controls, provenance and same-origin API calls", async (context) => {
  const { url } = await runningServer(context);
  const [html, app, css] = await Promise.all([
    fetch(`${url}/`).then((response) => response.text()),
    fetch(`${url}/app.js`).then((response) => response.text()),
    fetch(`${url}/styles.css`).then((response) => response.text()),
  ]);
  assert.match(html, /href="#agent-runs"/);
  assert.match(html, />Agent Runs</);
  assert.match(app, /New Agent Task/);
  assert.match(app, /Run Agent/);
  assert.match(app, /Pause/);
  assert.match(app, /Resume/);
  assert.match(app, /Approve/);
  assert.match(app, /Reject/);
  assert.match(app, /ReferenceBrowserEnvironment/);
  assert.match(app, /PlaywrightBrowserEnvironment/);
  assert.match(app, /driver_mode/);
  assert.match(app, /Live isolated browser/);
  assert.match(app, /fetch\("\/agent-runs"/);
  assert.match(css, /\.agent-runtime-layout/);
  assert.doesNotMatch(`${html}\n${app}\n${css}`, /https?:\/\/[^"'`\s]+\.(?:js|css)/i);
});

test("package test command includes the Agent Runtime suite", async () => {
  const packageDocument = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
  assert.match(packageDocument.scripts.test, /tests\/agent-runtime\/\*\.test\.mjs/);
  assert.match(packageDocument.scripts.conformance, /run-conformance\.mjs/);
});
