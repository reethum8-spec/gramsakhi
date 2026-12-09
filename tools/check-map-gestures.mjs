import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const code = readFileSync(new URL("../frontend/map-gestures.js", import.meta.url), "utf8");
const bind = vm.runInNewContext(code + "\nbindMapGestures");
const listeners = new Map();
const captured = new Set();
const map = {
  addEventListener: (type, callback) => listeners.set(type, callback),
  hasPointerCapture: id => captured.has(id),
  setPointerCapture: id => captured.add(id),
  closest: () => null,
};
let zoom = 14;
let midpoint;
let pan;
bind(map, {
  readZoom: () => zoom,
  pinch(previous, current, value) { zoom = value; midpoint = current.x; },
  pan(dx, dy) { pan = [dx, dy]; },
  closePopup() {},
});
const input = (type, id, x, y = 50) => listeners.get(type)({
  button: 0, pointerId: id, clientX: x, clientY: y, target: map,
});
input("pointerdown", 1, 100);
input("pointerdown", 2, 200);
input("pointermove", 2, 300);
assert.equal(zoom, 15);
assert.equal(midpoint, 200);
input("pointermove", 2, 150);
assert.equal(zoom, 13);
assert.equal(midpoint, 125);
input("pointerup", 2, 150);
input("pointermove", 1, 110);
assert.deepEqual(pan, [10, 0]);
input("pointercancel", 1, 110);
input("pointermove", 1, 200);
assert.deepEqual(pan, [10, 0]);
console.log("Passed pinch-in, pinch-out, midpoint, one-finger continuation and cancellation.");
