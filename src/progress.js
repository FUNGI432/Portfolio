// Scroll position (in screens) -> where we are. Every scene holds for `holds[i]` screens, then takes 1 screen to melt into the next.
export function starts(holds) {
  let t = 0;
  return holds.map((h) => { const s = t; t += h + 1; return s; });
}

// returns { k, f, local }: scene k, f = 0 while it holds, 0..1 while it melts into k + 1, local = 0..1 through the hold
export function locate(t, holds) {
  const s = starts(holds), last = holds.length - 1;
  let k = 0;
  while (k < last && t >= s[k + 1]) k++;
  const into = Math.max(0, t - s[k]);
  return { k, f: k === last ? 0 : Math.min(1, Math.max(0, into - holds[k])), local: holds[k] ? Math.min(1, into / holds[k]) : 1 };
}
