const ROUTES = {
  overview: { label: "Overview", eyebrow: "System overview" },
  workflows: { label: "Workflows", eyebrow: "Automation engine" },
  "agent-runs": { label: "Agent Runs", eyebrow: "Agent runtime" },
  agents: { label: "Agents", eyebrow: "Local registry" },
  tasks: { label: "Tasks", eyebrow: "Task operations" },
  evidence: { label: "Evidence", eyebrow: "Audit trail" },
  inspector: { label: "AIP Inspector", eyebrow: "Protocol messages" },
  conformance: { label: "Conformance", eyebrow: "Compatibility suite" },
  settings: { label: "Settings", eyebrow: "Console configuration" },
};

const state = {
  snapshot: null,
  automation: {
    workflows: [],
    history: [],
    metrics: { running: 0, completed_today: 0, failed_today: 0, average_duration_ms: 0, last_execution: null },
  },
  agentRuntime: { runs: [], skills: [], tools: [], driver_mode: "live", driver_modes: ["live", "reference"] },
  selectedAgentRun: null,
  agentRunBusy: false,
  agentRunNotice: null,
  agentGoal: "Busca computadora Dell en Kemik https://www.kemik.gt/ y resume las opciones sin comprar.",
  agentDriverMode: "live",
  learning: { status: "idle", session: null },
  computer: { platform: "unknown", available: false, accessibility: false, screen_recording: "test_required", allowed_apps: [], policy: "computer-control/0.1" },
  computerBusy: false,
  computerNotice: null,
  learningAction: false,
  ai: { status: "not_configured", persistence: "memory_only", providers: [] },
  aiBusy: false,
  aiNotice: null,
  aiAnalysis: null,
  aiInstruction: "",
  aiProvider: "auto",
  aiConfigDraft: { provider: "openrouter", model: "openrouter/free" },
  selectedWorkflow: null,
  running: false,
  liveTimeline: [],
  streamError: null,
  workflowNotice: null,
  lastExecution: null,
  teachDraft: {
    name: "",
    url: "",
    match: "",
    schedule_time: "08:00",
  },
  learningDraft: {
    name: "",
    start_url: "",
    schedule_time: "08:00",
  },
  loading: true,
  error: null,
};

const pageContent = document.querySelector("#page-content");
const routeLabel = document.querySelector("#route-label");
const menuButton = document.querySelector("#menu-button");
const sidebarScrim = document.querySelector("#sidebar-scrim");
const sidebarVersion = document.querySelector("#sidebar-version");
const protocolVersion = document.querySelector("#protocol-version");
const runtimeState = document.querySelector("#runtime-state");

function escapeHtml(value = "") {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[character]);
}

function provenance(value = { kind: "DERIVED" }) {
  const kind = ["REAL", "DERIVED", "MOCK"].includes(value.kind) ? value.kind : "DERIVED";
  const title = [value.source, value.explanation].filter(Boolean).join(" — ");
  return `<span class="provenance provenance--${kind.toLowerCase()}" title="${escapeHtml(title)}"><span aria-hidden="true"></span>${kind}</span>`;
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return String(value);
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatDuration(value) {
  const milliseconds = Number(value);
  if (!Number.isFinite(milliseconds)) return "Not available";
  if (milliseconds < 1000) return `${milliseconds} ms`;
  return `${(milliseconds / 1000).toFixed(2)} s`;
}

function statusBadge(value) {
  const normalized = String(value || "unknown").toLowerCase();
  const tone = ["passed", "available", "operational", "completed"].includes(normalized)
    ? "success"
    : ["failed", "error", "cancelled", "attention"].includes(normalized)
      ? "danger"
      : "neutral";
  return `<span class="status-badge status-badge--${tone}"><span aria-hidden="true"></span>${escapeHtml(value)}</span>`;
}

function sourceNote(source) {
  return `<div class="source-note">${provenance(source)}<span>${escapeHtml(source.source)}</span></div>`;
}

function pageHeader(route, description, source) {
  const meta = ROUTES[route];
  return `
    <header class="page-header">
      <div>
        <p class="eyebrow">${meta.eyebrow}</p>
        <h1>${meta.label}</h1>
        <p class="page-description">${description}</p>
      </div>
      ${sourceNote(source)}
    </header>`;
}

function loadingPage(route) {
  return `
    ${pageHeader(route, "Reading local NeuroNet artifacts without external calls.", {
      kind: "DERIVED",
      source: "/api/console/snapshot",
      explanation: "Loading a same-origin, read-only local snapshot.",
    })}
    <section class="placeholder-panel" aria-live="polite">
      <div class="placeholder-code placeholder-code--loading" aria-hidden="true">···</div>
      <div class="placeholder-copy"><h2>Loading local data</h2><p>The Console is reading the registry declarations, persisted local records and the latest conformance report.</p></div>
    </section>`;
}

function errorPage(route) {
  return `
    ${pageHeader(route, "The local snapshot could not be loaded.", {
      kind: "DERIVED",
      source: "/api/console/snapshot",
      explanation: "Safe local read failure; no success state is inferred.",
    })}
    <section class="placeholder-panel" role="alert">
      <div class="placeholder-code placeholder-code--error" aria-hidden="true">!</div>
      <div class="placeholder-copy">
        <h2>Local data unavailable</h2>
        <p>${escapeHtml(state.error || "The Console could not read its local sources.")}</p>
        <button class="secondary-button" id="retry-load" type="button">Retry local read</button>
      </div>
    </section>`;
}

function renderOverview(snapshot) {
  const moduleCards = snapshot.modules.map((module) => `
    <article class="module-card">
      <div class="module-card__header">
        <span class="module-code">${escapeHtml(module.code)}</span>
        ${provenance(module.provenance)}
      </div>
      <h3>${escapeHtml(module.name)}</h3>
      <div class="module-state"><span aria-hidden="true"></span>${escapeHtml(module.state)}</div>
      <p>${escapeHtml(module.detail)}</p>
    </article>`).join("");
  const recent = [...snapshot.evidence].slice(-5).reverse();
  const recentEvents = recent.length
    ? `<div class="record-list">${recent.map((event) => `
        <article class="record-row">
          <span class="record-symbol" aria-hidden="true">EV</span>
          <div class="record-main">
            <div class="record-title"><strong>${escapeHtml(event.event_type)}</strong>${provenance(event.provenance)}</div>
            <p>${escapeHtml(event.summary)}</p>
          </div>
          <time datetime="${escapeHtml(event.recorded_at)}">${escapeHtml(formatDate(event.recorded_at))}</time>
        </article>`).join("")}</div>`
    : `<div class="empty-state empty-state--inline"><span class="empty-glyph" aria-hidden="true">00</span><div><h3>No events stored</h3><p>The local evidence source is readable and currently empty.</p></div></div>`;

  pageContent.innerHTML = `
    ${pageHeader("overview", "Local operational visibility with explicit provenance and controlled web reads.", snapshot.system.provenance)}

    <section class="release-banner" aria-labelledby="release-title">
      <div class="release-copy">
        <div class="release-kicker">LOCAL REFERENCE · ${provenance(snapshot.release.provenance)}</div>
        <h2 id="release-title">AIP Core <span>v${escapeHtml(snapshot.release.software_version)}</span></h2>
        <p>${escapeHtml(snapshot.system.detail)}</p>
        <div class="release-meta">
          ${statusBadge(snapshot.system.status)}
          <span>Last conformance: ${escapeHtml(formatDate(snapshot.conformance.generated_at))}</span>
          ${provenance(snapshot.conformance.provenance)}
        </div>
      </div>
      <div class="release-mark" aria-hidden="true"><span>AIP</span><strong>${escapeHtml(snapshot.release.aip_version.replace("aip/", ""))}</strong></div>
    </section>

    <section class="metrics-grid metrics-grid--four" aria-label="Local metrics">
      ${metricCard("Agents", snapshot.metrics.agents, "Current reference declarations")}
      ${metricCard("Tasks", snapshot.metrics.tasks, "Persisted local tasks")}
      ${metricCard("Evidence", snapshot.metrics.evidence, "Persisted local events")}
      ${metricCard("Conformance", snapshot.metrics.conformance, "Latest runner report")}
    </section>

    <section class="section-block" aria-labelledby="automation-metrics-title">
      <div class="section-heading">
        <div><p class="eyebrow">Automation engine</p><h2 id="automation-metrics-title">Live workflow operations</h2></div>
        ${provenance({ kind: "DERIVED", source: "/workflows/history", explanation: "Calculated from local workflow history and current in-process executions." })}
      </div>
      <div class="metrics-grid automation-metrics">
        ${automationMetric("Running workflows", state.automation.metrics.running, "Current local executions")}
        ${automationMetric("Completed today", state.automation.metrics.completed_today, "Terminal local history")}
        ${automationMetric("Failed today", state.automation.metrics.failed_today, "Terminal local history")}
        ${automationMetric("Average duration", formatDuration(state.automation.metrics.average_duration_ms), "Persisted executions")}
        ${automationMetric("Last execution", state.automation.metrics.last_execution ? formatDate(state.automation.metrics.last_execution) : "None", "Newest history record")}
      </div>
    </section>

    <section class="section-block" aria-labelledby="modules-title">
      <div class="section-heading">
        <div><p class="eyebrow">Reference modules</p><h2 id="modules-title">Operational surface</h2></div>
        <p>Derived from local read-only sources</p>
      </div>
      <div class="modules-grid">${moduleCards}</div>
    </section>

    <section class="activity-panel" aria-labelledby="events-title">
      <div class="section-heading section-heading--compact">
        <div><p class="eyebrow">Activity</p><h2 id="events-title">Recent events</h2></div>
        ${provenance({ kind: "REAL", source: "reference/web-console/data/neuronet.json", explanation: "Newest stored local audit records." })}
      </div>
      ${recentEvents}
    </section>

    <aside class="provenance-note" aria-label="Data provenance notice">
      <div class="provenance-note__icon" aria-hidden="true">i</div>
      <div><strong>Every operational value declares its origin</strong><p>REAL values are read from local artifacts. DERIVED values are summaries of those inputs. Historical records are never represented as AIP Core certification.</p></div>
    </aside>`;
}

function automationMetric(label, value, detail) {
  return metricCard(label, {
    value,
    provenance: {
      kind: "DERIVED",
      source: "/workflows/history",
      explanation: "Computed by the local Automation Service; no browser-side protocol decision is made.",
    },
  }, detail);
}

function metricCard(label, metric, detail) {
  return `
    <article class="metric-card">
      <div class="metric-card__top"><span>${escapeHtml(label)}</span>${provenance(metric.provenance)}</div>
      <strong>${escapeHtml(metric.value)}</strong>
      <p>${escapeHtml(detail)}</p>
    </article>`;
}

function renderAgents(snapshot) {
  const rows = snapshot.agents.length ? snapshot.agents.map((agent) => `
    <article class="agent-card">
      <div class="agent-card__header">
        <span class="agent-avatar" aria-hidden="true">${escapeHtml(agent.name.split(/\s+/).map((part) => part[0]).join(""))}</span>
        <div><h2>${escapeHtml(agent.name)}</h2><code>${escapeHtml(agent.agent_id)}</code></div>
        ${provenance(agent.provenance)}
      </div>
      <div class="agent-meta"><span>${statusBadge(agent.availability)}</span><span>${escapeHtml(agent.aip_versions.join(", "))}</span><code>${escapeHtml(agent.endpoint)}</code></div>
      <div class="capability-list">${agent.capabilities.map((capability) => `<span>${escapeHtml(capability)}</span>`).join("")}</div>
    </article>`).join("") : emptyState("No registered agents", "The current reference declaration list is empty.");
  pageContent.innerHTML = `
    ${pageHeader("agents", "Read-only profiles declared by the current reference implementation.", snapshot.agents[0]?.provenance ?? { kind: "REAL", source: "reference/kernel/reference-agents.mjs" })}
    <div class="collection-summary"><span>${snapshot.agents.length} records</span>${provenance(snapshot.metrics.agents.provenance)}</div>
    <section class="agent-grid" aria-label="Registered agents">${rows}</section>
    ${boundary("Registry data is read from reference declarations. The Console cannot add, edit, rank or invoke agents.")}`;
}

function renderWorkflows() {
  const { workflows, history } = state.automation;
  const selected = state.selectedWorkflow ?? workflows[0]?.id ?? "";
  state.selectedWorkflow = selected || null;
  const selectedDefinition = workflows.find((workflow) => workflow.id === selected) ?? null;
  const isVisualWorkflow = selectedDefinition?.steps.some((step) => ["browser.replay", "mac.perform", "computer.perform"].includes(step.action?.type)) ?? false;
  const hasPassedTest = history.some((execution) => execution.workflow_id === selected && execution.trigger === "test" && execution.status === "completed");
  const latestExecution = state.lastExecution?.workflow_id === selected
    ? state.lastExecution
    : history.find((execution) => execution.workflow_id === selected);
  const latestOutput = latestExecution?.steps?.findLast((step) => step.output)?.output;
  const learningSession = state.learning.session;
  const timeline = state.liveTimeline.length
    ? `<ol class="workflow-timeline">${state.liveTimeline.map((event) => `
        <li class="timeline-event timeline-event--${escapeHtml(event.event_type.replaceAll(".", "-"))}">
          <span class="timeline-marker" aria-hidden="true"></span>
          <div><strong>${escapeHtml(event.event_type)}</strong><span>${escapeHtml(event.agent_id ?? event.message?.sender ?? event.workflow_id ?? "Automation Engine")}</span></div>
          <time datetime="${escapeHtml(event.recorded_at)}">${escapeHtml(formatDate(event.recorded_at))}</time>
        </li>`).join("")}</ol>`
    : emptyState("No active timeline", "Run a workflow to stream task.request, task.accepted and task.result events here.");
  const logs = state.liveTimeline.length
    ? state.liveTimeline.map((event) => `<div class="console-line"><time>${escapeHtml(new Date(event.recorded_at).toLocaleTimeString())}</time><span>${escapeHtml(event.event_type)}</span><code>${escapeHtml(event.message?.task_id ?? event.execution_id ?? "")}</code></div>`).join("")
    : `<div class="console-line console-line--muted"><time>--:--</time><span>Waiting for a local workflow execution</span></div>`;
  const historyRows = history.map((execution) => [
    `<time datetime="${escapeHtml(execution.started_at)}">${escapeHtml(formatDate(execution.started_at))}</time>`,
    escapeHtml(execution.workflow_name ?? execution.workflow_id),
    statusBadge(execution.status),
    escapeHtml(formatDuration(execution.duration_ms)),
    escapeHtml(execution.result?.summary ?? execution.result?.code ?? "No result"),
    provenance({ kind: "REAL", source: "reference/automation/data/history.json", explanation: "Persisted local workflow execution." }),
  ]);

  pageContent.innerHTML = `
    ${pageHeader("workflows", "Run persisted workflows through real local AIP Core message lifecycles.", {
      kind: "REAL",
      source: "reference/automation/data/workflows.json",
      explanation: "Workflow definitions loaded by the local Automation Service.",
    })}
    ${renderAiCopilotPanel()}
    <section class="learning-panel" aria-labelledby="learning-title">
      <div class="learning-panel__intro">
        <p class="eyebrow">Task Learning Engine</p>
        <h2 id="learning-title">Teach by demonstration</h2>
        <p>Open an isolated Chrome window, perform the process once, then let NeuroNet convert the recorded actions into a reviewable workflow.</p>
        ${provenance({ kind: "REAL", source: "local Playwright recorder", explanation: "Records supported DOM actions in an isolated browser context." })}
      </div>
      ${learningSession ? `<div class="learning-session" role="status">
        <div><span class="recording-pulse" aria-hidden="true"></span><p class="eyebrow">Recording now</p><h3>${escapeHtml(learningSession.name)}</h3><a href="${escapeHtml(learningSession.current_url ?? learningSession.start_url)}" target="_blank" rel="noreferrer">${escapeHtml(learningSession.current_url ?? learningSession.start_url)}</a></div>
        <strong>${escapeHtml(learningSession.action_count)} actions</strong>
        <ol>${learningSession.actions.length ? learningSession.actions.map((action, index) => `<li><b>${index + 1}</b><span>${escapeHtml(action.type)}</span><small>${escapeHtml(action.label || action.selector)}</small>${action.requires_confirmation ? `<em>confirmation required</em>` : ""}${action.secret_required ? `<em>secret blocked</em>` : ""}</li>`).join("") : `<li class="learning-session__empty">Use the Chrome window to begin demonstrating the task.</li>`}</ol>
        <div class="learning-session__actions"><button class="run-button" id="finish-learning" type="button" ${state.learningAction || !learningSession.action_count ? "disabled" : ""}>${state.learningAction ? "Finishing…" : "Finish & Create Draft"}</button><button class="secondary-button" id="cancel-learning" type="button" ${state.learningAction ? "disabled" : ""}>Cancel</button></div>
      </div>` : `<form id="learning-form" class="learning-form">
        <label><span>Task name</span><input name="name" required maxlength="100" value="${escapeHtml(state.learningDraft.name)}" placeholder="Collect the daily operations report" /></label>
        <label class="learning-form__wide"><span>Starting HTTPS page</span><input name="start_url" type="url" required value="${escapeHtml(state.learningDraft.start_url)}" placeholder="https://example.com/dashboard" /></label>
        <label><span>Run every day at</span><input name="schedule_time" type="time" required value="${escapeHtml(state.learningDraft.schedule_time)}" /></label>
        <button class="run-button" type="submit" ${state.learningAction ? "disabled" : ""}>${state.learningAction ? "Opening Chrome…" : "Start Teaching"}</button>
      </form>`}
      <p class="learning-safety">Passwords are never recorded. CAPTCHA, MFA and destructive or transactional actions remain blocked for human confirmation.</p>
    </section>
    <section class="teach-panel" aria-labelledby="teach-title">
      <div class="teach-panel__intro">
        <p class="eyebrow">Teach NeuroNet</p>
        <h2 id="teach-title">Show the daily web task</h2>
        <p>Describe what to watch once. NeuroNet creates a draft, runs a real test and only schedules it after your approval.</p>
        ${provenance({ kind: "REAL", source: "POST /workflows/teach", explanation: "Creates a persisted local draft; no task is activated silently." })}
      </div>
      <form id="teach-workflow-form" class="teach-form">
        <label><span>Process name</span><input name="name" required maxlength="100" value="${escapeHtml(state.teachDraft.name)}" placeholder="Daily competitor price check" /></label>
        <label class="teach-form__wide"><span>Public HTTPS page</span><input name="url" type="url" required value="${escapeHtml(state.teachDraft.url)}" placeholder="https://example.com/pricing" /></label>
        <label><span>Text to monitor</span><input name="match" maxlength="200" value="${escapeHtml(state.teachDraft.match)}" placeholder="Out of stock" /></label>
        <label><span>Run every day at</span><input name="schedule_time" type="time" required value="${escapeHtml(state.teachDraft.schedule_time)}" /></label>
        <button class="run-button teach-submit" type="submit">Create Draft</button>
      </form>
    </section>
    ${state.workflowNotice ? `<div class="workflow-notice" role="status">${escapeHtml(state.workflowNotice)}</div>` : ""}
    <section class="workflow-control-panel">
      <div>
        <label for="workflow-select">Workflow definition</label>
        <select id="workflow-select" ${state.running ? "disabled" : ""}>${workflows.map((workflow) => `<option value="${escapeHtml(workflow.id)}" ${workflow.id === selected ? "selected" : ""}>${escapeHtml(workflow.name)} · ${workflow.steps.length} steps</option>`).join("")}</select>
      </div>
      <div class="workflow-actions">
        ${selectedDefinition?.status === "draft"
          ? `<button class="run-button" id="test-workflow" type="button" ${state.running ? "disabled" : ""}>${state.running ? "Testing…" : isVisualWorkflow ? "Test Visually" : "Test Draft"}</button><button class="secondary-button" id="approve-workflow" type="button" ${state.running || !hasPassedTest ? "disabled" : ""}>${selectedDefinition.schedule ? "Approve & Schedule" : "Approve Manual Task"}</button>`
          : `<button class="run-button" id="run-workflow" type="button" ${state.running || !workflows.length ? "disabled" : ""}>${state.running ? "Running…" : "Run Workflow"}</button>`}
      </div>
      ${provenance({ kind: "REAL", source: selectedDefinition?.status === "draft" ? "POST /workflows/test" : "POST /workflows/run", explanation: "Execution uses the local Workflow Engine and AipCoreAdapter." })}
      ${isVisualWorkflow ? `<p class="workflow-control-note">Visual tests keep the browser or approved Mac application visible for review after the action finishes.</p>` : ""}
    </section>
    ${state.streamError ? `<div class="stream-error" role="alert">${escapeHtml(state.streamError)}</div>` : ""}
    <section class="workflow-layout">
      <article class="data-panel timeline-panel">
        <div class="section-heading section-heading--compact"><div><p class="eyebrow">Live execution</p><h2>Timeline</h2></div>${provenance({ kind: "REAL", source: "POST /workflows/run NDJSON", explanation: "Events emitted while the local engine runs." })}</div>
        ${timeline}
      </article>
      <article class="data-panel definitions-panel">
        <div class="section-heading section-heading--compact"><div><p class="eyebrow">Definitions</p><h2>Sequential steps</h2></div>${provenance({ kind: "REAL", source: "reference/automation/data/workflows.json" })}</div>
        ${workflows.map((workflow) => `<div class="workflow-definition ${workflow.id === selected ? "is-selected" : ""}"><div class="workflow-definition__title"><strong>${escapeHtml(workflow.name)}</strong>${statusBadge(workflow.status)}</div><code>${escapeHtml(workflow.id)}</code>${workflow.schedule ? `<small>Daily ${escapeHtml(workflow.schedule.time)} · ${escapeHtml(workflow.schedule.timezone)}</small>` : ""}${workflow.ai_generation ? `<small class="ai-generated-label">AI draft · ${escapeHtml(workflow.ai_generation.provider)} / ${escapeHtml(workflow.ai_generation.model)}</small>` : ""}<div>${workflow.steps.map((step, index) => `<span><b>${index + 1}</b>${escapeHtml(step.agent)} · ${escapeHtml(step.capability)}</span>`).join("")}</div></div>`).join("")}
      </article>
    </section>
    ${latestOutput?.title ? `<section class="web-result" aria-labelledby="web-result-title">
      <div><p class="eyebrow">Latest verified output</p><h2 id="web-result-title">${escapeHtml(latestOutput.title)}</h2><a href="${escapeHtml(latestOutput.url)}" target="_blank" rel="noreferrer">${escapeHtml(latestOutput.url)}</a></div>
      <div class="web-result__status">${latestOutput.match ? statusBadge(latestOutput.match_found ? "found" : "not found") : statusBadge("captured")}<strong>${latestOutput.occurrences ?? "—"}</strong><span>occurrences</span></div>
      <p>${escapeHtml(latestOutput.excerpt)}</p>
      <code>SHA-256 ${escapeHtml(latestOutput.content_sha256)}</code>
      ${provenance({ kind: "REAL", source: "workflow execution history", explanation: "Output captured by the local Web Reader agent." })}
    </section>` : latestOutput?.actions ? `<section class="computer-result" aria-labelledby="computer-result-title">
      <div><p class="eyebrow">Latest computer execution</p><h2 id="computer-result-title">${escapeHtml(latestOutput.actions_completed)} typed actions completed</h2><p>Each action was checked against the local allowlist and recorded in the workflow timeline.</p></div>
      <ol>${latestOutput.actions.map((action) => `<li><b>${escapeHtml(action.index)}</b><span>${escapeHtml(action.label)}</span><code>${escapeHtml(action.type)}${action.app ? ` · ${action.app}` : ""}</code>${statusBadge(action.status)}</li>`).join("")}</ol>
      ${provenance({ kind: "REAL", source: "local Computer Controller", explanation: "Typed actions executed locally after per-run approval." })}
    </section>` : ""}
    <section class="event-console" aria-label="Workflow event log">
      <div class="event-console__header"><span>EVENT LOG</span><span>LOCAL · LIVE</span></div>
      <div class="event-console__body" aria-live="polite">${logs}</div>
    </section>
    <section class="section-block" aria-labelledby="workflow-history-title">
      <div class="section-heading"><div><p class="eyebrow">Durable local state</p><h2 id="workflow-history-title">Workflow history</h2></div>${provenance({ kind: "REAL", source: "reference/automation/data/history.json", explanation: "Stored locally and retained across server restarts." })}</div>
      ${historyRows.length ? dataTable(["Date", "Workflow", "Status", "Duration", "Result", "Origin"], historyRows, "Workflow history") : emptyState("No workflow history", "Completed and failed runs will remain here after restart.")}
    </section>
    ${boundary("Automation runs locally and sequentially. Learned workflows replay only recorded actions in an isolated browser. Passwords, CAPTCHA, MFA and confirmation-required actions remain blocked.")}`;

  document.querySelector("#workflow-select")?.addEventListener("change", (event) => {
    state.selectedWorkflow = event.target.value;
    renderWorkflows();
  });
  const teachForm = document.querySelector("#teach-workflow-form");
  teachForm?.addEventListener("input", captureTeachDraft);
  teachForm?.addEventListener("submit", teachWorkflow);
  const learningForm = document.querySelector("#learning-form");
  learningForm?.addEventListener("input", captureLearningDraft);
  learningForm?.addEventListener("submit", startLearning);
  document.querySelector("#finish-learning")?.addEventListener("click", finishLearning);
  document.querySelector("#cancel-learning")?.addEventListener("click", cancelLearning);
  document.querySelector("#run-workflow")?.addEventListener("click", () => executeSelectedWorkflow("/workflows/run"));
  document.querySelector("#test-workflow")?.addEventListener("click", () => executeSelectedWorkflow("/workflows/test"));
  document.querySelector("#approve-workflow")?.addEventListener("click", approveSelectedWorkflow);
  const aiDraftForm = document.querySelector("#ai-draft-form");
  aiDraftForm?.addEventListener("input", captureAiDraft);
  aiDraftForm?.addEventListener("change", captureAiDraft);
  aiDraftForm?.addEventListener("submit", createAiWorkflowDraft);
}

function renderAiCopilotPanel() {
  const configured = state.ai.providers.filter((provider) => provider.configured);
  const options = [
    `<option value="auto" ${state.aiProvider === "auto" ? "selected" : ""}>Automatic fallback</option>`,
    ...configured.map((provider) => `<option value="${escapeHtml(provider.id)}" ${state.aiProvider === provider.id ? "selected" : ""}>${escapeHtml(provider.label)} · ${escapeHtml(provider.model)}</option>`),
  ].join("");
  const providerState = configured.length
    ? configured.map((provider) => `<span class="ai-provider-chip"><i aria-hidden="true"></i>${escapeHtml(provider.label)}<small>${escapeHtml(provider.model)}</small></span>`).join("")
    : `<a class="ai-settings-link" href="#settings">Configure a free cloud provider in Settings</a>`;
  const analysis = state.aiAnalysis ? `<div class="ai-analysis">
    <div><p class="eyebrow">Generated plan</p><strong>${escapeHtml(state.aiAnalysis.summary)}</strong></div>
    ${state.aiAnalysis.assumptions.length ? `<div><span>Assumptions</span><ul>${state.aiAnalysis.assumptions.map((entry) => `<li>${escapeHtml(entry)}</li>`).join("")}</ul></div>` : ""}
    ${state.aiAnalysis.risks.length ? `<div><span>Risks</span><ul>${state.aiAnalysis.risks.map((entry) => `<li>${escapeHtml(entry)}</li>`).join("")}</ul></div>` : ""}
  </div>` : "";
  return `<section class="ai-copilot-panel" aria-labelledby="ai-copilot-title">
    <div class="ai-copilot-panel__intro">
      <div><p class="eyebrow">NeuroNet AI Copilot</p><h2 id="ai-copilot-title">Describe the automation</h2></div>
      ${provenance({ kind: "REAL", source: "configured cloud AI provider", explanation: "The provider generates a draft; NeuroNet validates it before persistence." })}
      <p>Write the outcome you want in plain language. AI proposes only supported steps; it cannot activate or execute the draft.</p>
      <div class="ai-provider-list">${providerState}</div>
    </div>
    <form id="ai-draft-form" class="ai-draft-form">
      <label><span>Free provider</span><select name="provider" ${!configured.length || state.aiBusy ? "disabled" : ""}>${options}</select></label>
      <label class="ai-draft-form__instruction"><span>What should NeuroNet automate?</span><textarea name="instruction" required minlength="10" maxlength="4000" placeholder="Every day at 08:00, read https://example.com/pricing and tell me if Out of stock appears">${escapeHtml(state.aiInstruction)}</textarea></label>
      <button class="run-button" type="submit" ${!configured.length || state.aiBusy ? "disabled" : ""}>${state.aiBusy ? "Generating safe draft…" : "Generate AI Draft"}</button>
    </form>
    ${state.aiNotice ? `<div class="ai-notice" role="status">${escapeHtml(state.aiNotice)}</div>` : ""}
    ${analysis}
    <p class="ai-safety">The description is sent to the selected cloud provider. Never include passwords, tokens, customer secrets or personal data. Every AI draft must pass a real test before approval.</p>
  </section>`;
}

function captureTeachDraft(event) {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || !(field.name in state.teachDraft)) return;
  state.teachDraft[field.name] = field.value;
}

function captureLearningDraft(event) {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || !(field.name in state.learningDraft)) return;
  state.learningDraft[field.name] = field.value;
}

function captureAiDraft(event) {
  const field = event.target;
  if (field?.name === "instruction") state.aiInstruction = field.value;
  if (field?.name === "provider") state.aiProvider = field.value;
}

function isTeachFormActive() {
  return ["#teach-workflow-form", "#learning-form", "#ai-draft-form", "#ai-config-form"].some((selector) => document.querySelector(selector)?.contains(document.activeElement));
}

function renderAgentRuns() {
  const runs = state.agentRuntime.runs;
  state.selectedAgentRun ??= runs[0]?.id ?? null;
  const selected = runs.find((run) => run.id === state.selectedAgentRun) ?? runs[0] ?? null;
  if (selected) state.selectedAgentRun = selected.id;
  const skillOptions = state.agentRuntime.skills.map((skill) => `<option value="${escapeHtml(skill.id)}">${escapeHtml(skill.name)} · ${escapeHtml(skill.version)}</option>`).join("");
  const driverOptions = (state.agentRuntime.driver_modes ?? [state.agentRuntime.driver_mode]).map((mode) => `<option value="${escapeHtml(mode)}" ${mode === state.agentDriverMode ? "selected" : ""}>${mode === "live" ? "Live isolated browser" : "Reference demo"}</option>`).join("");
  const liveDriver = state.agentDriverMode === "live";
  const runRows = runs.length ? runs.map((run) => `
    <button class="agent-run-row ${run.id === selected?.id ? "is-selected" : ""}" type="button" data-agent-run="${escapeHtml(run.id)}">
      <span><strong>${escapeHtml(run.goal)}</strong><code>${escapeHtml(run.id)}</code></span>
      <span>${statusBadge(run.status)}<small>Step ${escapeHtml(run.current_step)} · ${escapeHtml(run.current_tool ?? "planner")}</small></span>
    </button>`).join("") : emptyState("No agent runs", "Create a safe local task to watch the planner → tool → observation loop.");
  const controls = selected ? [
    ["pause", "Pause", ["running", "waiting_for_tool", "waiting_for_approval"].includes(selected.status)],
    ["resume", "Resume", selected.status === "paused"],
    ["cancel", "Stop", !["completed", "failed", "cancelled"].includes(selected.status)],
    ["approve", "Approve", selected.status === "waiting_for_approval"],
    ["reject", "Reject", selected.status === "waiting_for_approval"],
  ].filter(([, , visible]) => visible).map(([action, label]) => `<button class="${action === "approve" ? "run-button" : "secondary-button"}" type="button" data-agent-action="${action}">${label}</button>`).join("") : "";
  const timeline = selected?.evidence?.length ? `<ol class="agent-run-timeline">${selected.evidence.map((event) => `
    <li><span class="timeline-marker" aria-hidden="true"></span><div><strong>${escapeHtml(event.event_type)}</strong><small>${escapeHtml(event.data?.summary ?? event.data?.tool ?? event.data?.decision ?? "Recorded operational evidence")}</small></div><time datetime="${escapeHtml(event.recorded_at)}">${escapeHtml(formatDate(event.recorded_at))}</time></li>`).join("")}</ol>` : emptyState("No runtime evidence", "Planning, tool calls and observations appear here without private chain-of-thought.");
  const observations = selected?.observations?.length ? selected.observations.map((observation) => `
    <details class="agent-observation"><summary><span>${escapeHtml(observation.tool)}</span>${statusBadge(observation.status)}<code>${escapeHtml(observation.tool_call_id)}</code></summary><pre>${escapeHtml(JSON.stringify(observation.output ?? observation.error, null, 2))}</pre></details>`).join("") : emptyState("No observations", "Tool outputs appear after the runtime executes an allowed tool.");
  const elapsed = selected ? formatDuration(Math.max(0, Date.parse(selected.completed_at ?? new Date().toISOString()) - Date.parse(selected.started_at ?? selected.created_at))) : "—";

  pageContent.innerHTML = `
    ${pageHeader("agent-runs", "Create supervised local agent runs that plan, call allowlisted tools, observe results and continue until completion.", {
      kind: "REAL",
      source: "reference/agent-runtime/data/agent-runs.json",
      explanation: "Persisted local AgentRun state and audit evidence.",
    })}
    <section class="agent-task-composer" aria-labelledby="new-agent-task-title">
      <div><p class="eyebrow">New Agent Task</p><h2 id="new-agent-task-title">Describe the goal</h2><p>Live mode opens a visible isolated browser, searches the public page and records the real observation. Transactions, credentials and irreversible actions remain blocked.</p></div>
      <form id="agent-task-form">
        <label><span>Goal</span><textarea name="goal" required maxlength="4000" rows="4">${escapeHtml(state.agentGoal)}</textarea></label>
        <label><span>Skill</span><select name="skill_id">${skillOptions}</select></label>
        <label><span>Driver</span><select name="driver_mode">${driverOptions}</select></label>
        <button class="run-button" type="submit" ${state.agentRunBusy ? "disabled" : ""}>${state.agentRunBusy ? "Running…" : "Run Agent"}</button>
      </form>
      <div class="agent-driver-boundary">${provenance(liveDriver
        ? { kind: "REAL", source: "PlaywrightBrowserEnvironment", explanation: "A visible isolated browser makes a real public web request; purchases remain blocked." }
        : { kind: "MOCK", source: "ReferenceBrowserEnvironment", explanation: "No external web request is performed." })}<span>${liveDriver ? "Visible live research" : "Deterministic demonstration"} · approvals required for high-risk tools</span></div>
      ${state.agentRunNotice ? `<p class="agent-run-notice" role="status">${escapeHtml(state.agentRunNotice)}</p>` : ""}
    </section>
    <section class="agent-runtime-layout">
      <article class="data-panel agent-run-list"><div class="section-heading section-heading--compact"><div><p class="eyebrow">Persisted runs</p><h2>Executions</h2></div><span>${runs.length}</span></div>${runRows}</article>
      <article class="data-panel agent-run-detail">
        ${selected ? `<div class="agent-run-detail__header"><div><p class="eyebrow">Selected run</p><h2>${escapeHtml(selected.goal)}</h2><code>${escapeHtml(selected.correlation_id)}</code></div><div>${statusBadge(selected.status)}<small>${escapeHtml(elapsed)} · step ${escapeHtml(selected.current_step)}/${escapeHtml(selected.max_steps)}</small></div></div>
        <div class="agent-run-controls">${controls}</div>
        <div class="agent-run-columns"><section><h3>Timeline</h3>${timeline}</section><section><h3>Observations</h3>${observations}</section></div>
        ${selected.result ? `<section class="agent-final-result"><p class="eyebrow">Final result</p><pre>${escapeHtml(JSON.stringify(selected.result, null, 2))}</pre></section>` : ""}
        ${selected.error ? `<div class="stream-error" role="alert">${escapeHtml(selected.error.code)} · ${escapeHtml(selected.error.summary)}</div>` : ""}` : emptyState("Select an agent run", "The selected run will show its current tool, evidence, approvals and final result.")}
      </article>
    </section>
    ${boundary("The live driver can open, search and inspect public pages. It cannot purchase, pay, enter credentials, send external messages or perform unrestricted computer control.")}`;

  document.querySelector("#agent-task-form")?.addEventListener("input", (event) => {
    if (event.target.name === "goal") state.agentGoal = event.target.value;
  });
  document.querySelector("#agent-task-form")?.addEventListener("change", (event) => {
    if (event.target.name === "driver_mode") {
      state.agentDriverMode = event.target.value;
      renderAgentRuns();
    }
  });
  document.querySelector("#agent-task-form")?.addEventListener("submit", startAgentRun);
  document.querySelectorAll("[data-agent-run]").forEach((button) => button.addEventListener("click", () => {
    state.selectedAgentRun = button.dataset.agentRun;
    renderAgentRuns();
  }));
  document.querySelectorAll("[data-agent-action]").forEach((button) => button.addEventListener("click", () => controlAgentRun(button.dataset.agentAction)));
}

function renderTasks(snapshot) {
  pageContent.innerHTML = `
    ${pageHeader("tasks", "Persisted local task state, presented without invoking the kernel.", snapshot.tasks[0]?.provenance ?? { kind: "REAL", source: "reference/web-console/data/neuronet.json" })}
    <div class="collection-summary"><span>${snapshot.tasks.length} records</span>${provenance(snapshot.metrics.tasks.provenance)}</div>
    ${snapshot.tasks.length ? dataTable(
      ["Task", "Goal", "State", "Results", "Updated", "Origin"],
      snapshot.tasks.map((task) => [
        `<code>${escapeHtml(task.id)}</code>`,
        escapeHtml(task.goal),
        statusBadge(task.status),
        escapeHtml(task.result_count),
        `<time datetime="${escapeHtml(task.updated_at)}">${escapeHtml(formatDate(task.updated_at))}</time>`,
        provenance(task.provenance),
      ]),
      "Local tasks",
    ) : emptyState("No tasks stored", "The local task source is readable and currently empty.")}
    ${boundary("This page is read-only. It does not create tasks, transition state or call Invocation.")}`;
}

function renderEvidence(snapshot) {
  const rows = [...snapshot.evidence].reverse();
  pageContent.innerHTML = `
    ${pageHeader("evidence", "Local audit records shown in stored order without mutation.", rows[0]?.provenance ?? { kind: "REAL", source: "reference/web-console/data/neuronet.json" })}
    <div class="collection-summary"><span>${rows.length} append-only records</span>${provenance(snapshot.metrics.evidence.provenance)}</div>
    ${rows.length ? `<section class="record-list record-list--panel" aria-label="Evidence events">${rows.map((event) => `
      <article class="record-row record-row--wide">
        <span class="record-symbol" aria-hidden="true">EV</span>
        <div class="record-main">
          <div class="record-title"><strong>${escapeHtml(event.event_type)}</strong>${provenance(event.provenance)}</div>
          <p>${escapeHtml(event.summary)}</p>
          <div class="record-identifiers"><code>${escapeHtml(event.event_id)}</code><code>${escapeHtml(event.task_id || "No task_id")}</code><span>${escapeHtml(event.actor)}</span></div>
        </div>
        <time datetime="${escapeHtml(event.recorded_at)}">${escapeHtml(formatDate(event.recorded_at))}</time>
      </article>`).join("")}</section>` : emptyState("No evidence stored", "The local evidence source is readable and currently empty.")}
    ${boundary("These are real local audit records, not cryptographically verified AIP Evidence extension records.")}`;
}

function renderInspector(snapshot) {
  pageContent.innerHTML = `
    ${pageHeader("inspector", "Stored local protocol records, displayed exactly as data—not revalidated in the browser.", snapshot.messages[0]?.provenance ?? { kind: "REAL", source: "reference/web-console/data/neuronet.json" })}
    <div class="collection-summary"><span>${snapshot.messages.length} stored messages</span>${provenance(snapshot.metrics.messages.provenance)}</div>
    <aside class="provenance-note provenance-note--warning">
      <div class="provenance-note__icon" aria-hidden="true">!</div>
      <div><strong>Historical AIP draft records</strong><p>Records marked LEGACY are real stored messages from the earlier local demo, but their field names are not RFC 0009 Core envelopes. The Console does not claim schema, semantic or sequence conformance.</p></div>
    </aside>
    ${snapshot.messages.length ? `<section class="message-list" aria-label="Stored AIP messages">${[...snapshot.messages].reverse().map((message) => `
      <details class="message-card">
        <summary>
          <span class="message-type">${escapeHtml(message.message_type)}</span>
          <code>${escapeHtml(message.message_id)}</code>
          <span class="format-badge">${message.format === "aip-core-envelope" ? "CORE ENVELOPE" : "LEGACY RECORD"}</span>
          ${provenance(message.provenance)}
          <time datetime="${escapeHtml(message.sent_at)}">${escapeHtml(formatDate(message.sent_at))}</time>
        </summary>
        <div class="message-detail">
          <dl>
            <div><dt>Sender</dt><dd><code>${escapeHtml(message.sender)}</code></dd></div>
            <div><dt>Recipient</dt><dd><code>${escapeHtml(message.recipient)}</code></dd></div>
            <div><dt>Task</dt><dd><code>${escapeHtml(message.task_id || "Not present")}</code></dd></div>
            <div><dt>Correlation</dt><dd><code>${escapeHtml(message.correlation_id || "Not present in legacy record")}</code></dd></div>
          </dl>
          <pre aria-label="Raw stored message">${escapeHtml(JSON.stringify(message.raw, null, 2))}</pre>
        </div>
      </details>`).join("")}</section>` : emptyState("No messages stored", "The local message source is readable and currently empty.")}
    ${boundary("AIP Inspector is presentation-only. Conformance rules remain in the runner and schemas.")}`;
}

function renderConformance(snapshot) {
  const report = snapshot.conformance;
  const categories = Object.entries(report.categories ?? {});
  pageContent.innerHTML = `
    ${pageHeader("conformance", "The latest runner report is presented directly without recalculation.", report.provenance)}
    <section class="conformance-hero">
      <div><p class="eyebrow">Report status</p><h2>${escapeHtml(report.passed)}<span> / ${escapeHtml(report.total)}</span></h2><p>Generated ${escapeHtml(formatDate(report.generated_at))}</p></div>
      ${statusBadge(report.status)}
      ${provenance(report.provenance)}
    </section>
    <section class="metrics-grid metrics-grid--four">
      ${reportMetric("AIP version", report.aip_version, report.provenance)}
      ${reportMetric("Passed", report.passed, report.provenance)}
      ${reportMetric("Failed", report.failed, report.provenance)}
      ${reportMetric("Generated", formatDate(report.generated_at), report.provenance)}
    </section>
    <section class="split-panels">
      <article class="data-panel">
        <div class="section-heading section-heading--compact"><div><p class="eyebrow">Runtime</p><h2>Execution environment</h2></div>${provenance(report.provenance)}</div>
        <dl class="definition-list">
          <div><dt>Node.js</dt><dd><code>${escapeHtml(report.runtime.node)}</code></dd></div>
          <div><dt>AJV</dt><dd><code>${escapeHtml(report.runtime.ajv)}</code></dd></div>
          <div><dt>Implementation</dt><dd><code>${escapeHtml(report.implementation_commit || "Not recorded")}</code></dd></div>
        </dl>
      </article>
      <article class="data-panel">
        <div class="section-heading section-heading--compact"><div><p class="eyebrow">Categories</p><h2>Reported coverage</h2></div>${provenance(report.provenance)}</div>
        <dl class="definition-list">${categories.map(([name, count]) => `<div><dt>${escapeHtml(name)}</dt><dd>${escapeHtml(count)}</dd></div>`).join("")}</dl>
      </article>
    </section>
    <section class="data-panel failures-panel">
      <div class="section-heading section-heading--compact"><div><p class="eyebrow">Failures</p><h2>Runner output</h2></div>${provenance(report.provenance)}</div>
      ${report.failures.length ? `<pre>${escapeHtml(JSON.stringify(report.failures, null, 2))}</pre>` : emptyState("No failures reported", "The latest local report contains an empty failures array.")}
    </section>
    ${boundary("The Console does not run AJV, execute vectors, modify latest.json or certify an external implementation.")}`;
}

function reportMetric(label, value, source) {
  return `<article class="metric-card"><div class="metric-card__top"><span>${escapeHtml(label)}</span>${provenance(source)}</div><strong class="metric-card__value--small">${escapeHtml(value)}</strong><p>Direct report field</p></article>`;
}

function renderSettings() {
  const credentialsPersist = state.ai.persistence === "macos_keychain";
  const selectedProvider = state.ai.providers.find((provider) => provider.id === state.aiConfigDraft.provider) ?? state.ai.providers[0];
  if (selectedProvider && !state.aiConfigDraft.provider) state.aiConfigDraft.provider = selectedProvider.id;
  const providerOptions = state.ai.providers.map((provider) => `<option value="${escapeHtml(provider.id)}" ${provider.id === state.aiConfigDraft.provider ? "selected" : ""}>${escapeHtml(provider.label)}</option>`).join("");
  const providerCards = state.ai.providers.map((provider) => `<article class="ai-provider-card ${provider.configured ? "is-configured" : ""}">
    <div><strong>${escapeHtml(provider.label)}</strong>${statusBadge(provider.configured ? "configured" : "not configured")}</div>
    <code>${escapeHtml(provider.model)}</code>
    <p>${escapeHtml(provider.free_tier)}</p>
    ${provider.configured ? `<button class="secondary-button ai-disconnect" type="button" data-provider="${escapeHtml(provider.id)}" ${state.aiBusy ? "disabled" : ""}>Disconnect session key</button>` : ""}
  </article>`).join("");
  pageContent.innerHTML = `
    ${pageHeader("settings", "Configure local Computer Control and cloud AI providers for the Workflow Copilot.", {
      kind: "REAL",
      source: "GET /computer/status and GET /ai/status",
      explanation: "Reports local permissions and credential presence without returning secrets or screen content.",
    })}
    <section class="computer-settings-panel" aria-labelledby="computer-control-title">
      <div class="section-heading"><div><p class="eyebrow">Local macOS integration</p><h2 id="computer-control-title">Computer Control</h2></div>${statusBadge(state.computer.available ? "available" : "unavailable")}</div>
      <p class="computer-settings-copy">NeuroNet can execute only typed actions in approved applications. Opening, typing and clicking require confirmation for every run. Screen captures remain local and are never sent automatically to an AI provider.</p>
      <div class="computer-status-grid">
        <article><span>Accessibility</span>${statusBadge(state.computer.accessibility ? "granted" : "permission required")}<p>Required for clicking and typing.</p></article>
        <article><span>Screen Recording</span>${statusBadge(state.computer.screen_recording)}<p>Required only for local visual observations.</p></article>
        <article><span>Policy</span><code>${escapeHtml(state.computer.policy ?? "computer-control/0.1")}</code><p>Arbitrary shell commands are not supported.</p></article>
      </div>
      <div class="computer-allowlist"><strong>Approved applications</strong><div>${state.computer.allowed_apps.map((app) => `<span>${escapeHtml(app)}</span>`).join("") || "<span>None on this platform</span>"}</div></div>
      <div class="computer-settings-actions"><button class="secondary-button" id="refresh-computer-status" type="button" ${state.computerBusy ? "disabled" : ""}>Refresh permissions</button><button class="run-button" id="test-screen-capture" type="button" ${state.computerBusy || !state.computer.available ? "disabled" : ""}>${state.computerBusy ? "Testing…" : "Test local screen capture"}</button></div>
      <p class="computer-permission-help">If macOS blocks an action, open System Settings → Privacy &amp; Security → Accessibility or Screen Recording, enable NeuroNet/Codex, then restart the local server.</p>
      ${state.computerNotice ? `<div class="ai-notice" role="status">${escapeHtml(state.computerNotice)}</div>` : ""}
    </section>
    <section class="ai-settings-panel">
      <div class="section-heading"><div><p class="eyebrow">Cloud intelligence</p><h2>Free AI providers</h2></div>${statusBadge(state.ai.status === "ready" ? "ready" : "not configured")}</div>
      <p class="ai-settings-copy">Connect one or more providers. ${credentialsPersist ? "Keys are protected by macOS Keychain and remain available after NeuroNet restarts." : "Keys stay only in this running server process."} They are never written to workflow history, evidence or browser storage.</p>
      <form id="ai-config-form" class="ai-config-form">
        <label><span>Provider</span><select name="provider" ${state.aiBusy ? "disabled" : ""}>${providerOptions}</select></label>
        <label><span>Model</span><input name="model" required maxlength="160" value="${escapeHtml(state.aiConfigDraft.model || selectedProvider?.default_model || "")}" /></label>
        <label class="ai-config-form__key"><span>API key</span><input name="api_key" type="password" required maxlength="8192" autocomplete="off" placeholder="${credentialsPersist ? "Protected by macOS Keychain" : "Stored in memory for this session only"}" /></label>
        <button class="run-button" type="submit" ${state.aiBusy ? "disabled" : ""}>${state.aiBusy ? "Connecting…" : "Connect Provider"}</button>
      </form>
      ${state.aiNotice ? `<div class="ai-notice" role="status">${escapeHtml(state.aiNotice)}</div>` : ""}
      <div class="ai-provider-grid">${providerCards}</div>
    </section>
    ${boundary(`Cloud AI only proposes validated drafts. Credentials use ${credentialsPersist ? "macOS Keychain" : "session memory"}, free tiers can change, and no provider may bypass workflow testing or human approval.`)}`;

  const configForm = document.querySelector("#ai-config-form");
  configForm?.addEventListener("input", captureAiConfiguration);
  configForm?.addEventListener("change", captureAiConfiguration);
  configForm?.addEventListener("submit", configureAiProvider);
  document.querySelectorAll(".ai-disconnect").forEach((button) => button.addEventListener("click", () => disconnectAiProvider(button.dataset.provider)));
  document.querySelector("#refresh-computer-status")?.addEventListener("click", refreshComputerStatus);
  document.querySelector("#test-screen-capture")?.addEventListener("click", testScreenCapture);
}

function dataTable(headings, rows, label) {
  return `<div class="table-panel"><table><caption class="sr-only">${escapeHtml(label)}</caption><thead><tr>${headings.map((heading) => `<th scope="col">${escapeHtml(heading)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function emptyState(title, detail) {
  return `<div class="empty-state empty-state--inline"><span class="empty-glyph" aria-hidden="true">00</span><div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(detail)}</p></div></div>`;
}

function boundary(message) {
  return `<aside class="boundary-card"><span class="boundary-label">SCOPE BOUNDARY</span><p>${escapeHtml(message)}</p></aside>`;
}

function closeMenu() {
  document.body.classList.remove("menu-open");
  menuButton.setAttribute("aria-expanded", "false");
}

function currentRoute() {
  const requested = window.location.hash.slice(1);
  return Object.hasOwn(ROUTES, requested) ? requested : "overview";
}

function updateChrome(snapshot) {
  if (!snapshot) return;
  sidebarVersion.textContent = `v${snapshot.release.software_version} · REAL`;
  protocolVersion.textContent = `${snapshot.release.aip_version} · REAL`;
  runtimeState.textContent = `Local · ${snapshot.system.status} · DERIVED`;
}

function renderRoute() {
  const requested = window.location.hash.slice(1);
  const route = currentRoute();
  if (!requested || requested !== route) window.history.replaceState(null, "", `#${route}`);

  document.querySelectorAll(".nav-link").forEach((link) => {
    const active = link.dataset.route === route;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  routeLabel.textContent = ROUTES[route].label;
  document.title = `${ROUTES[route].label} · NeuroNet Console`;
  if (state.loading) pageContent.innerHTML = loadingPage(route);
  else if (state.error) {
    pageContent.innerHTML = errorPage(route);
    document.querySelector("#retry-load")?.addEventListener("click", loadSnapshot);
  } else if (route === "overview") renderOverview(state.snapshot);
  else if (route === "workflows") renderWorkflows();
  else if (route === "agent-runs") renderAgentRuns();
  else if (route === "agents") renderAgents(state.snapshot);
  else if (route === "tasks") renderTasks(state.snapshot);
  else if (route === "evidence") renderEvidence(state.snapshot);
  else if (route === "inspector") renderInspector(state.snapshot);
  else if (route === "conformance") renderConformance(state.snapshot);
  else renderSettings();
  closeMenu();
  pageContent.focus({ preventScroll: true });
}

async function loadSnapshot() {
  state.loading = true;
  state.error = null;
  renderRoute();
  try {
    const [snapshotResponse, workflowsResponse, historyResponse, learningResponse, aiResponse, computerResponse, agentRunsResponse] = await Promise.all([
      fetch("/api/console/snapshot", { method: "GET", headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/workflows", { method: "GET", headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/workflows/history", { method: "GET", headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/learning/status", { method: "GET", headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/ai/status", { method: "GET", headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/computer/status", { method: "GET", headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/agent-runs", { method: "GET", headers: { accept: "application/json" }, cache: "no-store" }),
    ]);
    if (!snapshotResponse.ok) throw new Error(`Local snapshot returned HTTP ${snapshotResponse.status}`);
    if (!workflowsResponse.ok || !historyResponse.ok || !learningResponse.ok || !aiResponse.ok || !computerResponse.ok || !agentRunsResponse.ok) throw new Error("Local automation data is unavailable");
    state.snapshot = await snapshotResponse.json();
    const workflowData = await workflowsResponse.json();
    const historyData = await historyResponse.json();
    state.learning = await learningResponse.json();
    state.ai = await aiResponse.json();
    state.computer = await computerResponse.json();
    state.agentRuntime = await agentRunsResponse.json();
    const configuredDraftProvider = state.ai.providers.find((provider) => provider.id === state.aiConfigDraft.provider);
    if (configuredDraftProvider && !state.aiConfigDraft.model) state.aiConfigDraft.model = configuredDraftProvider.default_model;
    state.automation = { workflows: workflowData.workflows, ...historyData };
    state.selectedWorkflow ??= state.automation.workflows[0]?.id ?? null;
    updateChrome(state.snapshot);
  } catch (error) {
    state.error = error instanceof Error ? error.message : "Unknown local read error";
  } finally {
    state.loading = false;
    renderRoute();
  }
}

async function refreshAutomation({ render = true } = {}) {
  if (state.running) return;
  try {
    const [workflowsResponse, historyResponse, learningResponse, aiResponse, computerResponse] = await Promise.all([
      fetch("/workflows", { headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/workflows/history", { headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/learning/status", { headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/ai/status", { headers: { accept: "application/json" }, cache: "no-store" }),
      fetch("/computer/status", { headers: { accept: "application/json" }, cache: "no-store" }),
    ]);
    if (!workflowsResponse.ok || !historyResponse.ok || !learningResponse.ok || !aiResponse.ok || !computerResponse.ok) return;
    const workflowData = await workflowsResponse.json();
    const historyData = await historyResponse.json();
    state.learning = await learningResponse.json();
    state.ai = await aiResponse.json();
    state.computer = await computerResponse.json();
    state.automation = { workflows: workflowData.workflows, ...historyData };
    const route = currentRoute();
    if (render && ["overview", "workflows"].includes(route) && !(route === "workflows" && isTeachFormActive())) renderRoute();
  } catch {
    // The primary snapshot error surface remains authoritative for local availability.
  }
}

async function refreshAgentRuns({ render = true } = {}) {
  try {
    const response = await fetch("/agent-runs", { headers: { accept: "application/json" }, cache: "no-store" });
    if (!response.ok) return;
    state.agentRuntime = await response.json();
    if (!(state.agentRuntime.driver_modes ?? []).includes(state.agentDriverMode)) state.agentDriverMode = state.agentRuntime.driver_mode ?? "reference";
    if (render && currentRoute() === "agent-runs" && !document.querySelector("#agent-task-form textarea:focus")) renderAgentRuns();
  } catch {
    // Agent Runtime errors are surfaced by task controls; background polling stays quiet.
  }
}

async function startAgentRun(event) {
  event.preventDefault();
  if (state.agentRunBusy) return;
  const submitButton = event.currentTarget.querySelector('button[type="submit"]');
  const form = new FormData(event.currentTarget);
  state.agentGoal = String(form.get("goal") ?? "");
  const driverMode = String(form.get("driver_mode") ?? state.agentRuntime.driver_mode ?? "reference");
  state.agentDriverMode = driverMode;
  state.agentRunBusy = true;
  state.agentRunNotice = driverMode === "live" ? "Opening the supervised live browser…" : "Running the deterministic reference demonstration…";
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Running…";
  }
  try {
    const response = await fetch("/agent-runs", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ goal: state.agentGoal, skill_id: form.get("skill_id"), driver_mode: driverMode, deterministic_test: true }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `Agent Runtime returned HTTP ${response.status}`);
    state.selectedAgentRun = payload.run.id;
    state.agentRunNotice = payload.run.status === "completed" ? "Agent run completed. Review every tool observation below." : `Agent run is ${payload.run.status}.`;
    await refreshAgentRuns({ render: false });
  } catch (error) {
    state.agentRunNotice = error instanceof Error ? error.message : "Agent run could not start";
  } finally {
    state.agentRunBusy = false;
    renderAgentRuns();
  }
}

async function controlAgentRun(action) {
  if (!state.selectedAgentRun || state.agentRunBusy) return;
  state.agentRunBusy = true;
  state.agentRunNotice = `${action[0].toUpperCase()}${action.slice(1)} request in progress…`;
  document.querySelectorAll("[data-agent-action]").forEach((button) => { button.disabled = true; });
  try {
    const response = await fetch(`/agent-runs/${encodeURIComponent(state.selectedAgentRun)}/${action}`, {
      method: "POST",
      headers: { accept: "application/json" },
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `Agent Runtime returned HTTP ${response.status}`);
    state.agentRunNotice = `Run is now ${payload.run.status}.`;
    await refreshAgentRuns({ render: false });
  } catch (error) {
    state.agentRunNotice = error instanceof Error ? error.message : "Agent run control failed";
  } finally {
    state.agentRunBusy = false;
    renderAgentRuns();
  }
}

async function startLearning(event) {
  event.preventDefault();
  if (state.learningAction) return;
  const form = new FormData(event.currentTarget);
  state.learningAction = true;
  state.streamError = null;
  state.workflowNotice = "Opening an isolated Chrome window. Perform the task there, then return and finish the recording.";
  renderWorkflows();
  try {
    const response = await fetch("/learning/start", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        start_url: form.get("start_url"),
        schedule_time: form.get("schedule_time"),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `Learning request returned HTTP ${response.status}`);
    state.learning = payload;
    state.workflowNotice = "Recording started. Demonstrate the supported task in the Chrome window.";
  } catch (error) {
    state.streamError = error instanceof Error ? error.message : "Learning session could not start";
  } finally {
    state.learningAction = false;
    renderWorkflows();
  }
}

async function finishLearning() {
  if (!state.learning.session || state.learningAction) return;
  state.learningAction = true;
  state.streamError = null;
  renderWorkflows();
  try {
    const response = await fetch("/learning/stop", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ session_id: state.learning.session.session_id }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `Learning stop returned HTTP ${response.status}`);
    state.selectedWorkflow = payload.workflow.id;
    state.learning = { status: "idle", session: null };
    state.learningDraft = { name: "", start_url: "", schedule_time: "08:00" };
    state.workflowNotice = `Learned ${payload.plan.actions.length} browser actions. Test the draft before approval.`;
    await refreshAutomation({ render: false });
  } catch (error) {
    state.streamError = error instanceof Error ? error.message : "Learning session could not finish";
  } finally {
    state.learningAction = false;
    renderWorkflows();
  }
}

async function cancelLearning() {
  if (!state.learning.session || state.learningAction) return;
  state.learningAction = true;
  try {
    const response = await fetch("/learning/cancel", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ session_id: state.learning.session.session_id }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `Learning cancel returned HTTP ${response.status}`);
    state.learning = { status: "idle", session: null };
    state.workflowNotice = "Learning session cancelled. No workflow was created.";
  } catch (error) {
    state.streamError = error instanceof Error ? error.message : "Learning session could not be cancelled";
  } finally {
    state.learningAction = false;
    renderWorkflows();
  }
}

async function executeSelectedWorkflow(endpoint) {
  if (state.running || !state.selectedWorkflow) return;
  const selected = state.automation.workflows.find((workflow) => workflow.id === state.selectedWorkflow);
  const approvedActions = selected?.steps.flatMap((step) => ["browser.replay", "mac.perform", "computer.perform"].includes(step.action?.type)
    ? step.action.plan.actions.map((action, index) => action.requires_confirmation ? index + 1 : null).filter(Boolean)
    : []) ?? [];
  if (approvedActions.length && !window.confirm(`This run contains ${approvedActions.length} action(s) marked for human confirmation. Approve them for this run only?`)) return;
  state.running = true;
  state.liveTimeline = [];
  state.streamError = null;
  renderWorkflows();
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { accept: "application/x-ndjson", "content-type": "application/json" },
      body: JSON.stringify({
        workflow_id: state.selectedWorkflow,
        approved_actions: approvedActions,
        visual_review: endpoint === "/workflows/test",
      }),
    });
    if (!response.ok) {
      const payload = await response.json();
      throw new Error(payload.error?.summary ?? `Workflow returned HTTP ${response.status}`);
    }
    if (!response.body) throw new Error("Workflow stream is unavailable");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) processWorkflowRecord(line);
      if (done) break;
    }
    if (buffer.trim()) processWorkflowRecord(buffer);
  } catch (error) {
    state.streamError = error instanceof Error ? error.message : "Workflow execution failed";
  } finally {
    state.running = false;
    await refreshAutomation({ render: false });
    if (currentRoute() === "workflows") renderWorkflows();
  }
}

async function refreshComputerStatus() {
  if (state.computerBusy) return;
  state.computerBusy = true;
  renderSettings();
  try {
    const response = await fetch("/computer/status", { headers: { accept: "application/json" }, cache: "no-store" });
    if (!response.ok) throw new Error(`Computer status returned HTTP ${response.status}`);
    state.computer = await response.json();
    state.computerNotice = "Computer Control permissions refreshed.";
  } catch (error) {
    state.computerNotice = error instanceof Error ? error.message : "Computer Control status is unavailable";
  } finally {
    state.computerBusy = false;
    renderSettings();
  }
}

async function testScreenCapture() {
  if (state.computerBusy) return;
  state.computerBusy = true;
  state.computerNotice = "macOS may ask for Screen Recording permission. The image stays on this Mac.";
  renderSettings();
  try {
    const response = await fetch("/computer/capture", { method: "POST", headers: { accept: "application/json" } });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `Screen capture returned HTTP ${response.status}`);
    state.computer.screen_recording = "granted";
    state.computerNotice = `Local capture verified (${payload.observation.bytes} bytes, SHA-256 ${payload.observation.sha256.slice(0, 12)}…). No image was sent to the AI.`;
  } catch (error) {
    state.computer.screen_recording = "denied";
    state.computerNotice = error instanceof Error ? error.message : "Local screen capture failed";
  } finally {
    state.computerBusy = false;
    renderSettings();
  }
}

async function teachWorkflow(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  state.workflowNotice = null;
  state.streamError = null;
  try {
    const response = await fetch("/workflows/teach", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        url: form.get("url"),
        match: form.get("match"),
        schedule_time: form.get("schedule_time"),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `Teach request returned HTTP ${response.status}`);
    state.selectedWorkflow = payload.workflow.id;
    state.teachDraft = { name: "", url: "", match: "", schedule_time: "08:00" };
    state.workflowNotice = "Draft created. Run its test, review the output, then approve the daily schedule.";
    await refreshAutomation({ render: false });
    renderWorkflows();
  } catch (error) {
    state.streamError = error instanceof Error ? error.message : "Workflow draft could not be created";
    renderWorkflows();
  }
}

function captureAiConfiguration(event) {
  const field = event.target;
  if (field?.name === "provider") {
    const provider = state.ai.providers.find((candidate) => candidate.id === field.value);
    state.aiConfigDraft = { provider: field.value, model: provider?.default_model ?? "" };
    renderSettings();
  } else if (field?.name === "model") {
    state.aiConfigDraft.model = field.value;
  }
}

async function configureAiProvider(event) {
  event.preventDefault();
  if (state.aiBusy) return;
  const form = new FormData(event.currentTarget);
  state.aiBusy = true;
  state.aiNotice = "Connecting provider without persisting the key…";
  renderSettings();
  try {
    const response = await fetch("/ai/configure", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        provider: form.get("provider"),
        model: form.get("model"),
        api_key: form.get("api_key"),
      }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `AI configuration returned HTTP ${response.status}`);
    state.ai = payload.status;
    state.aiNotice = `${payload.configuration.label} is connected${payload.configuration.credential_source === "macos_keychain" ? " and protected by macOS Keychain" : " for this server session"}.`;
  } catch (error) {
    state.aiNotice = error instanceof Error ? error.message : "AI provider could not be configured";
  } finally {
    state.aiBusy = false;
    renderSettings();
  }
}

async function disconnectAiProvider(provider) {
  if (!provider || state.aiBusy) return;
  state.aiBusy = true;
  try {
    const response = await fetch("/ai/configure", {
      method: "DELETE",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ provider }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `AI disconnect returned HTTP ${response.status}`);
    state.ai = payload;
    if (state.aiProvider === provider) state.aiProvider = "auto";
    state.aiNotice = "Provider key removed from NeuroNet credential storage.";
  } catch (error) {
    state.aiNotice = error instanceof Error ? error.message : "AI provider could not be disconnected";
  } finally {
    state.aiBusy = false;
    renderSettings();
  }
}

async function createAiWorkflowDraft(event) {
  event.preventDefault();
  if (state.aiBusy) return;
  const form = new FormData(event.currentTarget);
  state.aiInstruction = String(form.get("instruction") ?? "");
  state.aiProvider = String(form.get("provider") ?? "auto");
  state.aiBusy = true;
  state.aiNotice = "The provider is generating a constrained workflow proposal…";
  state.aiAnalysis = null;
  state.streamError = null;
  renderWorkflows();
  try {
    const response = await fetch("/ai/workflows/draft", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        instruction: state.aiInstruction,
        provider: state.aiProvider,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `AI draft returned HTTP ${response.status}`);
    state.selectedWorkflow = payload.workflow.id;
    state.aiAnalysis = payload.analysis;
    state.aiInstruction = "";
    state.aiNotice = `Draft created by ${payload.provider.id} / ${payload.provider.model}. Test it before approval.`;
    await refreshAutomation({ render: false });
  } catch (error) {
    state.aiNotice = error instanceof Error ? error.message : "AI workflow draft could not be created";
  } finally {
    state.aiBusy = false;
    renderWorkflows();
  }
}

async function approveSelectedWorkflow() {
  if (!state.selectedWorkflow || state.running) return;
  try {
    const response = await fetch("/workflows/approve", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ workflow_id: state.selectedWorkflow }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.summary ?? `Approval returned HTTP ${response.status}`);
    state.workflowNotice = "Workflow approved. The local scheduler will run it once per day at the configured time.";
    await refreshAutomation({ render: false });
  } catch (error) {
    state.streamError = error instanceof Error ? error.message : "Workflow could not be approved";
  }
  renderWorkflows();
}

function processWorkflowRecord(line) {
  if (!line.trim()) return;
  const record = JSON.parse(line);
  if (record.type === "event") state.liveTimeline.push(record.event);
  else if (record.type === "error") state.streamError = record.error?.summary ?? "Workflow stream failed";
  else if (record.type === "complete") {
    state.lastExecution = record.execution;
    state.workflowNotice = record.execution.status === "completed" ? "Execution completed. Review the verified output below." : "Execution failed; review the timeline before approval.";
  }
  if (currentRoute() === "workflows") renderWorkflows();
}

menuButton.addEventListener("click", () => {
  const open = document.body.classList.toggle("menu-open");
  menuButton.setAttribute("aria-expanded", String(open));
});
sidebarScrim.addEventListener("click", closeMenu);
window.addEventListener("hashchange", renderRoute);
window.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMenu(); });

renderRoute();
loadSnapshot();
setInterval(() => refreshAutomation(), 5000);
setInterval(() => refreshAgentRuns(), 5000);
