import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { sanitize } from "../../aip/sanitize.mjs";
import { AutomationError } from "../workflow-store.mjs";
import { validatePublicBrowserUrl, validateRecordedActions } from "./browser-policy.mjs";

export class BrowserTaskRecorder {
  constructor({ browserType = chromium, channel = "chrome", headless = false, allowLocal = false, resolver, idFactory = randomUUID, clock = () => new Date().toISOString() } = {}) {
    this.browserType = browserType;
    this.channel = channel;
    this.headless = headless;
    this.allowLocal = allowLocal;
    this.resolver = resolver;
    this.idFactory = idFactory;
    this.clock = clock;
  }

  async start({ startUrl }) {
    const url = await validatePublicBrowserUrl(startUrl, { allowLocal: this.allowLocal, resolver: this.resolver });
    let browser;
    try {
      browser = await this.browserType.launch({ channel: this.channel, headless: this.headless, slowMo: this.headless ? 0 : 120 });
      const context = await browser.newContext({ acceptDownloads: false });
      const actions = [];
      await context.exposeBinding("__neuronetRecordAction", (_source, rawAction) => {
        const action = sanitize(rawAction);
        if (!action?.type || !action.selector) return;
        const previous = actions.at(-1);
        if (action.type === "fill" && previous?.type === "fill" && previous.selector === action.selector) actions[actions.length - 1] = action;
        else actions.push(action);
      });
      await context.addInitScript(recorderBootstrap);
      const page = await context.newPage();
      await protectNavigation(page, { allowLocal: this.allowLocal, resolver: this.resolver });
      await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 30_000 });
      return new BrowserRecordingSession({ id: this.idFactory(), browser, context, page, actions, startUrl: url.href, clock: this.clock });
    } catch (error) {
      await browser?.close().catch(() => {});
      if (error instanceof AutomationError) throw error;
      throw new AutomationError("browser_launch_failed", "Chrome could not open the teaching page");
    }
  }
}

export class BrowserRecordingSession {
  constructor({ id, browser, context, page, actions, startUrl, clock }) {
    this.id = id;
    this.browser = browser;
    this.context = context;
    this.page = page;
    this.actions = actions;
    this.startUrl = startUrl;
    this.clock = clock;
    this.startedAt = clock();
    this.closed = false;
  }

  async snapshot() {
    return {
      session_id: this.id,
      status: this.closed ? "closed" : "recording",
      started_at: this.startedAt,
      start_url: this.startUrl,
      current_url: this.page.isClosed() ? null : this.page.url(),
      action_count: this.actions.length,
      actions: structuredClone(this.actions),
    };
  }

  async stop() {
    if (this.closed) throw new AutomationError("learning_session_closed", "The learning session is already closed");
    if (this.page.isClosed()) {
      await this.close();
      throw new AutomationError("learning_browser_closed", "The teaching browser was closed before the recording finished");
    }
    try {
      await this.page.waitForTimeout(150);
      const final = await this.page.evaluate(() => ({
        url: location.href,
        title: document.title,
        excerpt: String(document.body?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 1_000),
      }));
      return {
        schema_version: "browser-plan/0.1",
        start_url: this.startUrl,
        actions: validateRecordedActions(this.actions),
        expected: { final_url: final.url, title: final.title, excerpt: final.excerpt },
      };
    } finally {
      await this.close();
    }
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    await this.context.close().catch(() => {});
    await this.browser.close().catch(() => {});
  }
}

async function protectNavigation(page, options) {
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      try { await validatePublicBrowserUrl(request.url(), options); } catch { return route.abort("blockedbyclient"); }
    }
    return route.continue();
  });
}

function recorderBootstrap() {
  if (window.__neuronetRecorderInstalled) return;
  window.__neuronetRecorderInstalled = true;
  const riskPattern = /\b(delete|remove|buy|purchase|pay|send|submit|publish|confirm|eliminar|borrar|comprar|pagar|enviar|publicar|confirmar)\b/i;
  const secretPattern = /\b(password|passcode|token|access[_ -]?token|authorization|credential|secret|api[_ -]?key|system[_ -]?prompt|contrase(?:n|ñ)a)\b/i;
  const selectorFor = (element) => {
    if (!(element instanceof Element)) return "";
    if (element.id) return `#${CSS.escape(element.id)}`;
    for (const attribute of ["data-testid", "data-test", "name", "aria-label"]) {
      const value = element.getAttribute(attribute);
      if (value) return `${element.tagName.toLowerCase()}[${attribute}="${CSS.escape(value)}"]`;
    }
    const parts = [];
    let current = element;
    while (current && current !== document.documentElement && parts.length < 6) {
      const tag = current.tagName.toLowerCase();
      const siblings = current.parentElement ? [...current.parentElement.children].filter((candidate) => candidate.tagName === current.tagName) : [];
      parts.unshift(`${tag}${siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(current) + 1})` : ""}`);
      current = current.parentElement;
    }
    return parts.join(" > ");
  };
  const labelFor = (element) => String(element.getAttribute("aria-label") || element.innerText || element.getAttribute("placeholder") || element.getAttribute("name") || element.id || element.tagName).replace(/\s+/g, " ").trim().slice(0, 160);
  const record = (action) => { void window.__neuronetRecordAction(action); };
  let ignoreClickUntil = 0;

  document.addEventListener("click", (event) => {
    if (performance.now() < ignoreClickUntil) return;
    const target = event.target instanceof Element ? event.target.closest("button, a, input, [role='button'], [role='checkbox']") : null;
    if (!target) return;
    const selector = selectorFor(target);
    const label = labelFor(target);
    if (target instanceof HTMLInputElement && ["checkbox", "radio"].includes(target.type)) {
      record({ type: "check", selector, checked: target.checked, label, requires_confirmation: false });
      return;
    }
    if (target instanceof HTMLInputElement && !["button", "submit", "reset", "image"].includes(target.type)) return;
    record({ type: "click", selector, label, requires_confirmation: riskPattern.test(label) || target.getAttribute("type") === "submit" });
  }, true);

  document.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    if (["checkbox", "radio", "file", "submit", "button"].includes(target.type)) return;
    const descriptor = [target.type, target.id, target.getAttribute("name"), target.getAttribute("placeholder"), target.getAttribute("aria-label"), target.getAttribute("autocomplete")].filter(Boolean).join(" ");
    const secret = target instanceof HTMLInputElement && (target.type === "password" || secretPattern.test(descriptor));
    record({ type: "fill", selector: selectorFor(target), value: secret ? undefined : target.value, secret_required: secret, label: labelFor(target), requires_confirmation: false });
  }, true);

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      record({ type: "select", selector: selectorFor(target), value: target.value, label: labelFor(target), requires_confirmation: false });
    }
  }, true);

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
    ignoreClickUntil = performance.now() + 500;
    record({ type: "press", selector: selectorFor(target), key: "Enter", label: `Enter on ${labelFor(target)}`, requires_confirmation: true });
  }, true);
}
