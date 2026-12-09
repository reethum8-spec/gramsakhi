"use strict";

const iconPaths = {
  brand: '<path d="m3 8 6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 5v13m6-10v13"/><path d="M18 3v4m-2-2h4"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/>',
  chart: '<path d="M3 3v18h18M8 16v-4m5 4V7m5 9v-6"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7"/>',
  graduate: '<path d="m2 9 10-5 10 5-10 5zm4 2v5c2.6 2.7 9.4 2.7 12 0v-5m4-2v6"/>',
  flask: '<path d="M9 3h6m-5 0v6l-5 8a2.2 2.2 0 0 0 2 4h10a2.2 2.2 0 0 0 2-4l-5-8V3m-7 12h10"/>',
  pin: '<path d="M19 10c0 4-7 10-7 10s-7-6-7-10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  rotateLeft: '<path d="M4 10a8 8 0 1 1 1.8 7.5M4 5v5h5"/>',
  rotateRight: '<path d="M20 10a8 8 0 1 0-1.8 7.5M20 5v5h-5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/>',
  road: '<path d="m7 4-3 16M17 4l3 16M12 4v3m0 3v4m0 3v3"/>',
  drop: '<path d="M12 3c3.2 4.5 6 7.4 6 11a6 6 0 1 1-12 0c0-3.6 2.8-6.5 6-11Z"/>',
  bus: '<rect x="5" y="3" width="14" height="16" rx="3"/><path d="M5 11h14M8 15h1m6 0h1M8 19v2m8-2v2"/>',
  school: '<path d="m3 9 9-6 9 6v11H3zm6 11v-5h6v5m-4-9h2"/>',
  health: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8m-4-4h8"/>',
  clipboard: '<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9 3h6v4H9zm0 9h6m-6 4h5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zm9 9-9 5-9-5m18 4-9 5-9-5"/>',
  split: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16m3-11h1m-1 5h1"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>',
  check: '<path d="m5 12 4 4 10-9"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.4"/><path d="m5 18 5-5 3 3 3-5 4 6"/>',
};

const pages = {
  sadahalli: ["Every Village. Every Asset.", "Find roads, water facilities, schools and healthcare on the map."],
  explorer: ["Design sandbox", "Explore representative roads, water facilities, schools and healthcare records to develop the interface."],
  planning: ["Sandbox insights", "Test planning methods against illustrative records; these are not current village statistics."],
  sources: ["Sources & data readiness", "Compare Sadahalli source evidence with the separately labelled design sandbox."],
};

const byId = id => document.getElementById(id);
const categoryEntries = Object.entries(categories);
const input = byId("asset-search");
const areaSelect = byId("area");
const qualitySelect = byId("quality");
const fullDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });
const state = { area: panchayats[0].id, categories: new Set(), page: "", selected: null, returnFocus: null };
const villageMap = new VillageMap(openAsset, icon);

function icon(name) {
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + iconPaths[name] + '</svg>';
}

function categoryStyle(category) {
  return 'style="--category-color:' + category.color + ';--category-tint:' + category.tint + '"';
}

function metricCard({ label, value, symbol, category, key, subtitle = "" }) {
  const content = '<span class="metric-icon">' + icon(symbol) + '</span><span><span class="metric-label">' + label +
    '</span><strong class="metric-value">' + value + '</strong>' +
    (subtitle ? '<span class="metric-sub">' + subtitle + '</span>' : '') + '</span>';
  if (!key) return '<article class="metric">' + content + '</article>';
  return '<button class="metric" type="button" data-category="' + key + '" aria-pressed="false" ' +
    categoryStyle(category) + '>' + content + '<span class="metric-state">' + icon("check") + '</span></button>';
}

function scope() {
  const village = villages.find(item => item.id === state.area);
  const panchayat = panchayats.find(item => item.id === state.area || item.villages.includes(state.area));
  const villageIds = village ? [village.id] : panchayat.villages;
  return {
    village, panchayat, villageIds,
    title: village?.name ?? panchayat.name,
    records: assets.filter(asset => villageIds.includes(asset.village)),
  };
}

function missingFields(asset) {
  const required = {
    "Name": asset.name,
    "Category": categories[asset.category],
    "Village": villages.some(village => village.id === asset.village),
    "Geometry": Array.isArray(asset.position) && (asset.category !== "road" || asset.line?.length > 1),
    "Source": asset.source,
    "Condition": asset.condition,
    "Sample inspection date": asset.inspection,
  };
  return Object.keys(required).filter(field => !required[field]);
}

function countByCategory(records) {
  return Object.fromEntries(categoryEntries.map(([key]) => [key, records.filter(asset => asset.category === key).length]));
}

function findVillage(id) {
  return villages.find(village => village.id === id);
}

function currentResults() {
  const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const quality = qualitySelect.value;
  return scope().records.filter(asset => {
    if (state.categories.size && !state.categories.has(asset.category)) return false;
    if (quality && (missingFields(asset).length ? "review" : "complete") !== quality) return false;
    const category = categories[asset.category];
    const searchText = [asset.name, category.label, category.singular, asset.type, findVillage(asset.village).name, asset.id].join(" ").toLowerCase();
    return terms.every(term => searchText.includes(term));
  });
}

function navigate(page, focus) {
  if (state.page === page) return;
  state.page = page;
  byId("main").dataset.currentPage = page;
  byId("view-toggle").hidden = page !== "explorer";
  document.querySelector(".scope-bar").hidden = page === "sadahalli";
  const [heading, description] = pages[page];
  byId("page-title").textContent = heading;
  byId("page-description").textContent = description;
  byId("data-environment-label").textContent = page === "sadahalli" ? "Source-linked data" : "Illustrative sandbox data";
  document.querySelector(".sample-badge").classList.toggle("is-sourced", page === "sadahalli");
  document.title = "GramSakhi · " + heading;
  for (const name of Object.keys(pages)) byId("view-" + name).hidden = name !== page;
  document.querySelectorAll("[data-page]").forEach(link => {
    if (link.dataset.page === page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (focus) {
    byId("page-title").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function goTo(page) {
  if (page === state.page && location.hash === "#" + page) return;
  history.pushState(null, "", "#" + page);
  navigate(page, true);
  if (page === "sadahalli") window.dispatchEvent(new Event("hashchange"));
}

function setLayout(layout) {
  byId("map-card").hidden = layout === "list";
  byId("explorer-grid").dataset.layout = layout;
  byId("view-toggle").querySelectorAll("[data-layout]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.layout === layout));
  });
}

function resetFilters() {
  state.categories.clear();
  input.value = "";
  qualitySelect.value = "";
}

function exploreRecords({ area = state.area, category, quality = "" } = {}) {
  closeDetail(false);
  resetFilters();
  if (category) state.categories.add(category);
  qualitySelect.value = quality;
  state.area = area;
  areaSelect.value = area;
  goTo("explorer");
  renderScope();
}

function renderScope() {
  const current = scope();
  const counts = countByCategory(current.records);
  byId("scope-summary").textContent = current.village
    ? current.panchayat.shortName + " · " + state.area
    : current.villageIds.length + " sample villages · " + state.area;
  byId("map-location").textContent = current.title;
  byId("category-counts").innerHTML = categoryEntries.map(([key, category]) => metricCard({
    key, category, label: category.label, value: counts[key], symbol: category.icon,
  })).join("");
  villageMap.setArea(current.panchayat, current.village);
  renderResults();
  renderPlanning(current, counts);
  renderSources(current, counts);
}

function renderResults() {
  const visible = currentResults();
  byId("clear-filters").hidden = !state.categories.size && !qualitySelect.value && !input.value.trim();
  byId("view-explorer").querySelectorAll("[data-category]").forEach(button => {
    button.setAttribute("aria-pressed", String(state.categories.has(button.dataset.category)));
  });
  if (!visible.some(asset => asset.id === state.selected?.id)) closeDetail(false);
  const list = byId("asset-list");
  const total = scope().records.length;
  byId("map-total").textContent = visible.length + " shown";
  byId("directory-count").textContent = "Showing " + visible.length + " of " + total + " sample " + (total === 1 ? "asset" : "assets");
  list.innerHTML = visible.length ? visible.map(asset => {
    const category = categories[asset.category];
    return '<button class="asset-row" data-asset="' + asset.id + '" type="button" ' + categoryStyle(category) +
      '><span class="asset-icon">' + icon(category.icon) + '</span><span><span class="asset-title">' +
      asset.name + '</span><span class="asset-caption">' + findVillage(asset.village).name + ' · ' + asset.type +
      '</span></span><span class="row-end">' + (missingFields(asset).length ? '<span class="row-status">Needs review</span>' : icon("chevron")) + '</span></button>';
  }).join("") : '<p class="empty-state">No sample assets match. Try a different search, layer, or data-quality filter.</p>';
  list.scrollTop = 0;
  villageMap.setAssets(visible);
}

function openAsset(id, returnFocus) {
  const asset = assets.find(record => record.id === id);
  state.selected = asset;
  state.returnFocus = returnFocus;
  const category = categories[asset.category];
  const village = findVillage(asset.village);
  const missing = missingFields(asset);
  const values = [
    ["Record ID", asset.id],
    ["Village", village.name + " · " + village.id],
    ["Condition", asset.condition ?? "Unrecorded"],
    ["Sample inspection", asset.inspection ? fullDate.format(new Date(asset.inspection + "T00:00:00Z")) : "Unrecorded"],
    ["Map geometry", asset.line ? "Illustrative road line" : "Illustrative point"],
    ["Source", asset.source + " · v" + dataset.version],
    ["Field verification", "Not performed"],
  ];
  if (missing.length) values.push(["Missing fields", missing.join(", ")]);
  const detail = byId("asset-detail");
  detail.innerHTML = '<header class="detail-header"><button type="button" class="detail-back">Back to directory</button>' +
    '<button type="button" class="text-button locate-asset">Locate on map</button></header>' +
    '<div class="detail-body"><div class="detail-title" ' + categoryStyle(category) + '><span class="asset-icon">' +
    icon(category.icon) + '</span><div><h2 tabindex="-1">' + asset.name + '</h2><p class="asset-caption">' +
    asset.type + ' · ' + category.singular + '</p></div></div><div class="detail-tags">' +
    '<span class="tag tag-sample">Sample record</span><span class="tag ' + (missing.length ? "tag-review" : "tag-good") +
    '">' + (missing.length ? "Needs review" : "Complete fields") + '</span></div><dl class="detail-data">' +
    values.map(([key, value]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join("") +
    '</dl><p class="detail-foot"><a href="#sources">View data-quality method</a></p></div>';
  byId("directory-list").hidden = true;
  detail.hidden = false;
  detail.querySelector(".detail-back").addEventListener("click", () => closeDetail(true));
  detail.querySelector(".locate-asset").addEventListener("click", () => {
    setLayout("split");
    villageMap.locate(asset);
    byId("map-stage").focus();
  });
  detail.querySelector("h2").focus({ preventScroll: true });
  if (window.matchMedia("(max-width: 690px)").matches && !returnFocus.closest(".asset-list")) {
    detail.scrollIntoView({ block: "nearest" });
  }
  villageMap.select(asset);
}

function closeDetail(restoreFocus) {
  if (!state.selected) return;
  state.selected = null;
  byId("asset-detail").hidden = true;
  byId("directory-list").hidden = false;
  villageMap.select(null);
  if (restoreFocus) {
    const previous = state.returnFocus;
    (previous?.isConnected && !previous.closest("[hidden]") ? previous : input).focus();
  }
  state.returnFocus = null;
}

function recordsLabel(count) {
  return count + " sample " + (count === 1 ? "record" : "records");
}

function renderPlanning(current, counts) {
  const total = current.records.length;
  const needingReview = current.records.filter(asset => missingFields(asset).length).length;
  const complete = total - needingReview;
  const percentage = total ? Math.round(complete / total * 100) : 0;
  const metrics = [
    { label: "Mapped assets", value: total, symbol: "map", subtitle: "Sample records" },
    { label: "Villages in view", value: current.villageIds.length, symbol: "pin", subtitle: "Selected area" },
    { label: "Complete fields", value: total ? percentage + "%" : "—", symbol: "clipboard", subtitle: complete + " of " + total + " records" },
    { label: "Needs review", value: needingReview, symbol: "search", subtitle: "Records with missing fields" },
  ];
  byId("planning-summary").innerHTML = metrics.map(metricCard).join("");
  let start = 0;
  const segments = [];
  const categoryButtons = categoryEntries.map(([key, category]) => {
    const count = counts[key];
    const share = total ? count / total * 100 : 0;
    if (count) {
      segments.push(category.color + " " + start + "% " + (start + share) + "%");
      start += share;
    }
    return '<button type="button" class="distribution-item" data-explore-category="' + key + '" ' +
      categoryStyle(category) + (count ? '' : ' disabled') + '><span class="legend-entry"><span class="legend-swatch"></span>' +
      category.label + '</span><strong>' + count + ' · ' + Math.round(share) + '%</strong></button>';
  }).join("");
  const ring = segments.length ? "conic-gradient(" + segments.join(", ") + ")" : "#e4ede6";
  byId("distribution").innerHTML = '<div class="donut" aria-hidden="true" style="--chart-fill:' + ring +
    '"><div class="donut-centre"><strong>' + total + '</strong>assets</div></div><div class="distribution-list">' + categoryButtons + '</div>';

  const gapNames = current.villageIds.filter(id => !current.records.some(asset => asset.village === id && asset.category === "health")).map(id => findVillage(id).name);
  const maintenance = current.records.filter(asset => asset.condition === "Needs maintenance").length;
  const insights = [
    ["clipboard", "Complete the records", needingReview ? "Fill in missing fields for " + recordsLabel(needingReview) + " before review." : "The sample records have all required fields. Field verification remains outstanding.", needingReview ? '<button type="button" class="text-button" data-explore-review>Review records</button>' : ""],
    ["health", "Check healthcare coverage", gapNames.length ? "No healthcare record appears in the sample for " + gapNames.join(" and ") + ". Check a reliable source before drawing conclusions about access." : "Each selected village has a healthcare record in the sample. Verify service availability before using it for planning."],
    ["search", "Verify reported conditions", maintenance ? recordsLabel(maintenance) + " carry a maintenance flag. Confirm conditions on-site before prioritising work." : "The selected sample has no maintenance flags. Check the condition field and verify assets on-site."],
  ];
  byId("priority-list").innerHTML = insights.map(([symbol, title, description, action = ""]) => '<article class="priority"><span>' +
    icon(symbol) + '</span><div><h3>' + title + '</h3><p>' + description + '</p>' + action + '</div></article>').join("");

  const rows = current.villageIds.map(id => {
    const records = current.records.filter(asset => asset.village === id);
    const villageCounts = countByCategory(records);
    const name = '<button type="button" class="text-button table-action" data-explore-area="' + id + '">' + findVillage(id).name + '</button>';
    return [name, ...Object.values(villageCounts), records.length];
  });
  byId("village-breakdown").innerHTML = dataTable("Sample asset counts by village", ["Village", ...categoryEntries.map(([, category]) => category.label), "Total"], rows);
}

function renderSources(current, counts) {
  byId("source-scope").textContent = current.title + " · " + state.area;
  const rows = categoryEntries.map(([key, category]) => {
    const total = counts[key];
    const review = current.records.filter(asset => asset.category === key && missingFields(asset).length).length;
    const action = review ? '<button type="button" class="text-button table-action" data-explore-review data-category-key="' + key +
      '" aria-label="Review ' + category.label.toLowerCase() + ' with missing fields (' + review + ')">' + review + '</button>' : 0;
    return [category.label, total, total - review, action, "0"];
  });
  byId("readiness-breakdown").innerHTML = dataTable("Sample data readiness counts", ["Category", "Sample records", "Complete fields", "Needs review", "Field verified"], rows);
}

function dataTable(caption, headers, rows) {
  return '<table><caption class="sr-only">' + caption + '</caption><thead><tr>' +
    headers.map(header => '<th scope="col">' + header + '</th>').join("") + '</tr></thead><tbody>' +
    rows.map(([label, ...values]) => '<tr><th scope="row">' + label + '</th>' +
      values.map(value => '<td>' + value + '</td>').join("") + '</tr>').join("") + '</tbody></table>';
}

document.querySelectorAll("[data-icon]").forEach(element => { element.innerHTML = icon(element.dataset.icon); });
byId("page-title").tabIndex = -1;

const areaGroups = [
  ["Gram Panchayats", panchayats],
  ["Villages", villages],
];
for (const [label, areas] of areaGroups) {
  const group = document.createElement("optgroup");
  group.label = label;
  for (const area of areas) {
    const option = new Option(area.shortName ?? area.name, area.id);
    if (area.shortName) option.textContent = area.name;
    group.append(option);
  }
  areaSelect.append(group);
}
areaSelect.value = state.area;

areaSelect.addEventListener("change", () => {
  closeDetail(false);
  state.area = areaSelect.value;
  resetFilters();
  renderScope();
});
byId("view-toggle").addEventListener("click", event => {
  const button = event.target.closest("[data-layout]");
  if (button) setLayout(button.dataset.layout);
});
byId("view-explorer").addEventListener("click", event => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  const category = button.dataset.category;
  if (state.categories.has(category)) state.categories.delete(category);
  else state.categories.add(category);
  renderResults();
});
byId("clear-filters").addEventListener("click", () => {
  resetFilters();
  renderResults();
  input.focus();
});
byId("asset-list").addEventListener("click", event => {
  const button = event.target.closest("[data-asset]");
  if (button) openAsset(button.dataset.asset, button);
});
input.addEventListener("input", renderResults);
qualitySelect.addEventListener("change", renderResults);
byId("view-explorer").addEventListener("keydown", event => {
  if (event.key === "Escape" && state.selected) closeDetail(true);
});
document.addEventListener("click", event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const drilldown = event.target.closest("[data-explore-category], [data-explore-review], [data-explore-area]");
  if (drilldown) {
    exploreRecords({
      area: drilldown.dataset.exploreArea,
      category: drilldown.dataset.exploreCategory ?? drilldown.dataset.categoryKey,
      quality: drilldown.hasAttribute("data-explore-review") ? "review" : "",
    });
    return;
  }
  const link = event.target.closest('a[href^="#"]');
  const page = link?.hash.slice(1);
  if (!Object.hasOwn(pages, page)) return;
  event.preventDefault();
  goTo(page);
});
window.addEventListener("hashchange", () => {
  const page = location.hash.slice(1);
  navigate(Object.hasOwn(pages, page) ? page : "sadahalli", true);
});

byId("map-legend").innerHTML = categoryEntries.map(([key, category]) => '<button type="button" class="legend-entry legend-button" data-category="' +
  key + '" aria-pressed="false" ' + categoryStyle(category) + '><span class="legend-swatch"></span>' + category.label + '</button>').join("") +
  '<span class="legend-entry"><span class="legend-boundary"></span>Village boundary</span>';
const initialPage = location.hash.slice(1);
navigate(Object.hasOwn(pages, initialPage) ? initialPage : "sadahalli", false);
setLayout("split");
renderScope();
