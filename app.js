const STORAGE_KEY = "seguimiento-sprint-data";

const STATUSES = [
  "To do",
  "En curso",
  "Revision funcional",
  "Revision de codigo (Lucas)",
  "Revision de codigo (Alejandro)",
  "A implementar",
  "Bloqueada",
  "Finalizada"
];

const BASE_FLOW = [
  "To do",
  "En curso",
  "Revision funcional",
  "Revision de codigo (Lucas)",
  "Revision de codigo (Alejandro)",
  "A implementar",
  "Finalizada"
];

const state = {
  issues: loadIssues(),
  activeView: "dashboardView",
  selectedIssueId: null
};

const elements = {
  issueForm: document.getElementById("issueForm"),
  formTitle: document.getElementById("formTitle"),
  issueId: document.getElementById("issueId"),
  title: document.getElementById("title"),
  sprint: document.getElementById("sprint"),
  assignee: document.getElementById("assignee"),
  status: document.getElementById("status"),
  description: document.getElementById("description"),
  statusNote: document.getElementById("statusNote"),
  blockReason: document.getElementById("blockReason"),
  formFeedback: document.getElementById("formFeedback"),
  statsGrid: document.getElementById("statsGrid"),
  bottleneckList: document.getElementById("bottleneckList"),
  blockersList: document.getElementById("blockersList"),
  slowIssuesList: document.getElementById("slowIssuesList"),
  board: document.getElementById("board"),
  newIssueButton: document.getElementById("newIssueButton"),
  clearDataButton: document.getElementById("clearDataButton"),
  clearFormButton: document.getElementById("clearFormButton"),
  exportButton: document.getElementById("exportButton"),
  importInput: document.getElementById("importInput"),
  detailTitle: document.getElementById("detailTitle"),
  detailEditButton: document.getElementById("detailEditButton"),
  detailDeleteButton: document.getElementById("detailDeleteButton"),
  detailBackButton: document.getElementById("detailBackButton"),
  detailEmptyState: document.getElementById("detailEmptyState"),
  detailContent: document.getElementById("detailContent"),
  detailSummary: document.getElementById("detailSummary"),
  statusTimeList: document.getElementById("statusTimeList"),
  historyTimeline: document.getElementById("historyTimeline"),
  blockersTimeline: document.getElementById("blockersTimeline"),
  issueCardTemplate: document.getElementById("issueCardTemplate"),
  navLinks: Array.from(document.querySelectorAll("[data-view-target]")),
  views: Array.from(document.querySelectorAll(".view-panel"))
};

init();

function init() {
  populateStatusOptions();
  bindEvents();
  render();
}

function populateStatusOptions() {
  elements.status.innerHTML = STATUSES.map((status) => `<option value="${status}">${status}</option>`).join("");
}

function bindEvents() {
  elements.issueForm.addEventListener("submit", handleSubmit);
  elements.newIssueButton.addEventListener("click", () => {
    resetForm();
    setActiveView("formView");
  });
  elements.clearFormButton.addEventListener("click", resetForm);
  elements.clearDataButton.addEventListener("click", clearAllData);
  elements.exportButton.addEventListener("click", exportData);
  elements.importInput.addEventListener("change", importData);
  elements.detailEditButton.addEventListener("click", () => {
    if (state.selectedIssueId) {
      fillForm(state.selectedIssueId);
    }
  });
  elements.detailDeleteButton.addEventListener("click", () => {
    if (state.selectedIssueId) {
      deleteIssue(state.selectedIssueId);
    }
  });
  elements.detailBackButton.addEventListener("click", () => setActiveView("boardView"));
  elements.navLinks.forEach((link) => {
    link.addEventListener("click", () => setActiveView(link.dataset.viewTarget));
  });
}

function handleSubmit(event) {
  event.preventDefault();

  const formData = readForm();

  if (formData.status === "Bloqueada" && !formData.blockReason) {
    alert("Si la incidencia queda bloqueada, carga el motivo en 'Bloqueo actual'.");
    return;
  }

  if (formData.id) {
    updateIssue(formData);
    showFormFeedback("Incidencia actualizada correctamente.");
  } else {
    createIssue(formData);
    showFormFeedback("Incidencia creada correctamente.");
  }

  saveIssues();
  render();
  resetForm();
}

function readForm() {
  return {
    id: elements.issueId.value,
    title: elements.title.value.trim(),
    sprint: elements.sprint.value.trim(),
    assignee: elements.assignee.value.trim(),
    status: elements.status.value,
    description: elements.description.value.trim(),
    statusNote: elements.statusNote.value.trim(),
    blockReason: elements.blockReason.value.trim()
  };
}

function createIssue(formData) {
  const timestamp = new Date().toISOString();
  const issue = {
    id: crypto.randomUUID(),
    title: formData.title,
    sprint: formData.sprint,
    assignee: formData.assignee,
    description: formData.description,
    createdAt: timestamp,
    updatedAt: timestamp,
    currentStatus: formData.status,
    previousStatusBeforeBlock: formData.status === "Bloqueada" ? "To do" : null,
    statusHistory: [
      {
        status: formData.status,
        changedAt: timestamp,
        note: formData.statusNote || "Incidencia creada"
      }
    ],
    blockers: formData.blockReason
      ? [
          {
            id: crypto.randomUUID(),
            reason: formData.blockReason,
            createdAt: timestamp,
            resolvedAt: null
          }
        ]
      : []
  };

  state.issues.unshift(issue);
}

function updateIssue(formData) {
  const issue = state.issues.find((item) => item.id === formData.id);

  if (!issue) {
    return;
  }

  issue.title = formData.title;
  issue.sprint = formData.sprint;
  issue.assignee = formData.assignee;
  issue.description = formData.description;

  if (issue.currentStatus !== formData.status) {
    changeStatus(issue, formData.status, formData.statusNote, formData.blockReason);
  } else if (formData.blockReason) {
    registerBlocker(issue, formData.blockReason);
  }

  issue.updatedAt = new Date().toISOString();
}

function changeStatus(issue, nextStatus, note, blockReason) {
  const timestamp = new Date().toISOString();

  if (nextStatus === "Bloqueada") {
    issue.previousStatusBeforeBlock = issue.currentStatus;
    registerBlocker(issue, blockReason || note || "Bloqueo sin detalle", timestamp);
  } else if (issue.currentStatus === "Bloqueada") {
    resolveLastBlocker(issue, timestamp);
  }

  issue.currentStatus = nextStatus;
  issue.statusHistory.push({
    status: nextStatus,
    changedAt: timestamp,
    note: note || defaultStatusNote(nextStatus)
  });
}

function registerBlocker(issue, reason, timestamp = new Date().toISOString()) {
  const lastBlocker = getActiveBlocker(issue);

  if (lastBlocker) {
    lastBlocker.reason = reason;
    return;
  }

  issue.blockers.push({
    id: crypto.randomUUID(),
    reason,
    createdAt: timestamp,
    resolvedAt: null
  });
}

function resolveLastBlocker(issue, timestamp) {
  const lastBlocker = getActiveBlocker(issue);
  if (lastBlocker) {
    lastBlocker.resolvedAt = timestamp;
  }
}

function getActiveBlocker(issue) {
  return [...issue.blockers].reverse().find((blocker) => !blocker.resolvedAt) || null;
}

function defaultStatusNote(status) {
  return `Cambio a ${status}`;
}

function render() {
  renderActiveView();
  renderStats();
  renderBoard();
  renderIssueDetail();
}

function renderActiveView() {
  elements.views.forEach((view) => {
    view.classList.toggle("is-visible", view.id === state.activeView);
  });

  elements.navLinks.forEach((link) => {
    link.classList.toggle("is-active", link.dataset.viewTarget === state.activeView);
  });
}

function renderStats() {
  const completed = state.issues.filter((issue) => issue.currentStatus === "Finalizada").length;
  const blocked = state.issues.filter((issue) => issue.currentStatus === "Bloqueada").length;
  const avgLeadHours = average(
    state.issues
      .filter((issue) => issue.currentStatus === "Finalizada")
      .map((issue) => hoursBetween(issue.createdAt, getLastHistory(issue).changedAt))
  );

  const stats = [
    { value: state.issues.length, label: "Incidencias totales" },
    { value: completed, label: "Finalizadas" },
    { value: blocked, label: "Bloqueadas ahora" },
    { value: `${avgLeadHours.toFixed(1)} h`, label: "Lead time promedio" }
  ];

  elements.statsGrid.innerHTML = stats
    .map((stat) => `<div class="stat-card"><strong>${stat.value}</strong><span>${stat.label}</span></div>`)
    .join("");

  renderBlockers();
  renderSlowIssues();
}

function renderBlockers() {
  const activeBlocked = state.issues.filter((issue) => issue.currentStatus === "Bloqueada");

  elements.blockersList.innerHTML = activeBlocked.length
    ? activeBlocked
        .map((issue) => {
          const blocker = getActiveBlocker(issue);
          return `<div class="stack-item"><strong>${escapeHtml(issue.title)}</strong><small>${escapeHtml(
            blocker?.reason || "Bloqueo sin detalle"
          )}</small></div>`;
        })
        .join("")
    : emptyState("No hay incidencias bloqueadas en este momento.");
}

function renderSlowIssues() {
  const ranked = [...state.issues]
    .sort((a, b) => hoursBetween(b.createdAt, new Date().toISOString()) - hoursBetween(a.createdAt, new Date().toISOString()))
    .slice(0, 5);

  elements.slowIssuesList.innerHTML = ranked.length
    ? ranked
        .map(
          (issue) =>
            `<div class="stack-item"><strong>${escapeHtml(issue.title)}</strong><small>${formatHours(
              hoursBetween(issue.createdAt, new Date().toISOString())
            )} desde su creacion - estado actual: ${issue.currentStatus}</small></div>`
        )
        .join("")
    : emptyState("Crea tu primera incidencia para empezar a medir tiempos.");
}

function renderBoard() {
  elements.board.innerHTML = "";

  STATUSES.forEach((status) => {
    const issues = state.issues.filter((issue) => issue.currentStatus === status);
    const column = document.createElement("section");
    column.className = "column";
    column.innerHTML = `
      <div class="column-head">
        <div>
          <h3>${status}</h3>
          <small>${columnHint(status)}</small>
        </div>
        <span class="column-count">${issues.length}</span>
      </div>
      <div class="column-cards"></div>
    `;

    const cardContainer = column.querySelector(".column-cards");

    if (!issues.length) {
      cardContainer.innerHTML = emptyState("Sin incidencias en esta etapa.");
    } else {
      issues.forEach((issue) => cardContainer.appendChild(createIssueCard(issue)));
    }

    elements.board.appendChild(column);
  });
}

function createIssueCard(issue) {
  const fragment = elements.issueCardTemplate.content.cloneNode(true);
  const card = fragment.querySelector(".issue-card");
  const title = fragment.querySelector(".issue-title");
  const meta = fragment.querySelector(".issue-meta");
  const age = fragment.querySelector(".issue-age");
  const description = fragment.querySelector(".issue-description");
  const tags = fragment.querySelector(".issue-tags");
  const history = fragment.querySelector(".issue-history");

  title.textContent = issue.title;
  meta.textContent = [issue.sprint || "Sin sprint", issue.assignee || "Sin responsable"].join(" - ");
  age.textContent = formatHours(hoursBetween(issue.createdAt, new Date().toISOString()));
  description.textContent = issue.description || "Sin detalle cargado.";

  const activeBlocker = getActiveBlocker(issue);
  const tagValues = [
    { label: `Estado: ${issue.currentStatus}`, blocked: false },
    { label: `Cambios: ${issue.statusHistory.length}`, blocked: false }
  ];

  if (activeBlocker) {
    tagValues.push({ label: `Bloqueo: ${activeBlocker.reason}`, blocked: true });
  }

  tagValues.forEach((item) => {
    const tag = document.createElement("span");
    tag.className = `tag${item.blocked ? " blocked" : ""}`;
    tag.textContent = item.label;
    tags.appendChild(tag);
  });

  issue.statusHistory.slice(-3).reverse().forEach((entry) => {
    const pill = document.createElement("span");
    pill.className = "history-pill";
    pill.textContent = `${entry.status} - ${formatDate(entry.changedAt)}`;
    history.appendChild(pill);
  });

  fragment.querySelector(".detail-button").addEventListener("click", () => openIssueDetail(issue.id));
  fragment.querySelector(".edit-button").addEventListener("click", () => fillForm(issue.id));
  fragment.querySelector(".delete-button").addEventListener("click", () => deleteIssue(issue.id));
  fragment.querySelector(".move-prev-button").addEventListener("click", () => quickMove(issue.id, -1));
  fragment.querySelector(".move-next-button").addEventListener("click", () => quickMove(issue.id, 1));
  fragment.querySelector(".block-button").addEventListener("click", () => quickBlock(issue.id));

  if (issue.currentStatus === "To do" || issue.currentStatus === "Bloqueada") {
    fragment.querySelector(".move-prev-button").disabled = true;
  }

  if (issue.currentStatus === "Finalizada") {
    fragment.querySelector(".move-next-button").disabled = true;
    fragment.querySelector(".block-button").disabled = true;
  }

  card.dataset.issueId = issue.id;
  return fragment;
}

function fillForm(issueId) {
  const issue = state.issues.find((item) => item.id === issueId);

  if (!issue) {
    return;
  }

  elements.formTitle.textContent = `Editando: ${issue.title}`;
  elements.issueId.value = issue.id;
  elements.title.value = issue.title;
  elements.sprint.value = issue.sprint;
  elements.assignee.value = issue.assignee;
  elements.status.value = issue.currentStatus;
  elements.description.value = issue.description;
  elements.statusNote.value = "";
  elements.blockReason.value = getActiveBlocker(issue)?.reason || "";
  setActiveView("formView");
}

function openIssueDetail(issueId) {
  state.selectedIssueId = issueId;
  renderIssueDetail();
  setActiveView("detailView");
}

function deleteIssue(issueId) {
  const issue = state.issues.find((item) => item.id === issueId);

  if (!issue) {
    return;
  }

  const confirmed = window.confirm(`Vas a eliminar la incidencia '${issue.title}'. Continuar?`);

  if (!confirmed) {
    return;
  }

  state.issues = state.issues.filter((item) => item.id !== issueId);

  if (state.selectedIssueId === issueId) {
    state.selectedIssueId = null;
    setActiveView("boardView");
  }

  if (elements.issueId.value === issueId) {
    resetForm();
  }

  saveIssues();
  render();
}

function quickMove(issueId, direction) {
  const issue = state.issues.find((item) => item.id === issueId);

  if (!issue) {
    return;
  }

  const flow = BASE_FLOW;
  const currentStatus = issue.currentStatus === "Bloqueada" ? issue.previousStatusBeforeBlock || "To do" : issue.currentStatus;
  const currentIndex = flow.indexOf(currentStatus);

  if (issue.currentStatus === "Bloqueada") {
    const resumeStatus = issue.previousStatusBeforeBlock || "To do";
    changeStatus(issue, resumeStatus, "Se retoma luego del bloqueo");
    issue.updatedAt = new Date().toISOString();
    saveIssues();
    render();
    return;
  }

  const nextIndex = currentIndex + direction;

  if (nextIndex < 0 || nextIndex >= flow.length) {
    return;
  }

  changeStatus(issue, flow[nextIndex], direction > 0 ? "Avance rapido desde el tablero" : "Retroceso rapido desde el tablero");
  issue.updatedAt = new Date().toISOString();
  saveIssues();
  render();
}

function quickBlock(issueId) {
  const issue = state.issues.find((item) => item.id === issueId);

  if (!issue || issue.currentStatus === "Bloqueada") {
    return;
  }

  const reason = window.prompt("Motivo del bloqueo:");
  if (!reason) {
    return;
  }

  changeStatus(issue, "Bloqueada", "Bloqueo informado desde el tablero", reason);
  issue.updatedAt = new Date().toISOString();
  saveIssues();
  render();
}

function resetForm() {
  elements.formTitle.textContent = "Nueva incidencia";
  elements.issueForm.reset();
  elements.issueId.value = "";
  elements.status.value = "To do";
}

function showFormFeedback(message) {
  elements.formFeedback.textContent = message;
  elements.formFeedback.classList.remove("hidden");

  window.clearTimeout(showFormFeedback.timeoutId);
  showFormFeedback.timeoutId = window.setTimeout(() => {
    elements.formFeedback.classList.add("hidden");
    elements.formFeedback.textContent = "";
  }, 3000);
}

function setActiveView(viewId) {
  state.activeView = viewId;
  renderActiveView();
  const activeView = document.getElementById(viewId);

  if (activeView) {
    window.scrollTo({ top: Math.max(0, activeView.offsetTop - 90), behavior: "smooth" });
  }
}

function loadIssues() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    return removeLegacyDemoData(parsed);
  } catch (error) {
    console.error("No se pudo leer la data guardada", error);
    return [];
  }
}

function saveIssues() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.issues, null, 2));
}

function exportData() {
  const payload = {
    exportedAt: new Date().toISOString(),
    issues: state.issues
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `seguimiento-sprint-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importData(event) {
  const [file] = event.target.files;
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const importedIssues = Array.isArray(parsed) ? parsed : parsed.issues;

      if (!Array.isArray(importedIssues)) {
        throw new Error("Formato invalido");
      }

      state.issues = importedIssues;
      saveIssues();
      render();
      resetForm();
    } catch (error) {
      alert("No pude importar ese archivo JSON.");
    }

    elements.importInput.value = "";
  };

  reader.readAsText(file);
}

function clearAllData() {
  const confirmed = window.confirm("Esto va a borrar todas las incidencias guardadas en este navegador. Continuar?");

  if (!confirmed) {
    return;
  }

  state.issues = [];
  state.selectedIssueId = null;
  saveIssues();
  resetForm();
  setActiveView("dashboardView");
  render();
}

function renderIssueDetail() {
  const issue = state.issues.find((item) => item.id === state.selectedIssueId) || null;

  elements.detailEmptyState.classList.toggle("hidden", Boolean(issue));
  elements.detailContent.classList.toggle("hidden", !issue);

  if (!issue) {
    elements.detailTitle.textContent = "Detalle de incidencia";
    return;
  }

  elements.detailTitle.textContent = issue.title;
  elements.detailSummary.innerHTML = [
    { label: "Estado actual", value: issue.currentStatus },
    { label: "Sprint", value: issue.sprint || "Sin sprint" },
    { label: "Responsable", value: issue.assignee || "Sin responsable" },
    { label: "Creada", value: formatDate(issue.createdAt) },
    { label: "Tiempo total", value: formatHours(hoursBetween(issue.createdAt, new Date().toISOString())) },
    { label: "Cambios", value: String(issue.statusHistory.length) }
  ]
    .map(
      (item) => `<div class="detail-summary-card"><span>${item.label}</span><strong>${escapeHtml(item.value)}</strong></div>`
    )
    .join("");

  elements.statusTimeList.innerHTML = STATUSES.map((status) => ({
    status,
    hours: getTimeInStatus(issue, status)
  }))
    .filter((item) => item.hours > 0 || item.status === issue.currentStatus)
    .map(
      (item) =>
        `<div class="stack-item"><strong>${item.status}</strong><small>${formatHours(item.hours)} acumuladas en este estado</small></div>`
    )
    .join("");

  elements.historyTimeline.innerHTML = issue.statusHistory
    .map((entry, index) => {
      const nextEntry = issue.statusHistory[index + 1];
      const endTime = nextEntry ? nextEntry.changedAt : new Date().toISOString();
      return `
        <div class="timeline-item">
          <div class="timeline-dot"></div>
          <div class="timeline-content">
            <strong>${escapeHtml(entry.status)}</strong>
            <small>${formatDate(entry.changedAt)} - ${formatHours(hoursBetween(entry.changedAt, endTime))}</small>
            <p>${escapeHtml(entry.note || "Sin nota")}</p>
          </div>
        </div>
      `;
    })
    .join("");

  elements.blockersTimeline.innerHTML = issue.blockers.length
    ? issue.blockers
        .map(
          (blocker) =>
            `<div class="stack-item"><strong>${escapeHtml(blocker.reason)}</strong><small>${formatDate(
              blocker.createdAt
            )} - ${blocker.resolvedAt ? `resuelto ${formatDate(blocker.resolvedAt)}` : "bloqueo activo"}</small></div>`
        )
        .join("")
    : emptyState("Esta incidencia no tuvo bloqueos registrados.");
}

function removeLegacyDemoData(issues) {
  const demoTitles = [
    "Validar mensaje de error en alta de comercio",
    "Ajustar reporte de pagos duplicados",
    "Corregir orden del resumen diario"
  ];

  if (!Array.isArray(issues) || !issues.length) {
    return [];
  }

  const onlyDemoData = issues.every((issue) => demoTitles.includes(issue.title));
  return onlyDemoData ? [] : issues;
}

function getTimeInStatus(issue, status) {
  let total = 0;

  issue.statusHistory.forEach((entry, index) => {
    if (entry.status !== status) {
      return;
    }

    const nextEntry = issue.statusHistory[index + 1];
    const endTime = nextEntry ? nextEntry.changedAt : new Date().toISOString();
    total += hoursBetween(entry.changedAt, endTime);
  });

  return total;
}

function getLastHistory(issue) {
  return issue.statusHistory[issue.statusHistory.length - 1];
}

function hoursBetween(start, end) {
  return Math.max(0, (new Date(end) - new Date(start)) / (1000 * 60 * 60));
}

function average(values) {
  if (!values.length) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function formatHours(hours) {
  if (hours < 24) {
    return `${hours.toFixed(1)} h`;
  }

  return `${(hours / 24).toFixed(1)} d`;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function columnHint(status) {
  const hints = {
    "To do": "Pendientes de arrancar",
    "En curso": "Trabajo activo",
    "Revision funcional": "Chequeo del equipo funcional",
    "Revision de codigo (Lucas)": "Validacion tecnica con Lucas",
    "Revision de codigo (Alejandro)": "Validacion tecnica con Alejandro",
    "A implementar": "Listas para aplicar",
    "Bloqueada": "Necesitan destrabe",
    "Finalizada": "Cerradas"
  };

  return hints[status] || "";
}

function emptyState(text) {
  return `<div class="empty-state">${text}</div>`;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
