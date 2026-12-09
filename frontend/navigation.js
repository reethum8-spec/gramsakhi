window.GramNavigation = (() => {
  const storageKey = "gramsakhi.selectedVillage";
  const destinations = {
    home: ["Home", "ಮುಖಪುಟ", "M3 10l9-7 9 7v10H3zm6 10v-7h6v7"],
    explore: ["Explore", "ನಕ್ಷೆ", "m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zm6-2v16m6-14v16"],
    report: ["Report", "ದೂರು", "M5 3h14v18H5zm3 5h8m-8 4h8m-8 4h4"],
    track: ["Track", "ಸ್ಥಿತಿ", "M5 5v14m0-12h14M5 12h10m-10 5h7m6-5 2 2 3-4"],
    ask: ["Ask GramSakhi", "ಗ್ರಾಮಸಖಿಯನ್ನು ಕೇಳಿ", "M3 4h18v13H9l-6 4z"],
    insights: ["Insights", "ಅಂಕಿಅಂಶ", "M3 3v18h18M7 17v-4m5 4V8m5 9V5"],
  };
  const validVillage = id => Object.hasOwn(villageDirectory, id);
  function remember(id) {
    if (validVillage(id)) {
      try { sessionStorage.setItem(storageKey, id); } catch { /* URLs still carry the village. */ }
    }
  }
  function remembered() {
    let id;
    try { id = sessionStorage.getItem(storageKey); } catch { return ""; }
    return validVillage(id) ? id : "";
  }
  function urlFor(destination, village, asset) {
    const query = new URLSearchParams();
    const id = validVillage(village) ? village : "";
    if (destination === "ask") return "/ask.html" + (id ? "?village=" + encodeURIComponent(id) : "");
    if (destination === "home") return "/";
    if (destination === "report" || destination === "track") {
      if (!id && destination === "report") return "/?choose=report";
      query.set("view", destination);
      if (id) query.set("village", id);
      if (id && asset) query.set("returnAsset", asset);
      return "/reports?" + query;
    }
    query.set("view", destination);
    if (asset && id && destination === "explore") query.set("asset", asset);
    return "/?" + query + "#" + (id || "villages");
  }
  function render(destination, currentVillage, language = "en", asset) {
    if (validVillage(currentVillage)) remember(currentVillage);
    const id = validVillage(currentVillage) ? currentVillage : remembered();
    const nav = document.querySelector(".sidebar nav");
    document.documentElement.dataset.gramView = destination;
    if (!nav) return;
    nav.classList.add("gram-nav");
    if (!nav.querySelector("[data-destination]")) {
      // Preserve application controls attached to the existing reporting link.
      const existing = nav.querySelector("#village-report-link, #reports-nav");
      nav.replaceChildren(...Object.entries(destinations).map(([key, [label, , path]]) => {
        const link = key === "report" && existing ? existing : document.createElement("a");
        link.removeAttribute("data-text");
        link.dataset.destination = key;
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        const line = document.createElementNS(svg.namespaceURI, "path");
        line.setAttribute("d", path);
        svg.append(line);
        const caption = document.createElement("span");
        caption.textContent = label;
        link.replaceChildren(svg, caption);
        return link;
      }));
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "gram-nav-toggle";
      function setCollapsed(collapsed) {
        document.documentElement.classList.toggle("gram-nav-collapsed", collapsed);
        toggle.setAttribute("aria-expanded", String(!collapsed));
        toggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
      }
      let collapsed = false;
      try { collapsed = sessionStorage.getItem("gramsakhi.sidebarCollapsed") === "true"; } catch { /* Default expanded. */ }
      setCollapsed(collapsed);
      toggle.onclick = () => {
        collapsed = !collapsed;
        setCollapsed(collapsed);
        try { sessionStorage.setItem("gramsakhi.sidebarCollapsed", String(collapsed)); } catch { /* This page still responds. */ }
      };
      toggle.textContent = "☰";
      nav.before(toggle);
      const context = document.createElement("p");
      context.className = "gram-nav-context";
      nav.after(context);
      const brand = nav.parentElement.querySelector(".brand");
      if (brand) { brand.href = "/"; brand.removeAttribute("data-village-back"); }
    }
    for (const link of nav.querySelectorAll("[data-destination]")) {
      const key = link.dataset.destination;
      const label = destinations[key][Number(language === "kn")];
      link.lastElementChild.textContent = label;
      link.setAttribute("aria-label", label);
      link.href = urlFor(key, id, asset);
      if (key === destination) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    nav.parentElement.querySelector(".gram-nav-context").textContent = id ? villageDirectory[id].name : "";
  }
  return { render, remember, remembered, urlFor };
})();
