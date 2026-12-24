// Turns lines of text into a signed distance field, so the shader can bleed, melt and fuse letters like ink.

const INF = 1e20;

// exact 1D squared distance transform (Felzenszwalb & Huttenlocher), run over columns, then rows
function edt1d(grid, offset, stride, n, f, v, z) {
  for (let q = 0; q < n; q++) f[q] = grid[offset + q * stride];
  v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1, k = 0; q < n; q++) {
    let s;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    grid[offset + q * stride] = f[r] + (q - r) * (q - r);
  }
}

function edt(grid, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), v = new Uint16Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) edt1d(grid, x, w, h, f, v, z);
  for (let y = 0; y < h; y++) edt1d(grid, y * w, 1, w, f, v, z);
}

// coverage: 0..1 per pixel. Returns distances in pixels, negative inside.
export function distanceField(coverage, w, h) {
  const out = new Float64Array(w * h), inn = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = coverage[i], d = 0.5 - a;
    out[i] = a >= 1 ? 0 : a <= 0 ? INF : Math.max(0, d) ** 2;
    inn[i] = a >= 1 ? INF : a <= 0 ? 0 : Math.max(0, -d) ** 2;
  }
  edt(out, w, h); edt(inn, w, h);
  return Float32Array.from(out, (o, i) => Math.sqrt(o) - Math.sqrt(inn[i]));
}

export const PAD = 70; // css px of field around the text, room for bleeding

// lines: [{ text, x, y (baseline), font, spacing }] in css px. Returns { data, w, h, rect } with distances in css px.
export function textField(lines, maxPixels = 220000) {
  const ctx = (textField.ctx ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true }));
  let x0 = INF, y0 = INF, x1 = -INF, y1 = -INF;
  for (const l of lines) {
    ctx.font = l.font; ctx.letterSpacing = l.spacing;
    const m = ctx.measureText(l.text);
    x0 = Math.min(x0, l.x - m.actualBoundingBoxLeft); x1 = Math.max(x1, l.x + m.actualBoundingBoxRight);
    y0 = Math.min(y0, l.y - m.actualBoundingBoxAscent); y1 = Math.max(y1, l.y + m.actualBoundingBoxDescent);
  }
  x0 -= PAD; y0 -= PAD; x1 += PAD; y1 += PAD;
  const s = Math.min(1, Math.sqrt(maxPixels / ((x1 - x0) * (y1 - y0))));
  const w = Math.ceil((x1 - x0) * s), h = Math.ceil((y1 - y0) * s);
  ctx.canvas.width = w; ctx.canvas.height = h;
  ctx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
  for (const l of lines) { ctx.font = l.font; ctx.letterSpacing = l.spacing; ctx.fillText(l.text, l.x, l.y); }
  const px = ctx.getImageData(0, 0, w, h).data, cov = new Float32Array(w * h);
  for (let i = 0; i < cov.length; i++) cov[i] = px[i * 4 + 3] / 255;
  const data = distanceField(cov, w, h);
  for (let i = 0; i < data.length; i++) data[i] /= s;
  return { data, w, h, rect: [x0, y0, w / s, h / s] };
}
