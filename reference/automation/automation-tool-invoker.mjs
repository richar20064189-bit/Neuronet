import { AutomationError } from "./workflow-store.mjs";
import { SafeWebReader } from "./web-reader.mjs";

export const webReaderAgent = {
  agent_id: "web-reader",
  name: "Web Reader",
  aip_versions: ["aip/0.1"],
  capabilities: ["web.read"],
  availability: "available",
  endpoint: "local://web-reader",
};

export class AutomationToolInvoker {
  #outputs = new Map();

  constructor({ step, webReader = new SafeWebReader() }) {
    this.step = structuredClone(step);
    this.webReader = webReader;
  }

  async invoke(request) {
    if (this.step.action?.type !== "web.read") {
      throw new AutomationError("unsupported_automation_action", "Automation action is not supported");
    }
    const output = await this.webReader.read(this.step.action);
    this.#outputs.set(request.task_id, structuredClone(output));
    const matchSummary = output.match
      ? `${output.match_found ? "found" : "did not find"} “${output.match}” (${output.occurrences} occurrences)`
      : "captured the page content";
    return {
      task_id: request.task_id,
      status: "completed",
      summary: `Web Reader read ${output.title} and ${matchSummary}.`,
      limitations: ["Public HTTPS read only; no login, clicks, CAPTCHA or browser session."],
      output_references: [{ uri: `urn:neuronet:automation-output:${request.task_id}`, media_type: "application/json" }],
    };
  }

  outputFor(taskId) {
    const output = this.#outputs.get(taskId);
    return output ? structuredClone(output) : null;
  }
}
