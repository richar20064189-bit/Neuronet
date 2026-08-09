import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { AutomationError } from "../automation-error.mjs";
import { ALLOWED_COMPUTER_APPS, assertComputerActionAllowed, validateComputerPlan } from "./computer-policy.mjs";

const execFileAsync = promisify(execFile);
const defaultObservationRoot = fileURLToPath(new URL("../data/computer-observations/", import.meta.url));

export class MacComputerController {
  constructor({
    platform = process.platform,
    observationRoot = defaultObservationRoot,
    command = execFileAsync,
    clock = () => new Date().toISOString(),
    idFactory = randomUUID,
  } = {}) {
    this.platform = platform;
    this.observationRoot = observationRoot;
    this.command = command;
    this.clock = clock;
    this.idFactory = idFactory;
    this.screenRecording = "test_required";
  }

  async status() {
    if (this.platform !== "darwin") {
      return { platform: this.platform, available: false, accessibility: false, screen_recording: "unsupported", allowed_apps: [] };
    }
    let accessibility = false;
    try {
      const { stdout } = await this.command("/usr/bin/osascript", ["-e", 'tell application "System Events" to return UI elements enabled'], commandOptions());
      accessibility = String(stdout).trim().toLowerCase() === "true";
    } catch {
      accessibility = false;
    }
    return {
      platform: "darwin",
      available: true,
      accessibility,
      screen_recording: this.screenRecording,
      allowed_apps: [...ALLOWED_COMPUTER_APPS],
      policy: "computer-control/0.1",
    };
  }

  async run(rawPlan, { onAction = async () => {}, approvedActions = [], visualReview = false } = {}) {
    if (this.platform !== "darwin") throw new AutomationError("mac_platform_required", "Computer Control requires macOS");
    const plan = validateComputerPlan(rawPlan);
    const completed = [];
    for (const [index, action] of plan.actions.entries()) {
      assertComputerActionAllowed(action, { confirmationApproved: approvedActions.includes(index + 1) });
      await onAction({ event_type: "computer.action_started", action_index: index + 1, action_type: action.type, app: action.app ?? null, label: action.label });
      const output = await this.#execute(action);
      const record = { index: index + 1, type: action.type, app: action.app ?? null, label: action.label, status: "completed", ...output };
      completed.push(record);
      await onAction({ event_type: "computer.action_completed", ...record });
    }
    if (visualReview) await onAction({ event_type: "computer.review_ready", actions_completed: completed.length });
    return { actions_completed: completed.length, actions: completed, checked_at: this.clock() };
  }

  async capture() {
    if (this.platform !== "darwin") throw new AutomationError("mac_platform_required", "Screen capture requires macOS");
    await mkdir(this.observationRoot, { recursive: true });
    const filename = `observation-${this.idFactory()}.png`;
    const outputPath = path.join(this.observationRoot, filename);
    try {
      await this.command("/usr/sbin/screencapture", ["-x", "-t", "png", outputPath], commandOptions(30_000));
      const bytes = await readFile(outputPath);
      if (bytes.length < 100) throw new Error("empty screenshot");
      this.screenRecording = "granted";
      return {
        captured_at: this.clock(),
        image_reference: `reference/automation/data/computer-observations/${filename}`,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        bytes: bytes.length,
        local_only: true,
      };
    } catch {
      this.screenRecording = "denied";
      throw new AutomationError("screen_recording_permission_required", "Enable Screen Recording for NeuroNet before capturing the display");
    }
  }

  async #execute(action) {
    if (action.type === "wait") {
      await new Promise((resolve) => setTimeout(resolve, action.duration_ms));
      return { duration_ms: action.duration_ms };
    }
    if (action.type === "capture") return this.capture();
    if (action.type === "open_app") {
      await this.command("/usr/bin/open", ["-a", action.app], commandOptions());
      return { opened: true };
    }
    if (action.type === "open_url") {
      await this.command("/usr/bin/open", ["-a", action.app, action.url], commandOptions());
      return { opened: true, url: action.url };
    }
    await this.command("/usr/bin/open", ["-a", action.app], commandOptions());
    const script = action.type === "type_text" ? typeTextScript : clickScript;
    const args = action.type === "type_text" ? [action.app, action.text] : [action.app, String(action.x), String(action.y)];
    try {
      await this.command("/usr/bin/osascript", ["-e", script, "--", ...args], commandOptions());
      return action.type === "type_text" ? { characters_typed: action.text.length } : { x: action.x, y: action.y };
    } catch {
      throw new AutomationError("accessibility_permission_required", "Enable Accessibility for NeuroNet before clicking or typing in applications");
    }
  }
}

function commandOptions(timeout = 20_000) {
  return { timeout, maxBuffer: 64 * 1024 };
}

const typeTextScript = `on run argv
  set appName to item 1 of argv
  set bodyText to item 2 of argv
  tell application "System Events"
    tell process appName
      set frontmost to true
      keystroke bodyText
    end tell
  end tell
end run`;

const clickScript = `on run argv
  set appName to item 1 of argv
  set clickX to (item 2 of argv) as integer
  set clickY to (item 3 of argv) as integer
  tell application "System Events"
    tell process appName
      set frontmost to true
      click at {clickX, clickY}
    end tell
  end tell
end run`;
