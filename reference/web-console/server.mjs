import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InMemoryAgentRegistry } from "./src/registry/in-memory-agent-registry.mjs";
import { CapabilityDiscovery } from "./src/discovery/capability-discovery.mjs";
import { ReferenceNegotiator } from "./src/negotiation/reference-negotiator.mjs";
import { ReferenceAgentInvoker } from "./src/invocation/reference-agent-invoker.mjs";
import { JsonEvidenceLog } from "./src/evidence/json-evidence-log.mjs";
import { JsonRunStore } from "./src/storage/json-run-store.mjs";
import { ReferenceFlow } from "./src/application/reference-flow.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const registry = new InMemoryAgentRegistry();
const discovery = new CapabilityDiscovery(registry);
const negotiator = new ReferenceNegotiator();
const invoker = new ReferenceAgentInvoker(registry);
const evidenceLog = new JsonEvidenceLog(path.join(root, "data", "reference-evidence.json"));
const runStore = new JsonRunStore(path.join(root, "data", "reference-runs.json"));
const flow = new ReferenceFlow({ discovery, negotiator, invoker, evidenceLog, runStore });

const mime = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };

function send(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

async function body(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (req.method === "GET" && url.pathname === "/api/agents") return send(res, 200, { agents: await registry.list() });
    if (req.method === "GET" && url.pathname === "/api/runs") return send(res, 200, { runs: await runStore.list() });
    if (req.method === "GET" && url.pathname.startsWith("/api/runs/")) {
      const run = await runStore.get(url.pathname.split("/").pop());
      return run ? send(res, 200, { run }) : send(res, 404, { error: "Run not found" });
    }
    if (req.method === "POST" && url.pathname === "/api/runs") {
      const input = await body(req);
      if (typeof input.goal !== "string" || !input.goal.trim()) return send(res, 400, { error: "goal is required" });
      return send(res, 201, { run: await flow.execute({ goal: input.goal.trim() }) });
    }

    const requested = url.pathname === "/" ? "/index.html" : url.pathname;
    const file = path.resolve(root, `.${requested}`);
    if (!file.startsWith(root)) return send(res, 403, { error: "Forbidden" });
    await stat(file);
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
    res.end(await readFile(file));
  } catch (error) {
    if (error?.code === "ENOENT") return send(res, 404, { error: "Not found" });
    if (error instanceof SyntaxError) return send(res, 400, { error: "Invalid JSON" });
    console.error(error);
    send(res, 500, { error: "Reference implementation error" });
  }
});

const port = Number(process.env.PORT || 8000);
server.listen(port, () => console.log(`NeuroNet Reference Implementation at http://localhost:${port}`));
