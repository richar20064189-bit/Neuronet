import { writeReport } from "./conformance-runner.mjs";
const report = await writeReport();
console.log(`Conformance: ${report.passed}/${report.total} passed`);
if (report.failed) process.exitCode = 1;
