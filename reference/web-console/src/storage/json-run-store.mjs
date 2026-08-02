import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export class JsonRunStore {
  constructor(file) { this.file = file; }
  async save(run) {
    const runs = await this.#read();
    runs.unshift(run);
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify(runs, null, 2));
  }
  async list() { return this.#read(); }
  async get(id) { return (await this.#read()).find(run => run.id === id) ?? null; }
  async #read() {
    try { return JSON.parse(await readFile(this.file, "utf8")); } catch (error) { if (error.code === "ENOENT") return []; throw error; }
  }
}
