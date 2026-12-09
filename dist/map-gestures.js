"use strict";

function bindMapGestures(map, camera) {
  const contacts = new Map();
  let twoFingerStart;
  let moved = false;
  function pair() {
    const [a, b] = contacts.values();
    return {
      x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  function capture(id) {
    if (map.hasPointerCapture(id)) return;
    map.setPointerCapture(id);
  }
  map.addEventListener("pointerdown", event => {
    if (event.button !== 0 || contacts.size >= 2) return;
    const x = event.clientX, y = event.clientY;
    if (!contacts.size) moved = false;
    contacts.set(event.pointerId, { x, y, startX: x, startY: y });
    if (contacts.size === 2) {
      for (const id of contacts.keys()) capture(id);
      const start = pair();
      twoFingerStart = { distance: start.distance, zoom: camera.readZoom(), previous: start };
      moved = true;
      camera.closePopup();
    } else if (!event.target.closest("button")) {
      capture(event.pointerId);
      camera.closePopup();
    }
  });
  map.addEventListener("pointermove", event => {
    const contact = contacts.get(event.pointerId);
    if (!contact) return;
    const x = event.clientX, y = event.clientY;
    if (!moved && Math.hypot(x - contact.startX, y - contact.startY) < 4) return;
    moved = true;
    capture(event.pointerId);
    const dx = x - contact.x, dy = y - contact.y;
    contact.x = x;
    contact.y = y;
    if (!twoFingerStart) {
      camera.pan(dx, dy);
      return;
    }
    const current = pair();
    const nextZoom = twoFingerStart.zoom + Math.log2(current.distance / twoFingerStart.distance);
    camera.pinch(twoFingerStart.previous, current, nextZoom);
    twoFingerStart.previous = current;
  });
  function release(event) {
    if (contacts.delete(event.pointerId)) twoFingerStart = undefined;
  }
  map.addEventListener("pointerup", release);
  map.addEventListener("pointercancel", release);
  map.addEventListener("lostpointercapture", event => {
    if (event.target === map) release(event);
  });
  map.addEventListener("click", event => {
    if (moved && event.detail !== 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}

function bindFullScreenMap(viewport, dialog, button) {
  function update() {
    const expanded = document.fullscreenElement === viewport || dialog.open;
    const label = expanded ? "Exit full screen" : "Enter full screen";
    button.setAttribute("aria-pressed", String(expanded));
    button.setAttribute("aria-label", label);
    button.title = label;
  }
  function close() {
    if (dialog.open) dialog.close();
    else if (document.fullscreenElement === viewport) document.exitFullscreen().catch(update);
  }
  dialog.addEventListener("close", () => {
    dialog.before(viewport);
    update();
    button.focus({ preventScroll: true });
  });
  document.addEventListener("fullscreenchange", update);
  button.addEventListener("click", async () => {
    if (dialog.open || document.fullscreenElement === viewport) { close(); return; }
    if (document.fullscreenEnabled && viewport.requestFullscreen) {
      try { await viewport.requestFullscreen(); return; }
      catch { /* Some embedded browsers only support the dialog view. */ }
    }
    dialog.append(viewport);
    dialog.showModal();
    update();
    button.focus();
  });
  return close;
}
