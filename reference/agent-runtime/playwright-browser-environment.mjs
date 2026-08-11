import { chromium } from "playwright";
import { validatePublicBrowserUrl } from "../automation/browser/browser-policy.mjs";
import { BrowserEnvironment } from "./environments.mjs";
import { AgentRuntimeError } from "./runtime-error.mjs";

const blockedClickPattern = /\b(add(?:\s+to)?\s+cart|buy|checkout|purchase|pay|place\s+order|submit\s+order|sign\s*in|log\s*in|delete|send)\b/i;
const sensitiveFieldPattern = /\b(password|passcode|token|authorization|credential|secret|api[_ -]?key|card\s*number|cvv|cvc)\b/i;

export class PlaywrightBrowserEnvironment extends BrowserEnvironment {
  #sessions = new Map();

  constructor({
    browserType = chromium,
    channel = "chrome",
    headless = false,
    allowLocal = false,
    resolver,
    actionTimeoutMs = 15_000,
    navigationTimeoutMs = 30_000,
    reviewDurationMs = 5_000,
  } = {}) {
    super();
    this.browserType = browserType;
    this.channel = channel;
    this.headless = headless;
    this.allowLocal = allowLocal;
    this.resolver = resolver;
    this.actionTimeoutMs = actionTimeoutMs;
    this.navigationTimeoutMs = navigationTimeoutMs;
    this.reviewDurationMs = reviewDurationMs;
  }

  get activeSessions() {
    return this.#sessions.size;
  }

  async open(_input = {}, runtimeContext = {}) {
    const runId = runIdentifier(runtimeContext);
    await this.close(runId);
    let browser;
    try {
      browser = await this.#launch();
      const context = await browser.newContext({ acceptDownloads: false });
      await protectNavigation(context, { allowLocal: this.allowLocal, resolver: this.resolver });
      const page = await context.newPage();
      page.setDefaultTimeout(this.actionTimeoutMs);
      page.on("dialog", (dialog) => void dialog.dismiss().catch(() => {}));
      this.#sessions.set(runId, { browser, context, page });
      return {
        driver: "playwright",
        provenance: "REAL",
        session: `browser:${runId}`,
        url: page.url(),
        visible: !this.headless,
        external_request_performed: false,
      };
    } catch (error) {
      await browser?.close().catch(() => {});
      throw browserError(error, "browser_open_failed", "The isolated browser could not be opened");
    }
  }

  async navigate({ url }, runtimeContext = {}) {
    const runId = runIdentifier(runtimeContext);
    const session = this.#requireSession(runId);
    try {
      const destination = await validatePublicBrowserUrl(url, { allowLocal: this.allowLocal, resolver: this.resolver });
      await session.page.goto(destination.href, { waitUntil: "domcontentloaded", timeout: this.navigationTimeoutMs });
      return {
        driver: "playwright",
        provenance: "REAL",
        url: session.page.url(),
        title: await session.page.title(),
        external_request_performed: true,
      };
    } catch (error) {
      await this.close(runId);
      throw browserError(error, "browser_navigation_failed", "The public browser destination could not be opened");
    }
  }

  async type({ selector, text }, runtimeContext = {}) {
    const runId = runIdentifier(runtimeContext);
    const session = this.#requireSession(runId);
    const target = nonEmpty(selector, "selector");
    const value = nonEmpty(text, "text").slice(0, 2_000);
    try {
      const locator = await findEditable(session.page, target);
      if (locator) {
        const fieldIdentity = await locator.evaluate((element) => [
          element.getAttribute("type"),
          element.getAttribute("name"),
          element.getAttribute("id"),
          element.getAttribute("autocomplete"),
          element.getAttribute("placeholder"),
          element.getAttribute("aria-label"),
        ].filter(Boolean).join(" "));
        if (sensitiveFieldPattern.test(fieldIdentity)) throw new AgentRuntimeError("browser_action_blocked", "Credential and payment fields cannot be filled by this driver");
        await locator.fill(value);
        if (target === "searchbox") {
          const previousUrl = session.page.url();
          const navigation = session.page.waitForURL((current) => current.href !== previousUrl, { timeout: this.navigationTimeoutMs }).catch(() => {});
          await locator.press("Enter");
          await navigation;
          await session.page.waitForLoadState("domcontentloaded", { timeout: this.navigationTimeoutMs }).catch(() => {});
        }
      } else if (target === "searchbox") {
        const searchUrl = new URL("/search", session.page.url());
        searchUrl.searchParams.set("query", value);
        const destination = await validatePublicBrowserUrl(searchUrl.href, { allowLocal: this.allowLocal, resolver: this.resolver });
        await session.page.goto(destination.href, { waitUntil: "domcontentloaded", timeout: this.navigationTimeoutMs });
      } else {
        throw new AgentRuntimeError("browser_target_not_found", "The requested editable browser target was not found");
      }
      return {
        driver: "playwright",
        provenance: "REAL",
        selector: target,
        characters: value.length,
        url: session.page.url(),
        external_request_performed: true,
      };
    } catch (error) {
      await this.close(runId);
      throw browserError(error, "browser_type_failed", "The browser could not enter the approved non-secret text");
    }
  }

  async read({ query = "", mode = "" } = {}, runtimeContext = {}) {
    const runId = runIdentifier(runtimeContext);
    const session = this.#requireSession(runId);
    try {
      await session.page.waitForLoadState("domcontentloaded", { timeout: this.navigationTimeoutMs }).catch(() => {});
      await session.page.waitForTimeout(1_500);
      let observation;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          observation = await session.page.evaluate(({ requestedQuery, requestedMode }) => {
            const normalize = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
            const pricePattern = /(?:Q|US\$|\$)\s?\d[\d,.]*/i;
            const candidates = [...document.querySelectorAll([
              "[itemtype*='Product']",
              "[data-testid*='product']",
              "article",
              "li[class*='product']",
              "div[class*='product-card']",
              "div[class*='product_item']",
              ".product",
              "a[href]",
            ].join(","))];
            const products = [];
            const seen = new Set();
            for (const candidate of candidates) {
              const text = normalize(candidate.innerText).slice(0, 700);
              if (text.length < 12) continue;
              if (candidate.tagName === "A" && !/(?:product title:|(?:Q|US\$|\$)\s?\d)/i.test(text)) continue;
              const link = candidate.matches("a[href]") ? candidate : candidate.querySelector("a[href]");
              const labelledName = text.match(/Product title:\s*(.*?)(?:Rating:|Review count:|(?:Q|US\$|\$)\s?\d|Entrega|Env[ií]o|Comprar|$)/i)?.[1];
              const name = normalize(labelledName || candidate.querySelector("h1,h2,h3,h4,[class*='title'],[class*='name']")?.textContent || link?.textContent || text).slice(0, 240);
              if (!name || seen.has(name.toLowerCase())) continue;
              seen.add(name.toLowerCase());
              products.push({
                name,
                price: text.match(pricePattern)?.[0] ?? null,
                url: link?.href ?? null,
                excerpt: text,
                provenance: "REAL",
              });
              if (products.length === 10) break;
            }
            return {
              url: location.href,
              title: document.title,
              query: requestedQuery,
              mode: requestedMode,
              excerpt: normalize(document.body?.innerText).slice(0, 4_000),
              products,
            };
          }, { requestedQuery: String(query), requestedMode: String(mode) });
          break;
        } catch (error) {
          if (attempt === 3 || !/execution context|navigation|target closed/i.test(String(error?.message ?? error))) throw error;
          await session.page.waitForLoadState("domcontentloaded", { timeout: this.navigationTimeoutMs }).catch(() => {});
          await session.page.waitForTimeout(500);
        }
      }
      await validatePublicBrowserUrl(observation.url, { allowLocal: this.allowLocal, resolver: this.resolver });
      if (!this.headless && this.reviewDurationMs > 0) await session.page.waitForTimeout(this.reviewDurationMs);
      return {
        driver: "playwright",
        provenance: "REAL",
        ...observation,
        external_request_performed: true,
        summary: observation.products.length
          ? `${observation.products.length} live product candidate(s) found`
          : `Live page inspected: ${observation.title || observation.url}`,
      };
    } catch (error) {
      throw browserError(error, "browser_read_failed", "The browser observation could not be read safely");
    } finally {
      await this.close(runId);
    }
  }

  async click({ target }, runtimeContext = {}) {
    const runId = runIdentifier(runtimeContext);
    const session = this.#requireSession(runId);
    const selector = nonEmpty(target, "target");
    try {
      const locator = session.page.locator(selector).first();
      const targetIdentity = await locator.evaluate((element) => [
        element.textContent,
        element.getAttribute("aria-label"),
        element.getAttribute("title"),
        element.getAttribute("name"),
        element.getAttribute("id"),
      ].filter(Boolean).join(" "));
      if (blockedClickPattern.test(`${selector} ${targetIdentity}`)) {
        throw new AgentRuntimeError("browser_action_blocked", "Purchases, payments, sign-in, messages and irreversible browser actions are blocked");
      }
      await locator.click();
      return { driver: "playwright", provenance: "REAL", target: selector, url: session.page.url(), external_effect: true };
    } catch (error) {
      throw browserError(error, "browser_click_failed", "The approved browser target could not be clicked");
    }
  }

  async close(runId) {
    const session = this.#sessions.get(runId);
    if (!session) return;
    this.#sessions.delete(runId);
    await session.context.close().catch(() => {});
    await session.browser.close().catch(() => {});
  }

  async closeAll() {
    await Promise.all([...this.#sessions.keys()].map((runId) => this.close(runId)));
  }

  async #launch() {
    const options = {
      headless: this.headless,
      slowMo: this.headless ? 0 : 140,
      args: ["--autoplay-policy=no-user-gesture-required"],
      ...(this.channel ? { channel: this.channel } : {}),
    };
    try {
      return await this.browserType.launch(options);
    } catch (error) {
      if (!this.channel) throw error;
      return this.browserType.launch({ ...options, channel: undefined });
    }
  }

  #requireSession(runId) {
    const session = this.#sessions.get(runId);
    if (!session) throw new AgentRuntimeError("browser_not_open", "Open the isolated browser before using it");
    return session;
  }
}

async function protectNavigation(context, options) {
  await context.route("**/*", async (route) => {
    const request = route.request();
    if (request.isNavigationRequest() && request.frame() === request.frame().page()?.mainFrame()) {
      try { await validatePublicBrowserUrl(request.url(), options); } catch { return route.abort("blockedbyclient"); }
    }
    return route.continue();
  });
}

async function findEditable(page, selector) {
  const candidates = selector === "searchbox"
    ? [
      page.getByRole("searchbox").first(),
      page.locator("input[type='search']").first(),
      page.locator("input[name*='search' i]").first(),
      page.locator("input[name*='query' i]").first(),
      page.locator("input[placeholder*='buscar' i]").first(),
      page.locator("input[placeholder*='search' i]").first(),
    ]
    : [page.locator(selector).first()];
  for (const locator of candidates) {
    if (await locator.count().catch(() => 0) && await locator.isVisible().catch(() => false)) return locator;
  }
  return null;
}

function runIdentifier(context) {
  if (typeof context?.run_id !== "string" || !context.run_id.trim()) throw new AgentRuntimeError("invalid_tool_context", "Browser tools require an AgentRun identifier");
  return context.run_id.trim();
}

function nonEmpty(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new AgentRuntimeError("invalid_tool_input", `${field} must be a non-empty string`);
  return value.trim();
}

function browserError(error, code, summary) {
  if (error instanceof AgentRuntimeError) return error;
  if (typeof error?.code === "string" && /^[a-z][a-z0-9_]+$/.test(error.code)) return new AgentRuntimeError(error.code, error.message);
  return new AgentRuntimeError(code, summary, {
    cause: typeof error?.message === "string" ? error.message.slice(0, 500) : "Browser operation failed",
  });
}
