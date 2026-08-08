import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const projectFile = (file) => new URL(`../../${file}`, import.meta.url);

test("Console navigation exposes the Workflow operations screen", async () => {
  const [html, script] = await Promise.all([
    readFile(projectFile("reference/web-console/index.html"), "utf8"),
    readFile(projectFile("reference/web-console/app.js"), "utf8"),
  ]);
  assert.match(html, /href="#workflows"/);
  assert.match(html, />Workflows</);
  assert.match(script, /function renderWorkflows\(/);
  assert.match(script, /Run Workflow/);
});

test("UI streams workflow events and renders timeline, history and event log", async () => {
  const [script, styles] = await Promise.all([
    readFile(projectFile("reference/web-console/app.js"), "utf8"),
    readFile(projectFile("reference/web-console/styles.css"), "utf8"),
  ]);
  assert.match(script, /["']\/workflows\/run["']/);
  assert.match(script, /response\.body\.getReader\(\)/);
  assert.match(script, /workflow-timeline/);
  assert.match(script, /EVENT LOG/);
  assert.match(script, /Workflow history/);
  assert.match(styles, /\.workflow-timeline/);
  assert.match(styles, /\.event-console/);
});

test("live dashboard uses local automation metrics with explicit provenance", async () => {
  const script = await readFile(projectFile("reference/web-console/app.js"), "utf8");
  for (const label of ["Running workflows", "Completed today", "Failed today", "Average duration", "Last execution"]) {
    assert.match(script, new RegExp(label));
  }
  assert.match(script, /kind: "DERIVED", source: "\/workflows\/history"/);
  assert.match(script, /setInterval\(\(\) => refreshAutomation\(\), 5000\)/);
});

test("Console calls remain same-origin with only approved runtime dependencies", async () => {
  const [html, script, manifest] = await Promise.all([
    readFile(projectFile("reference/web-console/index.html"), "utf8"),
    readFile(projectFile("reference/web-console/app.js"), "utf8"),
    readFile(projectFile("package.json"), "utf8").then(JSON.parse),
  ]);
  assert.doesNotMatch(`${html}\n${script}`, /(?:src|href|fetch\()\s*[=(]?\s*["']https?:\/\//i);
  assert.deepEqual(manifest.dependencies, { ajv: "8.17.1", playwright: "1.55.1" });
  assert.equal(manifest.scripts.start, "node reference/web-console/server.mjs");
});
