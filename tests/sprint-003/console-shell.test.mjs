import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { startConsoleServer, startupMessage } from "../../reference/web-console/server.mjs";

const projectFile = (path) => new URL(`../../${path}`, import.meta.url);

async function runningServer(context) {
  const messages = [];
  const started = await startConsoleServer({
    port: 0,
    host: "127.0.0.1",
    logger: (message) => messages.push(message),
  });
  context.after(() => new Promise((resolve, reject) => {
    started.server.closeAllConnections();
    started.server.close((error) => error ? reject(error) : resolve());
  }));
  return { ...started, messages };
}

test("console server starts and serves index.html", async (context) => {
  const { url, port, messages } = await runningServer(context);
  assert.equal(startupMessage(), "NeuroNet Console running at http://localhost:3000");
  assert.deepEqual(messages, [`NeuroNet Console running at http://localhost:${port}`]);

  const response = await fetch(`${url}/`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^text\/html/);
  assert.match(await response.text(), /<title>Overview · NeuroNet Console<\/title>/);
});

test("console server responds with static JavaScript and CSS", async (context) => {
  const { url } = await runningServer(context);
  const [script, styles] = await Promise.all([fetch(`${url}/app.js`), fetch(`${url}/styles.css`)]);
  assert.equal(script.status, 200);
  assert.equal(styles.status, 200);
  assert.match(script.headers.get("content-type"), /^application\/javascript/);
  assert.match(styles.headers.get("content-type"), /^text\/css/);
  assert.match(await script.text(), /renderOverview/);
  assert.match(await styles.text(), /\.sidebar/);
});

test("navigation exposes every Sprint 003 shell route", async () => {
  const html = await readFile(projectFile("reference/web-console/index.html"), "utf8");
  const routes = ["overview", "agents", "tasks", "evidence", "inspector", "conformance", "settings"];
  for (const route of routes) assert.match(html, new RegExp(`href=["']#${route}["']`));
  for (const label of ["Overview", "Agents", "Tasks", "Evidence", "AIP Inspector", "Conformance", "Settings"]) assert.match(html, new RegExp(`>${label}<`));
  assert.match(html, /Coming soon/);
});

test("Overview declares required metrics and MOCK provenance", async () => {
  const script = await readFile(projectFile("reference/web-console/app.js"), "utf8");
  for (const value of ["AIP Core v0.1.0", "Registry", "Discovery", "Invocation", "Evidence", "Conformance", "Agents", "Tasks today", "Recent events"]) {
    assert.match(script, new RegExp(value.replace(".", "\\.")));
  }
  assert.match(script, />3<\/strong>/);
  assert.match(script, />0<\/strong>/);
  assert.match(script, /25<span>\/25<\/span>/);
  assert.match(script, /Every operational value on this shell is marked MOCK/);
});

test("browser shell has no external resources or network clients", async () => {
  const [html, styles, script, server] = await Promise.all([
    readFile(projectFile("reference/web-console/index.html"), "utf8"),
    readFile(projectFile("reference/web-console/styles.css"), "utf8"),
    readFile(projectFile("reference/web-console/app.js"), "utf8"),
    readFile(projectFile("reference/web-console/server.mjs"), "utf8"),
  ]);
  assert.doesNotMatch(html, /(?:src|href)=["'](?:https?:)?\/\//i);
  assert.doesNotMatch(styles, /@import|url\(\s*["']?(?:https?:)?\/\//i);
  assert.doesNotMatch(script, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/);
  assert.doesNotMatch(`${script}\n${server}`, /reference\/(?:aip|kernel)\//);
});

test("npm start preserves test and conformance workflows without new dependencies", async () => {
  const manifest = JSON.parse(await readFile(projectFile("package.json"), "utf8"));
  assert.equal(manifest.scripts.start, "node reference/web-console/server.mjs");
  assert.match(manifest.scripts.test, /tests\/sprint-001\/core-flow\.test\.mjs/);
  assert.match(manifest.scripts.test, /tests\/aip-core\/\*\.test\.mjs/);
  assert.match(manifest.scripts.test, /tests\/sprint-003\/\*\.test\.mjs/);
  assert.equal(manifest.scripts.conformance, "node conformance/runner/run-conformance.mjs");
  assert.deepEqual(manifest.dependencies, { ajv: "8.17.1" });
});
