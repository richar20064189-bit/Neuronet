import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { AgentRuntime } from "../../reference/agent-runtime/agent-runtime.mjs";
import { PlaywrightBrowserEnvironment } from "../../reference/agent-runtime/playwright-browser-environment.mjs";
import { createReferenceToolRegistry } from "../../reference/agent-runtime/reference-tools.mjs";

async function productSite(context) {
  const server = createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    if (url.pathname === "/search") {
      response.end(`<!doctype html><html><head><title>Live product results</title></head><body>
        <main><h1>Results for ${escapeMarkup(url.searchParams.get("query") ?? "")}</h1>
          <article class="product-card"><h2>Dell Latitude 5550</h2><p>Available now · Q8,999.00</p><a href="/products/dell-latitude">View product</a></article>
        </main></body></html>`);
      return;
    }
    response.end(`<!doctype html><html><head><title>Supplier search</title></head><body>
      <form action="/search"><label>Search <input role="searchbox" name="query"></label><button>Search</button></form>
      <button id="primary-action" type="button">Add to cart</button>
      <label>Account <input id="account-field" type="password"></label>
    </body></html>`);
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  context.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/`;
}

test("Agent Runtime executes product research through a real isolated browser session", { timeout: 45_000 }, async (context) => {
  const url = await productSite(context);
  const browser = new PlaywrightBrowserEnvironment({ headless: true, allowLocal: true, reviewDurationMs: 0 });
  context.after(() => browser.closeAll());
  const decisions = [
    { type: "tool_call", tool: "browser.open", input: {}, summary: "Open a browser" },
    { type: "tool_call", tool: "browser.navigate", input: { url }, summary: "Open the supplier" },
    { type: "tool_call", tool: "browser.type", input: { selector: "searchbox", text: "computadora Dell" }, summary: "Search" },
    { type: "tool_call", tool: "browser.read", input: { query: "computadora Dell", mode: "product_results" }, summary: "Read results" },
  ];
  const planner = {
    async next({ run }) {
      return run.observations.length < decisions.length
        ? decisions[run.observations.length]
        : { type: "complete", summary: "Live research completed", result: run.observations.at(-1).output };
    },
  };
  const runtime = new AgentRuntime({ planner, tools: createReferenceToolRegistry({ browser }), driverMode: "live" });
  const run = await runtime.start({ goal: "Find a Dell computer", deterministic_test: true });

  assert.equal(run.status, "completed");
  assert.equal(run.driver_mode, "live");
  assert.equal(run.observations.length, 4);
  assert.equal(run.result.driver, "playwright");
  assert.equal(run.result.provenance, "REAL");
  assert.equal(run.result.external_request_performed, true);
  assert.match(run.result.url, /\/search\?query=computadora\+Dell$/);
  assert.equal(run.result.products[0].name, "Dell Latitude 5550");
  assert.equal(run.result.products[0].price, "Q8,999.00");
  assert.equal(browser.activeSessions, 0);
});

test("live browser driver blocks transaction-like click targets", { timeout: 30_000 }, async (context) => {
  const url = await productSite(context);
  const browser = new PlaywrightBrowserEnvironment({ headless: true, allowLocal: true, reviewDurationMs: 0 });
  context.after(() => browser.closeAll());
  const runtimeContext = { run_id: "blocked-purchase" };
  await browser.open({}, runtimeContext);
  await browser.navigate({ url }, runtimeContext);
  await assert.rejects(() => browser.click({ target: "#primary-action" }, runtimeContext), { code: "browser_action_blocked" });
  await assert.rejects(() => browser.type({ selector: "#account-field", text: "not-a-real-value" }, runtimeContext), { code: "browser_action_blocked" });
  await browser.close("blocked-purchase");
  assert.equal(browser.activeSessions, 0);
});

function escapeMarkup(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);
}
