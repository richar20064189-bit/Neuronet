import { fileURLToPath } from "node:url";
import { AgentRuntime } from "./agent-runtime.mjs";
import { JsonAgentRunStore } from "./run-store.mjs";

const defaultRunsFile = fileURLToPath(new URL("./data/agent-runs.json", import.meta.url));

export function createDefaultAgentRuntime({ runsFile = defaultRunsFile, ...options } = {}) {
  return new AgentRuntime({
    store: new JsonAgentRunStore({ file: runsFile }),
    ...options,
  });
}
