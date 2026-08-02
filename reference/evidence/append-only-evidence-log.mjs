import { randomUUID } from "node:crypto";
import { CoreFlowError, copy, requireNonEmptyString } from "../kernel/core-flow-error.mjs";

export class InMemoryEvidenceStore {
  #events = [];

  async append(event) {
    this.#events.push(copy(event));
  }

  async list() {
    return this.#events.map(copy);
  }
}

export class AppendOnlyEvidenceLog {
  constructor({ store = new InMemoryEvidenceStore(), idFactory = randomUUID, clock = () => new Date().toISOString() } = {}) {
    this.store = store;
    this.idFactory = idFactory;
    this.clock = clock;
  }

  async append(event) {
    const input = validateEvidence(event);
    const persisted = { event_id: this.idFactory(), ...input, recorded_at: this.clock() };
    try {
      await this.store.append(persisted);
    } catch (error) {
      throw new CoreFlowError("evidence_write_failed", "Evidence could not be written", error);
    }
    return copy(persisted);
  }

  async listByCorrelation(correlationId) {
    const id = requireNonEmptyString(correlationId, "invalid_correlation_id", "correlation_id");
    return (await this.store.list()).filter((event) => event.correlation_id === id);
  }
}

function validateEvidence(event) {
  if (!event || typeof event !== "object") throw new CoreFlowError("invalid_evidence", "event must be an object");
  const evidence = {
    correlation_id: requireNonEmptyString(event.correlation_id, "invalid_evidence", "correlation_id"),
    event_type: requireNonEmptyString(event.event_type, "invalid_evidence", "event_type"),
    data: event.data && typeof event.data === "object" && !Array.isArray(event.data) ? copy(event.data) : null,
  };
  if (!evidence.data) throw new CoreFlowError("invalid_evidence", "data must be an object");
  if (event.invocation_id !== undefined) evidence.invocation_id = requireNonEmptyString(event.invocation_id, "invalid_evidence", "invocation_id");
  if (event.operation_id !== undefined) evidence.operation_id = requireNonEmptyString(event.operation_id, "invalid_evidence", "operation_id");
  return evidence;
}
