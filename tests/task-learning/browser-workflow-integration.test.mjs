import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createDefaultAutomationService } from "../../reference/automation/automation-service.mjs";

test("learned browser plan executes through the real AIP adapter and persists browser progress", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-browser-workflow-"));
  const definitionsFile = path.join(directory, "workflows.json");
  await writeFile(definitionsFile, `${JSON.stringify({ schema_version: "workflow-definitions/0.1", workflows: [] })}\n`);
  let receivedVisualReview = false;
  const browserRunner = {
    async run(plan, { onAction, visualReview }) {
      receivedVisualReview = visualReview;
      await onAction({ event_type: "browser.action_started", action_index: 1, action_type: "click", label: "Show" });
      await onAction({ event_type: "browser.action_completed", action_index: 1, action_type: "click", label: "Show", status: "completed" });
      if (visualReview) await onAction({ event_type: "browser.review_ready", duration_ms: 10_000, url: plan.start_url, title: "Learned Result" });
      return { url: plan.start_url, title: "Learned Result", excerpt: "Completed", checked_at: new Date().toISOString(), actions_completed: 1, actions: [], content_sha256: "a".repeat(64) };
    },
  };
  const service = createDefaultAutomationService({
    definitionsFile,
    userDefinitionsFile: path.join(directory, "taught.json"),
    historyFile: path.join(directory, "history.json"),
    browserRunner,
  });
  const workflow = await service.learnBrowserTask({
    name: "Learned browser task",
    schedule_time: "08:00",
    timezone: "UTC",
    plan: {
      schema_version: "browser-plan/0.1",
      start_url: "https://example.com/",
      actions: [{ type: "click", selector: "#show", label: "Show", requires_confirmation: false }],
      expected: { final_url: "https://example.com/", title: "Example", excerpt: "Ready" },
    },
  });
  assert.equal(workflow.status, "draft");
  assert.equal(workflow.steps[0].agent, "browser-operator");

  const execution = await service.test(workflow.id, { visualReview: true });
  assert.equal(execution.status, "completed");
  assert.deepEqual(execution.messages.map((message) => message.message_type), ["task.request", "task.accepted", "task.result"]);
  assert.equal(execution.steps[0].output.actions_completed, 1);
  assert.equal(execution.timeline.some((event) => event.event_type === "browser.action_completed"), true);
  assert.equal(execution.timeline.some((event) => event.event_type === "browser.review_ready"), true);
  assert.equal(receivedVisualReview, true);
  assert.equal((await service.historyView()).history[0].execution_id, execution.execution_id);
});

test("confirmation-required learned tasks remain manual instead of silently scheduled", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-browser-manual-"));
  const definitionsFile = path.join(directory, "workflows.json");
  await writeFile(definitionsFile, `${JSON.stringify({ schema_version: "workflow-definitions/0.1", workflows: [] })}\n`);
  const service = createDefaultAutomationService({ definitionsFile, userDefinitionsFile: path.join(directory, "taught.json"), historyFile: path.join(directory, "history.json") });
  const workflow = await service.learnBrowserTask({
    name: "Confirm send",
    schedule_time: "08:00",
    timezone: "UTC",
    plan: {
      schema_version: "browser-plan/0.1",
      start_url: "https://example.com/",
      actions: [{ type: "click", selector: "#send", label: "Send", requires_confirmation: true }],
      expected: { final_url: "https://example.com/", title: "Example", excerpt: "Ready" },
    },
  });
  assert.equal("schedule" in workflow, false);
});
