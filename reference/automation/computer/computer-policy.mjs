import { AutomationError } from "../automation-error.mjs";
import { validateHttpsUrlSyntax } from "../web-reader.mjs";

export const ALLOWED_COMPUTER_APPS = Object.freeze(["Microsoft Word", "TextEdit", "Google Chrome", "Safari"]);
const ALLOWED_APP_SET = new Set(ALLOWED_COMPUTER_APPS);
const BROWSER_APPS = new Set(["Google Chrome", "Safari"]);
const ACTION_TYPES = new Set(["open_app", "open_url", "type_text", "click", "wait", "capture"]);

export function validateComputerPlan(value) {
  if (!value || typeof value !== "object" || value.schema_version !== "computer-plan/0.1") {
    throw new AutomationError("invalid_computer_plan", "Computer plan version is not supported");
  }
  if (!Array.isArray(value.actions) || value.actions.length < 1 || value.actions.length > 12) {
    throw new AutomationError("invalid_computer_plan", "Computer plan must contain between one and twelve actions");
  }
  return {
    schema_version: "computer-plan/0.1",
    actions: value.actions.map(validateAction),
  };
}

export function assertComputerActionAllowed(action, { confirmationApproved = false } = {}) {
  if (action.requires_confirmation && !confirmationApproved) {
    throw new AutomationError("computer_confirmation_required", `${action.label} requires approval for this run`);
  }
  return action;
}

function validateAction(value, index) {
  if (!value || typeof value !== "object" || !ACTION_TYPES.has(value.type)) {
    throw new AutomationError("unsupported_computer_action", `Computer action ${index + 1} is not supported`);
  }
  const label = String(value.label ?? value.type).trim().slice(0, 120) || value.type;
  if (value.type === "wait") {
    const durationMs = Number(value.duration_ms);
    if (!Number.isInteger(durationMs) || durationMs < 100 || durationMs > 10_000) {
      throw new AutomationError("invalid_computer_action", "Wait duration must be between 100 and 10000 milliseconds");
    }
    return { type: "wait", duration_ms: durationMs, label, requires_confirmation: false };
  }
  if (value.type === "capture") return { type: "capture", label, requires_confirmation: false };

  const app = allowedApp(value.app);
  if (value.type === "open_app") return confirmed({ type: "open_app", app, label });
  if (value.type === "open_url") {
    if (!BROWSER_APPS.has(app)) throw new AutomationError("computer_app_not_allowed", "URLs can only open in an approved browser");
    return confirmed({ type: "open_url", app, url: validateHttpsUrlSyntax(value.url).href, label });
  }
  if (value.type === "type_text") {
    const text = String(value.text ?? "");
    if (!text.trim() || text.length > 2_000) throw new AutomationError("invalid_computer_action", "Typed text must contain between 1 and 2000 characters");
    if (looksSensitive(text)) throw new AutomationError("computer_secret_blocked", "Secret-like text cannot be typed by the computer controller");
    return confirmed({ type: "type_text", app, text, label });
  }
  const x = Number(value.x);
  const y = Number(value.y);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x > 16_384 || y > 16_384) {
    throw new AutomationError("invalid_computer_action", "Click coordinates are outside the supported display range");
  }
  return confirmed({ type: "click", app, x, y, label });
}

function allowedApp(value) {
  const app = String(value ?? "").trim();
  if (!ALLOWED_APP_SET.has(app)) {
    throw new AutomationError("computer_app_not_allowed", "The application is not in the Computer Control allowlist");
  }
  return app;
}

function confirmed(action) {
  return { ...action, requires_confirmation: true };
}

function looksSensitive(value) {
  return /(?:github_pat_|\bBearer\s+|\b(?:password|passwd|access[_-]?token|api[_-]?key|secret)\s*[:=]\s*\S+)/i.test(value);
}
