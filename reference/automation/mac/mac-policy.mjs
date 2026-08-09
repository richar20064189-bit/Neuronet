import { AutomationError } from "../automation-error.mjs";

const ALLOWED_APPS = new Set(["Microsoft Word", "TextEdit"]);

export function validateMacPlan(value) {
  if (!value || typeof value !== "object" || value.schema_version !== "mac-plan/0.1") {
    throw new AutomationError("invalid_mac_plan", "Mac plan version is not supported");
  }
  if (!Array.isArray(value.actions) || value.actions.length < 1 || value.actions.length > 3) {
    throw new AutomationError("invalid_mac_plan", "Mac plan must contain between one and three actions");
  }
  return {
    schema_version: "mac-plan/0.1",
    actions: value.actions.map(validateMacAction),
  };
}

export function assertMacActionAllowed(action, { confirmationApproved = false } = {}) {
  if (action.requires_confirmation && !confirmationApproved) {
    throw new AutomationError("mac_confirmation_required", `${action.label} requires approval for this run`);
  }
  return action;
}

function validateMacAction(value) {
  if (!value || typeof value !== "object" || value.type !== "write_document") {
    throw new AutomationError("unsupported_mac_action", "Only typed document writing is supported in mac-operator v0.1");
  }
  if (!ALLOWED_APPS.has(value.app)) {
    throw new AutomationError("mac_app_not_allowed", "The requested application is not approved for document writing");
  }
  const content = String(value.content ?? "").trim();
  if (!content || content.length > 5_000) {
    throw new AutomationError("invalid_mac_action", "Document content must contain between 1 and 5000 characters");
  }
  if (value.requires_confirmation !== true) {
    throw new AutomationError("invalid_mac_action", "Document writing must require per-run human confirmation");
  }
  return {
    type: "write_document",
    app: value.app,
    content,
    label: String(value.label ?? `Write document in ${value.app}`).trim().slice(0, 120) || `Write document in ${value.app}`,
    requires_confirmation: true,
  };
}
