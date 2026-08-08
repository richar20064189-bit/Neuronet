import assert from "node:assert/strict";
import test from "node:test";
import { TaskLearningService } from "../../reference/automation/browser/task-learning-service.mjs";

function fixture() {
  const plan = {
    schema_version: "browser-plan/0.1",
    start_url: "https://example.com/",
    actions: [{ type: "click", selector: "#show", label: "Show", requires_confirmation: false }],
    expected: { final_url: "https://example.com/", title: "Example", excerpt: "Result" },
  };
  const session = {
    id: "session-1",
    async snapshot() { return { session_id: this.id, status: "recording", action_count: 1, actions: plan.actions }; },
    async stop() { return structuredClone(plan); },
    async close() {},
  };
  const recorder = { async start() { return session; } };
  const learned = [];
  const automationService = { async learnBrowserTask(value) { learned.push(value); return { id: "learned-1", status: "draft" }; } };
  return { service: new TaskLearningService({ automationService, recorder }), learned };
}

test("learning service allows one session and creates a draft from the recorded plan", async () => {
  const { service, learned } = fixture();
  const started = await service.start({ name: "Daily report", start_url: "https://example.com", schedule_time: "08:00", timezone: "UTC" });
  assert.equal(started.status, "recording");
  await assert.rejects(() => service.start({ name: "Other", start_url: "https://example.com" }), (error) => error.code === "learning_session_active");
  const stopped = await service.stop("session-1");
  assert.equal(stopped.workflow.status, "draft");
  assert.equal(learned[0].plan.schema_version, "browser-plan/0.1");
  assert.deepEqual(await service.status(), { status: "idle", session: null });
});
