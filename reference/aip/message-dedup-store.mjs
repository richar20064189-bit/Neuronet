import { canonicalJson } from "./canonical-json.mjs";
export class MessageDedupStore {
  constructor({ windowMs = 300000, now = () => Date.now() } = {}) { this.windowMs = windowMs; this.now = now; this.entries = new Map(); }
  get(message) { this.prune(); const entry = this.entries.get(`${message.sender}\u0000${message.message_id}`); if (!entry) return null; return entry.fingerprint === canonicalJson(message) ? { kind: "duplicate", responses: structuredClone(entry.responses) } : { kind: "conflict" }; }
  put(message, responses) { this.prune(); this.entries.set(`${message.sender}\u0000${message.message_id}`, { fingerprint: canonicalJson(message), responses: structuredClone(responses), expires: this.now() + this.windowMs }); }
  prune() { for (const [key, value] of this.entries) if (value.expires <= this.now()) this.entries.delete(key); }
}
