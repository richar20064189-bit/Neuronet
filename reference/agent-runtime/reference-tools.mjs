import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { AipCoreAdapter } from "../aip/aip-core-adapter.mjs";
import { referenceAgents } from "../kernel/reference-agents.mjs";
import { AgentRuntimeError } from "./runtime-error.mjs";
import { ReferenceBrowserEnvironment, ReferenceComputerEnvironment } from "./environments.mjs";
import { ToolRegistry } from "./tool-registry.mjs";

const execFileAsync = promisify(execFile);
const defaultWorkspaceRoot = fileURLToPath(new URL("./data/workspace/", import.meta.url));
const secretPattern = /\b(password|passcode|token|access[_ -]?token|authorization|credential|secret|api[_ -]?key|system[_ -]?prompt)\b/i;

export function createReferenceToolRegistry({
  browser = new ReferenceBrowserEnvironment(),
  computer = new ReferenceComputerEnvironment(),
  workspaceRoot = defaultWorkspaceRoot,
  aipAdapterFactory,
  idFactory = randomUUID,
  clock = () => new Date().toISOString(),
  command = execFileAsync,
} = {}) {
  const registry = new ToolRegistry();
  registry.register(tool("browser.open", "Open the replaceable browser environment.", "low", {}, async (input, context) => browser.open(input, context)));
  registry.register(tool("browser.navigate", "Navigate the browser environment to a public HTTPS page.", "low", { url: "string" }, async (input, context) => browser.navigate({ url: required(input.url, "url") }, context)));
  registry.register(tool("browser.read", "Read the current browser observation without changing external state.", "low", { query: "string?", mode: "string?" }, async (input, context) => browser.read(input, context)));
  registry.register(tool("browser.click", "Click an explicitly approved browser target.", "high", { target: "string" }, async (input, context) => browser.click({ target: required(input.target, "target") }, context)));
  registry.register(tool("browser.type", "Type non-secret text into the browser environment.", "medium", { selector: "string", text: "string" }, async (input, context) => {
    const text = safeText(input.text, "text");
    return browser.type({ selector: required(input.selector, "selector"), text }, context);
  }));

  registry.register(tool("computer.observe", "Observe the replaceable computer environment.", "low", {}, async () => computer.observe()));
  registry.register(tool("computer.click", "Click an explicitly approved computer coordinate.", "high", { x: "integer", y: "integer" }, async (input) => computer.click(input)));
  registry.register(tool("computer.type", "Type approved non-secret text in the computer environment.", "high", { text: "string" }, async (input) => computer.type({ text: safeText(input.text, "text") })));
  registry.register(tool("computer.wait", "Wait inside the computer environment.", "low", { duration_ms: "integer" }, async (input) => computer.wait(input)));

  registry.register(tool("file.read", "Read a UTF-8 file inside the Agent Runtime workspace.", "low", { path: "string" }, async (input) => {
    const resolved = safeWorkspacePath(workspaceRoot, input.path);
    const content = await readFile(resolved, "utf8");
    if (Buffer.byteLength(content) > 256 * 1024) throw new AgentRuntimeError("file_too_large", "Runtime files are limited to 256 KiB");
    return { path: path.relative(workspaceRoot, resolved), content };
  }));
  registry.register(tool("file.write", "Write a UTF-8 file inside the Agent Runtime workspace.", "medium", { path: "string", content: "string" }, async (input) => {
    const content = safeText(input.content, "content", 256 * 1024);
    const resolved = safeWorkspacePath(workspaceRoot, input.path);
    await mkdir(path.dirname(resolved), { recursive: true });
    await writeFile(resolved, content, { mode: 0o600 });
    return { path: path.relative(workspaceRoot, resolved), bytes: Buffer.byteLength(content), saved: true };
  }));

  registry.register(tool("shell.execute", "Execute one command from the minimal reference allowlist without a shell.", "high", { command: "string", args: "string[]" }, async (input) => {
    const executable = shellExecutable(required(input.command, "command"));
    const args = Array.isArray(input.args) ? input.args.map((entry) => safeText(entry, "args", 500)) : [];
    if (args.length > 20) throw new AgentRuntimeError("shell_arguments_invalid", "shell.execute accepts at most 20 arguments");
    await mkdir(workspaceRoot, { recursive: true });
    const result = await command(executable, args, { cwd: workspaceRoot, timeout: 5_000, maxBuffer: 64 * 1024 });
    return { command: path.basename(executable), exit_code: 0, stdout: String(result.stdout ?? "").slice(0, 32_000), stderr: String(result.stderr ?? "").slice(0, 32_000) };
  }));

  registry.register(tool("agent.invoke", "Invoke a known local agent through AIP Core and return its messages as an observation.", "low", { agent_id: "string", capability: "string", goal: "string" }, async (input, context) => {
    const agentId = required(input.agent_id, "agent_id");
    const capability = required(input.capability, "capability");
    const goal = required(input.goal, "goal");
    const agent = referenceAgents.find((candidate) => candidate.agent_id === agentId && candidate.capabilities.includes(capability));
    if (!agent) throw new AgentRuntimeError("agent_not_found", `No known local agent provides ${capability}`);
    const adapter = aipAdapterFactory ? aipAdapterFactory(agent) : new AipCoreAdapter({ agents: [agent], idFactory, clock });
    const request = {
      aip_version: "aip/0.1",
      message_id: idFactory(),
      correlation_id: context.correlation_id,
      message_type: "task.request",
      sent_at: clock(),
      sender: `agent-runtime:${context.run_id}`,
      recipient: agent.agent_id,
      payload: { goal, requested_capability: capability, input_references: [] },
    };
    const responses = await adapter.handle(request);
    const terminal = responses.find((message) => ["task.result", "task.error"].includes(message.message_type));
    if (!terminal) throw new AgentRuntimeError("invalid_aip_response", "AIP agent invocation did not return a terminal message");
    return {
      correlation_id: request.correlation_id,
      task_id: terminal.task_id,
      message_id: request.message_id,
      aip_messages: [request, ...responses],
      terminal_type: terminal.message_type,
      result: terminal.payload,
    };
  }));
  return registry;
}

function tool(name, description, riskLevel, properties, execute) {
  return {
    name,
    description,
    risk_level: riskLevel,
    input_schema: { type: "object", additionalProperties: false, properties },
    execute,
  };
}

function safeWorkspacePath(root, value) {
  const relative = required(value, "path");
  if (path.isAbsolute(relative) || relative.includes("\0")) throw new AgentRuntimeError("file_path_blocked", "Runtime file paths must be relative");
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, relative);
  if (resolved !== resolvedRoot && !resolved.startsWith(`${resolvedRoot}${path.sep}`)) throw new AgentRuntimeError("file_path_blocked", "Runtime file path escapes the approved workspace");
  return resolved;
}

function shellExecutable(name) {
  const allowed = { date: "/bin/date", echo: "/bin/echo" };
  const executable = allowed[name];
  if (!executable) throw new AgentRuntimeError("shell_command_blocked", `Command ${name} is not in the reference allowlist`);
  return executable;
}

function safeText(value, field, maximum = 2_000) {
  const text = required(value, field);
  if (text.length > maximum) throw new AgentRuntimeError("invalid_tool_input", `${field} is too long`);
  if (secretPattern.test(text)) throw new AgentRuntimeError("secret_input_blocked", `${field} appears to contain sensitive data`);
  return text;
}

function required(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new AgentRuntimeError("invalid_tool_input", `${field} must be a non-empty string`);
  return value.trim();
}
