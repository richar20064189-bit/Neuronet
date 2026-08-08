import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadLocalConsoleSnapshot } from "./src/application/local-console-snapshot.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const files = new Map([
  ["/", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/index.html", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/styles.css", { file: "styles.css", type: "text/css; charset=utf-8" }],
  ["/app.js", { file: "app.js", type: "application/javascript; charset=utf-8" }],
]);

function sendJson(response, status, payload, headOnly = false) {
  const content = Buffer.from(JSON.stringify(payload));
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": content.byteLength,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(headOnly ? undefined : content);
}

export function createConsoleServer({ snapshotLoader = loadLocalConsoleSnapshot } = {}) {
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://localhost");
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.setHeader("allow", "GET, HEAD");
        return sendJson(response, 405, { error: "Method not allowed" }, false);
      }

      if (url.pathname === "/api/console/snapshot") {
        const snapshot = await snapshotLoader();
        return sendJson(response, 200, snapshot, request.method === "HEAD");
      }

      const asset = files.get(url.pathname);
      if (!asset) return sendJson(response, 404, { error: "Not found" }, request.method === "HEAD");

      const content = await readFile(path.join(root, asset.file));
      response.writeHead(200, {
        "content-type": asset.type,
        "content-length": content.byteLength,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      });
      response.end(request.method === "HEAD" ? undefined : content);
    } catch {
      sendJson(response, 500, { error: "Local Console data is unavailable" }, request.method === "HEAD");
    }
  });
}

export function startupMessage(port = 3000) {
  return `NeuroNet Console running at http://localhost:${port}`;
}

export async function startConsoleServer({
  port = Number(process.env.PORT || 3000),
  host = process.env.HOST || "127.0.0.1",
  logger = console.log,
  snapshotLoader = loadLocalConsoleSnapshot,
} = {}) {
  const server = createConsoleServer({ snapshotLoader });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  logger(startupMessage(actualPort));
  return { server, port: actualPort, url: `http://${host}:${actualPort}` };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) await startConsoleServer();
