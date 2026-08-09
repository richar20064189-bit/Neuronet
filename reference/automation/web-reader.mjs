import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { chromium } from "playwright";
import { AutomationError } from "./workflow-store.mjs";

const MAX_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 3;

export class SafeWebReader {
  constructor({ fetchImpl = fetch, resolver = lookup, timeoutMs = 10_000, browserFallback = new BrowserPageReader({ resolver }) } = {}) {
    this.fetchImpl = fetchImpl;
    this.resolver = resolver;
    this.timeoutMs = timeoutMs;
    this.browserFallback = browserFallback;
  }

  async read({ url, match = "" }) {
    let current = await validatePublicHttpsUrl(url, this.resolver);
    let response;
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      response = await this.#fetch(current);
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      if (redirects === MAX_REDIRECTS) throw new AutomationError("too_many_redirects", "Website redirected too many times");
      const location = response.headers.get("location");
      if (!location) throw new AutomationError("invalid_redirect", "Website redirect did not include a location");
      current = await validatePublicHttpsUrl(new URL(location, current).href, this.resolver);
    }
    if (!response?.ok) throw new AutomationError("web_read_failed", `Website returned HTTP ${response?.status ?? "unknown"}`);
    const contentType = response.headers.get("content-type") ?? "";
    if (!/^(?:text\/html|text\/plain)(?:;|$)/i.test(contentType)) {
      throw new AutomationError("unsupported_content_type", "Website must return HTML or plain text");
    }
    const body = await limitedText(response, MAX_BYTES);
    const raw = body.text;
    if (requiresBrowserFallback(raw) && this.browserFallback) {
      return this.browserFallback.read({ url: current, match });
    }
    const title = contentType.toLowerCase().startsWith("text/html") ? extractTitle(raw) : new URL(current).hostname;
    const text = contentType.toLowerCase().startsWith("text/html") ? htmlToText(raw) : normalizeSpace(raw);
    const needle = String(match ?? "").trim();
    const occurrences = needle ? countOccurrences(text, needle) : null;
    return {
      url: current,
      title,
      checked_at: new Date().toISOString(),
      match: needle || null,
      match_found: needle ? occurrences > 0 : null,
      occurrences,
      excerpt: text.slice(0, 1200),
      content_sha256: createHash("sha256").update(raw).digest("hex"),
      bytes: body.bytes,
      truncated: body.truncated,
      extraction: "http",
    };
  }

  async #fetch(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    timer.unref?.();
    try {
      return await this.fetchImpl(url, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          accept: "text/html,text/plain;q=0.9",
          "user-agent": "NeuroNet-Reference/0.1",
        },
      });
    } catch (error) {
      const code = error?.name === "AbortError" ? "web_read_timeout" : "web_read_failed";
      throw new AutomationError(code, code === "web_read_timeout" ? "Website read timed out" : "Website could not be read");
    } finally {
      clearTimeout(timer);
    }
  }
}

export class BrowserPageReader {
  constructor({ browserType = chromium, channel = "chrome", resolver = lookup, timeoutMs = 30_000 } = {}) {
    this.browserType = browserType;
    this.channel = channel;
    this.resolver = resolver;
    this.timeoutMs = timeoutMs;
  }

  async read({ url, match = "" }) {
    const startUrl = await validatePublicHttpsUrl(url, this.resolver);
    const browser = await this.browserType.launch({ channel: this.channel, headless: true });
    const context = await browser.newContext({ acceptDownloads: false });
    const page = await context.newPage();
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        try { await validatePublicHttpsUrl(request.url(), this.resolver); } catch { return route.abort("blockedbyclient"); }
      }
      return route.continue();
    });
    try {
      await page.goto(startUrl, { waitUntil: "domcontentloaded", timeout: this.timeoutMs });
      await page.waitForTimeout(2_500);
      const outputUrl = await validatePublicHttpsUrl(page.url(), this.resolver);
      const [title, visibleText] = await Promise.all([
        page.title(),
        page.locator("body").innerText({ timeout: 10_000 }),
      ]);
      const text = normalizeSpace(visibleText).slice(0, MAX_BYTES);
      if (!text || /enter the characters you see|captcha|not a robot/i.test(text)) {
        throw new AutomationError("web_challenge_required", "Website requires a human challenge before its content can be read");
      }
      const needle = String(match ?? "").trim();
      const occurrences = needle ? countOccurrences(text, needle) : null;
      return {
        url: outputUrl,
        title: normalizeSpace(title).slice(0, 200),
        checked_at: new Date().toISOString(),
        match: needle || null,
        match_found: needle ? occurrences > 0 : null,
        occurrences,
        excerpt: text.slice(0, 1200),
        content_sha256: createHash("sha256").update(text).digest("hex"),
        bytes: Buffer.byteLength(text),
        truncated: Buffer.byteLength(normalizeSpace(visibleText)) > MAX_BYTES,
        extraction: "browser",
      };
    } catch (error) {
      if (error instanceof AutomationError) throw error;
      throw new AutomationError("web_browser_read_failed", "Website could not be read through the isolated browser");
    } finally {
      await context.close().catch(() => {});
      await browser.close().catch(() => {});
    }
  }
}

export async function validatePublicHttpsUrl(value, resolver = lookup) {
  const url = validateHttpsUrlSyntax(value);
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const addresses = isIP(hostname)
    ? [{ address: hostname }]
    : await resolver(hostname, { all: true, verbatim: true }).catch(() => {
      throw new AutomationError("web_dns_failed", "Website hostname could not be resolved");
    });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new AutomationError("blocked_web_destination", "Private or reserved website destinations are blocked");
  }
  url.hash = "";
  return url.href;
}

export function validateHttpsUrlSyntax(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new AutomationError("invalid_web_url", "Website URL is invalid");
  }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) {
    throw new AutomationError("invalid_web_url", "Website must use public HTTPS without credentials or a custom port");
  }
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
    throw new AutomationError("blocked_web_destination", "Local website destinations are blocked");
  }
  if (isIP(hostname) && isPrivateAddress(hostname)) {
    throw new AutomationError("blocked_web_destination", "Private or reserved website destinations are blocked");
  }
  url.hash = "";
  return url;
}

async function limitedText(response, limit) {
  if (!response.body) return { text: "", bytes: 0, truncated: false };
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const remaining = limit - size;
    if (value.byteLength > remaining) {
      if (remaining > 0) chunks.push(value.subarray(0, remaining));
      size = limit;
      truncated = true;
      await reader.cancel();
      break;
    }
    size += value.byteLength;
    chunks.push(value);
  }
  return {
    text: new TextDecoder().decode(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)))),
    bytes: size,
    truncated,
  };
}

function extractTitle(html) {
  const match = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  return normalizeSpace(decodeEntities(match?.[1] ?? "Untitled page")).slice(0, 200);
}

function requiresBrowserFallback(raw) {
  const text = String(raw ?? "");
  return text.length < 80 || /interstitialChallenge|validateCaptcha|captcha/i.test(text);
}

function htmlToText(html) {
  return normalizeSpace(decodeEntities(html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(?:script|style|noscript)\b[^>]*>[\s\S]*?<\/(?:script|style|noscript)>/gi, " ")
    .replace(/<[^>]+>/g, " ")));
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

function normalizeSpace(value) {
  return String(value).replace(/\s+/g, " ").trim();
}

function countOccurrences(text, needle) {
  const haystack = text.toLocaleLowerCase();
  const target = needle.toLocaleLowerCase();
  let count = 0;
  let offset = 0;
  while ((offset = haystack.indexOf(target, offset)) !== -1) {
    count += 1;
    offset += target.length;
  }
  return count;
}

function isPrivateAddress(address) {
  if (address.includes(":")) {
    const value = address.toLowerCase();
    return value === "::" || value === "::1" || value.startsWith("fc") || value.startsWith("fd") || /^fe[89ab]/.test(value) || value.startsWith("2001:db8:") || value.startsWith("::ffff:");
  }
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 0) || (a === 192 && b === 168) || (a === 198 && [18, 19, 51].includes(b)) || (a === 203 && b === 0);
}
