// How far a row of words steps aside for the mushroom, following its real outline.
// half(y): the outline's half width at height y, -1..1. r: its half height in px. row: row height, pad: air beside the ink, rest: gap when it is far away.
const STEP = 0.02, END = 2, SOFT = 0.11;

export function parting(half, { r, row, pad, rest }) {
  const at = Array.from({ length: (2 * END) / STEP + 1 }, (_, i) => i * STEP - END);
  const need = at.map((y) => (Math.abs(y) <= 1 ? half(y) * r + pad : rest));
  const reach = Math.ceil(((row * 0.3) / r + SOFT * 1.5) / STEP); // a word is taller than a line, and starts to move a little early
  const clear = need.map((_, i) => Math.max(...need.slice(Math.max(0, i - reach), i + reach + 1)));
  const bell = Array.from({ length: 41 }, (_, i) => Math.exp(-((((i - 20) * STEP) / SOFT) ** 2) / 2)), sum = bell.reduce((a, b) => a + b);
  const gap = clear.map((_, i) => bell.reduce((a, b, j) => a + b * (clear[i + j - 20] ?? rest), 0) / sum); // rounded, so nothing snaps
  return (y) => { const p = Math.min(Math.max((y + END) / STEP, 0), gap.length - 1), i = Math.min(p | 0, gap.length - 2); return gap[i] + (gap[i + 1] - gap[i]) * (p - i); };
}
