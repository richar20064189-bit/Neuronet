import { runConformance } from "./conformance-runner.mjs";

const report = await runConformance();
for (const outcome of report.outcomes) console.log(`${outcome.passed ? "PASS" : "FAIL"} ${outcome.id}${outcome.errors.length ? `: ${outcome.errors.join(", ")}` : ""}`);
console.log(`Conformance: ${report.passed}/${report.total} passed`);
if (report.failed) process.exitCode = 1;
