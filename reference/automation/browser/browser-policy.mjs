import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
import { AutomationError } from "../automation-error.mjs";

export const BROWSER_ACTION_TYPES = new Set(["click", "fill", "select", "check", "press", "play_media"]);

export function validateBrowserUrl(value, { allowLocal = false } = {}) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new AutomationError("invalid_browser_url", "Browser task URL must be valid");
  }
  if (url.username || url.password) {
    throw new AutomationError("blocked_browser_destination", "Credentials are not allowed in browser task URLs");
  }
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const local = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  if (allowLocal && local && url.protocol === "http:") return url;
  if (url.protocol !== "https:" || (url.port && url.port !== "443")) {
    throw new AutomationError("invalid_browser_url", "Browser tasks must use public HTTPS without a custom port");
  }
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || (isIP(hostname) && isPrivateAddress(hostname))) {
    throw new AutomationError("blocked_browser_destination", "Private or reserved browser destinations are blocked");
  }
  url.hash = "";
  return url;
}

export async function validatePublicBrowserUrl(value, { allowLocal = false, resolver = lookup } = {}) {
  const url = validateBrowserUrl(value, { allowLocal });
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const local = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  if (allowLocal && local) return url;
  const addresses = isIP(hostname)
    ? [{ address: hostname }]
    : await resolver(hostname, { all: true, verbatim: true }).catch(() => {
      throw new AutomationError("browser_dns_failed", "Browser destination could not be resolved");
    });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new AutomationError("blocked_browser_destination", "Private or reserved browser destinations are blocked");
  }
  return url;
}

export function validateRecordedActions(actions) {
  if (!Array.isArray(actions) || actions.length === 0) {
    throw new AutomationError("invalid_browser_plan", "A learned browser task must contain at least one action");
  }
  if (actions.length > 100) throw new AutomationError("invalid_browser_plan", "A browser task cannot exceed 100 actions");
  return actions.map((action, index) => validateRecordedAction(action, index));
}

export function validateRecordedAction(value, index = 0) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !BROWSER_ACTION_TYPES.has(value.type)) {
    throw new AutomationError("invalid_browser_plan", `Browser action ${index + 1} is not supported`);
  }
  const selector = nonEmpty(value.selector, `browser.actions[${index}].selector`).slice(0, 500);
  const action = {
    type: value.type,
    selector,
    label: String(value.label ?? "").trim().slice(0, 160),
    requires_confirmation: Boolean(value.requires_confirmation),
  };
  if (value.type === "fill") {
    action.secret_required = Boolean(value.secret_required);
    if (!action.secret_required) action.value = String(value.value ?? "").slice(0, 2_000);
  } else if (value.type === "select") {
    action.value = String(value.value ?? "").slice(0, 500);
  } else if (value.type === "check") {
    action.checked = Boolean(value.checked);
  } else if (value.type === "press") {
    action.key = nonEmpty(value.key, `browser.actions[${index}].key`).slice(0, 80);
  }
  return action;
}

export function assertReplayAllowed(action, { confirmationApproved = false } = {}) {
  if (action.secret_required) {
    throw new AutomationError("secret_input_required", "A password or secret must be supplied by an approved secret provider");
  }
  if (action.requires_confirmation && !confirmationApproved) {
    throw new AutomationError("human_confirmation_required", `Action “${action.label || action.type}” requires human confirmation`);
  }
}

function nonEmpty(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new AutomationError("invalid_browser_plan", `${field} must be a non-empty string`);
  }
  return value.trim();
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
