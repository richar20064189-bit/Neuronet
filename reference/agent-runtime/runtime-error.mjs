const sensitiveKeys = new Set(["stack", "token", "access_token", "authorization", "credential", "password", "passcode", "secret", "api_key", "prompt", "system_prompt"]);
const sensitiveText = /\b(password|passcode|token|access[_ -]?token|authorization|credential|secret|api[_ -]?key|system[_ -]?prompt)\b/i;

export class AgentRuntimeError extends Error {
  constructor(code, message, details = undefined) {
    super(message);
    this.name = "AgentRuntimeError";
    this.code = code;
    if (details !== undefined) this.details = sanitizeRuntimeData(details);
  }
}

export function safeRuntimeError(error, fallbackCode = "agent_runtime_failed") {
  const rawCode = typeof error?.code === "string" ? error.code : fallbackCode;
  const rawSummary = error instanceof Error ? error.message : "Agent Runtime failed";
  return sanitizeRuntimeData({
    code: /^[a-z][a-z0-9_]{1,79}$/.test(rawCode) ? rawCode : fallbackCode,
    summary: sensitiveText.test(rawSummary) ? "Agent Runtime operation failed safely" : rawSummary.slice(0, 500),
    ...(error?.details && typeof error.details === "object" ? { details: error.details } : {}),
  });
}

export function sanitizeRuntimeData(value) {
  if (Array.isArray(value)) return value.map((entry) => sanitizeRuntimeData(entry));
  if (typeof value === "string") return sensitiveText.test(value) ? "[REDACTED]" : value;
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !sensitiveKeys.has(key.toLowerCase()))
    .map(([key, child]) => [key, sanitizeRuntimeData(child)]));
}
