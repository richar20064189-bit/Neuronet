import { AutomationError } from "./automation-error.mjs";

const EXECUTABLE_CAPABILITIES = Object.freeze({
  "web.read": {
    action: "web.read",
    fallbackId: "auto-web-reader",
    name: "Auto Web Reader",
  },
  "browser.operate": {
    action: "browser.replay",
    fallbackId: "auto-browser-operator",
    name: "Auto Browser Operator",
  },
  "mac.operate": {
    action: "mac.perform",
    fallbackId: "auto-mac-operator",
    name: "Auto Mac Operator",
  },
  "computer.control": {
    action: "computer.perform",
    fallbackId: "auto-computer-controller",
    name: "Auto Computer Controller",
  },
});

export class CapabilityAgentProvisioner {
  resolve(step, agents) {
    const requestedId = normalizeAgentId(step?.agent);
    const exact = agents.find((candidate) => candidate.agent_id === requestedId);
    if (exact) return { agent: exact, provisioned: false };

    if (requestedId === "auto") {
      const compatible = agents
        .filter((candidate) => candidate.availability === "available" && candidate.capabilities.includes(step.capability))
        .sort((left, right) => left.agent_id.localeCompare(right.agent_id))[0];
      if (compatible) return { agent: compatible, provisioned: false };
    }

    const template = EXECUTABLE_CAPABILITIES[step?.capability];
    if (!template || step?.action?.type !== template.action) {
      throw new AutomationError("capability_unavailable", `No real executor is installed for ${step?.capability ?? "the requested capability"}`);
    }

    const agentId = requestedId === "auto" ? template.fallbackId : requestedId;
    return {
      provisioned: true,
      agent: {
        agent_id: agentId,
        name: requestedId === "auto" ? template.name : humanize(agentId),
        aip_versions: ["aip/0.1"],
        capabilities: [step.capability],
        availability: "available",
        endpoint: `local://${agentId}`,
      },
    };
  }
}

function normalizeAgentId(value) {
  const id = String(value ?? "auto").trim().toLowerCase();
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(id)) {
    throw new AutomationError("invalid_agent_id", "Generated agent id must contain lowercase letters, numbers or hyphens");
  }
  return id;
}

function humanize(agentId) {
  return agentId.split("-").map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`).join(" ");
}
