import { randomUUID } from "node:crypto";
import { BrowserTaskRecorder } from "./browser-task-recorder.mjs";
import { AutomationError } from "../workflow-store.mjs";

export class TaskLearningService {
  constructor({ automationService, recorder = new BrowserTaskRecorder(), idFactory = randomUUID, clock = () => new Date().toISOString() }) {
    this.automationService = automationService;
    this.recorder = recorder;
    this.idFactory = idFactory;
    this.clock = clock;
    this.active = null;
  }

  async start({ name, start_url: startUrl, schedule_time: scheduleTime = "08:00", timezone = "UTC" }) {
    if (this.active) throw new AutomationError("learning_session_active", "Finish or cancel the current teaching session first");
    const title = required(name, "name").slice(0, 100);
    const session = await this.recorder.start({ startUrl: required(startUrl, "start_url") });
    this.active = { session, name: title, scheduleTime: required(scheduleTime, "schedule_time"), timezone: required(timezone, "timezone") };
    return this.status();
  }

  async status() {
    if (!this.active) return { status: "idle", session: null };
    return { status: "recording", session: { ...(await this.active.session.snapshot()), name: this.active.name } };
  }

  async stop(sessionId) {
    const active = this.#requireActive(sessionId);
    try {
      const plan = await active.session.stop();
      const workflow = await this.automationService.learnBrowserTask({
        name: active.name,
        plan,
        schedule_time: active.scheduleTime,
        timezone: active.timezone,
      });
      return { workflow, plan };
    } finally {
      this.active = null;
    }
  }

  async cancel(sessionId) {
    const active = this.#requireActive(sessionId);
    await active.session.close();
    this.active = null;
    return { status: "cancelled" };
  }

  async close() {
    if (!this.active) return;
    await this.active.session.close();
    this.active = null;
  }

  #requireActive(sessionId) {
    if (!this.active || this.active.session.id !== sessionId) {
      throw new AutomationError("learning_session_not_found", "Learning session was not found");
    }
    return this.active;
  }
}

function required(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new AutomationError("invalid_learning_request", `${field} is required`);
  return value.trim();
}
