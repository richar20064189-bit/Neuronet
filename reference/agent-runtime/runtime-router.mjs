import { AgentRuntimeError } from "./runtime-error.mjs";

export class AgentRuntimeRouter {
  constructor({ runtimes, defaultMode = "live" } = {}) {
    if (!runtimes || typeof runtimes !== "object" || Array.isArray(runtimes)) throw new TypeError("runtimes is required");
    this.runtimes = new Map(Object.entries(runtimes));
    if (!this.runtimes.has(defaultMode)) throw new TypeError(`Default Agent Runtime mode ${defaultMode} is not registered`);
    this.defaultMode = defaultMode;
  }

  get driverMode() {
    return this.defaultMode;
  }

  get driverModes() {
    return [...this.runtimes.keys()];
  }

  get skills() {
    return this.#runtime(this.defaultMode).skills;
  }

  get tools() {
    return this.#runtime(this.defaultMode).tools;
  }

  async start(input = {}) {
    const mode = input.driver_mode ?? this.defaultMode;
    const { driver_mode: _ignored, ...request } = input;
    return this.#runtime(mode).start(request);
  }

  async get(id) {
    return this.#runtime(this.defaultMode).get(id);
  }

  async list() {
    return this.#runtime(this.defaultMode).list();
  }

  async pause(id) { return this.#forRun(id, "pause"); }
  async resume(id) { return this.#forRun(id, "resume"); }
  async cancel(id) { return this.#forRun(id, "cancel"); }
  async approve(id) { return this.#forRun(id, "approve"); }
  async reject(id) { return this.#forRun(id, "reject"); }

  async #forRun(id, action) {
    const run = await this.get(id);
    if (!run) throw new AgentRuntimeError("agent_run_not_found", `Agent run ${id} was not found`);
    return this.#runtime(run.driver_mode ?? "reference")[action](id);
  }

  #runtime(mode) {
    const runtime = this.runtimes.get(mode);
    if (!runtime) throw new AgentRuntimeError("invalid_driver_mode", `Agent Runtime driver mode ${mode} is not available`);
    return runtime;
  }
}
