// Every object on the site is a cloud of points: x, y, z, weight. A negative weight carves a hole in the ink.
// Each builder returns { d, w, h, r }: the points, the half extents it should be fitted by, and the splat radius (shape units).

const TAU = Math.PI * 2;
const R = Math.random;
// a point in a round body of radius q, spread so that its outline is as dense as its middle
const round = (q) => { const a = R() * TAU, s = Math.sqrt(1 - R() ** 2) * q; return [Math.cos(a) * s, Math.sin(a) * s]; };
const ball = () => { // uniform point in the unit sphere
  for (;;) { const p = [R() * 2 - 1, R() * 2 - 1, R() * 2 - 1]; if (p[0] ** 2 + p[1] ** 2 + p[2] ** 2 <= 1) return p; }
};
function cloud(n, fn, w, h, r) {
  const d = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const p = fn(i / n, i); d[i * 4] = p[0]; d[i * 4 + 1] = p[1]; d[i * 4 + 2] = p[2]; d[i * 4 + 3] = p[3] ?? 1; }
  return { d, w, h, r };
}

// The Fungi mark, straight from the brand repo (fungi-brand/fungi_color.html)
export const LOGO_THIN = ["M187.5 433V676M168 451.5H270M187.5 553H255", "M831 510V490A38.5 38 0 0 0 754 490V620A38.5 38 0 0 0 831 620V560H795M892.5 433V676"];
export const LOGO_BOLD = "M316 307V470A95.5 125 0 0 0 507 470M507 307V780M507 640V620A88 100 0 0 1 683 620V780";

const mark = (thin) => function logo(n) {
  const c = document.createElement("canvas"); c.width = c.height = 1080;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.transform(1, 0, Math.tan((-16 * Math.PI) / 180), 1, 540 * Math.tan((16 * Math.PI) / 180), 0); // skewX(-16) about the centre
  x.lineJoin = "round";
  if (thin) x.lineWidth = 39, LOGO_THIN.forEach((p) => x.stroke(new Path2D(p)));
  x.lineWidth = 54; x.stroke(new Path2D(LOGO_BOLD));
  const a = x.getImageData(0, 0, 1080, 1080).data, on = [];
  for (let i = 3; i < a.length; i += 4) if (a[i] > 128) on.push(i >> 2);
  return cloud(n, () => {
    const i = on[(R() * on.length) | 0];
    return [((i % 1080) - 540) / 420, (543 - ((i / 1080) | 0)) / 420, (R() - 0.5) * 0.12];
  }, 1, 0.58, 0.046);
};

// Revorra's public mark: the white lettering of the logo file becomes the ink
async function revorra(n) {
  const img = new Image(); img.src = "/revorra-mark.svg"; await img.decode();
  const c = document.createElement("canvas"); c.width = c.height = 1000;
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, 1000, 1000);
  const a = x.getImageData(0, 0, 1000, 1000).data, on = [];
  for (let i = 0; i < a.length; i += 4) if (a[i + 2] > 128 && a[i + 3] > 128) on.push(i >> 2); // white has blue in it, the orange tile hardly any
  return cloud(n, () => {
    const i = on[(R() * on.length) | 0];
    return [((i % 1000) - 490) / 355, (500 - ((i / 1000) | 0)) / 355, (R() - 0.5) * 0.1];
  }, 1, 0.9, 0.04);
}

// Perigee's mark, the same path as its site uses
const PERIGEE = "M398 277.5A12.5 12.5 0 0 1 416.8 266.7L529.5 331.5V168A12.5 12.5 0 0 1 548.3 157.2L793.3 298.4A17 17 0 0 1 801.8 313.1V505.5A17 17 0 0 1 793.3 520.2L614.8 622.5V590A132.5 132.5 0 0 1 747.3 457.3V427.8A132.5 132.5 0 0 1 614.8 295H585.3A132.5 132.5 0 0 1 452.8 427.8V457.3A132.5 132.5 0 0 1 585.3 590V736A7.5 7.5 0 0 1 574 742.5L406.5 645.8A17 17 0 0 1 398 631.1Z";
function perigee(n) {
  const x = document.createElement("canvas").getContext("2d"), p = new Path2D(PERIGEE); let j = 0;
  return cloud(n, () => { for (;;) { j++; const a = 398 + ((j * 0.7548777) % 1) * 404, b = 155 + ((j * 0.5698403) % 1) * 589; // evenly spread, so the straight edges stay straight
    if (x.isPointInPath(p, a, b)) return [(a - 600) / 294.5, (449.5 - b) / 294.5, (R() - 0.5) * 0.14]; } }, 0.69, 1, 0.04);
}

// Perigee's flight path: a planet, two turns winding in to it, and the craft at the end of them
function approach(n) {
  return cloud(n, (u) => {
    if (u < 0.55) for (;;) { const y = R() * 2 - 1, q = Math.sqrt(1 - y * y); if (R() < q) { const [x, z] = round(q); return [x * 0.42, y * 0.42, z * 0.42, 2.4]; } }
    const line = u < 0.96, t = line ? Math.sqrt(R()) : 0, a = t * TAU * 2, r = 0.66 + t * 0.42, q = ball(), s = line ? 0.012 : 0.07;
    return [Math.cos(a) * r + q[0] * s, q[1] * s, Math.sin(a) * r + q[2] * s, line ? 1.9 : 2.4];
  }, 1.1, 0.68, 0.042);
}

// TitanTech's own hero: a banded planet with an orbit and small moons
function planet(n) {
  return cloud(n, (u) => {
    if (u < 0.74) {
      for (;;) {
        const y = R() * 1.36 - 0.68, q = Math.sqrt(0.4624 - y * y);
        if (R() > q / 0.68 || (y < 0 && (-y / 0.23) % 1 < 0.46)) continue;
        const [x, z] = round(q); return [x, y, z];
      }
    }
    if (u < 0.95) { const a = R() * TAU, r = 1.06 + (R() - 0.5) * 0.04; return [Math.cos(a) * r, (R() - 0.5) * 0.03, Math.sin(a) * r]; }
    const k = (R() * 3) | 0, a = [0.5, 2.5, 4.4][k], r = 1.06, p = ball();
    return [Math.cos(a) * r + p[0] * 0.075, p[1] * 0.075, Math.sin(a) * r + p[2] * 0.075];
  }, 1.1, 0.68, 0.05);
}

// Senera's mark: a sphere drawn with a few great circles
function rings(n) {
  const T = [[0, 0], [0, Math.PI / 2], [1.1, 0.5], [-1.1, 0.5], [1.45, -0.3]];
  return cloud(n, (u, i) => {
    const [tx, ty] = T[i % T.length], a = R() * TAU, r = 1 + (R() - 0.5) * 0.09;
    let x = Math.cos(a) * r, y = Math.sin(a) * r, z = (R() - 0.5) * 0.09;
    [y, z] = [y * Math.cos(tx) - z * Math.sin(tx), y * Math.sin(tx) + z * Math.cos(tx)];
    [x, z] = [x * Math.cos(ty) + z * Math.sin(ty), -x * Math.sin(ty) + z * Math.cos(ty)];
    return [x, y, z];
  }, 1.05, 1.05, 0.062);
}

// solid of revolution from a radius profile r(y), y in -1..1
const lathe = (n, prof, w, r, extra) => cloud(n, (u, i) => {
  const e = extra?.(u, i); if (e) return e;
  for (;;) { const y = R() * 2 - 1, q = prof(y); if (R() < q / w) { const [x, z] = round(q); return [x, y, z]; } }
}, w, 1, r);

const bulb = (n) => lathe(n, (y) => {
  if (y > -0.35) { const t = (y - 0.36) / 0.64; const s = 0.64 * Math.sqrt(Math.max(0, 1 - t * t)); return y < 0.1 ? Math.max(s, 0.3) : s; }
  if (y > -0.42) return 0.3;
  if (y > -0.88) return ((y + 0.9) / 0.155) % 1 < 0.28 ? 0 : 0.27; // screw thread
  return 0.13;
}, 0.66, 0.05, (u) => {
  if (u > 0.05) return null; // the filament, carved out
  const t = R() * 2 - 1;
  return [t * 0.3, 0.2 + Math.abs(((t * 1.5 + 9) % 1) - 0.5) * 0.62, (R() - 0.5) * 0.05, -1.7];
});

export const capAndStem = (y) => {
  if (y > 0.02) return 0.98 * Math.sqrt(Math.max(0, 1 - ((y - 0.02) / 0.98) ** 2.2));
  if (y > -0.09) return 0.88;
  return 0.25 + 0.1 * Math.max(0, -y - 0.45) ** 1.2 * 2;
};
const mushroom = (n) => lathe(n, capAndStem, 0.98, 0.055, (u) => {
  if (u > 0.13) return null; // cap spots
  const s = [[-0.45, 0.35, 0.13], [0.08, 0.62, 0.17], [0.52, 0.3, 0.11], [-0.08, 0.2, 0.08], [0.32, 0.72, 0.06]][(R() * 5) | 0];
  const a = R() * TAU, q = Math.sqrt(R()) * s[2];
  return [s[0] + Math.cos(a) * q, s[1] + Math.sin(a) * q, (R() - 0.5) * 0.1, -1.8];
});

// a small neural network, whole and rounded. Links are the weights: rounded, they climb in steps. Dots are the activations: rounded, they turn square.
// The same point sits in the same link or dot in all four, so one melts straight into the next.
const DOTS = [[-0.84, 0.3], [-0.84, -0.3], [0, 0.46], [0, 0], [0, -0.46], [0.84, 0.3], [0.84, -0.3]];
const LINKS = DOTS.flatMap((a, i) => DOTS.flatMap((b, j) => (b[0] > a[0] && b[0] - a[0] < 1 ? [[i, j]] : [])));
const ALONG = LINKS.flatMap(([i, j], k) => Array(Math.round((Math.abs(DOTS[j][0] - DOTS[i][0]) + Math.abs(DOTS[j][1] - DOTS[i][1])) * 50)).fill(k)); // a longer link gets more ink
const net = (weights, activations) => (n) => {
  const at = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  return cloud(n, (u, i) => {
    const p = at(i, 1), q = at(i, 2) - 0.5, z = (at(i, 3) - 0.5) * 0.12;
    if (at(i, 5) < 0.6) {
      const [c, d] = LINKS[ALONG[Math.floor(at(i, 6) * ALONG.length)]].map((k) => DOTS[k]), dx = d[0] - c[0], dy = d[1] - c[1], steps = Math.max(1, Math.round(Math.abs(dy) / 0.24));
      const stair = Math.floor(p * steps), t = p * steps - stair, riser = at(i, 4) < Math.abs(dy) / (Math.abs(dy) + dx); // each step: a flat part, and an upright in its middle
      if (!weights) return [c[0] + dx * p, c[1] + dy * p + q * 0.036, z];
      return riser ? [c[0] + (dx * (stair + 0.5)) / steps + q * 0.036, c[1] + (dy * (stair + t)) / steps, z] : [c[0] + dx * p, c[1] + (dy * (stair + (t > 0.5 ? 1 : 0))) / steps + q * 0.036, z];
    }
    const [x, y] = DOTS[Math.floor(at(i, 6) * DOTS.length)], a = p * TAU, r = Math.sqrt(at(i, 2)) * 0.15, square = activations ? 0.95 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) : 1;
    return [x + Math.cos(a) * r * square, y + Math.sin(a) * r * square, z, 2.4]; // fewer points, so each counts for more
  }, 1, 0.64, 0.036);
};

const star = (n) => cloud(n, () => {
  for (;;) {
    const x = R() * 2 - 1, y = R() * 2 - 1, r = Math.hypot(x, y), a = Math.atan2(x, y);
    const t = Math.abs((((a / TAU) * 5 + 10) % 1) - 0.5) * 2; // 1 at a tip, 0 in a notch
    const inner = 0.45, k = (1 - t) * (Math.PI / 5);
    const edge = (inner * Math.sin(Math.PI / 5)) / (inner * Math.sin(Math.PI / 5 - k) + Math.sin(k));
    if (r < edge) return [x, y, (R() - 0.5) * 0.34 * (1 - r / edge * 0.7)];
  }
}, 1, 1, 0.062);

const drop = (n) => cloud(n, () => { for (;;) { const y = R() * 2 - 1, q = Math.sqrt(1 - y * y); if (R() < q) { const [x, z] = round(q); return [x, y, z]; } } }, 1, 1, 0.075);

// the old footer's cookie, bite included
const cookie = (n) => {
  const chips = [[-0.42, 0.38, 0.13], [0.12, 0.1, 0.12], [-0.5, -0.25, 0.1], [-0.05, -0.52, 0.14], [0.45, -0.42, 0.1], [-0.02, 0.62, 0.09], [-0.22, 0.02, 0.07]];
  return cloud(n, (u) => {
    if (u < 0.16) { const c = chips[(R() * chips.length) | 0], a = R() * TAU, q = Math.sqrt(R()) * c[2]; return [c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q, (R() - 0.5) * 0.1, -1.7]; }
    for (;;) {
      const a = R() * TAU, r = Math.sqrt(R()), x = Math.cos(a) * r, y = Math.sin(a) * r;
      if ([[0.86, 0.62, 0.36], [0.52, 0.9, 0.28], [1.0, 0.18, 0.26]].every((b) => Math.hypot(x - b[0], y - b[1]) > b[2])) return [x, y, (R() - 0.5) * 0.22];
    }
  }, 1, 1, 0.06);
};

async function car(n) {
  const q = new Int16Array(await (await fetch("/car.bin")).arrayBuffer()), m = q.length / 4;
  return cloud(n, (u, i) => {
    const j = (n >= m ? i % m : Math.floor((i * m) / n)) * 4;
    return [q[j] / 2e4, q[j + 1] / 2e4, q[j + 2] / 4e4, q[j + 3] > 0 ? 1 : -1];
  }, 1.02, 0.36, 0.03);
}

// weight every point so the ink of any shape is equally dense: 1 = a typical point inside it
function normalise(s) {
  const { d, r } = s, n = d.length / 4, dens = [];
  for (let k = 0; k < 240; k++) {
    const i = ((R() * n) | 0) * 4; if (d[i + 3] < 0) continue;
    let f = 0;
    for (let j = 0; j < d.length; j += 4) {
      if (d[j + 3] < 0) continue;
      const q = 1 - ((d[j] - d[i]) ** 2 + (d[j + 1] - d[i + 1]) ** 2) / (r * r);
      if (q > 0) f += q * q;
    }
    dens.push(f);
  }
  const med = dens.sort((a, b) => a - b)[dens.length >> 1];
  for (let j = 3; j < d.length; j += 4) d[j] /= med;
  return s;
}

const BUILD = { logo: mark(true), revorra, planet, car, perigee, approach, rings, bulb, net0: net(0, 0), net1: net(1, 0), net2: net(0, 1), net3: net(1, 1), star, drop, mushroom, cookie };

export const SHAPES = Object.keys(BUILD).length;
// The loader: the UM of the mark, and the bubbles it is made of. Per point: its bubble's centre, and its place inside that bubble.
export function mould(n, count = 24) {
  const um = normalise(mark(false)(n)), { d } = um, c = Array.from({ length: count }, (_, k) => { const i = Math.floor(((k + 0.5) * n) / count) * 4; return [d[i], d[i + 1]]; }), of = new Uint8Array(n);
  for (let pass = 0; pass < 8; pass++) { // spread the centres evenly along the strokes
    const sum = c.map(() => [0, 0, 0]);
    for (let i = 0; i < n; i++) {
      let best = 9; c.forEach((q, k) => { const e = (q[0] - d[i * 4]) ** 2 + (q[1] - d[i * 4 + 1]) ** 2; if (e < best) { best = e; of[i] = k; } });
      const t = sum[of[i]]; t[0] += d[i * 4]; t[1] += d[i * 4 + 1]; t[2]++;
    }
    sum.forEach((t, k) => { if (t[2]) c[k] = [t[0] / t[2], t[1] / t[2]]; });
  }
  const beads = cloud(n, (_, i) => { const a = R() * TAU, q = Math.sqrt(R()) * 0.085; return [...c[of[i]], Math.cos(a) * q, Math.sin(a) * q]; }, 1, 1, um.r);
  return { um, beads };
}

export async function buildShapes(out, n, step) {
  for (const k in BUILD) { out[k] = normalise(await BUILD[k](n)); step(); await new Promise((r) => setTimeout(r)); } // breathe, so the loader keeps moving
}
