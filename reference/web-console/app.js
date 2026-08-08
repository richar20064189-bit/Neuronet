const ROUTES = {
  overview: { label: "Overview", eyebrow: "System overview" },
  agents: { label: "Agents", eyebrow: "Local registry" },
  tasks: { label: "Tasks", eyebrow: "Task operations" },
  evidence: { label: "Evidence", eyebrow: "Audit trail" },
  inspector: { label: "AIP Inspector", eyebrow: "Protocol messages" },
  conformance: { label: "Conformance", eyebrow: "Compatibility suite" },
  settings: { label: "Settings", eyebrow: "Console configuration" },
};

const state = {
  snapshot: null,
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
    ${pageHeader("overview", "Live local visibility with explicit provenance and no external services.", snapshot.system.provenance)}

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
  pageContent.innerHTML = `
    ${pageHeader("settings", "Configuration controls remain intentionally unavailable.", {
      kind: "MOCK",
      source: "Reserved UI surface",
      explanation: "No settings data or writable configuration exists in Sprint 004.",
    })}
    <section class="placeholder-panel">
      <div class="placeholder-code" aria-hidden="true">ST</div>
      <div class="placeholder-copy">
        ${provenance({ kind: "MOCK", source: "Reserved UI surface", explanation: "No configuration is connected." })}
        <h2>Settings are coming soon</h2>
        <p>This local Console has no accounts, cloud environment or writable settings.</p>
      </div>
    </section>
    ${boundary("Settings performs no reads, writes or external calls.")}`;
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
    const response = await fetch("/api/console/snapshot", {
      method: "GET",
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Local snapshot returned HTTP ${response.status}`);
    state.snapshot = await response.json();
    updateChrome(state.snapshot);
  } catch (error) {
    state.error = error instanceof Error ? error.message : "Unknown local read error";
  } finally {
    state.loading = false;
    renderRoute();
  }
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
