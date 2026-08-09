import assert from "node:assert/strict";
import { copyFile, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createDefaultAutomationService } from "../../reference/automation/automation-service.mjs";

const definitionsSource = new URL("../../reference/automation/data/workflows.json", import.meta.url);

async function fixture() {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-automation-"));
  const definitionsFile = path.join(directory, "workflows.json");
  const historyFile = path.join(directory, "history.json");
  await copyFile(definitionsSource, definitionsFile);
  return { directory, definitionsFile, historyFile };
}

test("workflow engine executes two sequential agents through real AIP messages", async () => {
  const files = await fixture();
  const service = createDefaultAutomationService(files);
  const events = [];
  const execution = await service.run("core-flow-demo", { onEvent: (event) => events.push(event) });

  assert.equal(execution.status, "completed");
  assert.deepEqual(execution.steps.map((step) => step.agent_id), ["agent-a", "agent-b"]);
  assert.deepEqual(execution.steps.map((step) => step.status), ["completed", "completed"]);
  assert.deepEqual(execution.messages.map((message) => message.message_type), [
    "task.request", "task.accepted", "task.result",
    "task.request", "task.accepted", "task.result",
  ]);
  assert.ok(execution.messages.every((message) => message.aip_version === "aip/0.1"));
  assert.ok(execution.messages.every((message) => message.correlation_id === execution.correlation_id));
  for (const step of execution.steps) {
    const messages = execution.messages.filter((message) => message.task_id === step.task_id);
    assert.deepEqual(messages.map((message) => message.message_type), ["task.accepted", "task.result"]);
  }
  assert.deepEqual(events.map((event) => event.event_type), [
    "workflow.started",
    "workflow.step_started", "task.request", "task.accepted", "task.result", "workflow.next_step",
    "workflow.step_started", "task.request", "task.accepted", "task.result",
    "workflow.completed",
  ]);
});

test("workflow history survives a new service instance", async () => {
  const files = await fixture();
  const firstService = createDefaultAutomationService(files);
  const completed = await firstService.run("research-planning-cycle");

  const secondService = createDefaultAutomationService(files);
  const view = await secondService.historyView();
  assert.equal(view.history.length, 1);
  assert.equal(view.history[0].execution_id, completed.execution_id);
  assert.equal(view.history[0].status, "completed");
  assert.equal(view.metrics.completed_today, 1);
  assert.equal(view.metrics.failed_today, 0);
  assert.equal(view.metrics.running, 0);

  const stored = JSON.parse(await readFile(files.historyFile, "utf8"));
  assert.equal(stored.schema_version, "workflow-history/0.1");
  assert.equal(stored.executions[0].messages.length, 6);
});

test("invalid agent capability creates a durable failed execution", async () => {
  const files = await fixture();
  await writeFile(files.definitionsFile, JSON.stringify({
    schema_version: "workflow-definitions/0.1",
    workflows: [{
      id: "invalid-capability",
      name: "Invalid capability",
      steps: [{ agent: "agent-a", capability: "research" }],
    }],
  }));
  const service = createDefaultAutomationService(files);
  const execution = await service.run("invalid-capability");

  assert.equal(execution.status, "failed");
  assert.equal(execution.result.code, "capability_unavailable");
  assert.deepEqual(execution.messages, []);
  const view = await service.historyView();
  assert.equal(view.history[0].status, "failed");
  assert.equal(view.metrics.failed_today, 1);
});

test("workflow definitions reject an empty step list", async () => {
  const files = await fixture();
  await writeFile(files.definitionsFile, JSON.stringify({
    schema_version: "workflow-definitions/0.1",
    workflows: [{ id: "empty", name: "Empty", steps: [] }],
  }));
  const service = createDefaultAutomationService(files);
  await assert.rejects(() => service.listWorkflows(), { code: "invalid_workflow" });
});

test("workflow engine provisions a missing agent only when a real safe executor backs its capability", async () => {
  const files = await fixture();
  await writeFile(files.definitionsFile, JSON.stringify({
    schema_version: "workflow-definitions/0.1",
    workflows: [{
      id: "amazon-search",
      name: "Amazon search",
      steps: [{
        agent: "amazon-search-agent",
        capability: "web.read",
        action: { type: "web.read", url: "https://www.amazon.com/s?k=computers+on+sale", match: "computer" },
      }],
    }],
  }));
  const service = createDefaultAutomationService({
    ...files,
    webReader: {
      async read() {
        return {
          url: "https://www.amazon.com/s?k=computers+on+sale",
          title: "Amazon computers on sale",
          checked_at: "2026-08-09T00:00:00.000Z",
          match: "computer",
          match_found: true,
          occurrences: 4,
          excerpt: "Computers on sale",
          content_sha256: "a".repeat(64),
          bytes: 1_048_576,
          truncated: true,
        };
      },
    },
  });

  const events = [];
  const execution = await service.run("amazon-search", { onEvent: (event) => events.push(event) });
  assert.equal(execution.status, "completed");
  assert.equal(execution.steps[0].agent_id, "amazon-search-agent");
  assert.equal(execution.steps[0].agent_provisioned, true);
  assert.equal(execution.steps[0].output.truncated, true);
  assert.equal(events.some((event) => event.event_type === "agent.provisioned" && event.agent_id === "amazon-search-agent"), true);
});

test("workflow engine refuses to invent an agent without an installed executor", async () => {
  const files = await fixture();
  await writeFile(files.definitionsFile, JSON.stringify({
    schema_version: "workflow-definitions/0.1",
    workflows: [{ id: "unsafe", name: "Unsafe", steps: [{ agent: "desktop-agent", capability: "desktop.control" }] }],
  }));
  const execution = await createDefaultAutomationService(files).run("unsafe");
  assert.equal(execution.status, "failed");
  assert.equal(execution.result.code, "capability_unavailable");
  assert.deepEqual(execution.messages, []);
});

test("workflow engine provisions a confirmed Mac document agent backed by the real runner interface", async () => {
  const files = await fixture();
  await writeFile(files.definitionsFile, JSON.stringify({
    schema_version: "workflow-definitions/0.1",
    workflows: [{
      id: "mammals-document",
      name: "Mammals document",
      steps: [{
        agent: "mammals-writer",
        capability: "mac.operate",
        action: {
          type: "mac.perform",
          plan: {
            schema_version: "mac-plan/0.1",
            actions: [{ type: "write_document", app: "Microsoft Word", content: "Resumen de mamíferos", label: "Write summary", requires_confirmation: true }],
          },
        },
      }],
    }],
  }));
  let calls = 0;
  const service = createDefaultAutomationService({
    ...files,
    agents: [],
    macRunner: {
      async run(_plan, options) {
        calls += 1;
        assert.deepEqual(options.approvedActions, [1]);
        await options.onAction({ event_type: "mac.action_completed", app: "Microsoft Word" });
        return { app: "Microsoft Word", actions_completed: 1, actions: [], checked_at: "2026-08-09T00:00:00.000Z" };
      },
    },
  });
  const execution = await service.run("mammals-document", { approvedActions: [1] });
  assert.equal(execution.status, "completed");
  assert.equal(execution.steps[0].agent_id, "mammals-writer");
  assert.equal(execution.steps[0].agent_provisioned, true);
  assert.equal(calls, 1);
});
