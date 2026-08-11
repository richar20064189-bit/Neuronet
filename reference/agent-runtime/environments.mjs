import { AgentRuntimeError } from "./runtime-error.mjs";

export class BrowserEnvironment {
  async open() { throw new AgentRuntimeError("browser_driver_unavailable", "BrowserEnvironment.open is not implemented"); }
  async navigate() { throw new AgentRuntimeError("browser_driver_unavailable", "BrowserEnvironment.navigate is not implemented"); }
  async read() { throw new AgentRuntimeError("browser_driver_unavailable", "BrowserEnvironment.read is not implemented"); }
  async click() { throw new AgentRuntimeError("browser_driver_unavailable", "BrowserEnvironment.click is not implemented"); }
  async type() { throw new AgentRuntimeError("browser_driver_unavailable", "BrowserEnvironment.type is not implemented"); }
}

export class ComputerEnvironment {
  async observe() { throw new AgentRuntimeError("computer_driver_unavailable", "ComputerEnvironment.observe is not implemented"); }
  async click() { throw new AgentRuntimeError("computer_driver_unavailable", "ComputerEnvironment.click is not implemented"); }
  async type() { throw new AgentRuntimeError("computer_driver_unavailable", "ComputerEnvironment.type is not implemented"); }
  async scroll() { throw new AgentRuntimeError("computer_driver_unavailable", "ComputerEnvironment.scroll is not implemented"); }
  async navigate() { throw new AgentRuntimeError("computer_driver_unavailable", "ComputerEnvironment.navigate is not implemented"); }
  async wait() { throw new AgentRuntimeError("computer_driver_unavailable", "ComputerEnvironment.wait is not implemented"); }
}

export class ReferenceBrowserEnvironment extends BrowserEnvironment {
  constructor({ clock = () => new Date().toISOString(), catalog = referenceCatalog } = {}) {
    super();
    this.clock = clock;
    this.catalog = structuredClone(catalog);
    this.session = null;
  }

  async open() {
    this.session = { opened_at: this.clock(), url: "about:blank", inputs: {} };
    return { driver: "reference", session: "browser-reference", url: this.session.url };
  }

  async navigate({ url }) {
    this.#requireSession();
    const parsed = publicHttps(url);
    this.session.url = parsed.href;
    return { driver: "reference", url: parsed.href, title: parsed.hostname };
  }

  async type({ selector, text }) {
    this.#requireSession();
    const field = nonEmpty(selector, "selector").slice(0, 200);
    this.session.inputs[field] = nonEmpty(text, "text").slice(0, 2_000);
    return { driver: "reference", selector: field, characters: this.session.inputs[field].length };
  }

  async read({ query = "" } = {}) {
    this.#requireSession();
    const normalized = String(query || Object.values(this.session.inputs).at(-1) || "").toLowerCase();
    const products = this.catalog.filter((product) => normalized.split(/\s+/).filter(Boolean).every((token) => `${product.name} ${product.supplier}`.toLowerCase().includes(token)));
    return {
      driver: "reference",
      url: this.session.url,
      title: "Reference product results",
      query: String(query || Object.values(this.session.inputs).at(-1) || ""),
      products,
      external_request_performed: false,
      summary: products.length ? `${products.length} reference product result(s) found` : "No matching reference products found",
    };
  }

  async click({ target }) {
    this.#requireSession();
    return { driver: "reference", target: nonEmpty(target, "target"), external_effect: false };
  }

  #requireSession() {
    if (!this.session) throw new AgentRuntimeError("browser_not_open", "Open the browser environment before using it");
  }
}

export class ReferenceComputerEnvironment extends ComputerEnvironment {
  constructor({ clock = () => new Date().toISOString() } = {}) {
    super();
    this.clock = clock;
    this.events = [];
  }

  async observe() {
    return { driver: "reference", observed_at: this.clock(), event_count: this.events.length, screenshot_reference: null };
  }

  async click({ x, y }) {
    const event = { type: "click", x: coordinate(x, "x"), y: coordinate(y, "y"), recorded_at: this.clock(), external_effect: false };
    this.events.push(event);
    return event;
  }

  async type({ text }) {
    const value = nonEmpty(text, "text").slice(0, 2_000);
    const event = { type: "type", characters: value.length, recorded_at: this.clock(), external_effect: false };
    this.events.push(event);
    return event;
  }

  async scroll({ x = 0, y }) {
    const event = { type: "scroll", x: Number(x) || 0, y: Number(y) || 0, recorded_at: this.clock(), external_effect: false };
    this.events.push(event);
    return event;
  }

  async navigate({ destination }) {
    const event = { type: "navigate", destination: nonEmpty(destination, "destination"), recorded_at: this.clock(), external_effect: false };
    this.events.push(event);
    return event;
  }

  async wait({ duration_ms: durationMs }) {
    const duration = Number(durationMs);
    if (!Number.isInteger(duration) || duration < 0 || duration > 10_000) throw new AgentRuntimeError("invalid_tool_input", "duration_ms must be between 0 and 10000");
    return { driver: "reference", waited_ms: duration, external_effect: false };
  }
}

const referenceCatalog = [{
  supplier: "Kemik",
  name: "Computadora Dell de referencia",
  price: null,
  availability: "reference_only",
  provenance: "MOCK",
}];

function publicHttps(value) {
  let url;
  try { url = new URL(value); } catch { throw new AgentRuntimeError("invalid_tool_input", "A valid public HTTPS URL is required"); }
  if (url.protocol !== "https:" || url.username || url.password || url.port || isPrivateHost(url.hostname)) throw new AgentRuntimeError("invalid_tool_input", "Browser navigation requires a public HTTPS destination without credentials or custom ports");
  return url;
}

function isPrivateHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (["localhost", "0.0.0.0", "::1"].includes(host) || host.endsWith(".local") || host.endsWith(".internal")) return true;
  const octets = host.split(".").map(Number);
  if (octets.length !== 4 || octets.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) return false;
  return octets[0] === 10
    || octets[0] === 127
    || (octets[0] === 169 && octets[1] === 254)
    || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
    || (octets[0] === 192 && octets[1] === 168);
}

function nonEmpty(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new AgentRuntimeError("invalid_tool_input", `${field} must be a non-empty string`);
  return value.trim();
}

function coordinate(value, field) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 16_384) throw new AgentRuntimeError("invalid_tool_input", `${field} must be a safe screen coordinate`);
  return number;
}
