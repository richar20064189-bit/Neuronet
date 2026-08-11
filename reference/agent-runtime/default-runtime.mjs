import { fileURLToPath } from "node:url";
import { AgentRuntime } from "./agent-runtime.mjs";
import { PlaywrightBrowserEnvironment } from "./playwright-browser-environment.mjs";
import { createReferenceToolRegistry } from "./reference-tools.mjs";
import { JsonAgentRunStore } from "./run-store.mjs";
import { AgentRuntimeRouter } from "./runtime-router.mjs";

const defaultRunsFile = fileURLToPath(new URL("./data/agent-runs.json", import.meta.url));

export function createDefaultAgentRuntime({ runsFile = defaultRunsFile, ...options } = {}) {
  return new AgentRuntime({
    store: new JsonAgentRunStore({ file: runsFile }),
    ...options,
  });
}

export function createDefaultAgentRuntimeRouter({
  runsFile = defaultRunsFile,
  liveBrowser = new PlaywrightBrowserEnvironment(),
  defaultMode = "live",
  ...options
} = {}) {
  const store = new JsonAgentRunStore({ file: runsFile });
  const reference = new AgentRuntime({ store, driverMode: "reference", ...options });
  const live = new AgentRuntime({
    store,
    driverMode: "live",
    tools: createReferenceToolRegistry({ browser: liveBrowser }),
    ...options,
  });
  return new AgentRuntimeRouter({ runtimes: { reference, live }, defaultMode });
}
