import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDefaultAutomationService } from "../automation/automation-service.mjs";
import { WorkflowScheduler } from "../automation/workflow-scheduler.mjs";
import { TaskLearningService } from "../automation/browser/task-learning-service.mjs";
import { AiWorkflowCopilot } from "../ai/ai-workflow-copilot.mjs";
import { InMemoryAiCredentialVault } from "../ai/credential-vault.mjs";
import { createMacOsKeychainCredentialStore } from "../ai/macos-keychain-credential-store.mjs";
import { MacComputerController } from "../automation/computer/mac-computer-controller.mjs";
import { createDefaultAgentRuntimeRouter } from "../agent-runtime/default-runtime.mjs";
import { safeRuntimeError } from "../agent-runtime/runtime-error.mjs";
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

function automationError(error) {
  return {
    code: typeof error?.code === "string" ? error.code : "automation_failed",
    summary: error instanceof Error ? error.message : "Automation request failed",
  };
}

function agentRuntimeStatus(error) {
  if (error?.code === "agent_run_not_found") return 404;
  if (["invalid_agent_run_state", "approval_not_found"].includes(error?.code)) return 409;
  if (error?.code === "request_too_large") return 413;
  return 400;
}

function validApprovedActions(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((index) => Number.isInteger(index) && index > 0 && index <= 100))];
}

async function readJsonBody(request, limit = 64 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.byteLength;
    if (size > limit) {
      const error = new Error("Request body is too large");
      error.code = "request_too_large";
      throw error;
    }
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be valid JSON");
    error.code = "invalid_json";
    throw error;
  }
}

function writeStreamRecord(response, record) {
  response.write(`${JSON.stringify(record)}\n`);
}

async function streamExecution(response, execute) {
  response.writeHead(200, {
    "content-type": "application/x-ndjson; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  try {
    const execution = await execute((event) => writeStreamRecord(response, { type: "event", event }));
    writeStreamRecord(response, { type: "complete", execution });
  } catch (error) {
    writeStreamRecord(response, { type: "error", error: automationError(error) });
  }
  response.end();
}

export function createConsoleServer({
  snapshotLoader = loadLocalConsoleSnapshot,
  automationService = createDefaultAutomationService(),
  learningService,
  aiCopilot,
  computerController = new MacComputerController(),
  agentRuntime = createDefaultAgentRuntimeRouter(),
} = {}) {
  const activeLearningService = learningService ?? new TaskLearningService({ automationService });
  const activeAiCopilot = aiCopilot ?? new AiWorkflowCopilot({ automationService });
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://localhost");

      if (url.pathname === "/agent-runs") {
        if (!["GET", "HEAD", "POST"].includes(request.method)) {
          response.setHeader("allow", "GET, HEAD, POST");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        try {
          if (request.method === "POST") {
            const run = await agentRuntime.start(await readJsonBody(request));
            return sendJson(response, 201, { run });
          }
          return sendJson(response, 200, {
            runs: await agentRuntime.list(),
            skills: agentRuntime.skills.list(),
            tools: agentRuntime.tools.list(),
            driver_mode: agentRuntime.driverMode ?? "reference",
            driver_modes: agentRuntime.driverModes ?? [agentRuntime.driverMode ?? "reference"],
          }, request.method === "HEAD");
        } catch (error) {
          return sendJson(response, agentRuntimeStatus(error), { error: safeRuntimeError(error) });
        }
      }

      const agentRunRoute = url.pathname.match(/^\/agent-runs\/([^/]+)(?:\/(pause|resume|cancel|approve|reject))?$/);
      if (agentRunRoute) {
        const [, encodedId, action] = agentRunRoute;
        const id = decodeURIComponent(encodedId);
        if ((!action && !["GET", "HEAD"].includes(request.method)) || (action && request.method !== "POST")) {
          response.setHeader("allow", action ? "POST" : "GET, HEAD");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        try {
          if (!action) {
            const run = await agentRuntime.get(id);
            if (!run) return sendJson(response, 404, { error: { code: "agent_run_not_found", summary: "Agent run was not found" } });
            return sendJson(response, 200, { run }, request.method === "HEAD");
          }
          const run = await agentRuntime[action](id);
          return sendJson(response, 200, { run });
        } catch (error) {
          return sendJson(response, agentRuntimeStatus(error), { error: safeRuntimeError(error) });
        }
      }

      if (url.pathname === "/computer/status") {
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.setHeader("allow", "GET, HEAD");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        return sendJson(response, 200, await computerController.status(), request.method === "HEAD");
      }

      if (url.pathname === "/computer/capture") {
        if (request.method !== "POST") {
          response.setHeader("allow", "POST");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        try {
          return sendJson(response, 201, { observation: await computerController.capture() });
        } catch (error) {
          const status = error?.code === "screen_recording_permission_required" ? 409 : 400;
          return sendJson(response, status, { error: automationError(error) });
        }
      }

      if (url.pathname === "/ai/status") {
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.setHeader("allow", "GET, HEAD");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        return sendJson(response, 200, activeAiCopilot.status(), request.method === "HEAD");
      }

      if (url.pathname === "/ai/configure") {
        if (request.method !== "POST" && request.method !== "DELETE") {
          response.setHeader("allow", "POST, DELETE");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        try {
          const body = await readJsonBody(request);
          const result = request.method === "DELETE"
            ? activeAiCopilot.remove(body.provider)
            : activeAiCopilot.configure(body);
          return sendJson(response, 200, result);
        } catch (error) {
          return sendJson(response, error?.code === "request_too_large" ? 413 : 400, { error: automationError(error) });
        }
      }

      if (url.pathname === "/ai/workflows/draft") {
        if (request.method !== "POST") {
          response.setHeader("allow", "POST");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        try {
          const result = await activeAiCopilot.createDraft(await readJsonBody(request));
          return sendJson(response, 201, result);
        } catch (error) {
          const status = error?.code === "ai_provider_not_configured" ? 409
            : error?.code === "ai_capability_unavailable" ? 422
            : ["ai_rate_limited", "ai_providers_unavailable", "ai_provider_unavailable", "ai_timeout"].includes(error?.code) ? 503
              : error?.code === "request_too_large" ? 413 : 400;
          return sendJson(response, status, { error: automationError(error) });
        }
      }

      if (url.pathname === "/learning/status") {
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.setHeader("allow", "GET, HEAD");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        return sendJson(response, 200, await activeLearningService.status(), request.method === "HEAD");
      }

      if (url.pathname === "/learning/start") {
        if (request.method !== "POST") {
          response.setHeader("allow", "POST");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        try {
          return sendJson(response, 201, await activeLearningService.start(await readJsonBody(request)));
        } catch (error) {
          const status = error?.code === "learning_session_active" ? 409 : 400;
          return sendJson(response, status, { error: automationError(error) });
        }
      }

      if (url.pathname === "/learning/stop" || url.pathname === "/learning/cancel") {
        if (request.method !== "POST") {
          response.setHeader("allow", "POST");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        try {
          const body = await readJsonBody(request);
          const result = url.pathname.endsWith("/stop")
            ? await activeLearningService.stop(body.session_id)
            : await activeLearningService.cancel(body.session_id);
          return sendJson(response, 200, result);
        } catch (error) {
          const status = error?.code === "learning_session_not_found" ? 404 : 400;
          return sendJson(response, status, { error: automationError(error) });
        }
      }

      if (url.pathname === "/workflows/teach") {
        if (request.method !== "POST") {
          response.setHeader("allow", "POST");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        try {
          const workflow = await automationService.teach(await readJsonBody(request));
          return sendJson(response, 201, { workflow });
        } catch (error) {
          const status = error?.code === "request_too_large" ? 413 : ["invalid_json", "invalid_teach_request", "invalid_web_url", "blocked_web_destination", "invalid_workflow"].includes(error?.code) ? 400 : 500;
          return sendJson(response, status, { error: automationError(error) });
        }
      }

      if (url.pathname === "/workflows/test") {
        if (request.method !== "POST") {
          response.setHeader("allow", "POST");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        let body;
        try { body = await readJsonBody(request); } catch (error) { return sendJson(response, 400, { error: automationError(error) }); }
        const workflow = typeof body.workflow_id === "string" ? await automationService.getWorkflow(body.workflow_id) : null;
        if (!workflow) return sendJson(response, 404, { error: { code: "workflow_not_found", summary: "Workflow was not found" } });
        return streamExecution(response, (onEvent) => automationService.test(workflow.id, {
          onEvent,
          approvedActions: validApprovedActions(body.approved_actions),
          visualReview: body.visual_review === true,
        }));
      }

      if (url.pathname === "/workflows/approve") {
        if (request.method !== "POST") {
          response.setHeader("allow", "POST");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        try {
          const body = await readJsonBody(request);
          const workflow = await automationService.approve(body.workflow_id);
          return sendJson(response, 200, { workflow });
        } catch (error) {
          const status = error?.code === "workflow_not_found" ? 404 : 409;
          return sendJson(response, status, { error: automationError(error) });
        }
      }

      if (url.pathname === "/workflows/run") {
        if (request.method !== "POST") {
          response.setHeader("allow", "POST");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        let body;
        try {
          body = await readJsonBody(request);
        } catch (error) {
          return sendJson(response, error.code === "request_too_large" ? 413 : 400, { error: automationError(error) });
        }
        if (typeof body.workflow_id !== "string" || !body.workflow_id.trim()) {
          return sendJson(response, 400, { error: { code: "invalid_workflow_id", summary: "workflow_id is required" } });
        }
        const workflow = await automationService.getWorkflow(body.workflow_id);
        if (!workflow) {
          return sendJson(response, 404, { error: { code: "workflow_not_found", summary: `Workflow ${body.workflow_id} was not found` } });
        }

        return streamExecution(response, (onEvent) => automationService.run(workflow.id, { onEvent, approvedActions: validApprovedActions(body.approved_actions) }));
      }

      if (url.pathname === "/api/console/snapshot") {
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.setHeader("allow", "GET, HEAD");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        const snapshot = await snapshotLoader();
        return sendJson(response, 200, snapshot, request.method === "HEAD");
      }

      if (url.pathname === "/workflows") {
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.setHeader("allow", "GET, HEAD");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        return sendJson(response, 200, { workflows: await automationService.listWorkflows() }, request.method === "HEAD");
      }

      if (url.pathname === "/workflows/history") {
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.setHeader("allow", "GET, HEAD");
          return sendJson(response, 405, { error: "Method not allowed" });
        }
        return sendJson(response, 200, await automationService.historyView(), request.method === "HEAD");
      }

      if (request.method !== "GET" && request.method !== "HEAD") {
        response.setHeader("allow", "GET, HEAD");
        return sendJson(response, 405, { error: "Method not allowed" });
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
  automationService = createDefaultAutomationService(),
  learningService,
  aiCopilot,
  computerController = new MacComputerController(),
  agentRuntime = createDefaultAgentRuntimeRouter(),
  persistAiCredentials = false,
  scheduler,
} = {}) {
  const activeLearningService = learningService ?? new TaskLearningService({ automationService });
  const activeAiCopilot = aiCopilot ?? new AiWorkflowCopilot({
    automationService,
    vault: new InMemoryAiCredentialVault({
      persistentStore: persistAiCredentials ? createMacOsKeychainCredentialStore() : null,
    }),
  });
  const server = createConsoleServer({ snapshotLoader, automationService, learningService: activeLearningService, aiCopilot: activeAiCopilot, computerController, agentRuntime });
  const activeScheduler = scheduler ?? new WorkflowScheduler({ service: automationService });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  activeScheduler.start();
  server.once("close", () => {
    activeScheduler.stop();
    void activeLearningService.close();
  });
  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  logger(startupMessage(actualPort));
  return { server, port: actualPort, url: `http://${host}:${actualPort}` };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) await startConsoleServer({ persistAiCredentials: true });
