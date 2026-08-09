import { AutomationError } from "./workflow-store.mjs";
import { SafeWebReader } from "./web-reader.mjs";
import { BrowserTaskRunner } from "./browser/browser-task-runner.mjs";
import { MacTaskRunner } from "./mac/mac-task-runner.mjs";
import { MacComputerController } from "./computer/mac-computer-controller.mjs";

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

export const macOperatorAgent = {
  agent_id: "mac-operator",
  name: "Mac Operator",
  aip_versions: ["aip/0.1"],
  capabilities: ["mac.operate"],
  availability: process.platform === "darwin" ? "available" : "unavailable",
  endpoint: "local://mac-operator",
};

export const computerControllerAgent = {
  agent_id: "computer-controller",
  name: "Computer Controller",
  aip_versions: ["aip/0.1"],
  capabilities: ["computer.control"],
  availability: process.platform === "darwin" ? "available" : "unavailable",
  endpoint: "local://computer-controller",
};

export class AutomationToolInvoker {
  #outputs = new Map();

  constructor({
    step,
    webReader = new SafeWebReader(),
    browserRunner = new BrowserTaskRunner(),
    macRunner = new MacTaskRunner(),
    computerController = new MacComputerController(),
    onProgress = async () => {},
    approvedActions = [],
    visualReview = false,
  }) {
    this.step = structuredClone(step);
    this.webReader = webReader;
    this.browserRunner = browserRunner;
    this.macRunner = macRunner;
    this.computerController = computerController;
    this.onProgress = onProgress;
    this.approvedActions = structuredClone(approvedActions);
    this.visualReview = visualReview;
  }

  async invoke(request) {
    const output = await this.#execute();
    this.#outputs.set(request.task_id, structuredClone(output));
    const summary = this.step.action.type === "web.read"
      ? webReadSummary(output)
      : this.step.action.type === "computer.perform"
        ? `Computer Controller completed ${output.actions_completed} approved typed actions.`
      : this.step.action.type === "mac.perform"
        ? `Mac Operator completed ${output.actions_completed} approved action in ${output.app}.`
        : `Browser Operator replayed ${output.actions_completed} learned actions and reached ${output.title}.`;
    return {
      task_id: request.task_id,
      status: "completed",
      summary,
      limitations: this.step.action.type === "web.read"
        ? [
          "Public HTTPS read only; no login, clicks, CAPTCHA or browser session.",
          ...(output.truncated ? ["The response exceeded 1 MB; the result uses the first safely bounded portion."] : []),
        ]
        : this.step.action.type === "computer.perform"
          ? ["Allowlisted macOS applications and typed actions only; sensitive actions, secrets and arbitrary commands are blocked."]
        : this.step.action.type === "mac.perform"
          ? ["Approved applications and typed actions only; the generated local document remains open for human review."]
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
    if (this.step.action?.type === "mac.perform") {
      return this.macRunner.run(this.step.action.plan, {
        onAction: this.onProgress,
        approvedActions: this.approvedActions,
        visualReview: this.visualReview,
      });
    }
    if (this.step.action?.type === "computer.perform") {
      return this.computerController.run(this.step.action.plan, {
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
