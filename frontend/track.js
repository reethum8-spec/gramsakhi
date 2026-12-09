export function mountTracking(panel) {
  panel.innerHTML = `
    <header class="report-header">

      <div class="report-languages" aria-label="Language">
        <button type="button" id="track-en" aria-pressed="true">English</button>
        <button type="button" id="track-kn" lang="kn" aria-pressed="false">ಕನ್ನಡ</button>
      </div>
    </header>
    <h2 id="assisted-heading" tabindex="-1" data-track="heading">Track an assisted report</h2>
    <p data-track="intro">Enter the ticket reference and the private code given to you by the reporting assistant.</p>
    <section class="report-card card">
      <form id="assisted-lookup">
        <label><span data-track="reference">Ticket reference</span><input name="reference" maxlength="36" required autocomplete="off" spellcheck="false"></label>
        <label><span data-track="code">Private tracking code</span><input name="code" type="password" maxlength="32" required autocomplete="off" autocapitalize="none"></label>
        <button class="report-primary" type="submit" data-track="submit">Check status</button>
      </form>
      <p id="track-message" role="status"></p>
      <section id="tracking-result" hidden aria-live="polite">
        <h2 id="tracking-village"></h2>
        <p id="tracking-state"></p>
        <ol id="tracking-events"></ol>
      </section>
    </section>
`;
  const labels = {
    heading: ["Track an assisted report", "ಸಹಾಯದಿಂದ ಸಲ್ಲಿಸಿದ ದೂರನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ"],
    intro: ["Enter the ticket reference and the private code given to you by the reporting assistant.",
      "ಸಹಾಯಕರು ನೀಡಿದ ಟಿಕೆಟ್ ಸಂಖ್ಯೆ ಮತ್ತು ಖಾಸಗಿ ಕೋಡ್ ನಮೂದಿಸಿ."],
    reference: ["Ticket reference", "ಟಿಕೆಟ್ ಸಂಖ್ಯೆ"],
    code: ["Private tracking code", "ಖಾಸಗಿ ಟ್ರ್ಯಾಕಿಂಗ್ ಕೋಡ್"],
    submit: ["Check status", "ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ"],
    loading: ["Checking status…", "ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…"],
    missing: ["Check the ticket reference and private code.", "ಟಿಕೆಟ್ ಸಂಖ್ಯೆ ಮತ್ತು ಖಾಸಗಿ ಕೋಡ್ ಪರಿಶೀಲಿಸಿ."],
    unavailable: ["Tracking is temporarily unavailable.", "ಟ್ರ್ಯಾಕಿಂಗ್ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ."],
    submitted: ["Submitted", "ಸಲ್ಲಿಸಲಾಗಿದೆ"],
    acknowledged: ["Acknowledged", "ಸ್ವೀಕರಿಸಲಾಗಿದೆ"],
    awaiting_verification: ["Awaiting independent verification", "ಸ್ವತಂತ್ರ ಪರಿಶೀಲನೆ ಬಾಕಿಯಿದೆ"],
    verified: ["Verified", "ಪರಿಶೀಲಿಸಲಾಗಿದೆ"],
    reopened: ["Reopened", "ಮತ್ತೆ ತೆರೆಯಲಾಗಿದೆ"],
  };

  let language = 0;
  let message = "";
  let report;
  const byId = id => panel.querySelector("#" + id);
  const t = key => labels[key]?.[language] ?? "";
  const form = byId("assisted-lookup");

  function render() {
    panel.lang = language ? "kn" : "en";
    byId("track-en").setAttribute("aria-pressed", String(!language));
    byId("track-kn").setAttribute("aria-pressed", String(Boolean(language)));
    for (const element of panel.querySelectorAll("[data-track]")) element.textContent = t(element.dataset.track);
    byId("track-message").textContent = t(message);
    byId("tracking-result").hidden = !report;
    if (!report) return;
    byId("tracking-village").textContent = villageDirectory[report.village]?.name ?? report.village;
    byId("tracking-state").textContent = t(report.status);
    const format = new Intl.DateTimeFormat(language ? "kn-IN" : "en-IN", {
      dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
    });
    byId("tracking-events").replaceChildren(...report.events.map(event => {
      const item = document.createElement("li");
      item.textContent = [t(event.status), format.format(new Date(event.occurred_at.replace(" ", "T") + "Z"))].join(" · ");
      return item;
    }));
  }

  byId("track-en").onclick = () => { language = 0; render(); };
  byId("track-kn").onclick = () => { language = 1; render(); };
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    report = undefined;
    message = "loading";
    render();
    try {
      const response = await fetch("/api/assisted-tracking", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({reference: form.elements.reference.value.trim(), code: form.elements.code.value.trim()}),
      });
      if (response.ok) {
        report = await response.json();
        form.elements.code.value = "";
        message = "";
      } else {
        message = response.status === 404 ? "missing" : "unavailable";
      }
    } catch {
      message = "unavailable";
    } finally {
      button.disabled = false;
      render();
    }
  };
}
