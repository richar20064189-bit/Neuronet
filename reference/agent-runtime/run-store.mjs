import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { AgentRuntimeError } from "./runtime-error.mjs";

export class InMemoryAgentRunStore {
  #runs = new Map();

  async put(run) {
    this.#runs.set(run.id, structuredClone(run));
    return structuredClone(run);
  }

  async get(id) {
    const run = this.#runs.get(id);
    return run ? structuredClone(run) : null;
  }

  async list() {
    return [...this.#runs.values()]
      .sort((left, right) => right.created_at.localeCompare(left.created_at))
      .map((run) => structuredClone(run));
  }
}

export class JsonAgentRunStore {
  #writeQueue = Promise.resolve();

  constructor({ file }) {
    if (typeof file !== "string" || !file) throw new TypeError("file is required");
    this.file = file;
  }

  async put(run) {
    const record = structuredClone(run);
    await this.#enqueue(async () => {
      const runs = await this.list();
      const index = runs.findIndex((candidate) => candidate.id === record.id);
      if (index === -1) runs.unshift(record);
      else runs[index] = record;
      await atomicWrite(this.file, { schema_version: "agent-runs/0.1", runs });
    });
    return structuredClone(record);
  }

  async get(id) {
    return (await this.list()).find((run) => run.id === id) ?? null;
  }

  async list() {
    try {
      const document = JSON.parse(await readFile(this.file, "utf8"));
      if (document?.schema_version !== "agent-runs/0.1" || !Array.isArray(document.runs)) throw new AgentRuntimeError("invalid_agent_run_store", "Agent run store is invalid");
      return document.runs.map((run) => structuredClone(run));
    } catch (error) {
      if (error?.code === "ENOENT") return [];
      throw error;
    }
  }

  async #enqueue(operation) {
    const pending = this.#writeQueue.then(operation, operation);
    this.#writeQueue = pending.catch(() => {});
    return pending;
  }
}

async function atomicWrite(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, file);
}
