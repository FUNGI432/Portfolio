// Usage: node sample-car.mjs jesko.glb car.bin (needs @gltf-transform/core, @gltf-transform/extensions, meshoptimizer)
// Writes Int16 x,y,z,w per point. The points fill the car's side silhouette evenly, windows and wheel gaps left out,
// each at a depth where the model really has a surface, so it still turns in 3D. Length runs along x, half-length = 1.
import { NodeIO } from "@gltf-transform/core"; import { ALL_EXTENSIONS } from "@gltf-transform/extensions"; import { MeshoptDecoder } from "meshoptimizer"; import fs from "fs";
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(process.argv[2]), N = 9000;
const G = 50, Z0 = -8, Y0 = 1, W = 20 * G, H = 5.4 * G | 0;               // grid: 50 cells per model unit
const at = (m, p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
const depth = Array.from({ length: W * H }, () => []), glass = new Uint8Array(W * H);
function raster(v, hit) {
  const p = v.map((q) => [(q[2] - Z0) * G, (q[1] - Y0) * G]), [a, b, c] = p, area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-6) return;
  const lo = (i) => Math.floor(Math.min(a[i], b[i], c[i])), hi = (i) => Math.ceil(Math.max(a[i], b[i], c[i]));
  for (let y = Math.max(0, lo(1)); y <= Math.min(H - 1, hi(1)); y++) for (let x = Math.max(0, lo(0)); x <= Math.min(W - 1, hi(0)); x++) {
    const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area, w = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area, t = 1 - u - w;
    if (u >= -0.01 && w >= -0.01 && t >= -0.01) hit(y * W + x, u * v[0][0] + w * v[1][0] + t * v[2][0]);
  }
}
for (const n of doc.getRoot().listNodes()) {
  const me = n.getMesh(); if (!me) continue; const m = n.getWorldMatrix();
  for (const p of me.listPrimitives()) {
    const k = p.getMaterial().getName(), pos = p.getAttribute("POSITION"), ix = p.getIndices(), isGlass = k.startsWith("Rightdoorglass");
    if (!isGlass && /Interior|Dash|Black1|Meshpart/.test(k)) continue;
    for (let i = 0; i < ix.getCount(); i += 3) {
      const v = [0, 1, 2].map((j) => at(m, pos.getElement(ix.getScalar(i + j), [])));
      raster(v, (c, x) => { if (isGlass) glass[c] = 1; depth[c].push(x); });
    }
  }
}
const WHEELS = [7.05, -3.45], WY = 2.8, ok = [];
for (let c = 0; c < W * H; c++) {
  if (!depth[c].length) continue;
  const z = (c % W) / G + Z0, y = ((c / W) | 0) / G + Y0;
  if (glass[c] && y > 4.35 && z > -1.6 && z < 5.6) continue;
  if (WHEELS.some((w) => {
    const dz = z - w, dy = y - WY, r = Math.hypot(dz, dy), a = ((Math.atan2(dy, dz) / 6.2832) * 5 + 5) % 1;
    return (r > 1.42 && r < 1.82 && dy > -0.9) || (r > 0.42 && r < 1.0 && a > 0.2 && a < 0.8);
  })) continue;
  ok.push(c);
}
const out = new Int16Array(N * 4);
for (let i = 0; i < N; i++) {
  const c = ok[(Math.random() * ok.length) | 0], d = depth[c], z = (c % W + Math.random()) / G + Z0, y = ((c / W | 0) + Math.random()) / G + Y0;
  out.set([((1.6 - z) / 9.2) * 2e4, ((y - 3.6) / 9.2) * 2e4, ((d[(Math.random() * d.length) | 0] + 4.375) / 9.2) * 2e4, 1e4], i * 4);
}
fs.writeFileSync(process.argv[3], Buffer.from(out.buffer));
let s = ""; const set = new Set(ok); for (let y = H - 1; y >= 0; y -= 13) { for (let x = 0; x < W; x += 9) s += set.has(y * W + x) ? "#" : "."; s += "\n"; } console.log(s);
