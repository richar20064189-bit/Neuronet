import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createDocumentFile, MacTaskRunner } from "../../reference/automation/mac/mac-task-runner.mjs";

const plan = {
  schema_version: "mac-plan/0.1",
  actions: [{
    type: "write_document",
    app: "Microsoft Word",
    content: "Los mamíferos son animales vertebrados que alimentan a sus crías con leche.",
    label: "Write mammals summary",
    requires_confirmation: true,
  }],
};

test("mac runner requires per-run approval before changing an application", async () => {
  let calls = 0;
  const runner = new MacTaskRunner({ platform: "darwin", executor: async () => { calls += 1; return { characters_written: 74, saved: false }; } });
  await assert.rejects(() => runner.run(plan), { code: "mac_confirmation_required" });
  assert.equal(calls, 0);
});

test("mac runner executes a typed approved action and emits auditable progress", async () => {
  const events = [];
  const runner = new MacTaskRunner({
    platform: "darwin",
    reviewDurationMs: 1,
    executor: async (action) => ({ characters_written: action.content.length, saved: false }),
  });
  const output = await runner.run(plan, {
    approvedActions: [1],
    visualReview: true,
    onAction: async (event) => events.push(event),
  });
  assert.equal(output.app, "Microsoft Word");
  assert.equal(output.actions_completed, 1);
  assert.equal(output.actions[0].saved, false);
  assert.deepEqual(events.map((event) => event.event_type), ["mac.action_started", "mac.action_completed", "mac.review_ready"]);
});

test("mac runner rejects applications and actions outside its allowlist", async () => {
  const runner = new MacTaskRunner({ platform: "darwin", executor: async () => ({}) });
  await assert.rejects(() => runner.run({
    schema_version: "mac-plan/0.1",
    actions: [{ type: "write_document", app: "Terminal", content: "whoami", label: "Unsafe", requires_confirmation: true }],
  }, { approvedActions: [1] }), { code: "mac_app_not_allowed" });
  await assert.rejects(() => runner.run({
    schema_version: "mac-plan/0.1",
    actions: [{ type: "run_command", app: "TextEdit", content: "whoami", label: "Unsafe", requires_confirmation: true }],
  }, { approvedActions: [1] }), { code: "unsupported_mac_action" });
});

test("mac document writer creates a real DOCX package and opens that exact file", async () => {
  const dataRoot = await mkdtemp(path.join(tmpdir(), "neuronet-mac-doc-"));
  let opened;
  const output = await createDocumentFile(plan.actions[0], {
    dataRoot,
    idFactory: () => "test-id",
    opener: async (app, file) => { opened = { app, file }; },
  });
  assert.equal(opened.app, "Microsoft Word");
  assert.equal(opened.file, path.join(dataRoot, "neuronet-document-test-id.docx"));
  const bytes = await readFile(opened.file);
  assert.equal(bytes.subarray(0, 2).toString(), "PK");
  assert.equal(output.saved, true);
  assert.equal(output.document_reference, "reference/automation/data/generated-documents/neuronet-document-test-id.docx");
});
