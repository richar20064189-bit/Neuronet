const $ = selector => document.querySelector(selector);
const escape = value => String(value).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function renderRun(run) {
  $("#result").hidden = false;
  $("#result").innerHTML = `
    <h2>Flujo completado</h2>
    <p class="response">${escape(run.response.summary)}</p>
    <ol class="trace">${run.trace.map(item => `<li><strong>${escape(item.stage)}</strong><pre>${escape(JSON.stringify(item.data, null, 2))}</pre></li>`).join("")}</ol>`;
}

async function loadRuns() {
  const { runs } = await fetch("/api/runs").then(r => r.json());
  $("#runs").innerHTML = runs.length ? runs.map(run => `<button class="run-item" data-id="${run.id}"><strong>${escape(run.goal)}</strong><span>${new Date(run.createdAt).toLocaleString("es-GT")}</span></button>`).join("") : "<p>Aún no hay ejecuciones.</p>";
  document.querySelectorAll(".run-item").forEach(button => button.addEventListener("click", async () => {
    const { run } = await fetch(`/api/runs/${button.dataset.id}`).then(r => r.json());
    renderRun(run);
  }));
}

$("#run").addEventListener("click", async () => {
  const goal = $("#goal").value.trim();
  $("#error").textContent = "";
  if (!goal) return $("#error").textContent = "Describe una solicitud para ejecutar el flujo.";
  $("#run").disabled = true;
  try {
    const response = await fetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ goal }) });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error);
    renderRun(payload.run);
    await loadRuns();
  } catch (error) { $("#error").textContent = error.message; }
  finally { $("#run").disabled = false; }
});
$("#refresh").addEventListener("click", loadRuns);
loadRuns();
