import { AgentRuntimeError } from "./runtime-error.mjs";

export function validateAutomation(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new AgentRuntimeError("invalid_automation", "Automation must be an object");
  const schedule = value.schedule;
  if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) throw new AgentRuntimeError("invalid_automation", "Automation schedule is required");
  return {
    id: required(value.id, "automation.id"),
    name: required(value.name, "automation.name"),
    goal: required(value.goal, "automation.goal"),
    schedule: structuredClone(schedule),
    skill: required(value.skill, "automation.skill"),
    enabled: Boolean(value.enabled),
    approval_policy: value.approval_policy === "per_run" ? "per_run" : "sensitive_actions",
    last_run: value.last_run ?? null,
    next_run: value.next_run ?? null,
  };
}

function required(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new AgentRuntimeError("invalid_automation", `${field} must be a non-empty string`);
  return value.trim();
}
