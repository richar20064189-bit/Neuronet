export class CoreFlowError extends Error {
  constructor(code, message, cause) {
    super(message, cause ? { cause } : undefined);
    this.name = "CoreFlowError";
    this.code = code;
  }
}

export function requireNonEmptyString(value, code, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new CoreFlowError(code, `${field} must be a non-empty string`);
  }
  return value.trim();
}

export function copy(value) {
  return structuredClone(value);
}
