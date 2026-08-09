import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { BrowserTaskRecorder } from "../../reference/automation/browser/browser-task-recorder.mjs";
import { BrowserTaskRunner } from "../../reference/automation/browser/browser-task-runner.mjs";

async function demoSite(context) {
  const server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(`<!doctype html><html><head><title>Learning Demo</title></head><body>
      <label>Name <input id="customer-name" /></label>
      <label>API key <input id="api-token" name="api_key" /></label>
      <button id="show-result" type="button">Show result</button>
      <output id="result">Waiting</output>
      <video id="cat-video" aria-label="Cat video"></video>
      <script>
        document.querySelector('#show-result').addEventListener('click', () => { document.querySelector('#result').textContent = 'Hello ' + document.querySelector('#customer-name').value; });
        const video = document.querySelector('#cat-video');
        Object.defineProperty(video, 'paused', { configurable: true, get: () => false });
        Object.defineProperty(video, 'ended', { configurable: true, get: () => false });
        let playAttempts = 0;
        video.play = async () => { playAttempts += 1; if (playAttempts === 1) throw new Error('media is still loading'); };
      </script>
    </body></html>`);
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const { port } = server.address();
  return `http://127.0.0.1:${port}`;
}

test("records a demonstrated browser task and replays it in a real isolated Chrome context", { timeout: 45_000 }, async (context) => {
  const startUrl = await demoSite(context);
  const recorder = new BrowserTaskRecorder({ headless: true, allowLocal: true });
  const session = await recorder.start({ startUrl });
  context.after(() => session.close());
  await session.page.locator("#customer-name").fill("Ricardo");
  await session.page.locator("#show-result").click();
  await session.page.waitForTimeout(250);

  const snapshot = await session.snapshot();
  assert.equal(snapshot.action_count, 2);
  assert.deepEqual(snapshot.actions.map((action) => action.type), ["fill", "click"]);
  const plan = await session.stop();
  assert.equal(plan.schema_version, "browser-plan/0.1");
  assert.equal(plan.actions[0].value, "Ricardo");

  const progress = [];
  const runner = new BrowserTaskRunner({ headless: true, allowLocal: true, reviewDurationMs: 1 });
  const output = await runner.run(plan, { onAction: async (event) => progress.push(event), visualReview: true });
  assert.match(output.excerpt, /Hello Ricardo/);
  assert.equal(output.actions_completed, 2);
  assert.equal(output.verification.passed, true);
  assert.equal(progress.filter((event) => event.event_type === "browser.action_completed").length, 2);
  assert.equal(progress.filter((event) => event.event_type === "browser.review_ready").length, 1);
  assert.match(output.content_sha256, /^[a-f0-9]{64}$/);
});

test("recorder replaces secret-like text fields with a secret requirement", { timeout: 30_000 }, async (context) => {
  const startUrl = await demoSite(context);
  const recorder = new BrowserTaskRecorder({ headless: true, allowLocal: true });
  const session = await recorder.start({ startUrl });
  context.after(() => session.close());
  await session.page.locator("#api-token").fill("private-token-value");
  await session.page.waitForTimeout(150);
  const plan = await session.stop();
  assert.equal(plan.actions[0].secret_required, true);
  assert.equal("value" in plan.actions[0], false);
  assert.doesNotMatch(JSON.stringify(plan), /private-token-value/);
});

test("browser runner plays and verifies public HTML media", { timeout: 30_000 }, async (context) => {
  const startUrl = await demoSite(context);
  const progress = [];
  const runner = new BrowserTaskRunner({ headless: true, allowLocal: true, reviewDurationMs: 0 });
  const output = await runner.run({
    schema_version: "browser-plan/0.1",
    start_url: startUrl,
    actions: [{ type: "play_media", selector: "#cat-video", label: "Play cat video", requires_confirmation: false }],
    expected: { final_url: startUrl, title: "Learning Demo", excerpt: "" },
  }, { onAction: async (event) => progress.push(event) });
  assert.equal(output.actions_completed, 1);
  assert.equal(output.actions[0].type, "play_media");
  assert.equal(progress.some((event) => event.event_type === "browser.action_completed"), true);
});
