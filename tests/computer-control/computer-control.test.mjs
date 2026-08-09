import assert from "node:assert/strict";
import { copyFile, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { validateComputerPlan } from "../../reference/automation/computer/computer-policy.mjs";
import { MacComputerController } from "../../reference/automation/computer/mac-computer-controller.mjs";
import { createDefaultAutomationService } from "../../reference/automation/automation-service.mjs";
import { startConsoleServer } from "../../reference/web-console/server.mjs";

test("computer policy permits only allowlisted typed actions and forces run confirmation", () => {
  const plan = validateComputerPlan({
    schema_version: "computer-plan/0.1",
    actions: [
      { type: "open_app", app: "Microsoft Word", label: "Open Word" },
      { type: "open_url", app: "Safari", url: "https://example.com", label: "Open page" },
      { type: "type_text", app: "TextEdit", text: "Safe local text", label: "Type text" },
      { type: "click", app: "Google Chrome", x: 200, y: 300, label: "Click control" },
      { type: "wait", duration_ms: 250, label: "Wait" },
      { type: "capture", label: "Capture locally" },
    ],
  });
  assert.deepEqual(plan.actions.map((action) => action.requires_confirmation), [true, true, true, true, false, false]);
  assert.equal(plan.actions[1].url, "https://example.com/");
  for (const app of ["Terminal", "System Settings", "ChatGPT", "Codex"]) {
    assert.throws(() => validateComputerPlan({ schema_version: "computer-plan/0.1", actions: [{ type: "open_app", app }] }), { code: "computer_app_not_allowed" });
  }
  assert.throws(() => validateComputerPlan({ schema_version: "computer-plan/0.1", actions: [{ type: "type_text", app: "TextEdit", text: "api_key=never-type-this" }] }), { code: "computer_secret_blocked" });
  assert.throws(() => validateComputerPlan({ schema_version: "computer-plan/0.1", actions: [{ type: "open_url", app: "Safari", url: "http://example.com" }] }), { code: "invalid_web_url" });
});

test("Mac controller executes only approved typed actions and emits auditable progress", async () => {
  const calls = [];
  const events = [];
  const controller = new MacComputerController({
    platform: "darwin",
    command: async (file, args) => { calls.push({ file, args }); return { stdout: "true\n", stderr: "" }; },
    clock: () => "2026-08-08T20:00:00.000Z",
  });
  const output = await controller.run({
    schema_version: "computer-plan/0.1",
    actions: [
      { type: "open_app", app: "TextEdit", label: "Open editor" },
      { type: "type_text", app: "TextEdit", text: "Resumen seguro", label: "Write summary" },
    ],
  }, { approvedActions: [1, 2], onAction: (event) => events.push(event), visualReview: true });

  assert.equal(output.actions_completed, 2);
  assert.deepEqual(calls.map((call) => call.file), ["/usr/bin/open", "/usr/bin/open", "/usr/bin/osascript"]);
  assert.equal(calls[2].args.includes("Resumen seguro"), true);
  assert.deepEqual(events.map((event) => event.event_type), [
    "computer.action_started", "computer.action_completed",
    "computer.action_started", "computer.action_completed",
    "computer.review_ready",
  ]);
});

test("Mac controller fails closed without approval or macOS privacy permission", async () => {
  let calls = 0;
  const controller = new MacComputerController({
    platform: "darwin",
    command: async (file) => {
      calls += 1;
      if (file === "/usr/bin/osascript") throw new Error("not authorized");
      return { stdout: "", stderr: "" };
    },
  });
  await assert.rejects(() => controller.run({ schema_version: "computer-plan/0.1", actions: [{ type: "open_app", app: "TextEdit" }] }), { code: "computer_confirmation_required" });
  assert.equal(calls, 0);
  await assert.rejects(() => controller.run({ schema_version: "computer-plan/0.1", actions: [{ type: "type_text", app: "TextEdit", text: "hello" }] }, { approvedActions: [1] }), { code: "accessibility_permission_required" });
});

test("screen observations are local files with verifiable hashes and no image API payload", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-observation-"));
  const bytes = Buffer.alloc(256, 7);
  const controller = new MacComputerController({
    platform: "darwin",
    observationRoot: directory,
    idFactory: () => "capture-id",
    clock: () => "2026-08-08T20:00:00.000Z",
    command: async (file, args) => {
      assert.equal(file, "/usr/sbin/screencapture");
      await writeFile(args.at(-1), bytes);
      return { stdout: "", stderr: "" };
    },
  });
  const observation = await controller.capture();
  assert.equal(observation.local_only, true);
  assert.equal(observation.bytes, 256);
  assert.equal(observation.sha256.length, 64);
  assert.equal((await controller.status()).screen_recording, "granted");
  assert.deepEqual(await readFile(path.join(directory, "observation-capture-id.png")), bytes);
  assert.equal(Object.hasOwn(observation, "image"), false);
});

test("workflow engine provisions and invokes the real computer controller interface through AIP", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-computer-workflow-"));
  const definitionsFile = path.join(directory, "workflows.json");
  await writeFile(definitionsFile, JSON.stringify({
    schema_version: "workflow-definitions/0.1",
    workflows: [{
      id: "write-local-note",
      name: "Write local note",
      steps: [{
        agent: "notes-computer-controller",
        capability: "computer.control",
        action: {
          type: "computer.perform",
          plan: { schema_version: "computer-plan/0.1", actions: [{ type: "open_app", app: "TextEdit", label: "Open TextEdit" }] },
        },
      }],
    }],
  }));
  let runs = 0;
  const service = createDefaultAutomationService({
    definitionsFile,
    userDefinitionsFile: path.join(directory, "taught.json"),
    historyFile: path.join(directory, "history.json"),
    agents: [],
    computerController: {
      async run(plan, options) {
        runs += 1;
        assert.equal(plan.actions[0].app, "TextEdit");
        assert.deepEqual(options.approvedActions, [1]);
        await options.onAction({ event_type: "computer.action_completed", action_index: 1, action_type: "open_app" });
        return { actions_completed: 1, actions: [{ index: 1, type: "open_app", app: "TextEdit", label: "Open TextEdit", status: "completed" }], checked_at: "2026-08-08T20:00:00.000Z" };
      },
    },
  });
  const execution = await service.test("write-local-note", { approvedActions: [1], visualReview: true });
  assert.equal(execution.status, "completed");
  assert.equal(execution.steps[0].agent_provisioned, true);
  assert.equal(execution.steps[0].agent_id, "notes-computer-controller");
  assert.equal(execution.steps[0].output.actions_completed, 1);
  assert.equal(execution.messages.some((message) => message.message_type === "task.result"), true);
  assert.equal(execution.timeline.some((event) => event.event_type === "computer.action_completed"), true);
  assert.equal(runs, 1);
});

test("Console exposes permission status and local capture without returning image bytes", async (context) => {
  const automationService = { async listWorkflows() { return []; }, async historyView() { return { history: [], metrics: {} }; }, async getWorkflow() { return null; } };
  const learningService = { async status() { return { status: "idle", session: null }; }, async close() {} };
  const aiCopilot = { status() { return { status: "not_configured", persistence: "memory_only", providers: [] }; } };
  const scheduler = { start() {}, stop() {} };
  const computerController = {
    async status() { return { platform: "darwin", available: true, accessibility: true, screen_recording: "granted", allowed_apps: ["TextEdit"], policy: "computer-control/0.1" }; },
    async capture() { return { image_reference: "reference/automation/data/computer-observations/test.png", sha256: "a".repeat(64), bytes: 512, local_only: true }; },
  };
  const started = await startConsoleServer({ port: 0, host: "127.0.0.1", logger: () => {}, automationService, learningService, aiCopilot, scheduler, computerController, snapshotLoader: async () => ({}) });
  context.after(() => new Promise((resolve) => { started.server.closeAllConnections(); started.server.close(resolve); }));
  const status = await (await fetch(`${started.url}/computer/status`)).json();
  assert.equal(status.accessibility, true);
  const captureResponse = await fetch(`${started.url}/computer/capture`, { method: "POST" });
  assert.equal(captureResponse.status, 201);
  const serialized = await captureResponse.text();
  assert.match(serialized, /"local_only":true/);
  assert.doesNotMatch(serialized, /data:image|base64|png_bytes/);
});

test("Console presents Computer Control provenance, permissions and same-origin APIs", async () => {
  const [script, styles] = await Promise.all([
    readFile(new URL("../../reference/web-console/app.js", import.meta.url), "utf8"),
    readFile(new URL("../../reference/web-console/styles.css", import.meta.url), "utf8"),
  ]);
  for (const phrase of ["Computer Control", "Accessibility", "Screen Recording", "Approved applications", "never sent automatically"]) {
    assert.match(script, new RegExp(phrase));
  }
  for (const endpoint of ["/computer/status", "/computer/capture"]) assert.match(script, new RegExp(endpoint.replaceAll("/", "\\/")));
  assert.match(styles, /\.computer-settings-panel/);
  assert.doesNotMatch(script, /fetch\(["']https?:\/\//i);
});
