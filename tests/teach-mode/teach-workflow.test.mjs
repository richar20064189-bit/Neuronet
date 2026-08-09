import assert from "node:assert/strict";
import { copyFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createDefaultAutomationService } from "../../reference/automation/automation-service.mjs";
import { WorkflowScheduler } from "../../reference/automation/workflow-scheduler.mjs";

async function fixture() {
  const directory = await mkdtemp(path.join(tmpdir(), "neuronet-teach-"));
  const definitionsFile = path.join(directory, "workflows.json");
  await copyFile(new URL("../../reference/automation/data/workflows.json", import.meta.url), definitionsFile);
  return {
    definitionsFile,
    userDefinitionsFile: path.join(directory, "taught.json"),
    historyFile: path.join(directory, "history.json"),
  };
}

function fakeReader() {
  return {
    calls: 0,
    async read({ url, match }) {
      this.calls += 1;
      return {
        url,
        title: "Example Operations",
        checked_at: "2026-08-08T14:00:00.000Z",
        match,
        match_found: true,
        occurrences: 2,
        excerpt: "Daily report ready. Daily report ready.",
        content_sha256: "a".repeat(64),
        bytes: 42,
      };
    },
  };
}

test("Teach NeuroNet creates a draft, requires a real test and then activates it", async () => {
  const files = await fixture();
  const webReader = fakeReader();
  let sequence = 0;
  const service = createDefaultAutomationService({
    ...files,
    webReader,
    idFactory: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
    clock: () => "2026-08-08T14:00:00.000Z",
  });
  const draft = await service.teach({
    name: "Daily page report",
    url: "https://example.com/report",
    match: "ready",
    schedule_time: "08:00",
    timezone: "America/Guatemala",
  });
  assert.equal(draft.status, "draft");
  assert.equal(draft.source, "taught");
  assert.equal(draft.steps[0].agent, "web-reader");
  assert.equal(draft.steps[0].action.type, "web.read");
  await assert.rejects(() => service.approve(draft.id), { code: "workflow_test_required" });

  const tested = await service.test(draft.id);
  assert.equal(tested.status, "completed");
  assert.equal(tested.trigger, "test");
  assert.deepEqual(tested.messages.map((message) => message.message_type), ["task.request", "task.accepted", "task.result"]);
  assert.equal(tested.steps[0].output.match_found, true);
  assert.equal(webReader.calls, 1);

  const active = await service.approve(draft.id);
  assert.equal(active.status, "active");
  const restarted = createDefaultAutomationService({ ...files, webReader });
  assert.equal((await restarted.getWorkflow(draft.id)).status, "active");
});

test("daily scheduler runs an approved workflow once per local calendar day", async () => {
  const files = await fixture();
  const webReader = fakeReader();
  let now = "2026-08-08T13:55:00.000Z";
  let sequence = 0;
  const service = createDefaultAutomationService({
    ...files,
    webReader,
    idFactory: () => `10000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
    clock: () => now,
  });
  const draft = await service.teach({ name: "Scheduled report", url: "https://example.com", match: "ready", schedule_time: "08:00", timezone: "America/Guatemala" });
  await service.test(draft.id);
  await service.approve(draft.id);
  const scheduler = new WorkflowScheduler({ service });

  now = "2026-08-08T14:01:00.000Z";
  assert.equal((await scheduler.tick(new Date(now))).length, 1);
  assert.equal((await scheduler.tick(new Date(now))).length, 0);
  now = "2026-08-09T14:01:00.000Z";
  assert.equal((await scheduler.tick(new Date(now))).length, 1);

  const scheduled = (await service.historyView()).history.filter((execution) => execution.trigger === "schedule");
  assert.equal(scheduled.length, 2);
  assert.ok(scheduled.every((execution) => execution.status === "completed"));
});
