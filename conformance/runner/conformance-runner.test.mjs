import assert from "node:assert/strict";
import test from "node:test";
import { runConformance } from "./conformance-runner.mjs";

test("AIP Core v0.1 vectors match their expected conformance result", async () => {
  const report = await runConformance();
  assert.equal(report.total, 21);
  assert.equal(report.failed, 0, JSON.stringify(report.outcomes.filter((outcome) => !outcome.passed)));
});
