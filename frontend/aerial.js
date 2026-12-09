"use strict";

// The generated photographs share this coordinate frame with the sample overlays.
const aerialFrame = { left: -240, top: -196, width: 1440, height: 960 };
const aerialFiles = ["images/honnemara-aerial.webp", "images/devavana-aerial.webp"];
const aerialHills = [
  [[138, 90, 21, 168, 151], [860, 351, 19, 166, 134], [335, 546, 14, 135, 149]],
  [[126, 165, 21, 155, 166], [756, 112, 23, 166, 152], [559, 494, 13, 153, 164]],
];

class AerialTerrain {
  constructor(index, onChange) {
    this.hills = aerialHills[index];
    this.image = new Image();
    this.status = "loading";
    this.image.addEventListener("load", () => {
      this.prepare();
      this.status = "ready";
      onChange();
    }, { once: true });
    this.image.addEventListener("error", () => {
      this.status = "unavailable";
      onChange();
    }, { once: true });
    this.image.src = aerialFiles[index];
  }

  height(x, y) {
    let altitude = 4 * Math.sin(x / 170 + y / 141);
    for (const [peakX, peakY, height, radiusX, radiusY] of this.hills) {
      const distance = ((x - peakX) / radiusX) ** 2 + ((y - peakY) / radiusY) ** 2;
      altitude += height * Math.exp(-distance);
    }
    return altitude;
  }

  prepare() {
    const source = document.createElement("canvas");
    const imageWidth = this.image.naturalWidth;
    const imageHeight = this.image.naturalHeight;
    const padX = Math.round(imageWidth * .31);
    const padY = Math.round(imageHeight * .42);
    source.width = imageWidth + padX * 2;
    source.height = imageHeight + padY * 2;

    // Extend only the outer fields to keep the projected view filled on narrow screens.
    const ctx = source.getContext("2d");
    const xOffsets = [[-1, padX], [1, padX], [-1, padX + imageWidth * 2]];
    const yOffsets = [[-1, padY], [1, padY], [-1, padY + imageHeight * 2]];
    for (const [sx, tx] of xOffsets) {
      for (const [sy, ty] of yOffsets) {
        ctx.setTransform(sx, 0, 0, sy, tx, ty);
        ctx.drawImage(this.image, 0, 0);
      }
    }
    this.source = source;
    this.worldPerPixelX = aerialFrame.width / imageWidth;
    this.worldPerPixelY = aerialFrame.height / imageHeight;
    this.left = aerialFrame.left - padX * this.worldPerPixelX;
    this.top = aerialFrame.top - padY * this.worldPerPixelY;

    const columns = 20;
    const rows = 15;
    const grid = Array.from({ length: rows + 1 }, (_, row) => (
      Array.from({ length: columns + 1 }, (_, col) => {
        const u = col * source.width / columns;
        const v = row * source.height / rows;
        const x = this.left + u * this.worldPerPixelX;
        const y = this.top + v * this.worldPerPixelY;
        return { u, v, point: [x, y, this.height(x, y)] };
      })
    ));
    this.tiles = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        this.tiles.push([grid[row][col], grid[row][col + 1], grid[row + 1][col], grid[row + 1][col + 1]]);
      }
    }
  }

  draw(ctx, { project, scale }, width, height, tilted) {
    if (!this.source) return;
    const image = this.source;
    if (!tilted) {
      const [x, y] = project([this.left, this.top]);
      ctx.drawImage(image, x, y, image.width * this.worldPerPixelX * scale, image.height * this.worldPerPixelY * scale);
      return;
    }

    for (const [nw, ne, sw, se] of this.tiles) {
      const points = [nw, ne, sw, se].map(vertex => project(vertex.point));
      if (points.every(([x]) => x < -1) || points.every(([x]) => x > width + 1) ||
          points.every(([, y]) => y < -1) || points.every(([, y]) => y > height + 1)) continue;
      const [topLeft, topRight, bottomLeft, bottomRight] = points;
      drawAerialTriangle(ctx, image, topLeft, topRight, bottomLeft, nw.u, nw.v, ne.u - nw.u, sw.v - nw.v);
      drawAerialTriangle(ctx, image, bottomRight, bottomLeft, topRight, se.u, se.v, sw.u - se.u, ne.v - se.v);
    }
  }
}

// Each triangle maps a patch of the aerial photograph onto the same height field as the overlays.
function drawAerialTriangle(ctx, image, origin, right, down, u, v, du, dv) {
  const ax = (right[0] - origin[0]) / du;
  const ay = (right[1] - origin[1]) / du;
  const bx = (down[0] - origin[0]) / dv;
  const by = (down[1] - origin[1]) / dv;
  const cx = (origin[0] + right[0] + down[0]) / 3;
  const cy = (origin[1] + right[1] + down[1]) / 3;

  ctx.save();
  ctx.beginPath();
  // Overlap the anti-aliased edges by one screen pixel to avoid visible seams.
  for (const [x, y] of [origin, right, down]) {
    const distance = Math.max(1, Math.hypot(x - cx, y - cy));
    ctx.lineTo(x + (x - cx) / distance, y + (y - cy) / distance);
  }
  ctx.closePath();
  ctx.clip();
  ctx.transform(ax, ay, bx, by, origin[0] - ax * u - bx * v, origin[1] - ay * u - by * v);
  const left = Math.max(0, Math.min(u, u + du) - 3);
  const top = Math.max(0, Math.min(v, v + dv) - 3);
  const width = Math.min(image.width, Math.max(u, u + du) + 3) - left;
  const height = Math.min(image.height, Math.max(v, v + dv) + 3) - top;
  ctx.drawImage(image, left, top, width, height, left, top, width, height);
  ctx.restore();
}

function projectTerrainLine(points, project, closed = false) {
  const result = [project(points[0])];
  const end = closed ? points.length + 1 : points.length;
  for (let i = 1; i < end; i++) {
    const [fromX, fromY] = points[i - 1];
    const [toX, toY] = points[i % points.length];
    const dx = toX - fromX;
    const dy = toY - fromY;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 20));
    for (let step = 1; step <= steps; step++) {
      result.push(project([fromX + dx * step / steps, fromY + dy * step / steps]));
    }
  }
  return result;
}
