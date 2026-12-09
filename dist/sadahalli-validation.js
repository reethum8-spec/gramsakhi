"use strict";

// Read-only evidence register. A future authenticated review API can
// replace the versioned JSON input; browser state never represents verification.
(() => {
  const admin = document.getElementById("pilot-admin-grid");
  const sourceRegister = document.getElementById("pilot-source-register");
  const taskRegister = document.getElementById("pilot-validation-register");
  if (!admin || !sourceRegister || !taskRegister) return;

  const filter = document.getElementById("pilot-validation-filter");
  const search = document.getElementById("pilot-validation-search");
  const count = document.getElementById("pilot-validation-count");
  const status = document.getElementById("pilot-validation-status");
  const exportButton = document.getElementById("pilot-validation-export");
  let registry = null;
  let visibleTasks = [];

  const el = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content != null) node.textContent = String(content);
    return node;
  };
  const httpsLink = (url, label) => {
    const anchor = el("a", "", label);
    if (/^https:\/\/[^\s]+$/i.test(url)) {
      anchor.href = url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
    }
    return anchor;
  };
  const identityCard = (label, value, note) => {
    const card = el("article", "pilot-admin-field");
    card.append(el("span", "pilot-admin-label", label), el("strong", "", value), el("small", "", note));
    return card;
  };

  function checkSchema(data) {
    if (data?.schemaVersion !== 1 || !data.village || !Array.isArray(data.sources) || !Array.isArray(data.tasks)) throw Error("Unsupported validation file format");
    if (!/^\d{6}$/.test(data.village.census2011Code)) throw Error("Invalid Census code");
    const ids = new Set();
    const sources = new Set();
    for (const source of data.sources) {
      if (!source.id || sources.has(source.id) || !/^https:\/\//.test(source.url)) throw Error("Invalid or duplicate source");
      sources.add(source.id);
    }
    for (const task of data.tasks) {
      if (!/^VAL-\d{3}$/.test(task.id) || ids.has(task.id) || !sources.has(task.sourceId) || !["High", "Medium", "Low"].includes(task.priority)) throw Error("Invalid validation task");
      if (!["Boundary", "Identity", "Service", "Coverage", "Governance"].includes(task.area)) throw Error("Unknown review area");
      if (task.sourceUrl && !/^https:\/\//.test(task.sourceUrl)) throw Error("Invalid task reference URL");
      ids.add(task.id);
    }
  }

  function renderVillage(village) {
    admin.replaceChildren(
      identityCard("Census 2011 village code", village.census2011Code, "Registrar General & Census Commissioner"),
      identityCard("District / Taluk", `${village.district} · ${village.taluk}`, "Census 2011 and district village list"),
      identityCard("Hobli / VA circle", `${village.hobli} · ${village.villageAccountantCircle}`, "Bangalore Rural district listing"),
      identityCard("Official village boundary", village.officialBoundaryStatus, "Radius map is not boundary geometry")
    );
  }
  function renderSources(sources) {
    sourceRegister.replaceChildren(...sources.map(source => {
      const article = el("article", "pilot-source-entry");
      const heading = el("div", "pilot-source-entry-heading");
      heading.append(el("h4", "", source.title), el("span", ["Access review required", "Source to contact"].includes(source.status) ? "pilot-source-status is-pending" : "pilot-source-status", source.status));
      article.append(heading,
        el("p", "pilot-source-publisher", `${source.publisher} · ${source.referenceYear}`),
        el("p", "", source.supports),
        el("p", "pilot-source-limit", `Limit: ${source.limitations}`),
        httpsLink(source.url, "View publisher source")
      );
      return article;
    }));
  }
  function cell(row, content, className) {
    const td = el("td", className, content);
    row.append(td);
    return td;
  }
  function currentTasks() {
    const term = search.value.trim().toLowerCase();
    return registry.tasks.filter(task =>
      (filter.value === "All" || task.area === filter.value) &&
      (!term || [task.id, task.area, task.item, task.requirement, task.status].join(" ").toLowerCase().includes(term))
    );
  }
  function renderTasks() {
    visibleTasks = currentTasks();
    const table = el("table", "pilot-task-table");
    const caption = el("caption", "sr-only", "Sadahalli pending evidence checks");
    const thead = el("thead");
    const header = el("tr");
    for (const label of ["Check", "Asset / scope", "Evidence required", "Status", "Reference"]) header.append(el("th", "", label));
    thead.append(header);
    const tbody = el("tbody");
    for (const task of visibleTasks) {
      const row = el("tr");
      const meta = cell(row, task.id, "pilot-task-id");
      meta.append(el("span", "pilot-task-category", task.area), el("span", task.priority === "High" ? "pilot-task-priority high" : "pilot-task-priority", `${task.priority} review priority`));
      cell(row, task.item, "pilot-task-name");
      cell(row, task.requirement, "pilot-task-requirement");
      const state = cell(row, "", "");
      state.append(el("span", "pilot-task-status", task.status));
      const source = registry.sources.find(item => item.id === task.sourceId);
      const refCell = cell(row, "", "");
      refCell.append(httpsLink(task.sourceUrl || source.url, task.sourceUrl ? "Open OSM feature" : source.title.split(":")[0]));
      tbody.append(row);
    }
    table.append(caption, thead, tbody);
    taskRegister.replaceChildren(visibleTasks.length ? table : el("p", "pilot-validation-empty", "No validation tasks match your filter."));
    count.textContent = `${registry.tasks.length} outstanding checks`;
    status.textContent = `${visibleTasks.length} of ${registry.tasks.length} tasks displayed · Read-only worklist · Reviewed ${registry.reviewedOn}`;
  }

  const csvCell = value => {
    const input = String(value ?? "");
    // Keep exported spreadsheet cells as data, never formulas.
    const safe = /^[\s]*[=+\-@]/.test(input) ? "'" + input : input;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  function exportCsv() {
    if (!registry) return;
    const columns = ["id", "area", "item", "priority", "status", "requirement", "source_url"];
    const rows = visibleTasks.map(task => {
      const source = registry.sources.find(item => item.id === task.sourceId);
      return [task.id, task.area, task.item, task.priority, task.status, task.requirement, task.sourceUrl || source.url].map(csvCell).join(",");
    });
    const content = [columns.join(","), ...rows].join("\r\n") + "\r\n";
    const objectUrl = URL.createObjectURL(new Blob(["\ufeff" + content], { type: "text/csv;charset=utf-8" }));
    const link = el("a");
    link.href = objectUrl;
    link.download = "sadahalli-validation-worklist.csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1200);
  }
  filter.addEventListener("change", () => { if (registry) renderTasks(); });
  search.addEventListener("input", () => { if (registry) renderTasks(); });
  exportButton.addEventListener("click", exportCsv);

  async function loadRegister() {
    try {
      const response = await fetch("data/sadahalli-validation.json", { cache: "no-store" });
      if (!response.ok) throw Error(`Source file unavailable (${response.status})`);
      const data = await response.json();
      checkSchema(data);
      registry = data;
      renderVillage(data.village);
      renderSources(data.sources);
      renderTasks();
      exportButton.disabled = false;
    } catch (error) {
      admin.replaceChildren(el("p", "pilot-validation-empty", "Administrative register could not be loaded."));
      sourceRegister.replaceChildren();
      taskRegister.replaceChildren(el("p", "pilot-validation-empty", "Validation tasks unavailable; please retry after a refresh."));
      status.textContent = "Source register unavailable";
      count.textContent = "Unavailable";
      console.error("GramSakhi data register:", error);
    }
  }
  loadRegister();
})();
