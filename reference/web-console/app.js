const ROUTES = {
  overview: { label: "Overview", eyebrow: "System overview" },
  agents: { label: "Agents", eyebrow: "Local registry" },
  tasks: { label: "Tasks", eyebrow: "Task operations" },
  evidence: { label: "Evidence", eyebrow: "Audit trail" },
  inspector: { label: "AIP Inspector", eyebrow: "Protocol messages" },
  conformance: { label: "Conformance", eyebrow: "Compatibility suite" },
  settings: { label: "Settings", eyebrow: "Console configuration" },
};

const MODULES = [
  { name: "AIP Core v0.1.0", code: "CORE", state: "Reference available", detail: "Eight Core message types and local lifecycle contracts." },
  { name: "Registry", code: "REG", state: "Ready", detail: "Three reference agent profiles prepared for this shell." },
  { name: "Discovery", code: "DSC", state: "Idle", detail: "Capability matching will be connected in a later PR." },
  { name: "Invocation", code: "INV", state: "Idle", detail: "No task execution is connected to the console yet." },
  { name: "Evidence", code: "EVD", state: "Idle", detail: "Append-only events are not loaded by this shell." },
  { name: "Conformance", code: "CNF", state: "25 / 25", detail: "Preview value only; the report is not read by this PR." },
];

const EMPTY_PAGES = {
  agents: {
    code: "AG",
    title: "Agent explorer is ready for its data adapter",
    description: "The next PR will connect read-only reference agent profiles, capabilities and availability. This shell does not edit or rank agents.",
    detail: "Registry integration · Coming in next PR",
  },
  tasks: {
    code: "TS",
    title: "No task operations are connected",
    description: "Task creation, selection, invocation and timelines remain intentionally outside this shell. No kernel call is made from this screen.",
    detail: "Task workflow · Coming in next PR",
  },
  evidence: {
    code: "EV",
    title: "Evidence viewer is not connected yet",
    description: "A later PR will expose safe, read-only append-only events. This shell neither reads nor writes evidence.",
    detail: "Evidence adapter · Coming in next PR",
  },
  inspector: {
    code: "AI",
    title: "AIP Inspector is reserved",
    description: "Envelope, payload and sequence inspection will consume protocol validation output without reimplementing AIP rules in the browser.",
    detail: "Protocol inspection · Coming in next PR",
  },
  conformance: {
    code: "CF",
    title: "Conformance report integration is next",
    description: "The console will read the generated local report as a source of truth. It will never execute or recalculate conformance itself.",
    detail: "Read-only report · Coming in next PR",
  },
  settings: {
    code: "ST",
    title: "Settings are coming soon",
    description: "Configuration controls are intentionally unavailable. This local reference shell has no accounts, cloud environment or writable settings.",
    detail: "Reserved surface · Coming soon",
  },
};

const pageContent = document.querySelector("#page-content");
const routeLabel = document.querySelector("#route-label");
const menuButton = document.querySelector("#menu-button");
const sidebarScrim = document.querySelector("#sidebar-scrim");

function provenance(label = "MOCK") {
  return `<span class="provenance provenance--${label.toLowerCase()}"><span aria-hidden="true"></span>${label}</span>`;
}

function pageHeader(route, description) {
  const meta = ROUTES[route];
  return `
    <header class="page-header">
      <div>
        <p class="eyebrow">${meta.eyebrow}</p>
        <h1>${meta.label}</h1>
        <p class="page-description">${description}</p>
      </div>
      <div class="source-note">${provenance()}<span>Shell preview data</span></div>
    </header>`;
}

function renderOverview() {
  const moduleCards = MODULES.map((module) => `
    <article class="module-card">
      <div class="module-card__header">
        <span class="module-code">${module.code}</span>
        ${provenance()}
      </div>
      <h3>${module.name}</h3>
      <div class="module-state"><span aria-hidden="true"></span>${module.state}</div>
      <p>${module.detail}</p>
    </article>`).join("");

  pageContent.innerHTML = `
    ${pageHeader("overview", "Monitor the local reference surface without confusing demonstration data with protocol evidence.")}

    <section class="release-banner" aria-labelledby="release-title">
      <div class="release-copy">
        <div class="release-kicker">REFERENCE MILESTONE · ${provenance()}</div>
        <h2 id="release-title">AIP Core <span>v0.1.0</span></h2>
        <p>The minimum interoperable protocol is represented here as a local operations shell. No live task flow is connected in this PR.</p>
      </div>
      <div class="release-mark" aria-hidden="true"><span>AIP</span><strong>0.1</strong></div>
    </section>

    <section class="metrics-grid" aria-label="Reference metrics">
      <article class="metric-card">
        <div class="metric-card__top"><span>Agents</span>${provenance()}</div>
        <strong>3</strong>
        <p>Reference profiles</p>
      </article>
      <article class="metric-card">
        <div class="metric-card__top"><span>Tasks today</span>${provenance()}</div>
        <strong>0</strong>
        <p>No execution connected</p>
      </article>
      <article class="metric-card">
        <div class="metric-card__top"><span>Conformance</span>${provenance()}</div>
        <strong>25<span>/25</span></strong>
        <p>Preview of latest known result</p>
      </article>
    </section>

    <section class="section-block" aria-labelledby="modules-title">
      <div class="section-heading">
        <div><p class="eyebrow">Reference modules</p><h2 id="modules-title">Operational surface</h2></div>
        <p>Shell status only · Not live telemetry</p>
      </div>
      <div class="modules-grid">${moduleCards}</div>
    </section>

    <section class="activity-panel" aria-labelledby="events-title">
      <div class="section-heading section-heading--compact">
        <div><p class="eyebrow">Activity</p><h2 id="events-title">Recent events</h2></div>
        ${provenance()}
      </div>
      <div class="empty-state empty-state--inline">
        <span class="empty-glyph" aria-hidden="true">00</span>
        <div><h3>No events to display</h3><p>Events will appear after the Evidence adapter is connected in a future PR.</p></div>
      </div>
    </section>

    <aside class="provenance-note" aria-label="Data provenance notice">
      <div class="provenance-note__icon" aria-hidden="true">i</div>
      <div><strong>Data provenance is explicit</strong><p>Every operational value on this shell is marked MOCK. It is demonstration content and is not a result from the kernel, evidence log or conformance runner.</p></div>
    </aside>`;
}

function renderEmptyPage(route) {
  const page = EMPTY_PAGES[route];
  pageContent.innerHTML = `
    ${pageHeader(route, "This navigable surface establishes the Console architecture without adding protocol or product behavior.")}
    <section class="placeholder-panel" aria-labelledby="placeholder-title">
      <div class="placeholder-code" aria-hidden="true">${page.code}</div>
      <div class="placeholder-copy">
        ${provenance()}
        <h2 id="placeholder-title">${page.title}</h2>
        <p>${page.description}</p>
        <div class="placeholder-detail"><span aria-hidden="true"></span>${page.detail}</div>
      </div>
    </section>
    <aside class="boundary-card">
      <span class="boundary-label">SCOPE BOUNDARY</span>
      <p>This page is intentionally presentation-only. It performs no network request, mutation, protocol validation or kernel invocation.</p>
    </aside>`;
}

function closeMenu() {
  document.body.classList.remove("menu-open");
  menuButton.setAttribute("aria-expanded", "false");
}

function renderRoute() {
  const requested = window.location.hash.slice(1);
  const route = Object.hasOwn(ROUTES, requested) ? requested : "overview";
  if (!requested || requested !== route) window.history.replaceState(null, "", `#${route}`);

  document.querySelectorAll(".nav-link").forEach((link) => {
    const active = link.dataset.route === route;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  routeLabel.textContent = ROUTES[route].label;
  document.title = `${ROUTES[route].label} · NeuroNet Console`;
  if (route === "overview") renderOverview();
  else renderEmptyPage(route);
  closeMenu();
  pageContent.focus({ preventScroll: true });
}

menuButton.addEventListener("click", () => {
  const open = document.body.classList.toggle("menu-open");
  menuButton.setAttribute("aria-expanded", String(open));
});
sidebarScrim.addEventListener("click", closeMenu);
window.addEventListener("hashchange", renderRoute);
window.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMenu(); });

renderRoute();
