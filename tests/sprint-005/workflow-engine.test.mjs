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
