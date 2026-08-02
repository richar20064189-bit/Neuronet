import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export class JsonEvidenceLog {
  constructor(file) { this.file = file; }
  async append({ runId, stage, data }) {
    const events = await this.#read();
    const event = { id: randomUUID(), runId, stage, recordedAt: new Date().toISOString(), data };
    events.push(event);
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify(events, null, 2));
    return event;
  }
  async #read() {
    try { return JSON.parse(await readFile(this.file, "utf8")); } catch (error) { if (error.code === "ENOENT") return []; throw error; }
  }
}
