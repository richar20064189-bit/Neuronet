import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadLocalConsoleSnapshot } from "../../reference/web-console/src/application/local-console-snapshot.mjs";
import { startConsoleServer } from "../../reference/web-console/server.mjs";

const projectFile = (file) => new URL(`../../${file}`, import.meta.url);

async function runningServer(context, options = {}) {
  const started = await startConsoleServer({
    port: 0,
    host: "127.0.0.1",
    logger: () => {},
    ...options,
  });
  context.after(() => new Promise((resolve, reject) => {
    started.server.closeAllConnections();
    started.server.close((error) => error ? reject(error) : resolve());
  }));
  return started;
}

test("local snapshot reads canonical agents, persisted records and the report", async () => {
  const snapshot = await loadLocalConsoleSnapshot({ clock: () => "2026-08-07T00:00:00.000Z" });

  assert.equal(snapshot.schema_version, "console-snapshot/0.1");
  assert.equal(snapshot.generated_at, "2026-08-07T00:00:00.000Z");
  assert.equal(snapshot.release.software_version, "0.1.0");
  assert.equal(snapshot.release.aip_version, "aip/0.1");
  assert.equal(snapshot.release.provenance.kind, "REAL");
  assert.deepEqual(snapshot.agents.map((agent) => agent.agent_id), ["agent-a", "agent-b"]);
  assert.equal(snapshot.tasks.length, 2);
  assert.equal(snapshot.evidence.length, 17);
  assert.equal(snapshot.messages.length, 12);
  assert.equal(snapshot.conformance.status, "passed");
  assert.equal(snapshot.conformance.total, 25);
  assert.equal(snapshot.conformance.passed, 25);
  assert.equal(snapshot.conformance.failed, 0);
  assert.equal(snapshot.conformance.provenance.source, "conformance/reports/latest.json");
});

test("computed metrics are DERIVED while source records remain REAL", async () => {
  const snapshot = await loadLocalConsoleSnapshot();

  for (const metric of Object.values(snapshot.metrics)) assert.equal(metric.provenance.kind, "DERIVED");
  for (const agent of snapshot.agents) assert.equal(agent.provenance.kind, "REAL");
  for (const task of snapshot.tasks) assert.equal(task.provenance.kind, "REAL");
  for (const event of snapshot.evidence) assert.equal(event.provenance.kind, "REAL");
  for (const message of snapshot.messages) assert.equal(message.provenance.kind, "REAL");
  assert.equal(snapshot.metrics.agents.value, snapshot.agents.length);
  assert.equal(snapshot.metrics.tasks.value, snapshot.tasks.length);
  assert.equal(snapshot.metrics.evidence.value, snapshot.evidence.length);
  assert.equal(snapshot.metrics.conformance.value, "25/25");
});

test("historical messages are exposed honestly as real legacy records", async () => {
  const snapshot = await loadLocalConsoleSnapshot();

  assert.ok(snapshot.messages.length > 0);
  for (const message of snapshot.messages) {
    assert.equal(message.format, "legacy-local-record");
    assert.match(message.provenance.explanation, /not presented as RFC 0009 conformant/);
    assert.equal(message.raw.id, message.message_id);
  }
});

test("snapshot recursively excludes sensitive keys from local records", async () => {
  const snapshot = await loadLocalConsoleSnapshot({
    agents: [],
    files: {
      manifest: projectFile("package.json"),
      conformance: projectFile("conformance/reports/latest.json"),
      localStore: projectFile("tests/sprint-004/fixtures/sensitive-store.json"),
    },
  });
  const serialized = JSON.stringify(snapshot);
  for (const key of ["stack", "token", "access_token", "authorization", "credential", "password", "secret", "api_key", "prompt", "system_prompt"]) {
    assert.doesNotMatch(serialized, new RegExp(`"${key}"\\s*:`, "i"));
  }
  assert.equal(snapshot.tasks[0].goal, "Safe task");
  assert.equal(snapshot.messages[0].raw.payload.visible, "kept");
});

test("read-only snapshot API returns live local data", async (context) => {
  let reads = 0;
  const expected = { schema_version: "console-snapshot/test", agents: [{ agent_id: "agent-test" }] };
  const { url } = await runningServer(context, {
    snapshotLoader: async () => {
      reads += 1;
      return expected;
    },
  });

  const response = await fetch(`${url}/api/console/snapshot`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^application\/json/);
  assert.deepEqual(await response.json(), expected);
  assert.equal(reads, 1);

  const rejected = await fetch(`${url}/api/console/snapshot`, { method: "POST" });
  assert.equal(rejected.status, 405);
  assert.equal(reads, 1);
});

test("serving Console data does not modify or regenerate conformance", async (context) => {
  const reportUrl = projectFile("conformance/reports/latest.json");
  const before = await readFile(reportUrl, "utf8");
  const { url } = await runningServer(context);
  const response = await fetch(`${url}/api/console/snapshot`);
  assert.equal(response.status, 200);
  const after = await readFile(reportUrl, "utf8");
  assert.equal(after, before);

  const server = await readFile(projectFile("reference/web-console/server.mjs"), "utf8");
  const loader = await readFile(projectFile("reference/web-console/src/application/local-console-snapshot.mjs"), "utf8");
  assert.doesNotMatch(`${server}\n${loader}`, /runConformance|writeReport|conformance\/runner/);
});

test("all live pages render source data and the browser only calls the local API", async () => {
  const [script, html] = await Promise.all([
    readFile(projectFile("reference/web-console/app.js"), "utf8"),
    readFile(projectFile("reference/web-console/index.html"), "utf8"),
  ]);

  for (const renderer of ["renderOverview", "renderAgents", "renderTasks", "renderEvidence", "renderInspector", "renderConformance"]) {
    assert.match(script, new RegExp(`function ${renderer}\\(`));
  }
  assert.match(script, /fetch\("\/api\/console\/snapshot"/);
  assert.doesNotMatch(script, /fetch\(["']https?:\/\//i);
  assert.doesNotMatch(html, /(?:src|href)=["'](?:https?:)?\/\//i);
  assert.match(script, /LEGACY RECORD/);
  assert.match(script, /does not run AJV/);
});
