import test from "node:test";
import assert from "node:assert/strict";
import { locate, starts } from "../src/progress.js";
import { distanceField } from "../src/sdf.js";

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
