"use strict";

// Interactive village map with a shared camera across the 2D and satellite layers.
(async () => {
  // A cached explorer shell may still reference this file without the new
  // navigation script tag.
  if (!window.GramNavigation) await import("./navigation.js");
  const records = [
    {
      id: "7202935873", osmType: "node", name: "Sadahalli PHC", type: "Healthcare", className: "facility",
      mappedAs: "Primary Health Centre · healthcare=centre", lat: 13.206189, lon: 77.6458547, color: "#0f9b78", sign: "+",
      positionNote: "Coordinates of the mapped OSM node", language: "Kannada tag: ಪ್ರಾಥಮಿಕ ಆರೋಗ್ಯ ಕೇಂದ್ರ",
      provenance: "OSM tag source=OpenGovernmentData; OSM contributors",
      known: ["Named Sadahalli PHC in OSM", "Primary Health Centre description, postcode 562110 and Devanahalli subdistrict tags", "Kannada description is available", "Mapped point falls inside the published Survey of India village polygon"],
      missing: ["Current operation, staffing and condition", "Ownership and responsible maintenance authority", "On-site location and service verification"]
    },
    {
      id: "1279687976", osmType: "way", name: "Unnamed school footprint", type: "Education", className: "facility",
      mappedAs: "School polygon · amenity=school", lat: 13.1987323, lon: 77.6379193, color: "#3c77c5", sign: "S",
      footprint: [[13.1989802, 77.6377343], [13.1988688, 77.6382011], [13.1984844, 77.6381043], [13.1985958, 77.6376375]],
      positionNote: "Approximate centre calculated from OSM polygon bounds; not a school gate", language: "No Kannada name tag",
      provenance: "OSM way geometry and amenity=school tag; OSM contributors",
      known: ["A school-shaped polygon is mapped as OSM way 1279687976", "Geometry returned by the focused facility query within 1.5 km of PHC", "The complete footprint lies outside the published Survey of India village polygon"],
      missing: ["Official school name, type and administration", "Independent location and identification of GHPS Sadahalli (UDISE 29210312001)", "Entrance, current use, condition and on-site verification"]
    },
    {
      id: "2470878246", osmType: "node", name: "Sadahalli bus stop", type: "Transport", className: "transport",
      mappedAs: "Bus stop · highway=bus_stop", lat: 13.2104032, lon: 77.6465455, color: "#dc9f39", sign: "●",
      positionNote: "Coordinates of the mapped OSM node", language: "Kannada name: ಸದಾಹಳ್ಳಿ",
      provenance: "OSM highway, public_transport, name and name:kn tags; OSM contributors",
      known: ["Named Sadahalli and tagged as a bus stop", "Kannada name and public transport platform tags are available"],
      missing: ["Current route operation and service frequency", "Shelter condition, accessibility and public ownership"]
    },
    {
      id: "2470898534", osmType: "node", name: "Jade Garden bus stop", type: "Transport", className: "transport",
      mappedAs: "Bus stop · highway=bus_stop", lat: 13.2042628, lon: 77.6458748, color: "#dc9f39", sign: "●",
      positionNote: "Coordinates of the mapped OSM node", language: "No Kannada name tag",
      provenance: "OSM highway, public_transport, name and loc_name tags; OSM contributors",
      known: ["Named Jade Garden; local-name tag references Sadahalli", "Mapped as a bus stop and transport platform"],
      missing: ["Current route operation and service frequency", "Shelter condition, accessibility and public ownership"]
    }
  ];
  const $ = id => document.getElementById(id);
  const mapEl = $("sadahalli-map");
  const stage = $("pilot-map-stage");
  const status = $("pilot-map-status");
  const popup = $("pilot-popup");
  const villageSelect = $("village-select");
  const villages = Object.entries(villageDirectory);
  villageSelect.replaceChildren(new Option("All villages", "villages"), ...villages.map(([id, village]) => new Option(village.name, id)));
  const listEl = $("pilot-record-list");
  const categorySelect = $("village-asset-category");
  const mapStyles = {
    Road: { color: "#76592a", sign: "R" },
    Water: { color: "#1e7191", sign: "W" },
    Education: { color: "#3c77c5", sign: "S" },
    Healthcare: { color: "#0f9b78", sign: "+" },
    Transport: { color: "#a97216", sign: "T" },
  };
  const passportEl = $("pilot-passport");
  const factsEl = $("pilot-passport-facts");
  const evidenceEl = $("pilot-passport-evidence");
  const insightsTab = addInsightsTab();
  function addInsightsTab() {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.id = "village-insights-tab";
    tab.textContent = "Insights";
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", "village-insights-panel");
    tab.setAttribute("aria-selected", "false");
    tab.tabIndex = -1;
    const tabList = document.querySelector(".village-tabs");
    tabList.append(tab);
    const panel = document.createElement("section");
    panel.id = "village-insights-panel";
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
    panel.hidden = true;
    tabList.parentElement.append(panel);
    panel.append($("village-dashboard"), $("village-pulse"));
    return tab;
  }
  const tabs = [...document.querySelectorAll(".village-tabs [role=tab]")];
  const layers = [...document.querySelectorAll("[data-pilot-view]")];
  const sadahalliRecords = records.slice();
  let villageId;
  let atlasDestination = "home";
  const atlasHeading = document.createElement("h1");
  atlasHeading.className = "gram-page-title";
  $("atlas-home").before(atlasHeading);
  let activeRecord;
  let popupRecord;
  let visible = [];
  let communityRecords=[];
  let center;
  let flightFrom;
  const defaultZoom = 15;
  const overviewMaxZoom = 15;
  const streetMaxZoom = 18;
  let zoom = defaultZoom;
  let streetZoom = defaultZoom;
  let overviewFit = false;
  let sequence = 0;
  let frame;
  let roads = [];
  let roadStatus = "loading";
  let nearbyStatus = "loading";
  let nearbyRecords = {};

  const node = (tag, content, className) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content) element.textContent = content;
    return element;
  };
  const chips = [...document.querySelectorAll("[data-map-category]")];
  const pinStates = {
    pending: { label: "Field verification pending", color: "#925100" },
    open: { label: "Open issue", color: "#b32231" },
    verified: { label: "Verified resolution", color: "#136b42" },
  };
  let issueStates = new Map();
  let statusRequest = 0;
  const pinState = record => pinStates[issueStates.get(recordKey(record))] ?? (record.local ? {label:"Independently reviewed mapped asset",color:"#136b42"} : pinStates.pending);
  const filteredRecords = () => visible.filter(record => !categorySelect.value || record.type === categorySelect.value);

  async function loadPinStates(id) {
    const request = ++statusRequest;
    const message = $("map-filter-status");
    delete message.dataset.issueNote;
    try {
      const response = await fetch("/api/map-issue-status?" + new URLSearchParams({ village: id }));
      if (request !== statusRequest) return;
      if (response.status === 401) {
        message.dataset.issueNote = "Sign in to see issue statuses you can access.";
      } else {
        if (!response.ok) throw new Error("Issue status unavailable");
        const { statuses } = await response.json();
        if (request !== statusRequest) return;
        issueStates = new Map(statuses.map(({ asset_ref, state }) => [asset_ref, state]));
      }
    } catch {
      if (request !== statusRequest) return;
      message.dataset.issueNote = "Issue status is temporarily unavailable.";
    }
    if (activeRecord) updatePassportStatus(activeRecord);
    if (popupRecord && !popup.hidden) $("pilot-popup-note").textContent = popupRecord.type + " · " + pinState(popupRecord).label;
    updateMapFilters();
  }

  function updateMapFilters() {
    for (const chip of chips) chip.setAttribute("aria-pressed", String(chip.dataset.mapCategory === categorySelect.value));
    const message = $("map-filter-status");
    const count = filteredRecords().filter(hasLocation).length;
    message.textContent = [count ? count + (count === 1 ? " mapped asset" : " mapped assets") : "No mapped assets in this selection.", message.dataset.issueNote].filter(Boolean).join(" ");
    render();
  }

  for (const chip of chips) chip.addEventListener("click", () => {
    categorySelect.value = chip.dataset.mapCategory;
    categorySelect.dispatchEvent(new Event("change"));
  });
  const osmUrl = record => `https://www.openstreetmap.org/${record.osmType}/${record.id}`;
  const recordKey = record => record.local ? "local/"+record.id : `${record.osmType ?? "document"}/${record.id}`;
  const hasLocation = record => Number.isFinite(record.lat) && Number.isFinite(record.lon);
  const aerial = () => stage.dataset.view === "aerial";
  const maxZoom = () => aerial() ? overviewMaxZoom : streetMaxZoom;
  const coordinates = ({ lat, lon }) => `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
  function satelliteLink(location, zoomLevel = 18) {
    return "https://www.google.com/maps/@?" + new URLSearchParams({
      api: "1",
      map_action: "map",
      basemap: "satellite",
      center: coordinates(location).replace(" ", ""),
      zoom: String(zoomLevel),
    });
  }

  const svg = name => document.createElementNS("http://www.w3.org/2000/svg", name);

  function showTab(tab, focus = false) {
    for (const item of tabs) {
      const selected = item === tab;
      item.setAttribute("aria-selected", String(selected));
      item.tabIndex = selected ? 0 : -1;
      $(item.getAttribute("aria-controls")).hidden = !selected;
    }
    if (focus) tab.focus();
    if (tab === insightsTab && villageId) {
      if ($("village-dashboard").open) loadSummary();
      else $("village-dashboard").open = true;
    }
    if (tab.id === "village-map-tab") render();
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => showTab(tab));
    tab.addEventListener("keydown", event => {
      const offsets = { ArrowLeft: -1, ArrowRight: 1 };
      let target;
      if (Object.hasOwn(offsets, event.key)) {
        target = tabs[(index + offsets[event.key] + tabs.length) % tabs.length];
      } else if (event.key === "Home") target = tabs[0];
      else if (event.key === "End") target = tabs.at(-1);
      if (!target) return;
      event.preventDefault();
      showTab(target, true);
    });
  }

  function infoRow(label, value) {
    const row = node("div", "", "pilot-fact");
    row.append(node("span", label), node("strong", value));
    return row;
  }

  function evidenceGroup(title, items, style) {
    const group = node("div", "", "pilot-evidence-group " + style);
    const list = node("ul");
    list.append(...items.map(item => node("li", item)));
    group.append(node("h4", title), list);
    return group;
  }

  function reportUrl(record) {
    const categories = { Healthcare: "health", Education: "school", Transport: "transport", Road: "road", Water: "water" };
    const params = new URLSearchParams({ village: villageId, category: categories[record.type], asset: record.name, returnAsset: recordKey(record) });
    if (record.osmType || record.local) params.set("ref", recordKey(record));
    return "/reports.html?" + params;
  }

  function updatePassportStatus(record) {
    $("pilot-passport-status").textContent = record.local ? "Existence reviewed" : "Source documented";
    const issue = $("passport-issue-state");
    if (issue) issue.textContent = issueStates.has(recordKey(record)) ? pinState(record).label : "No issue status available";
  }

  function selectRecord(record, focus = false) {
    activeRecord = record;
    GramNavigation.render(atlasDestination, villageId, "en", recordKey(record));
    const reportLink = $("village-report-link");
    if (reportLink) reportLink.href = reportUrl(record);
    passportEl.hidden = false;
    $("pilot-passport-heading").textContent = record.name;
    $("pilot-passport-subtitle").textContent = record.type + " · " + record.mappedAs;
    const mapped = hasLocation(record);

    const facts = [infoRow("Source", record.provenance)];
    if (record.osmType) facts.push(infoRow("OpenStreetMap ID", `${record.osmType} / ${record.id}`));
    if (record.reference) facts.push(infoRow("Identifier", record.reference));
    if (Number.isInteger(record.revision)) facts.push(infoRow("Approved report revision", String(record.revision)));
    if (record.osmEditedAt) facts.push(infoRow("Last OSM edit", record.osmEditedAt.slice(0, 10)));
    if (mapped) {
      facts.push(infoRow("Mapped position", coordinates(record)), infoRow("Position method", record.positionNote));
      if (record.language) facts.push(infoRow("Local-language data", record.language));
    } else {
      facts.push(infoRow("Mapped position", "Coordinates pending"));
    }
    const issue = infoRow("Reported issue", "");
    issue.lastElementChild.id = "passport-issue-state";
    factsEl.replaceChildren(...facts, infoRow("Current condition", "Field evidence needed"), issue);
    updatePassportStatus(record);
    evidenceEl.replaceChildren(
      evidenceGroup("Recorded in the source", record.known, "is-known"),
      evidenceGroup("Requires verification", record.missing, "is-missing"),
    );
    $("pilot-passport-source").href = record.sourceUrl ?? osmUrl(record);
    $("pilot-passport-map").hidden = !mapped;
    $("pilot-passport-report").href = reportUrl(record);
    renderPassportHistory(record);
    for (const button of listEl.querySelectorAll("button")) {
      const selected = button.dataset.recordId === recordKey(record);
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    if (focus) {
      const heading = $("pilot-passport-heading");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      passportEl.scrollIntoView({ block: "start" });
    }
  }

  function renderRecords() {
    listEl.replaceChildren();
    const category = categorySelect.value;
    const records = visible.filter(record => !category || category === record.type);
    const count = $("village-record-count");
    count.hidden = visible.length === 0;
    count.textContent = records.length === 1 ? "1 record" : `${records.length} records`;
    $("village-asset-filter").hidden = visible.length === 0;
    if (villageId === "sadahalli") {
      $("village-assets-note").textContent = roadStatus === "failed"
        ? "Includes nearby records. Road records could not be loaded."
        : "Includes nearby records. Open a record for its location, source and verification status.";
    } else if (nearbyStatus === "ready") {
      const mapped = visible.filter(hasLocation).length;
      $("village-assets-note").textContent = `${mapped} mapped · ${visible.length - mapped} without coordinates. Inventory coverage is partial.`;
    } else {
      $("village-assets-note").textContent = nearbyStatus === "failed"
        ? "The asset catalogue could not be loaded. Refresh to try again."
        : "Loading asset records…";
    }

    if (!records.length && category) {
      listEl.append(node("p", "No sourced records in this category yet.", "village-asset-empty"));
    }
    for (const record of records) {
      const button = node("button", "", "pilot-record-button");
      button.type = "button";
      button.dataset.recordId = recordKey(record);
      const selected = activeRecord === record;
      button.setAttribute("aria-pressed", String(selected));
      button.classList.toggle("is-selected", selected);
      button.append(node("span", record.type, "pilot-type"), node("strong", record.name),
        node("span", record.mappedAs, "pilot-record-desc"));
      button.addEventListener("click", () => selectRecord(record, true));
      listEl.append(button);
    }
  }

  const locationSelect = $("atlas-target");
  function updateCloseup() {
    if (!villageId || !$("atlas-detail").open) return;
    const target = visible.find(record => recordKey(record) === locationSelect.value) ?? villageDirectory[villageId].center;
    const position = target.lon + "," + target.lat;
    const params = new URLSearchParams({
      webmap: "86de95d4e0244cba80f0fa2c9403a7b2", center: position, level: "18",
      marker: position + ",4326," + (target.name ?? villageDirectory[villageId].name).replaceAll(",", " "),
    });
    const url = "https://www.arcgis.com/apps/instant/basic/index.html?" + params;
    $("atlas-external").href = url;
    if ($("atlas-frame").src !== url) $("atlas-frame").src = url;
  }
  $("atlas-detail").addEventListener("toggle", updateCloseup);
  locationSelect.addEventListener("change", updateCloseup);
  for (const key of ["villages", "assets", "shapes", "labels"]) {
    $("atlas-" + key).addEventListener("change", () => { closePopup(); render(); });
  }
  async function showSession() {
    const link = $("atlas-session");
    try {
      const response = await fetch("/api/session");
      if (response.status === 401) {
        link.href = "/signin-with-chatgpt?return_to=" + encodeURIComponent("/" + location.hash);
        link.target = "_top";
        link.textContent = "Sign in";
      } else if (response.ok) {
        const { role } = await response.json();
        const names = { admin: "Administrator", reporter: "Reporter", assistant: "Reporting assistant", handler: "Case handler", verifier: "Independent verifier" };
        if (Object.hasOwn(names, role)) link.textContent = "Signed in · " + names[role];
      }
    } catch { /* The account page also handles session errors. */ }
  }
  showSession();
  function updateVillageAssets() {
    if (!villageId) return;
    visible = [...entriesFor(villageId), ...communityRecords];
    const previous = locationSelect.value;
    const mapped = visible.filter(hasLocation);
    locationSelect.replaceChildren(new Option(villageDirectory[villageId].name + " village centre", ""), ...mapped.map(record => new Option(record.name, recordKey(record))));
    if (mapped.some(record => recordKey(record) === previous)) locationSelect.value = previous;
    updateCloseup();
    $("village-map-description").textContent = visible.some(hasLocation)
      ? "Select a pin to see its location or asset details."
      : "Select a village pin for its location.";
    renderRecords();
    updateMapFilters();
  }

  categorySelect.addEventListener("change", () => {
    if (activeRecord && categorySelect.value && activeRecord.type !== categorySelect.value) {
      activeRecord = undefined;
      passportEl.hidden = true;
    }
    renderRecords();
    closePopup();
    updateMapFilters();
  });

  function closePopup() {
    stage.classList.remove("asset-docked");
    popup.classList.remove("is-expanded");
    popupRecord = undefined;
    popup.hidden = true;
    popup.replaceChildren();
  }

  function openPopup(name, note, location, controls) {
    const close = node("button", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Close location details");
    close.addEventListener("click", () => {
      closePopup();
      mapEl.focus();
    });
    const satellite = node("a", "Detailed satellite in Google Maps");
    satellite.href = satelliteLink(location);
    satellite.target = "_blank";
    satellite.rel = "noopener noreferrer";
    const summary = node("span", note);
    summary.id = "pilot-popup-note";
    popup.replaceChildren(node("strong", name), summary,
      node("span", coordinates(location)), ...controls, satellite, close);
    popup.hidden = false;
  }

  function showRecord(record) {
    stage.classList.add("asset-docked");
    flightFrom = center;
    center = {lat: record.lat, lon: record.lon};
    overviewFit = false;
    const detail = node("button", "View asset details", "pilot-popup-passport");
    detail.type = "button";
    detail.addEventListener("click", () => {
      closeFullScreen();
      closePopup();
      showTab($("village-assets-tab"));
      if (categorySelect.value && categorySelect.value !== record.type) {
        categorySelect.value = "";
        renderRecords();
      }
      selectRecord(record, true);
    });
    popupRecord = record;
    const source=node("a","Source record");source.href=record.sourceUrl??osmUrl(record);
    source.target="_blank";source.rel="noopener noreferrer";
    const report = node("a", "Report an issue", "map-report-link");
    report.href = reportUrl(record);
    const evidence = node("p", record.local
      ? "Existence reviewed. Current condition requires separate evidence."
      : "Source-documented asset. Field condition requires independent evidence.");
    openPopup(record.name, record.type + " · " + pinState(record).label, record, [detail, report, source, evidence]);
    const grip = document.createElement("button");
    grip.type = "button";
    grip.className = "map-sheet-handle";
    grip.setAttribute("aria-expanded", "false");
    grip.setAttribute("aria-label", "Expand asset panel");
    const expand = value => {
      popup.classList.toggle("is-expanded", value);
      grip.setAttribute("aria-expanded", String(value));
      grip.setAttribute("aria-label", value ? "Collapse asset panel" : "Expand asset panel");
    };
    let start = null;
    let dragged = false;
    grip.onpointerdown = event => { start = event.clientY; dragged = false; grip.setPointerCapture(event.pointerId); };
    grip.onpointerup = event => {
      if (start !== null && Math.abs(event.clientY - start) >= 24) {
        expand(event.clientY < start);
        dragged = true;
      }
      start = null;
    };
    grip.onpointercancel = () => { start = null; dragged = false; };
    grip.onclick = () => { if (!dragged) expand(!popup.classList.contains("is-expanded")); dragged = false; };
    popup.prepend(grip);
    detail.focus({preventScroll: true});
    render();
  }

  function showVillageLocation(id) {
    const village = villageDirectory[id];
    const source = node("a", "View location source");
    source.href = village.mapSource;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    const note = village.locationNote ?? (village.sourceName
      ? `Village reference point · Mapped as ${village.sourceName}`
      : "Village reference point");
    const controls = [source];
    if (id !== villageId) {
      const go = node("button", "Explore " + village.name, "pilot-popup-passport");
      go.type = "button";
      go.addEventListener("click", () => {
        location.hash = id;
        switchVillage(id);
        villageSelect.focus();
      });
      controls.unshift(go);
    }
    popupRecord = undefined;
    openPopup(village.name, note, village.center, controls);
  }

  function resetCamera() {
    if (!villageId) return showVillageOverview();
    $("village-map-title").textContent = villageDirectory[villageId].name + " map";
    flightFrom = center;
    center = { ...villageDirectory[villageId].center };
    zoom = aerial() ? defaultZoom - 1 : defaultZoom;
    streetZoom = defaultZoom;
    closePopup();
    render();
  }

  function switchVillage(id) {
    if (!Object.hasOwn(villageDirectory, id)) id = null;
    if (id === villageId) {
      render();
      return;
    }
    villageId = id;communityRecords=[];
    if(id)loadCommunity(id);
    refreshAtlas();
    issueStates = new Map();
    statusRequest++;
    const overview = !id;
    overviewFit = overview;
    $("view-sadahalli").classList.toggle("region-overview", overview);
    $("village-report-link").href = id ? "/reports.html?village=" + id : "#villages";
    if ($("atlas-session").href.includes("/reports.html")) $("atlas-session").href = "/reports.html" + (id ? "?village=" + id : "") + "#access";
    villageSelect.value = id ?? "villages";
    locationSelect.value = "";
    activeRecord = undefined;
    passportEl.hidden = true;
    const linkedCategory = new URLSearchParams(location.search).get("category");
    categorySelect.value = Object.hasOwn(mapStyles, linkedCategory) ? linkedCategory : "";
    drawLocator(id);
    if (overview) {
      visible = [];
      $("village-name").textContent = "Explore all villages";
      $("village-location").textContent = villages.length + " villages in Devanahalli taluk";
      $("village-map-description").textContent = "Select a village pin to explore its records.";
      $("atlas-villages").checked = true;
      $("atlas-detail").open = false;
      showTab($("village-map-tab"));
      showVillageOverview();
      return;
    }
    const village = villageDirectory[id];
    $("village-location").textContent = "Devanahalli taluk, Bengaluru Rural";
    loadPinStates(id);
    $("village-name").textContent = village.name;
    $("sadahalli-sources").hidden = id !== "sadahalli";
    $("nearby-sources").hidden = id === "sadahalli";
    $("nearby-census-code").textContent = village.censusCode;
    $("nearby-map-source").href = village.mapSource;
    $("nearby-location-note").textContent = village.locationNote
      ? village.locationNote + ". Asset coverage is partial."
      : "Selected OpenStreetMap features were matched against the published village polygons. Published records without coordinates are listed under Assets.";
    updateVillageAssets();
    showTab($("village-map-tab"));
    resetCamera();
  }

  // A north-up locator drawn from the directory coordinates with a local longitude scale.
  function drawLocator(activeId) {
    const lonScale = Math.cos(13.22 * Math.PI / 180);
    const lons = villages.map(([, village]) => village.center.lon);
    const lats = villages.map(([, village]) => village.center.lat);
    const west = Math.min(...lons), north = Math.max(...lats);
    const width = (Math.max(...lons) - west) * lonScale, height = north - Math.min(...lats);
    const scale = Math.min(126 / width, 78 / height);
    const plot = (lat, lon) => [
      (152 - width * scale) / 2 + (lon - west) * lonScale * scale,
      (100 - height * scale) / 2 + (north - lat) * scale,
    ];
    const outlines = new Map();
    for (const record of [...roads, ...Object.values(nearbyRecords).flat()]) {
      const geometry = record.line ?? record.footprint;
      if (!geometry || outlines.has(recordKey(record))) continue;
      const shape = svg(record.line ? "polyline" : "polygon");
      shape.setAttribute("points", geometry.map(pair => plot(...pair).join(",")).join(" "));
      outlines.set(recordKey(record), shape);
    }
    $("village-locator").replaceChildren(...outlines.values(), ...villages.map(([id, village]) => {
      const dot = svg("circle");
      const [x, y] = plot(village.center.lat, village.center.lon);
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
      dot.setAttribute("r", id === activeId ? 5 : 3);
      if (id === activeId) dot.classList.add("selected");
      return dot;
    }));
  }
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const entriesFor = id => id === "sadahalli" ? [...sadahalliRecords, ...roads] : (nearbyRecords[id] ?? []);
  let focusVillage = false;
  async function loadCommunity(id){
    try{
      const res=await fetch("/api/mapped-assets?village="+id);
      if(!res.ok)return;
      const {records}=await res.json();if(villageId!==id)return;
      const types={road:"Road",water:"Water",school:"Education",health:"Healthcare",transport:"Transport"};
      communityRecords=records.map(r=>({id:r.id,revision:r.revision,local:true,name:r.landmark,type:types[r.category],...mapStyles[types[r.category]],
        sourceUrl:"/reports.html?village="+id+"&ticket="+r.id,...r.location,mappedAs:"Reviewed GeoSnap registration",
        positionNote:r.location.method,provenance:"GramSakhi · independently reviewed proposal",known:["Explicitly accepted for mapping on "+r.created_at+" UTC"],
        missing:["Current operating condition requires separate field evidence."]}));
      updateVillageAssets();drawChart();
      const wanted=new URLSearchParams(location.search).get("asset");
      const linked=communityRecords.find(r=>recordKey(r)===wanted);
      if(linked && atlasDestination === "explore"){showTab($("village-assets-tab"));selectRecord(linked,true);}
    }catch{ /* Existing source-linked inventory remains available. */ }
  }
  const chartSelect = $("compare-village");
  chartSelect.append(new Option("Choose another village", ""), ...villages.map(([key, v]) => new Option(v.name, key)));
  chartSelect.onchange = drawChart;
  function drawChart() {
    if (!villageId) return;
    const other = chartSelect.value;
    const primary = entriesFor(villageId);
    const secondary = entriesFor(other);
    $("chart-caption").textContent = villageDirectory[villageId].name + (other ? " / " + villageDirectory[other].name : "") + " · OSM and source-linked records · select a category to filter the map";
    let quality = $("village-data-quality");
    if (!quality) {
      quality = node("p");
      quality.id = "village-data-quality";
      $("chart-caption").before(quality);
    }
    const mapped = primary.filter(hasLocation).length;
    quality.textContent = primary.length + " source records · " + mapped + " with coordinates · " +
      (primary.length - mapped) + " without coordinates. Current functionality requires field evidence.";
    const types = Object.keys(mapStyles);
    const counts = types.map(type => [primary, secondary].map(records => records.filter(r => r.type === type).length));
    const maximum = Math.max(1, ...counts.flat());
    $("coverage-chart").replaceChildren(...types.map((type, index) => {
      const button = node("button", "", "chart-row");
      const [one,two] = counts[index];
      button.append(node("strong", type), node("span", other ? one + " / " + two : String(one)));
      for (const count of other ? [one,two] : [one]) {
        const bar = node("i"); bar.style.width = 100 * count / maximum + "%"; button.append(bar);
      }
      button.onclick = () => {
        if (atlasDestination === "insights") {
          const link = new URL(GramNavigation.urlFor("explore", villageId), location.origin);
          link.searchParams.set("category", type);
          location.assign(link);
          return;
        }
        showTab($("village-map-tab"));
        chips.find(c => c.dataset.mapCategory === type).click();
        stage.scrollIntoView({block: "center"});
      };
      return button;
    }));
  }
  const villageSearch = node("input");
  villageSearch.type = "search";
  villageSearch.id = "village-search";
  villageSearch.placeholder = "Search by village name";
  const searchLabel = node("label", "Search villages");
  searchLabel.htmlFor = villageSearch.id;
  const searchGroup = node("div", "", "village-search-group");
  const searchStatus = node("p");
  searchStatus.setAttribute("role", "status");
  searchGroup.append(searchLabel, villageSearch, searchStatus);
  $("village-cards").before(searchGroup);
  function filterVillageCards() {
    const query = villageSearch.value.trim().toLocaleLowerCase();
    let count = 0;
    for (const card of $("village-cards").children) {
      card.hidden = !card.querySelector("strong").textContent.toLocaleLowerCase().includes(query);
      if (!card.hidden) count++;
    }
    searchStatus.textContent = count ? "" : "No villages match your search.";
  }
  villageSearch.addEventListener("input", filterVillageCards);

  function refreshAtlas() {
    const ready = nearbyStatus === "ready" && roadStatus === "ready";
    $("atlas-home").hidden = atlasDestination !== "home";
    $("village-dashboard").hidden = !villageId || !ready;
    $("availability-note").textContent=ready ? "OSM and published source records · regional OSM snapshot 27 Nov 2026. Inventory is partial." : "Loading catalogue…";
    const total = new Set(villages.flatMap(([id]) => entriesFor(id).map(recordKey)));
    const values = [[villages.length,"Villages"],[ready ? total.size : "—","Distinct catalogue records"],[Object.keys(mapStyles).length,"Infrastructure categories"]];
    $("inventory-totals").replaceChildren(...values.map(([value,label]) => {
      const item = node("div"), number=node("strong",String(value));item.append(number,node("span",label));
      if(!villageId && ready && !reducedMotion.matches && typeof value==="number"){
        const start=performance.now(); const tick=now=>{if(!number.isConnected)return;const f=Math.min(1,(now-start)/350);number.textContent=String(Math.round(value*(1-(1-f)**3)));if(f<1)requestAnimationFrame(tick);};requestAnimationFrame(tick);
      }
      return item;
    }));
    $("village-cards").replaceChildren(...villages.map(([id,v]) => {
      const link = node("a"); link.href = GramNavigation.urlFor("explore", id);
      link.append(node("strong",v.name),node("small",ready ? entriesFor(id).length + " source-linked records" : "Village map"));
      link.onclick = () => { focusVillage = true; }; return link;
    }));
    filterVillageCards();
    if (villageId) {
      for (const option of chartSelect.options) option.disabled = option.value === villageId;
      if (chartSelect.value === villageId) chartSelect.value = "";
      drawChart();if($("village-dashboard").open)loadSummary();
      if (focusVillage) { focusVillage = false; requestAnimationFrame(() => $("village-map-title").scrollIntoView({block:"start",behavior: reducedMotion.matches ? "instant" : "smooth"})); }
    }
    if ($("village-pulse").open) loadPulse();
  }
  let summaryRequest=0;
  async function loadSummary(){
    const seq=++summaryRequest,id=villageId;
    const host=$("workflow-summary");host.textContent="Loading reporting totals…";
    try {
      const res=await fetch("/api/village-summary?village="+id);
      if(!res.ok)throw Error();
      const data=await res.json();
      if(seq===summaryRequest && id===villageId)host.textContent="Visible to your account · "+data.unresolved+" unresolved issues · "+data.pending+" awaiting independent review · "+data.verified+" verified issue resolutions";
    } catch {if(seq===summaryRequest)host.textContent="Reporting totals unavailable for this session.";}
  }
  $("village-dashboard").ontoggle = () => { if ($("village-dashboard").open && villageId) loadSummary(); };
  let pulseRequest = 0;
  async function loadPulse() {
    const seq = ++pulseRequest;
    $("pulse-events").replaceChildren(); $("pulse-status").textContent = "Loading activity…";
    try {
      const res = await fetch("/api/pulse" + (villageId ? "?village=" + villageId : ""));
      if (seq !== pulseRequest) return;
      if (!res.ok) throw Error(res.status === 401 ? "Sign in to view activity." : "Activity is temporarily unavailable.");
      const { events } = await res.json();
      if (seq !== pulseRequest) return;
      const labels = {mapped:"Newly mapped asset",submitted:"Report received", acknowledged:"Acknowledged",awaiting_verification:"Repair claimed · review pending",verified:"Independently verified",reopened:"Reopened"};
      $("pulse-events").replaceChildren(...events.map(e => {
        const li = node("li"); li.append(node("strong", labels[e.status]),node("span",villageDirectory[e.village].name + " · " + e.category),node("time", e.occurred_at + " UTC")); return li;
      }));
      $("pulse-status").textContent = events.length ? "" : "No recorded activity in this selection.";
    } catch(error) { if(seq === pulseRequest) $("pulse-status").textContent = error.message; }
  }
  $("village-pulse").ontoggle = () => { if ($("village-pulse").open) loadPulse(); };
  $("browse-villages").onclick = () => {
    $("village-cards-title").focus({preventScroll: true});
    $("atlas-home").scrollIntoView({behavior: reducedMotion.matches ? "instant" : "smooth"});
  };
  const reportPicker = $("report-village-picker");
  for (const [id, village] of villages) {
    const link = node("a", village.name);
    link.href = "/reports.html?village=" + id;
    $("report-village-options").append(link);
  }
  $("village-report-link").addEventListener("click", event => {
    if (villageId || GramNavigation.remembered()) return;
    event.preventDefault();
    preparePicker(false);
  });

  $("hero-feedback").addEventListener("click", () => {
    if (villageId || GramNavigation.remembered()) location.assign($("village-report-link").href);
    else preparePicker(false);
  });

  function preparePicker(camera) {
    for (const link of $("report-village-options").children) {
      const url = new URL(link.href); if(camera) url.searchParams.set("mode","geosnap"); else url.searchParams.delete("mode");
      link.href = url;
    }
    reportPicker.showModal();
  }
  $("geo-fab").onclick = () => {
    const id = villageId || GramNavigation.remembered();
    if (id) location.assign(GramNavigation.urlFor("report", id) + "&mode=geosnap");
    else preparePicker(true);
  };
  let historySequence = 0;
  async function renderPassportHistory(record) {
    const seq = ++historySequence;
    const host = $("passport-history");
    host.replaceChildren(node("h3","Maintenance and reporting history"));
    const assetUrl=new URL(location.origin+"/");
    assetUrl.searchParams.set("asset",recordKey(record));assetUrl.hash=villageId;
    const qr=node("details"); qr.append(node("summary","Asset QR code"));
    qr.ontoggle=async()=>{ if(!qr.open || qr.children.length>1) return;
      const {assetQrSvg}=await import("./vendor/asset-qr.mjs"); const img=node("img");
      img.alt="QR link to this asset passport";img.width=144;img.height=144;
      img.src="data:image/svg+xml,"+encodeURIComponent(assetQrSvg(assetUrl.href));qr.append(img);
      const link=node("a","Open passport link");link.href=assetUrl.href;qr.append(link);
    };host.append(qr);
    if(record.local){
      const image=node("img");image.alt="Registration photograph";image.src="/api/tickets/"+record.id+"/photos/0";image.className="passport-thumb";host.append(image);
      const original=node("a","Registration and independent verification");original.href=record.sourceUrl;host.append(original);
    }
    if (!record.osmType && !record.local) { host.append(node("p","No linked field history for this source record.")); return; }
    try {
      const res = await fetch("/api/tickets?" + new URLSearchParams({village:villageId,asset:recordKey(record)}));
      if(seq !== historySequence) return;
      if(!res.ok) throw Error(res.status === 401 ? "Sign in to see linked complaints and photographs." : "History temporarily unavailable.");
      const {tickets} = await res.json();
      if(seq !== historySequence) return;
      if(!tickets.length) host.append(node("p","No linked complaints or maintenance evidence visible to your account."));
      for(const ticket of tickets) {
        const link=node("a",ticket.landmark+" · "+ticket.status.replaceAll("_"," ")+" · "+ticket.updated_at+" UTC");
        link.href="/reports.html?"+new URLSearchParams({village:villageId,ticket:ticket.id});
        if(ticket.photo_revision!=null){
          const img=node("img");img.src="/api/tickets/"+ticket.id+"/photos/"+ticket.photo_revision;
          img.alt="Linked report photograph";img.loading="lazy";img.className="passport-thumb";link.prepend(img);
        }
        host.append(link);
      }
    } catch(e) { if(seq === historySequence) host.append(node("p",e.message)); }
  }

  $("terrain-open").onclick=()=>{
    const iframe=document.createElement("iframe"); iframe.title="Interactive village terrain";
    iframe.src="terrain.html"+(villageId?"?village="+encodeURIComponent(villageId):"");
    $("terrain-host").replaceChildren(iframe); $("terrain-dialog").showModal();
  };
  $("home-terrain").onclick=()=>$("terrain-open").click();
  $("home-camera").onclick=()=>$("geo-fab").click();
  $("terrain-dialog").onclose=()=> $("terrain-host").replaceChildren();

  function syncVillage() {
    const candidate = location.hash.slice(1);
    const params = new URLSearchParams(location.search);
    const hasVillage = Object.hasOwn(villageDirectory, candidate);
    atlasDestination = params.get("view") === "insights" ? "insights"
      : params.get("view") === "explore" || hasVillage ? "explore" : "home";
    atlasHeading.textContent = atlasDestination === "insights" ? "Village Insights" : "Explore villages";
    GramNavigation.render(atlasDestination, hasVillage ? candidate : "", "en", params.get("asset"));
    $("atlas-home").hidden = atlasDestination !== "home";
    switchVillage(hasVillage ? candidate : null);
    // switchVillage updates legacy controls, then navigation restores their URLs.
    GramNavigation.render(atlasDestination, villageId, "en", params.get("asset"));
    if (atlasDestination === "insights") {
      showTab(insightsTab);
      $("village-pulse").open = true;
    }
  }

  villageSelect.addEventListener("change", () => {
    location.hash = villageSelect.value;
  });

  $("pilot-passport-map").textContent = "Locate on map";
  $("pilot-passport-map").addEventListener("click", () => {
    if (!activeRecord || !hasLocation(activeRecord)) return;
    $("village-map-title").textContent = villageDirectory[villageId].name + " map";
    flightFrom = center;
    center = { lat: activeRecord.lat, lon: activeRecord.lon };
    zoom = Math.min(17, maxZoom());
    showTab($("village-map-tab"));
    showRecord(activeRecord);
    mapEl.focus({ preventScroll: true });
    mapEl.scrollIntoView({ block: "nearest" });
  });

  function project({ lat, lon }) {
    const size = 256 * (2 ** zoom);
    const latitude = Math.max(-85, Math.min(85, lat)) * Math.PI / 180;
    return {
      x: (lon + 180) / 360 * size,
      y: (1 - Math.asinh(Math.tan(latitude)) / Math.PI) / 2 * size,
    };
  }

  function unproject(x, y) {
    const size = 256 * (2 ** zoom);
    return {
      lon: (((x / size * 360) % 360 + 360) % 360) - 180,
      lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) * 180 / Math.PI,
    };
  }

  function changeCenter(dx, dy) {
    overviewFit = false;
    const { x, y } = project(center);
    center = unproject(x - dx, y - dy);
    render();
  }

  function showVillageOverview(resetPopup = true) {
    overviewFit = true;
    const points = villages.map(([, village]) => project(village.center));
    const xs = points.map(point => point.x);
    const ys = points.map(point => point.y);
    const [west, east] = [Math.min(...xs), Math.max(...xs)];
    const [north, south] = [Math.min(...ys), Math.max(...ys)];
    const width = Math.max(1, mapEl.clientWidth - 104);
    const height = Math.max(1, mapEl.clientHeight - 130);
    const scale = Math.min(width / (east - west), height / (south - north));
    center = unproject((west + east) / 2, (north + south) / 2);
    zoom = Math.max(12, Math.min(maxZoom(), Math.floor(zoom + Math.log2(scale))));
    streetZoom = zoom;
    $("village-map-title").textContent = "All villages";
    if (resetPopup) closePopup();
    render();
  }

  function tileUrl(x, y, z) {
    if (aerial()) {
      return `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/${z}/${y}/${x}.jpg`;
    }
    return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  }

  function render() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      const width = mapEl.clientWidth;
      const height = mapEl.clientHeight;
      if (!width || !height || !center) return;
      const run = ++sequence;
      $("pilot-zoom-in").disabled = zoom >= maxZoom();
      $("pilot-zoom-out").disabled = zoom <= 12;
      $("village-satellite-detail").href = satelliteLink(center);
      const metresPerPixel = 156543.033928 * Math.cos(center.lat * Math.PI / 180) / (2 ** zoom);
      const targetMetres = metresPerPixel * 95;
      const unit = 10 ** Math.floor(Math.log10(targetMetres));
      const distance = [5, 2, 1].find(value => value * unit <= targetMetres) * unit;
      const bar = $("atlas-scale");
      bar.style.width = distance / metresPerPixel + "px";
      bar.textContent = distance >= 1000 ? distance / 1000 + " km" : distance + " m";
      const origin = project(center);
      const offsetX = origin.x - width / 2;
      const offsetY = origin.y - height / 2;
      const tileZoom = Math.round(zoom);
      const tileSize = 256 * 2 ** (zoom - tileZoom);
      const limit = 2 ** tileZoom;
      const left = Math.floor(offsetX / tileSize);
      const right = Math.ceil((offsetX + width) / tileSize);
      const top = Math.max(0, Math.floor(offsetY / tileSize));
      const bottom = Math.min(limit, Math.ceil((offsetY + height) / tileSize));
      const tileCount = (right - left) * (bottom - top);
      const world = node("div", "", "pilot-tile-world");
      const point = (lat, lon) => {
        const { x, y } = project({ lat, lon });
        return [x - offsetX, y - offsetY];
      };
      let failures = 0;
      let successes = 0;
      const loadingMessage = setTimeout(() => {
        if (run !== sequence || successes || failures >= tileCount) return;
        status.textContent = "Loading map tiles…";
        status.hidden = false;
      }, 350);
      for (let x = left; x < right; x++) {
        for (let y = top; y < bottom; y++) {
          const image = node("img", "", "pilot-map-tile");
          image.alt = "";
          image.draggable = false;
          image.decoding = "async";
          image.style.width = image.style.height = tileSize + "px";
          image.style.left = (x * tileSize - offsetX) + "px";
          image.style.top = (y * tileSize - offsetY) + "px";
          image.addEventListener("load", () => {
            successes++;
            clearTimeout(loadingMessage);
            if (run === sequence) status.hidden = true;
          });
          image.addEventListener("error", () => {
            failures++;
            if (run !== sequence || failures !== tileCount) return;
            clearTimeout(loadingMessage);
            status.textContent = "Tiles could not load. Switch layers or check your connection.";
            status.hidden = false;
          });
          image.src = tileUrl(((x % limit) + limit) % limit, y, tileZoom);
          world.append(image);
        }
      }
      const outline = svg("svg");
      outline.setAttribute("class", "pilot-school-footprint");
      outline.setAttribute("viewBox", `0 0 ${width} ${height}`);
      outline.setAttribute("width", String(width));
      outline.setAttribute("height", String(height));
      outline.setAttribute("aria-hidden", "true");
      for (const record of filteredRecords()) {
        const geometry = record.footprint ?? record.line;
        if (geometry && $("atlas-shapes").checked) {
          const shape = svg(record.footprint ? "polygon" : "polyline");
          shape.setAttribute("points", geometry.map(coords => point(...coords).join(",")).join(" "));
          if (record.type === "Water") shape.setAttribute("class", "village-water-footprint");
          outline.append(shape);
        }
      }
      world.append(outline);
      const markers = [];
      const addMarker = (location, name, symbol, color, action, className = "", statusLabel = "") => {
        const [x, y] = point(location.lat, location.lon);
        if (x < 15 || x > width - 15 || y < 15 || y > height - 15) return;
        const marker = node("button", "", "sadahalli-marker village-map-pin " + className);
        marker.innerHTML = icon(symbol);
        marker.type = "button";
        marker.style.setProperty("--marker-color", color);
        marker.style.left = x + "px";
        marker.style.top = y + "px";
        marker.title = statusLabel ? name + " · " + statusLabel : name;
        marker.setAttribute("aria-label", `${className ? "Locate village" : "Inspect"} ${marker.title}`);
        marker.addEventListener("click", action);
        world.append(marker);
        markers.push({ x, y, name, showLabel: className || aerial() });
      };
      const villageOrder = villages.map(([id]) => id);
      for (const id of $("atlas-villages").checked ? villageOrder : []) {
        const village = villageDirectory[id];
        addMarker(village.center, village.name, "pin", "#24547e",
          () => showVillageLocation(id), id === villageId ? "village-location-pin is-current" : "village-location-pin");
      }
      for (const record of $("atlas-assets").checked ? filteredRecords().filter(hasLocation) : []) {
        addMarker(record, record.name, ({Road:"road", Water:"drop", Education:"school", Healthcare:"health", Transport:"bus"})[record.type], pinState(record).color, () => showRecord(record), "", pinState(record).label);
      }
      const taken = markers.map(({ x, y }) => ({ left: x - 13, top: y - 13, right: x + 13, bottom: y + 13 }));
      taken.push({ left: width - 160, right: width, top: 0, bottom: 62 });
      const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      for (const marker of markers) {
        if (!$("atlas-labels").checked || !marker.showLabel) continue;
        const { x, y, name } = marker;
        const labelWidth = Math.min(190, 14 + name.length * 8);
        const labelHeight = 24;
        const positions = [
          [x + 16, y - 12], [x - 16 - labelWidth, y - 12],
          [x - labelWidth / 2, y + 16], [x - labelWidth / 2, y - 40],
        ];
        for (const [left, top] of positions) {
          const rect = { left, top, right: left + labelWidth, bottom: top + labelHeight };
          if (left < 4 || top < 4 || rect.right > width - 4 || rect.bottom > height - 4
              || taken.some(other => overlaps(rect, other))) continue;
          const label = node("span", name, "village-map-pin-label");
          label.setAttribute("aria-hidden", "true");
          label.style.left = left + "px";
          label.style.top = top + "px";
          label.style.maxWidth = labelWidth + "px";
          world.append(label);
          taken.push(rect);
          break;
        }
      }
      mapEl.replaceChildren(world);
      if(flightFrom && !reducedMotion.matches) {
        const from=project(flightFrom);
        const clamp=(n,max)=>Math.max(-max,Math.min(max,n));
        const x=clamp(origin.x-from.x,width*.3), y=clamp(origin.y-from.y,height*.3);
        world.animate([{transform:"translate("+x+"px,"+y+"px) scale(1.04)"},{transform:"none"}],{duration:370,easing:"ease-out"});
      }
      flightFrom=undefined;
    });
  }

  function adjustZoom(delta) {
    const next = Math.max(12, Math.min(maxZoom(), zoom + delta));
    if (next === zoom) return;
    overviewFit = false;
    zoom = next;
    closePopup();
    render();
  }

  bindMapGestures(mapEl, {
    pan(dx, dy) { overviewFit = false; changeCenter(dx, dy); },
    readZoom: () => zoom,
    closePopup,
    pinch(start, current, nextZoom) {
      overviewFit = false;
      const bounds = mapEl.getBoundingClientRect();
      const dx = bounds.left + bounds.width / 2, dy = bounds.top + bounds.height / 2;
      const previous = project(center);
      const anchor = unproject(previous.x + start.x - dx, previous.y + start.y - dy);
      zoom = Math.max(12, Math.min(maxZoom(), nextZoom));
      const world = project(anchor);
      center = unproject(world.x - current.x + dx, world.y - current.y + dy);
      render();
    },
  });
  mapEl.addEventListener("wheel", event => {
    if (document.activeElement !== mapEl) return;
    event.preventDefault();
    adjustZoom(event.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  mapEl.addEventListener("keydown", event => {
    if (event.target !== mapEl) return;
    const directions = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] };
    if (Object.hasOwn(directions, event.key)) {
      event.preventDefault();
      closePopup();
      changeCenter(...directions[event.key]);
    } else if (["+", "=", "-"].includes(event.key)) {
      event.preventDefault();
      adjustZoom(event.key === "-" ? -1 : 1);
    }
  });
  for (const button of layers) button.addEventListener("click", () => {
    const next = button.dataset.pilotView;
    if (stage.dataset.view === next) return;
    if (next === "aerial") {
      streetZoom = zoom;
      zoom = Math.min(zoom, overviewMaxZoom);
    } else if (streetZoom > overviewMaxZoom && zoom === overviewMaxZoom) {
      zoom = streetZoom;
    }
    stage.dataset.view = next;
    for (const item of layers) item.setAttribute("aria-pressed", String(item === button));
    $("map-credit-osm").hidden = aerial();
    $("map-credit-aerial").hidden = !aerial();
    $("village-aerial-help").hidden = !aerial();
    closePopup();
    render();
  });
  $("pilot-zoom-in").addEventListener("click", () => adjustZoom(1));
  $("pilot-zoom-out").addEventListener("click", () => adjustZoom(-1));
  $("pilot-reset").addEventListener("click", resetCamera);
  $("village-map-overview").addEventListener("click", () => { location.assign(GramNavigation.urlFor("explore")); });
  new ResizeObserver(() => overviewFit ? showVillageOverview(false) : render()).observe(mapEl);
  const closeFullScreen = bindFullScreenMap($("atlas-viewport"), $("atlas-screen-dialog"), $("atlas-fullscreen"));
  const chipIcons = { Road: "road", Water: "drop", Education: "school", Healthcare: "health", Transport: "bus" };
  for (const chip of chips) {
    if (chipIcons[chip.dataset.mapCategory]) chip.insertAdjacentHTML("afterbegin", icon(chipIcons[chip.dataset.mapCategory]));
  }
  window.addEventListener("hashchange", syncVillage);
  syncVillage();
  if(new URLSearchParams(location.search).get("choose")==="report" && !villageId)preparePicker(false);

  async function loadRoads() {
    try {
      const response = await fetch("data/sadahalli-road-candidates.geojson");
      if (!response.ok) throw new Error("Road data unavailable");
      const data = await response.json();
      roads = data.features.map(feature => {
        const line = feature.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
        const [lat, lon] = line[Math.floor(line.length / 2)];
        const record = feature.properties;
        return {
          id: feature.id.split("/")[1], osmType: "way", name: record.name,
          type: "Road", mappedAs: "Road segment", lat, lon, line, color: "#76592a", sign: "R",
          positionNote: "Marker placed on a source way vertex", language: "See the source record for name tags",
          provenance: "OpenStreetMap contributors · ODbL",
          known: ["The source way intersects the Survey of India village polygon."],
          missing: ["Public ownership, maintenance agency and current condition."],
        };
      });
      roadStatus = "ready";
    } catch {
      roadStatus = "failed";
    }
    drawLocator(villageId);
    refreshAtlas();
    if (villageId === "sadahalli") updateVillageAssets();
  }

  async function loadNearbyAssets() {
    try {
      const response = await fetch("data/nearby-village-assets.json");
      if (!response.ok) throw new Error("Nearby asset catalogue unavailable");
      const catalogue = await response.json();
      if (catalogue.schemaVersion !== 1) throw new Error("Unsupported asset catalogue");
      nearbyRecords = Object.fromEntries(villages.filter(([id]) => id !== "sadahalli").map(([id, village]) => {
        const entry = catalogue.villages[id];
        if (entry?.censusCode !== village.censusCode || !Array.isArray(entry.records)) {
          throw new Error("Village code mismatch in asset catalogue");
        }
        return [id, entry.records.map(record => ({ ...record, ...mapStyles[record.type] }))];
      }));
      nearbyStatus = "ready";
    } catch {
      nearbyStatus = "failed";
    }
    drawLocator(villageId);
    refreshAtlas();
    if (villageId !== "sadahalli") updateVillageAssets();
  }
  Promise.all([loadRoads(),loadNearbyAssets()]).then(()=>{
    const key=new URLSearchParams(location.search).get("asset");
    const record=key && visible.find(r=>recordKey(r)===key);
    if(record && atlasDestination === "explore"){ showTab($("village-assets-tab"));selectRecord(record,true); }
  });
})();
