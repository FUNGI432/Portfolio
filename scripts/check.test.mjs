import test from "node:test";
import assert from "node:assert/strict";
import { locate, starts } from "../src/progress.js";
import { distanceField } from "../src/sdf.js";
import { parting } from "../src/part.js";
import { capAndStem } from "../src/shapes.js";

test("scroll maps to scenes without gaps", () => {
  const h = [0.5, 1, 0.25];
  assert.deepEqual(starts(h), [0, 1.5, 3.5]);
  assert.deepEqual(locate(0, h), { k: 0, f: 0, local: 0 });
  assert.equal(locate(1, h).f, 0.5);
  assert.deepEqual(locate(1.5, h), { k: 1, f: 0, local: 0 });
  assert.deepEqual(locate(99, h), { k: 2, f: 0, local: 1 });
  assert.equal(locate(-1, h).k, 0);
});

test("distance field is negative inside, positive outside, and measured in pixels", () => {
  const w = 21, cov = new Float32Array(w * w);
  for (let y = 5; y < 16; y++) for (let x = 5; x < 16; x++) cov[y * w + x] = 1;
  const d = distanceField(cov, w, w);
  assert.ok(Math.abs(d[10 * w + 10] + 6) < 0.6);
  assert.ok(Math.abs(d[10 * w + 1] - 4) < 0.6);
});

test("rows clear the mushroom, stay close to its stem, and never snap", () => {
  for (const [r, row] of [[186, 74], [58, 28], [115, 55]]) { // desktop, phone, tablet
    const gap = parting(capAndStem, { r, row, pad: row * 0.36, rest: 10 });
    for (let y = -1; y <= 1; y += 0.01) for (const d of [-0.3, 0, 0.3]) assert.ok(gap(y + (d * row) / r) >= capAndStem(y) * r, `touches the ink at ${y}`);
    assert.ok(gap(-0.75) < 0.6 * r + row * 0.36, "too far from the stem");
    assert.ok(Math.abs(gap(1.9) - 10) < 0.5 && Math.abs(gap(-1.9) - 10) < 0.5);
    for (let y = -1.9; y < 1.9; y += 1 / r) assert.ok(Math.abs(gap(y + 1 / r) - gap(y)) < 3, "moves more than 3px per px scrolled");
  }
});
