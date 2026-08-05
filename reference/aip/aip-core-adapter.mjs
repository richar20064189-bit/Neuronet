import { randomUUID } from "node:crypto";
import { InMemoryAgentRegistry } from "../registry/in-memory-agent-registry.mjs";
import { CapabilityDiscovery } from "../discovery/capability-discovery.mjs";
import { LocalAgentInvoker } from "../invocation/local-agent-invoker.mjs";
import { AppendOnlyEvidenceLog } from "../evidence/append-only-evidence-log.mjs";
import { referenceAgents } from "../kernel/reference-agents.mjs";
import { validateEnvelope, validatePayload } from "./envelope-validator.mjs";
import { MessageDedupStore } from "./message-dedup-store.mjs";
import { TaskStateStore } from "./task-state-store.mjs";
import { sanitize } from "./sanitize.mjs";

export class AipCoreAdapter {
  constructor({ agents = referenceAgents, idFactory = randomUUID, clock = () => new Date().toISOString(), registry = new InMemoryAgentRegistry(), evidence = new AppendOnlyEvidenceLog(), dedup = new MessageDedupStore(), states = new TaskStateStore(), discovery, invocation } = {}) {
    Object.assign(this, { agents, idFactory, clock, registry, evidence, dedup, states });
    this.discovery = discovery ?? new CapabilityDiscovery(registry);
    this.invocation = invocation ?? new LocalAgentInvoker(registry);
    this.ready = Promise.all(agents.map((agent) => registry.register(agent)));
  }
  async handle(message) {
    await this.ready;
    const envelope = validateEnvelope(message);
    if (!envelope.valid) return [this.protocolError(message, envelope.code, envelope.summary)];
    const prior = this.dedup.get(message);
    if (prior?.kind === "duplicate") return prior.responses;
    if (prior?.kind === "conflict") return [this.protocolError(message, "message_id_conflict", "message_id conflicts with a previous message")];
    const payload = validatePayload(message);
    if (!payload.valid) return [this.protocolError(message, payload.code, payload.summary)];
    let responses;
    if (message.message_type === "capability.query") responses = [await this.query(message)];
    else if (message.message_type === "task.request") responses = await this.request(message);
    else if (message.message_type === "task.cancel") responses = [await this.cancel(message)];
    else if (message.message_type.startsWith("task.")) responses = [this.taskError(message, "invalid_task_state", "Inbound task lifecycle message is not accepted by this reference")];
    else if (message.message_type === "protocol.error" || message.message_type === "capability.result") responses = [];
    else responses = [this.protocolError(message, "unsupported_message_type", "Unsupported message type")];
    this.dedup.put(message, responses); return responses;
  }
  async query(message) { const candidates = await this.discovery.search({ capability: message.payload.capability, aip_version: message.payload.aip_version }); return this.reply(message, "capability.result", { capability: message.payload.capability, aip_version: "aip/0.1", candidates }); }
  async request(message) { const taskId = message.task_id || this.idFactory(); if (!this.states.create(taskId, message.correlation_id)) return [this.taskError({ ...message, task_id: taskId }, "invalid_task_state", "task_id already exists")]; const candidates = await this.discovery.search({ capability: message.payload.requested_capability, aip_version: "aip/0.1" }); if (!candidates.length) { this.states.transition(taskId, message.correlation_id, ["requested"], "failed"); return [this.taskError({ ...message, task_id: taskId }, "capability_unavailable", "No compatible agent is available")]; }
    const accepted = this.reply({ ...message, task_id: taskId }, "task.accepted", { status: "accepted" }, taskId); this.states.transition(taskId, message.correlation_id, ["requested"], "accepted");
    try {
      const result = await this.invocation.invoke({ invocation_id: this.idFactory(), task_id: taskId, agent_id: candidates[0].agent_id, aip_version: "aip/0.1", goal: message.payload.goal, requested_capability: message.payload.requested_capability, correlation_id: message.correlation_id, created_at: this.clock() });
      if (result?.status === "pending") return [accepted];
      await this.appendEvidence({ correlation_id: message.correlation_id, event_type: "task.result_received", data: { task_id: taskId, status: result.status } });
      this.states.transition(taskId, message.correlation_id, ["accepted"], "completed");
      return [accepted, this.reply(message, "task.result", { status: result.status, summary: result.summary, limitations: result.limitations, output_references: result.output_references }, taskId)];
    } catch (error) {
      this.states.transition(taskId, message.correlation_id, ["accepted"], "failed");
      return [accepted, this.taskError({ ...message, task_id: taskId }, error.code || "invocation_failed", "Task invocation failed")];
    }
  }
  async cancel(message) { const task = this.states.get(message.task_id); if (!task || task.correlationId !== message.correlation_id) return this.taskError(message, "invalid_task_state", "Unknown task"); if (!this.states.transition(message.task_id, message.correlation_id, ["requested", "accepted"], "cancelled")) return this.taskError(message, "invalid_task_state", "Task cannot be cancelled in its current state"); return this.reply(message, "task.cancel", { reason: message.payload.reason }, message.task_id); }
  async appendEvidence(event) { return this.evidence.append({ ...event, data: sanitize(event.data) }); }
  reply(request, type, payload, taskId) { return { aip_version: "aip/0.1", message_id: this.idFactory(), correlation_id: request.correlation_id, message_type: type, sent_at: this.clock(), sender: request.recipient, recipient: request.sender, ...(taskId ? { task_id: taskId } : {}), payload }; }
  protocolError(request, code, summary) { return this.reply({ correlation_id: request?.correlation_id || "unavailable", recipient: request?.sender || "agent:unknown", sender: request?.recipient || "agent:reference" }, "protocol.error", sanitize({ code, summary, recoverable: false, ...(request?.message_id ? { related_message_id: request.message_id } : {}) })); }
  taskError(request, code, summary) { return this.reply(request, "task.error", sanitize({ code, summary, recoverable: false }), request.task_id); }
}
