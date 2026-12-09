"use strict";

const defaultMapHeading = Math.PI / 15;

class VillageMap {
  constructor(onSelect, icon) {
    this.stage = document.querySelector("#map-stage");
    this.canvas = document.querySelector("#map-canvas");
    this.pins = document.querySelector("#map-pins");
    this.context = this.canvas.getContext("2d");
    this.zoomIn = document.querySelector("#zoom-in");
    this.zoomOut = document.querySelector("#zoom-out");
    this.rotation = document.querySelector("#map-rotation");
    this.compassNeedle = this.stage.querySelector(".map-north i");
    this.credit = document.querySelector("#map-credit");
    this.modeButtons = [...document.querySelectorAll("#map-mode button")];
    this.onSelect = onSelect;
    this.icon = icon;
    this.markers = new Map();
    this.roadPaths = new Map();
    this.mode = "relief";
    this.heading = defaultMapHeading;
    this.zoom = 1;
    this.width = 0;
    this.height = 0;

    this.zoomIn.addEventListener("click", () => this.adjustZoom(1.35));
    this.zoomOut.addEventListener("click", () => this.adjustZoom(1 / 1.35));
    this.modeButtons.forEach(button => button.addEventListener("click", () => this.setMode(button.dataset.mode)));
    document.querySelector("#rotate-left").addEventListener("click", () => this.rotate(-1));
    document.querySelector("#rotate-right").addEventListener("click", () => this.rotate(1));
    document.querySelector("#map-reset").addEventListener("click", () => this.reset());
    this.canvas.addEventListener("pointerdown", event => this.startDrag(event));
    this.canvas.addEventListener("pointermove", event => this.dragMap(event));
    this.canvas.addEventListener("pointerup", event => this.endDrag(event));
    this.canvas.addEventListener("pointercancel", () => { this.drag = null; });
    this.stage.addEventListener("keydown", event => this.useKeyboard(event));
    new ResizeObserver(() => this.resize()).observe(this.stage);
  }

  setArea(panchayat, village) {
    const scene = mapScenes[panchayat.map];
    if (scene !== this.scene) {
      this.scene = scene;
      this.terrain = new AerialTerrain(panchayat.map, () => this.render());
    }
    this.villages = villages.filter(item => panchayat.villages.includes(item.id));
    this.village = village;
    this.reset();
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.stage.dataset.mode = mode;
    this.rotation.hidden = mode === "flat";
    this.modeButtons.forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
    });
    this.render();
  }

  setAssets(visibleAssets) {
    this.visibleAssets = visibleAssets;
    for (const [id, marker] of this.markers) {
      if (!visibleAssets.some(asset => asset.id === id)) {
        marker.remove();
        this.markers.delete(id);
      }
    }
    for (const asset of visibleAssets) {
      if (this.markers.has(asset.id)) continue;
      const category = categories[asset.category];
      const marker = document.createElement("button");
      marker.type = "button";
      marker.className = "map-pin";
      marker.dataset.asset = asset.id;
      marker.style.setProperty("--category-color", category.color);
      marker.setAttribute("aria-label", asset.name + ", " + category.singular);
      marker.title = asset.name;
      marker.innerHTML = this.icon(category.icon);
      marker.addEventListener("click", () => this.onSelect(asset.id, marker));
      this.pins.append(marker);
      this.markers.set(asset.id, marker);
    }
    this.render();
  }

  select(asset) {
    this.selected = asset;
    if (asset && this.width && this.height) {
      const [x, y] = this.camera().project(asset.position);
      if (x < 23 || x > this.width - 23 || y < 23 || y > this.height - 23) {
        [this.centerX, this.centerY] = asset.position;
      }
    }
    this.render();
  }

  locate(asset) {
    [this.centerX, this.centerY] = asset.position;
    this.zoom = Math.max(1.6, this.zoom);
    if (!this.width || !this.height) this.resize();
    this.select(asset);
  }

  reset() {
    [this.centerX, this.centerY] = this.village?.center ?? [480, 284];
    this.zoom = 1;
    this.heading = defaultMapHeading;
    this.render();
  }

  resize() {
    this.width = this.stage.clientWidth;
    this.height = this.stage.clientHeight;
    if (!this.width || !this.height) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * density);
    this.canvas.height = Math.round(this.height * density);
    this.context.setTransform(density, 0, 0, density, 0, 0);
    this.render();
  }

  camera() {
    const tilted = this.mode === "relief";
    const sin = tilted ? Math.sin(this.heading) : 0;
    const cos = tilted ? Math.cos(this.heading) : 1;
    const foreshortening = tilted ? .78 : 1;
    const elevationScale = tilted ? Math.sqrt(1 - foreshortening ** 2) : 0;
    const [frameWidth, frameHeight] = this.village ? [540, 495] : [947, 545];
    const width = frameWidth * Math.abs(cos) + frameHeight * Math.abs(sin);
    const height = (frameHeight * Math.abs(cos) + frameWidth * Math.abs(sin)) * foreshortening + (tilted ? 40 : 0);
    const scale = Math.min(this.width / width, this.height / height) * this.zoom;
    const elevationAtCenter = tilted ? this.terrain.height(this.centerX, this.centerY) : 0;
    const project = ([x, y, z]) => {
      const dx = x - this.centerX;
      const dy = y - this.centerY;
      const elevation = tilted ? (z ?? this.terrain.height(x, y)) - elevationAtCenter : 0;
      return [
        this.width / 2 + (dx * cos - dy * sin) * scale,
        this.height / 2 + ((dx * sin + dy * cos) * foreshortening - elevation * elevationScale) * scale,
      ];
    };
    return { project, scale, sin, cos, foreshortening };
  }

  pan(dx, dy) {
    const { scale, sin, cos, foreshortening } = this.camera();
    const screenX = dx / scale;
    const screenY = dy / (scale * foreshortening);
    this.centerX = Math.max(35, Math.min(925, this.centerX + screenX * cos + screenY * sin));
    this.centerY = Math.max(35, Math.min(545, this.centerY - screenX * sin + screenY * cos));
    this.render();
  }

  adjustZoom(factor) {
    this.zoom = Math.max(.72, Math.min(3.5, this.zoom * factor));
    this.render();
  }

  rotate(turn) {
    this.heading = (this.heading + turn * Math.PI / 6) % (2 * Math.PI);
    this.render();
  }

  startDrag(event) {
    if (event.button !== 0 || this.drag) return;
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    this.canvas.setPointerCapture(event.pointerId);
  }

  dragMap(event) {
    if (this.drag?.id !== event.pointerId) return;
    const dx = this.drag.x - event.clientX;
    const dy = this.drag.y - event.clientY;
    if (!this.drag.moved && Math.hypot(dx, dy) < 5) return;
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: true };
    this.pan(dx, dy);
  }

  endDrag(event) {
    if (this.drag?.id !== event.pointerId) return;
    const moved = this.drag.moved;
    this.drag = null;
    if (moved) return;
    const rect = this.canvas.getBoundingClientRect();
    const mouse = [event.clientX - rect.left, event.clientY - rect.top];
    for (const [id, path] of this.roadPaths) {
      if (path.some((point, index) => index && segmentDistance(mouse, path[index - 1], point) <= 7)) {
        this.onSelect(id, this.stage);
        break;
      }
    }
  }

  useKeyboard(event) {
    if (event.target !== this.stage) return;
    const directions = { ArrowLeft: [-48, 0], ArrowRight: [48, 0], ArrowUp: [0, -48], ArrowDown: [0, 48] };
    if (directions[event.key]) this.pan(...directions[event.key]);
    else if (event.key === "+" || event.key === "=") this.adjustZoom(1.35);
    else if (event.key === "-") this.adjustZoom(1 / 1.35);
    else if (event.key === "0") this.reset();
    else if (this.mode === "relief" && event.key.toLowerCase() === "q") this.rotate(-1);
    else if (this.mode === "relief" && event.key.toLowerCase() === "e") this.rotate(1);
    else return;
    event.preventDefault();
  }

  render() {
    if (!this.scene || !this.width || !this.height) return;
    const ctx = this.context;
    const camera = this.camera();
    const { project, sin, cos, foreshortening } = camera;
    const tilted = this.mode === "relief";
    this.roadPaths = new Map();
    for (const asset of this.visibleAssets ?? []) {
      if (!asset.line) continue;
      this.roadPaths.set(asset.id, tilted ? projectTerrainLine(asset.line, project) : asset.line.map(project));
    }
    ctx.fillStyle = "#344631";
    ctx.fillRect(0, 0, this.width, this.height);
    this.terrain.draw(ctx, camera, this.width, this.height, tilted);
    this.drawOverlays(project);
    const credit = {
      loading: "Loading aerial imagery · Sample locations",
      ready: "AI-generated aerial imagery · Sample locations",
      unavailable: "Aerial imagery unavailable · Sample locations",
    }[this.terrain.status];
    if (this.credit.textContent !== credit) this.credit.textContent = credit;
    this.compassNeedle.style.transform = "rotate(" + Math.atan2(sin, cos * foreshortening) + "rad)";

    const visiblePins = [];
    for (const asset of this.visibleAssets ?? []) {
      const marker = this.markers.get(asset.id);
      const [x, anchorY] = project(asset.position);
      const y = anchorY - (this.width < 480 ? 15 : 19);
      marker.style.left = x + "px";
      marker.style.top = y + "px";
      marker.hidden = x < 13 || y < 13 || x > this.width - 13 || y > this.height - 13;
      marker.setAttribute("aria-pressed", String(asset.id === this.selected?.id));
      const pinRadius = this.width < 480 ? 13 : 16;
      if (!marker.hidden) visiblePins.push([x, y, pinRadius, pinRadius]);
    }
    this.drawLabels(project, visiblePins);
    this.zoomOut.disabled = this.zoom <= .72;
    this.zoomIn.disabled = this.zoom >= 3.5;
  }

  drawOverlays(project) {
    const ctx = this.context;
    for (const village of this.villages) {
      const active = !this.village || village.id === this.village.id;
      const points = projectTerrainLine(village.boundary, project, true);
      paintPath(ctx, points, {
        closed: true, fill: active ? "#ffeec40a" : "#15291d32",
        stroke: active ? "#142b20ac" : "#142b2055", width: 3.2,
      });
      paintPath(ctx, points, {
        closed: true, stroke: active ? "#f5f7dd" : "#cdd4c0", width: active ? 1.55 : 1.05, dash: [5, 4],
      });
    }
    if (this.terrain.status !== "ready") {
      for (const lane of this.scene.lanes) {
        paintPath(ctx, projectTerrainLine(lane, project), { stroke: "#8b9979", width: 1.4 });
      }
      for (const waterway of [this.scene.inlet, this.scene.stream]) {
        paintPath(ctx, projectTerrainLine(waterway, project), { stroke: "#91b2a7", width: 1.4 });
      }
      paintPath(ctx, projectTerrainLine(this.scene.water, project, true), {
        closed: true, fill: "#4b7879", stroke: "#91b2a7", width: 1.25,
      });
    }
    const selectedRoad = this.selected?.id;
    for (const [id, points] of this.roadPaths) {
      if (id === selectedRoad) continue;
      paintPath(ctx, points, { stroke: "#382d20bb", width: 3.5 });
      paintPath(ctx, points, { stroke: "#e8bd81", width: 1.9 });
    }
    if (this.roadPaths.has(selectedRoad)) {
      const points = this.roadPaths.get(selectedRoad);
      paintPath(ctx, points, { stroke: "#382b1b", width: 6 });
      paintPath(ctx, points, { stroke: "#ffe2ad", width: 3.5 });
    }
  }

  drawLabels(project, visiblePins) {
    const ctx = this.context;
    const occupied = visiblePins.slice();
    const labelOffsets = [
      [0, 0], [0, -23], [0, 23], [0, -39], [0, 39], [-26, 0], [26, 0],
      [-35, -29], [35, -29], [-35, 29], [35, 29], [-48, 0], [48, 0], [0, -57], [0, 57],
    ];
    const labelSpot = (point, halfWidth, halfHeight) => {
      const [x, y] = project(point);
      for (const [dx, dy] of labelOffsets) {
        const nextX = x + dx;
        const nextY = y + dy;
        if (nextX - halfWidth < 5 || nextX + halfWidth > this.width - 5 ||
            nextY - halfHeight < 5 || nextY + halfHeight > this.height - 5) continue;
        if (occupied.some(([ox, oy, w, h]) => (
          Math.abs(nextX - ox) < halfWidth + w && Math.abs(nextY - oy) < halfHeight + h
        ))) continue;
        occupied.push([nextX, nextY, halfWidth, halfHeight]);
        return [nextX, nextY];
      }
      return null;
    };
    for (const village of this.villages) {
      const active = !this.village || village.id === this.village.id;
      ctx.font = "750 " + (this.width < 480 ? 11 : 13) + "px system-ui, sans-serif";
      const labelWidth = ctx.measureText(village.name).width + 14;
      const position = labelSpot(village.label, labelWidth / 2, 10);
      if (!position) continue;
      const [x, y] = position;
      ctx.fillStyle = active ? "#fffdf2" : "#e5ebdb";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#182c22";
      ctx.strokeText(village.name, x, y);
      ctx.fillText(village.name, x, y);
    }
    if (this.width < 440) return;
    const [waterX, waterY, label] = this.scene.waterLabel;
    ctx.font = "italic 600 11px system-ui, sans-serif";
    const position = labelSpot([waterX, waterY], ctx.measureText(label).width / 2 + 2, 7);
    if (!position) return;
    ctx.fillStyle = "#e3f3ee";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.strokeStyle = "#1b3836";
    ctx.lineWidth = 2.8;
    ctx.strokeText(label, ...position);
    ctx.fillText(label, ...position);
  }
}

function paintPath(ctx, points, { closed = false, fill, stroke, width, dash = [] }) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  if (closed) ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = stroke;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function segmentDistance([x, y], [startX, startY], [endX, endY]) {
  const dx = endX - startX;
  const dy = endY - startY;
  const ratio = Math.max(0, Math.min(1, ((x - startX) * dx + (y - startY) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - startX - ratio * dx, y - startY - ratio * dy);
}
