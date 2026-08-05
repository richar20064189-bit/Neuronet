export class TaskStateStore {
  constructor() { this.tasks = new Map(); }
  create(id, correlationId) { if (this.tasks.has(id)) return false; this.tasks.set(id, { state: "requested", correlationId }); return true; }
  get(id) { return this.tasks.get(id) ?? null; }
  transition(id, correlationId, allowed, next) { const task = this.get(id); if (!task || task.correlationId !== correlationId || !allowed.includes(task.state)) return false; task.state = next; return true; }
}
