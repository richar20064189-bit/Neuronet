import { createHash } from "node:crypto";
import { chromium } from "playwright";
import { AutomationError } from "../workflow-store.mjs";
import { assertReplayAllowed, validatePublicBrowserUrl, validateRecordedActions } from "./browser-policy.mjs";

export class BrowserTaskRunner {
  constructor({
    browserType = chromium,
    channel = "chrome",
    headless = false,
    allowLocal = false,
    resolver,
    actionTimeoutMs = 15_000,
    reviewDurationMs = 10_000,
  } = {}) {
    this.browserType = browserType;
    this.channel = channel;
    this.headless = headless;
    this.allowLocal = allowLocal;
    this.resolver = resolver;
    this.actionTimeoutMs = actionTimeoutMs;
    this.reviewDurationMs = reviewDurationMs;
  }

  async run(plan, { onAction = async () => {}, approvedActions = [], visualReview = false } = {}) {
    if (plan?.schema_version !== "browser-plan/0.1") throw new AutomationError("invalid_browser_plan", "Browser plan version is not supported");
    const startUrl = await validatePublicBrowserUrl(plan.start_url, { allowLocal: this.allowLocal, resolver: this.resolver });
    const actions = validateRecordedActions(plan.actions);
    const browser = await this.browserType.launch({
      channel: this.channel,
      headless: this.headless,
      slowMo: this.headless ? 0 : 180,
      args: ["--autoplay-policy=no-user-gesture-required"],
    });
    const context = await browser.newContext({ acceptDownloads: false });
    const page = await context.newPage();
    await protectNavigation(page, { allowLocal: this.allowLocal, resolver: this.resolver });
    page.setDefaultTimeout(this.actionTimeoutMs);
    const completed = [];
    try {
      await page.goto(startUrl.href, { waitUntil: "domcontentloaded", timeout: 30_000 });
      for (const [index, action] of actions.entries()) {
        assertReplayAllowed(action, { confirmationApproved: approvedActions.includes(index + 1) });
        await onAction({ event_type: "browser.action_started", action_index: index + 1, action_type: action.type, label: action.label });
        await executeAction(page, action);
        const record = { index: index + 1, type: action.type, label: action.label, status: "completed", url: page.url() };
        completed.push(record);
        await onAction({ event_type: "browser.action_completed", ...record });
      }
      const output = await page.evaluate(() => ({
        url: location.href,
        title: document.title,
        excerpt: String(document.body?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 2_000),
      }));
      await validatePublicBrowserUrl(output.url, { allowLocal: this.allowLocal, resolver: this.resolver });
      const verification = verifyOutcome(output, plan.expected);
      if (!verification.passed) {
        throw new AutomationError("browser_outcome_mismatch", `Browser task finished at an unexpected ${verification.failed.join(" and ")}`);
      }
      const result = {
        ...output,
        checked_at: new Date().toISOString(),
        actions_completed: completed.length,
        actions: completed,
        verification,
        content_sha256: createHash("sha256").update(output.excerpt).digest("hex"),
      };
      if (visualReview && this.reviewDurationMs > 0) {
        await onAction({
          event_type: "browser.review_ready",
          duration_ms: this.reviewDurationMs,
          url: output.url,
          title: output.title,
        });
        await page.waitForTimeout(this.reviewDurationMs);
      }
      return result;
    } catch (error) {
      if (error instanceof AutomationError) throw error;
      throw new AutomationError("browser_execution_failed", "Browser task could not complete a recorded action");
    } finally {
      await context.close().catch(() => {});
      await browser.close().catch(() => {});
    }
  }
}

function verifyOutcome(output, expected = {}) {
  const checks = [];
  if (expected.final_url) checks.push({ name: "URL", passed: normalizeUrl(output.url) === normalizeUrl(expected.final_url) });
  if (expected.title) checks.push({ name: "title", passed: output.title.trim() === expected.title.trim() });
  return {
    passed: checks.every((check) => check.passed),
    checks,
    failed: checks.filter((check) => !check.passed).map((check) => check.name),
  };
}

function normalizeUrl(value) {
  const url = new URL(value);
  url.hash = "";
  return url.href;
}

async function executeAction(page, action) {
  const locator = page.locator(action.selector).first();
  if (action.type === "click") await locator.click();
  else if (action.type === "fill") await locator.fill(action.value);
  else if (action.type === "select") await locator.selectOption(action.value);
  else if (action.type === "check") await locator.setChecked(action.checked);
  else if (action.type === "press") await locator.press(action.key);
  else if (action.type === "play_media") await playMedia(page, locator);
  else throw new AutomationError("unsupported_browser_action", `Browser action ${action.type} is not supported`);
  await page.waitForTimeout(100);
}

async function playMedia(page, locator) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await locator.evaluate(async (element) => {
        if (!(element instanceof HTMLMediaElement)) throw new Error("Target is not playable media");
        await element.play();
      });
      await page.waitForTimeout(750);
      const playing = await locator.evaluate((element) => element instanceof HTMLMediaElement && !element.paused && !element.ended);
      if (playing) return;
    } catch {
      // Dynamic media players may replace their video element while loading an ad or stream.
    }
    if (attempt < 3) await page.waitForTimeout(750);
  }
  throw new AutomationError("browser_media_not_playing", "The browser could not confirm that the video is playing");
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
