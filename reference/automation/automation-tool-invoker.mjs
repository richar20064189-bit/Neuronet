import { AutomationError } from "./workflow-store.mjs";
import { SafeWebReader } from "./web-reader.mjs";
import { BrowserTaskRunner } from "./browser/browser-task-runner.mjs";

export const webReaderAgent = {
  agent_id: "web-reader",
  name: "Web Reader",
  aip_versions: ["aip/0.1"],
  capabilities: ["web.read"],
  availability: "available",
  endpoint: "local://web-reader",
};

export const browserOperatorAgent = {
  agent_id: "browser-operator",
  name: "Browser Operator",
  aip_versions: ["aip/0.1"],
  capabilities: ["browser.operate"],
  availability: "available",
  endpoint: "local://browser-operator",
};

export class AutomationToolInvoker {
  #outputs = new Map();

  constructor({
    step,
    webReader = new SafeWebReader(),
    browserRunner = new BrowserTaskRunner(),
    onProgress = async () => {},
    approvedActions = [],
    visualReview = false,
  }) {
    this.step = structuredClone(step);
    this.webReader = webReader;
    this.browserRunner = browserRunner;
    this.onProgress = onProgress;
    this.approvedActions = structuredClone(approvedActions);
    this.visualReview = visualReview;
  }

  async invoke(request) {
    const output = await this.#execute();
    this.#outputs.set(request.task_id, structuredClone(output));
    const summary = this.step.action.type === "web.read"
      ? webReadSummary(output)
      : `Browser Operator replayed ${output.actions_completed} learned actions and reached ${output.title}.`;
    return {
      task_id: request.task_id,
      status: "completed",
      summary,
      limitations: this.step.action.type === "web.read"
        ? ["Public HTTPS read only; no login, clicks, CAPTCHA or browser session."]
        : ["Recorded browser actions only; secrets, CAPTCHA, MFA and confirmation-required actions are blocked."],
      output_references: [{ uri: `urn:neuronet:automation-output:${request.task_id}`, media_type: "application/json" }],
    };
  }

  async #execute() {
    if (this.step.action?.type === "web.read") return this.webReader.read(this.step.action);
    if (this.step.action?.type === "browser.replay") {
      return this.browserRunner.run(this.step.action.plan, {
        onAction: this.onProgress,
        approvedActions: this.approvedActions,
        visualReview: this.visualReview,
      });
    }
    throw new AutomationError("unsupported_automation_action", "Automation action is not supported");
  }

  outputFor(taskId) {
    const output = this.#outputs.get(taskId);
    return output ? structuredClone(output) : null;
  }
}

function webReadSummary(output) {
  const matchSummary = output.match
    ? `${output.match_found ? "found" : "did not find"} “${output.match}” (${output.occurrences} occurrences)`
    : "captured the page content";
  return `Web Reader read ${output.title} and ${matchSummary}.`;
}
