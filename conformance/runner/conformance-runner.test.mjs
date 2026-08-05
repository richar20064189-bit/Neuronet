import assert from "node:assert/strict";
import test from "node:test";
import { runConformance } from "./conformance-runner.mjs";

test("runs exactly 25 real reference-adapter conformance checks", async () => {
  const report = await runConformance();
  assert.equal(report.total, 25);
  assert.equal(report.passed, 25);
  assert.equal(report.failed, 0);
  assert.equal(report.status, "passed");
  assert.equal(report.requirements.length, 25);
  assert.deepEqual(report.requirements.map((item) => item.vector_id), Array.from({ length: 25 }, (_, index) => `V-${String(index + 1).padStart(2, "0")}`));
  for (const requirement of report.requirements) {
    assert.equal(requirement.executed, true);
    assert.equal(requirement.passed, true);
    assert.equal(typeof requirement.duration_ms, "number");
    assert.ok(requirement.duration_ms >= 0);
    assert.ok(Array.isArray(requirement.assertions));
    assert.ok(requirement.assertions.length > 0);
  }
  const serialized = JSON.stringify(report).toLowerCase();
  assert.doesNotMatch(serialized, /covered by adapter integration|simulated|\/users\//);
  for (const key of ["stack", "password", "api_key", "access_token", "system_prompt"]) assert.equal(serialized.includes(key), false);
});
