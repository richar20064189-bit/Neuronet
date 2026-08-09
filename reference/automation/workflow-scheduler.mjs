export class WorkflowScheduler {
  #timer = null;

  constructor({ service, clock = () => new Date(), intervalMs = 30_000, logger = () => {} }) {
    this.service = service;
    this.clock = clock;
    this.intervalMs = intervalMs;
    this.logger = logger;
  }

  start() {
    if (this.#timer) return;
    this.#timer = setInterval(() => this.tick().catch((error) => this.logger(error)), this.intervalMs);
    this.#timer.unref?.();
  }

  stop() {
    clearInterval(this.#timer);
    this.#timer = null;
  }

  async tick(now = this.clock()) {
    const workflows = await this.service.listWorkflows();
    const { history } = await this.service.historyView();
    const started = [];
    for (const workflow of workflows) {
      if (workflow.status !== "active" || workflow.schedule?.kind !== "daily" || this.service.isRunning(workflow.id)) continue;
      const local = zonedParts(now, workflow.schedule.timezone);
      if (`${local.hour}:${local.minute}` < workflow.schedule.time) continue;
      const alreadyRan = history.some((execution) => execution.workflow_id === workflow.id && execution.trigger === "schedule" && zonedParts(new Date(execution.started_at), workflow.schedule.timezone).date === local.date);
      if (alreadyRan) continue;
      started.push(await this.service.run(workflow.id, { trigger: "schedule" }));
    }
    return started;
  }
}

function zonedParts(date, timezone) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: parts.hour, minute: parts.minute };
}
