import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createCoreFlow } from "../kernel/create-core-flow.mjs";
import { CoreFlowError } from "../kernel/core-flow-error.mjs";
import { referenceAgents } from "../kernel/reference-agents.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const runs = [];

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
    if (req.method === "GET" && url.pathname === "/api/agents") return send(res, 200, { agents: referenceAgents });
    if (req.method === "GET" && url.pathname === "/api/runs") return send(res, 200, { runs });
    if (req.method === "GET" && url.pathname.startsWith("/api/runs/")) {
      const run = runs.find((entry) => entry.id === url.pathname.split("/").pop());
      return run ? send(res, 200, { run }) : send(res, 404, { error: "Run not found" });
    }
    if (req.method === "POST" && url.pathname === "/api/runs") {
      const input = await body(req);
      if (typeof input.goal !== "string" || !input.goal.trim()) return send(res, 400, { error: "goal is required" });
      const app = createCoreFlow();
      const execution = await app.kernel.execute({
        agents: referenceAgents,
        goal: input.goal.trim(),
        requested_capability: "software-planning",
        correlation_id: randomUUID(),
      });
      const run = { id: execution.correlation_id, status: execution.result.status, createdAt: new Date().toISOString(), goal: input.goal.trim(), execution };
      runs.unshift(run);
      return send(res, 201, { run });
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
    if (error instanceof CoreFlowError) return send(res, 422, { error: error.code, message: error.message });
    console.error(error);
    send(res, 500, { error: "Reference implementation error" });
  }
});

const port = Number(process.env.PORT || 8000);
server.listen(port, () => console.log(`NeuroNet Reference Implementation at http://localhost:${port}`));
