import { randomUUID } from "node:crypto";
import { AipCoreAdapter } from "../aip/aip-core-adapter.mjs";
import { sanitize } from "../aip/sanitize.mjs";
import { referenceAgents } from "../kernel/reference-agents.mjs";
import { AutomationToolInvoker, browserOperatorAgent, computerControllerAgent, macOperatorAgent, webReaderAgent } from "./automation-tool-invoker.mjs";
import { SafeWebReader } from "./web-reader.mjs";
import { BrowserTaskRunner } from "./browser/browser-task-runner.mjs";
import { MacTaskRunner } from "./mac/mac-task-runner.mjs";
import { MacComputerController } from "./computer/mac-computer-controller.mjs";
import { AutomationError } from "./workflow-store.mjs";
import { CapabilityAgentProvisioner } from "./capability-agent-provisioner.mjs";

export class WorkflowEngine {
  constructor({
    store,
    agents = [...referenceAgents, webReaderAgent, browserOperatorAgent, macOperatorAgent, computerControllerAgent],
    idFactory = randomUUID,
    clock = () => new Date().toISOString(),
    adapterFactory,
    webReader = new SafeWebReader(),
    browserRunner = new BrowserTaskRunner(),
    macRunner = new MacTaskRunner(),
    computerController = new MacComputerController(),
    agentProvisioner = new CapabilityAgentProvisioner(),
  }) {
    this.store = store;
    this.agents = structuredClone(agents);
    this.idFactory = idFactory;
    this.clock = clock;
    this.agentProvisioner = agentProvisioner;
    this.adapterFactory = adapterFactory ?? ((agent, step, { onProgress, approvedActions, visualReview } = {}) => new AipCoreAdapter({
      agents: [agent],
      ...(step.action ? { invocation: new AutomationToolInvoker({ step, webReader, browserRunner, macRunner, computerController, onProgress, approvedActions, visualReview }) } : {}),
    }));
  }

  async execute(workflowId, { onEvent = () => {}, trigger = "manual", approvedActions = [], visualReview = false } = {}) {
    const workflow = await this.store.getWorkflow(workflowId);
    if (!workflow) throw new AutomationError("workflow_not_found", `Workflow ${workflowId} was not found`);

    const executionId = this.idFactory();
    const correlationId = `workflow:${executionId}`;
    const startedAt = this.clock();
    const execution = {
      execution_id: executionId,
      correlation_id: correlationId,
      workflow_id: workflow.id,
      workflow_name: workflow.name,
      trigger,
      started_at: startedAt,
      completed_at: null,
      duration_ms: null,
      status: "running",
      result: null,
      steps: [],
      timeline: [],
      messages: [],
      evidence: [],
    };

    const emit = async (eventType, detail = {}) => {
      const event = {
        sequence: execution.timeline.length + 1,
        event_type: eventType,
        recorded_at: this.clock(),
        ...sanitize(detail),
      };
      execution.timeline.push(event);
      await onEvent(structuredClone(event));
      return event;
    };

    await emit("workflow.started", { workflow_id: workflow.id, execution_id: executionId });
    await this.store.putExecution(execution);

    try {
      for (const [index, step] of workflow.steps.entries()) {
        const resolution = this.#resolveAgent(step);
        const agent = resolution.agent;
        if (resolution.provisioned) {
          this.agents.push(structuredClone(agent));
          await emit("agent.provisioned", {
            agent_id: agent.agent_id,
            capability: step.capability,
            endpoint: agent.endpoint,
          });
        }
        const stepRecord = {
          index: index + 1,
          agent_id: agent.agent_id,
          capability: step.capability,
          task_id: null,
          status: "running",
          result: null,
          ...(resolution.provisioned ? { agent_provisioned: true } : {}),
        };
        execution.steps.push(stepRecord);
        await emit("workflow.step_started", {
          step: index + 1,
          agent_id: agent.agent_id,
          capability: step.capability,
        });

        const request = this.#taskRequest({ workflow, step, agent, correlationId, index });
        execution.messages.push(request);
        await emit("task.request", { step: index + 1, message: request });

        const adapter = this.adapterFactory(structuredClone(agent), structuredClone(step), {
          approvedActions,
          visualReview,
          onProgress: async (progress) => {
            const { event_type: eventType, ...detail } = progress;
            await emit(eventType, { step: index + 1, agent_id: agent.agent_id, ...detail });
          },
        });
        const responses = await adapter.handle(request);
        if (!Array.isArray(responses) || responses.length === 0) {
          throw new AutomationError("invalid_aip_response", `Step ${index + 1} returned no AIP response`);
        }

        for (const response of responses) {
          execution.messages.push(response);
          stepRecord.task_id ??= response.task_id ?? null;
          await emit(response.message_type, { step: index + 1, message: response });
        }

        const accepted = responses.find((message) => message.message_type === "task.accepted");
        const terminal = responses.find((message) => ["task.result", "task.error"].includes(message.message_type));
        if (!accepted || !terminal || !accepted.task_id || terminal.task_id !== accepted.task_id) {
          throw new AutomationError("invalid_aip_response", `Step ${index + 1} returned an invalid AIP lifecycle`);
        }

        stepRecord.task_id = accepted.task_id;
        stepRecord.status = terminal.message_type === "task.result" ? "completed" : "failed";
        stepRecord.result = sanitize(terminal.payload);
        const toolOutput = adapter.invocation?.outputFor?.(stepRecord.task_id);
        if (toolOutput) stepRecord.output = sanitize(toolOutput);
        execution.evidence.push(...await adapter.evidence.listByCorrelation(correlationId));
        await this.store.putExecution(execution);

        if (terminal.message_type === "task.error") {
          throw new AutomationError(terminal.payload.code, terminal.payload.summary);
        }

        if (index < workflow.steps.length - 1) {
          await emit("workflow.next_step", { completed_step: index + 1, next_step: index + 2 });
        }
      }

      execution.status = "completed";
      execution.result = {
        summary: `${workflow.name} completed ${execution.steps.length} sequential steps`,
        final_output: execution.steps.at(-1)?.result ?? null,
      };
      await emit("workflow.completed", { execution_id: executionId, result: execution.result });
    } catch (error) {
      execution.status = "failed";
      execution.result = {
        code: error?.code || "workflow_failed",
        summary: error instanceof Error ? error.message : "Workflow execution failed",
      };
      await emit("workflow.failed", { execution_id: executionId, error: execution.result });
    }

    execution.completed_at = this.clock();
    execution.duration_ms = Math.max(0, Date.parse(execution.completed_at) - Date.parse(execution.started_at));
    await this.store.putExecution(execution);
    return structuredClone(execution);
  }

  #resolveAgent(step) {
    const { agent, provisioned } = this.agentProvisioner.resolve(step, this.agents);
    if (agent.availability !== "available") throw new AutomationError("agent_unavailable", `Agent ${step.agent} is unavailable`);
    if (!agent.capabilities.includes(step.capability)) {
      throw new AutomationError("capability_unavailable", `Agent ${step.agent} does not declare ${step.capability}`);
    }
    return { agent, provisioned };
  }

  #taskRequest({ workflow, step, agent, correlationId, index }) {
    const goal = step.action?.type === "web.read"
      ? `Read ${step.action.url}${step.action.match ? ` and find “${step.action.match}”` : ""}`
      : step.action?.type === "browser.replay"
        ? `Replay ${step.action.plan.actions.length} approved browser actions from ${step.action.plan.start_url}`
        : step.action?.type === "mac.perform"
          ? `Perform ${step.action.plan.actions.length} approved macOS application actions`
          : step.action?.type === "computer.perform"
            ? `Perform ${step.action.plan.actions.length} approved typed computer actions`
        : `Execute ${workflow.name} step ${index + 1} with ${agent.name}`;
    return {
      aip_version: "aip/0.1",
      message_id: this.idFactory(),
      correlation_id: correlationId,
      message_type: "task.request",
      sent_at: this.clock(),
      sender: `workflow:${workflow.id}`,
      recipient: agent.agent_id,
      payload: {
        goal,
        requested_capability: step.capability,
        input_references: [],
      },
    };
  }
}
