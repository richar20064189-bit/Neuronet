const sensitive = new Set(["stack", "token", "access_token", "authorization", "credential", "password", "secret", "api_key", "prompt", "system_prompt"]);
export function sanitize(value) {
  if (Array.isArray(value)) return value.map(sanitize);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !sensitive.has(key.toLowerCase())).map(([key, child]) => [key, sanitize(child)]));
}
