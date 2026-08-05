import assert from "node:assert/strict";
import test from "node:test";
import { runConformance } from "./conformance-runner.mjs";
test("runs the reference adapter conformance checks", async () => { const report = await runConformance(); assert.equal(report.failed, 0); assert.equal(report.status, "passed"); });
