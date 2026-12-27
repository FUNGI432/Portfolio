import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { createInk } from "./ink.js";
import { buildShapes, capAndStem, mould, SHAPES } from "./shapes.js";
import { parting } from "./part.js";
import { locate, starts } from "./progress.js";

gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const { clamp, interpolate: mix } = gsap.utils;
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches, SMALL = innerWidth < 760, TOUCH = matchMedia("(pointer: coarse)").matches, root = document.documentElement;

const scenes = $$("section").map((el) => ({ el, name: el.dataset.name, shape: el.dataset.shape, fig: $(".fig", el), ink: $(".ink", el), tex: null, dirty: true }));
const holds = scenes.map((s) => +s.el.dataset.hold), START = starts(holds), TOTAL = START.at(-1) + holds.at(-1);
const [QUANT, DAYS, WHEEL, RATING, INDEX, TIME, ABOUT] = [2, 6, 9, 10, 11, 12, 13];

// ---- content that is easier to write once -------------------------------------------------------------------------
scenes.forEach((s, i) => {
  const b = document.createElement("button"); b.type = "button"; b.dataset.go = i; b.setAttribute("aria-label", s.name); $("#dots").append(b);
});
const POSTERS = [["i1", "Infuturum 3.0 event poster"], ["1", "Mars rover blueprint", 1], ["n2", "nexCRAFT: want to experience fast deployments?"], ["black-panther", "Black Panther", 1], ["i5", "Infuturum 3.0 Designathon"],
  ["2", "Gekko", 1], ["n1", "nexCRAFT: we build dope sites and brands"], ["4", "Retsu Unohana", 1], ["i3", "Infuturum 3.0 Fishhunt"], ["3", "Where law ends, tyranny begins", 1], ["n4", "nexCRAFT balloon lettering"], ["6", "Slayer", 1],
  ["i2", "Infuturum 3.0 Hackauction"], ["8", "Unsuccessful", 1], ["n3", "nexCRAFT rings"], ["9", "Ink-style anime figure", 1], ["i4", "Infuturum 3.0 Breakout Rooms"], ["7", "Reaching for a star", 1], ["n5", "nexCRAFT: creativity, shift"], ["n6", "nexCRAFT: the only buttons you need to press"]];
const STEP = 18;
$("#wheel").innerHTML = POSTERS.map(([f, alt, land], i) => `<div style="transform:rotate(${i * STEP}deg) translateY(calc(var(--v) * -130))"><span class="${land ? "land" : ""}"><img src="/posters/${f}.webp" alt="${alt}" decoding="async"></span></div>`).join("");
const plates = $$("#wheel span"), rowsL = $$(".idx .l li"), rowsR = $$(".idx .r li"), marks = $$("#time li");

const label = $("#rating .val"), days = $("#days .val"), OTHERS = $$(".score b");
// perplexity against the unquantised control, from the paper's results table: Pythia, OPT, Qwen
const PAPER = [["+0%", "+0%", "+0%"], ["+0.4%", "+0.3%", "+42%"], ["+106%", "+3.9%", "+100%"], ["+107%", "+4.3%", "+105%"]];

// ---- state ---------------------------------------------------------------------------------------------------------
const state = { near: 0, form: 0, glide: 0, intro: 0, flood: 0, burst: 0, about: 0, wheel: 0, pan: 0, q: 1 };
const mouse = { x: -999, y: -999, e: 0, nx: 0, ny: 0 };
let W, H, C, ink, tl, ctx, here = locate(0, holds), tail = 0, aside, quant = { from: 0, to: 0, tex: [] }, human = null;

// ---- lettering: the browser lays it out, the shader draws it ----------------------------------------------------------
const pen = document.createElement("canvas").getContext("2d");
function lines(el) {
  return $$(".ln", el).map((n) => {
    const c = getComputedStyle(n), font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} Barlow`;
    pen.font = font;
    const r = n.getBoundingClientRect(), m = pen.measureText(n.textContent), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent;
    return { text: n.textContent, x: r.left, y: r.top + (r.height - a - d) / 2 + a, font, spacing: c.letterSpacing };
  });
}
function lettering(i) {
  const s = scenes[i];
  if (!s?.ink) return ink.none;
  if (i === QUANT && quant.tex[quant.to]) return quant.tex[quant.to];
  if (i === ABOUT && state.about >= 1) return (human ??= ink.type(lines($("#human"))));
  if (s.dirty) { s.tex = ink.type(lines(s.ink), s.tex, (i === RATING && label.textContent !== "2217") || (i === DAYS && here.f === 0) ? 60000 : undefined); s.dirty = false; }
  return s.tex;
}

// ---- layout ----------------------------------------------------------------------------------------------------------
function build() {
  ctx?.revert();
  root.style.removeProperty("--v"); $("#ink").style.height = "";
  W = innerWidth; H = Math.min(innerHeight, scenes[0].el.getBoundingClientRect().height); C = $("#stage").clientHeight; // H: what is visible with all bars showing. C: the whole canvas, bars hidden
  root.style.setProperty("--v", `${H / 100}px`); $("#ink").style.height = `${C}px`;
  root.classList.toggle("short", W <= 760 && H <= 720); root.classList.toggle("flat", W > 760 && H <= 500);
  $("#track").style.height = `${TOTAL * H + C}px`;
  scenes.forEach((s) => { const r = s.fig.getBoundingClientRect(); s.box = [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; s.dirty = true; });
  if (ink) { ink.resize(W, C); if (human) { ink.free(human); human = null; } quant.tex.forEach((t) => t && ink.free(t)); quant.tex = []; }
  ctx = gsap.context(timeline);
}

function timeline() {
  tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: "#track", start: 0, end: TOTAL * H, scrub: true } });
  const wet = REDUCED ? "none" : "blur(9px)";
  scenes.forEach((s, i) => {
    const parts = $$(".copy, .unit, .score, .shot, .cap, .cols, .crumb, .cta, .idx, .time, .tline, .wheel", s.el);
    if (i) {
      tl.set(s.el, { visibility: "visible" }, START[i] - 0.5);
      tl.fromTo(parts, { autoAlpha: 0, filter: wet }, { autoAlpha: 1, filter: "blur(0px)", duration: 0.3, stagger: { amount: 0.12 } }, START[i] - 0.44);
    }
    if (i < scenes.length - 1) {
      const end = START[i] + holds[i];
      tl.to(parts, { autoAlpha: 0, filter: wet, duration: 0.26, stagger: { amount: 0.08 } }, end + 0.02);
      tl.set(s.el, { visibility: "hidden" }, end + 0.5);
    }
  });

  // the rating counts up as the star condenses
  const count = { v: 0 };
  tl.fromTo(count, { v: 1200 }, { v: 2217, duration: 0.75, ease: "power2.out", onUpdate: () => { const t = String(Math.round(count.v)); if (label.textContent !== t) { label.textContent = t; scenes[RATING].dirty = true; } } }, START[RATING] - 0.5);

  // Perigee: the planet comes closer as the days run down
  tl.fromTo(state, { near: 0 }, { near: 1, duration: holds[DAYS] - 0.3, onUpdate: () => { const t = String(Math.round(42 * (1 - state.near))); if (days.textContent !== t) { days.textContent = t; scenes[DAYS].dirty = true; } } }, START[DAYS] + 0.1);

  tl.fromTo(state, { wheel: 32 }, { wheel: -(POSTERS.length - 1) * STEP - 6, duration: holds[WHEEL] + 0.7 }, START[WHEEL] - 0.35);
  const list = $(".idx"), rowH = rowsL[0].offsetHeight;
  aside = parting(capAndStem, { r: scenes[INDEX].box[3] / 2, row: rowH, pad: Math.max(rowH * 0.36, 14), rest: 10 });
  tl.fromTo(list, { y: 0 }, { y: -(rowsL.length * rowH + H * 0.08), duration: holds[INDEX] + 0.3 }, START[INDEX] - 0.2);

  // the timeline draws itself: the drop stays in the middle and the years pan past it
  let x = 0; const gap = Math.max(W * 0.06, 46);
  marks.forEach((m) => { gsap.set(m, { x }); m.at = x; x += Math.max($("b", m).offsetWidth, $("span", m).offsetWidth) + gap; });
  const last = marks.at(-1), end = last.at + $("b", last).offsetWidth * 0.5;
  tl.fromTo(state, { pan: 0 }, { pan: end, duration: holds[TIME] - 0.2 }, START[TIME]);
  marks.forEach((m) => tl.fromTo(m, { opacity: 0, filter: wet }, { opacity: 1, filter: "blur(0px)", duration: 0.16 }, Math.max(START[TIME] - 0.1, START[TIME] + ((m.at - gap * 0.4) / end) * (holds[TIME] - 0.2))));

  tl.fromTo(state, { about: 0 }, { about: 1, duration: 0.75, ease: "power2.inOut" }, START[ABOUT] + 0.35);
  tl.set({}, {}, TOTAL);
}

// ---- objects ----------------------------------------------------------------------------------------------------------
const TURN = {
  logo: (t) => [Math.sin(t * 0.5) * 0.2 + mouse.nx * 0.35, mouse.ny * 0.22, 0],
  um: () => [0, 0, 0],
  planet: (t) => [t * 0.25, 0.3 + mouse.ny * 0.2, -0.22],
  revorra: (t) => [Math.sin(t * 0.5) * 0.2 + mouse.nx * 0.35, mouse.ny * 0.22, 0],
  perigee: (t) => [Math.sin(t * 0.5) * 0.3 + mouse.nx * 0.35, mouse.ny * 0.22, 0],
  approach: (t) => [t * 0.12 + state.near * 4, 0.42 + mouse.ny * 0.2, -0.3],
  car: (t) => [Math.sin(t * 0.4) * 0.16 + mouse.nx * 0.25, 0.03, 0],
  rings: (t) => [t * 0.3, 0.32 + mouse.ny * 0.3, 0.2],
  bulb: (t) => [Math.sin(t * 0.6) * 0.35, 0.06, Math.sin(t * 0.8) * 0.05],
  star: (t) => [Math.sin(t * 0.6) * 0.5 + mouse.nx * 0.4, 0, Math.sin(t * 0.4) * 0.1],
  mushroom: (t) => [Math.sin(t * 0.5) * 0.3, 0.1, Math.sin(t * 0.7) * 0.05],
  drop: () => [0, 0, 0],
  cookie: (t) => [Math.sin(t * 0.5) * 0.35, mouse.ny * 0.2, 0],
};
const shapes = {};
function body(name, i, t) {
  const s = shapes[name], b = scenes[i].box, k = Math.min(b[2] / (2 * s.w), b[3] / (2 * s.h)) * (name === "approach" ? 0.8 + state.near * (W < H ? 0.3 : 0.6) : 1);
  return { shape: name, box: [b[0], b[1], k, s.r * k], rot: (TURN[name] ?? (() => [Math.sin(t * 0.4) * 0.22 + mouse.nx * 0.25, 0.05, 0]))(t) };
}
const shapeOf = (i) => (i === QUANT ? `net${quant.to}` : scenes[i].shape);

// ---- per-frame DOM: things that depend on where other things are ---------------------------------------------------------
function dress() {
  const near = (i) => here.k === i || (here.k === i - 1 && here.f > 0.4);
  if (near(WHEEL)) {
    $("#wheel").style.transform = `rotate(${state.wheel}deg)`;
    plates.forEach((p, i) => p.classList.toggle("on", Math.abs(state.wheel + i * STEP) < STEP / 2));
  }
  if (near(INDEX)) { // every row steps aside for the mushroom at its own height
    const [, cy, , bh] = scenes[INDEX].box;
    const gaps = rowsL.map((n) => { const b = n.getBoundingClientRect(); return aside((cy - b.top - b.height / 2) / (bh / 2)); });
    rowsL.forEach((n, i) => { n.style.transform = `translateX(${-gaps[i]}px)`; rowsR[i].style.transform = `translateX(${gaps[i]}px)`; });
  }
  if (near(TIME)) { $("#time").style.transform = `translateX(${-state.pan}px)`; $("#tline").style.width = `${Math.min(state.pan, W / 2 - 14)}px`; }
}

// ---- frame ------------------------------------------------------------------------------------------------------------
let slow = 0;
function frame(time, delta) {
  const t = REDUCED ? 0 : time, y = scrollY / H, was = here.k;
  here = locate(y, holds);
  const { k, f } = here, on = f > 0.5 ? k + 1 : k;
  if (was !== k || !$("#where").dataset.on || +$("#where").dataset.on !== on) { $("#where").dataset.on = on; $("#where").textContent = scenes[on].name; }
  dress();
  if (!ink) return;

  mouse.e *= 0.94;
  const navY = H / 2 - ((scenes.length - 1) * 20) / 2, p = navY + (k + gsap.parseEase("power2.inOut")(f)) * 20;
  tail = tail ? tail + (p - tail) * 0.12 : p;
  const next = Math.min(k + 1, scenes.length - 1);
  let a = body(shapeOf(k), k, t), b = body(shapeOf(next), next, t), m = clamp(0, 1, (f - 0.05) / 0.9), lerp = -1, fly = 1, A = lettering(k), B = f > 0 ? lettering(next) : ink.none;
  if (k === QUANT && f === 0 && state.q < 1) { a = body(`net${quant.from}`, k, t); b = body(`net${quant.to}`, k, t); m = state.q * 0.999; A = quantType(quant.from); B = quantType(quant.to); lerp = state.q; fly = 0; }
  if (k === ABOUT && f === 0 && state.about > 0 && state.about < 1) { human ??= ink.type(lines($("#human"))); B = human; lerp = state.about; }

  const c = [mix(a.box[0], b.box[0], m), mix(a.box[1], b.box[1], m)], reach = Math.hypot(Math.max(c[0], W - c[0]), Math.max(c[1], C - c[1])) + 130;
  const intro = state.intro < 1 && k === 0 && f === 0;
  if (intro) { a = body("um", 0, t); b = body("logo", 0, t); m = state.burst * 0.999; } // the loader's UM bursts into the whole mark
  ink.render({
    a, b, m, t, lerp, fly, typeA: A, typeB: B, water: REDUCED ? 0 : 1, drip: REDUCED || on === TIME || on === scenes.length - 1 ? 0 : SMALL ? 0.35 : 1,
    meltA: intro ? 1 - state.intro : clamp(0, 1, f / 0.42), meltB: clamp(0, 1, 1 - (f - 0.55) / 0.42),
    ground: intro ? 1 : k % 2, front: intro ? state.flood * reach : clamp(0, 1, (f - 0.18) / 0.62) ** 1.6 * reach, centre: c,
    mouse: [mouse.x, mouse.y, mouse.e, 0], nav: [W - 28 + 50 * (1 - state.flood) ** 2, navY, 20, scenes.length], navPos: [p, tail],
  });

  slow = delta > 26 ? slow + 1 : Math.max(0, slow - 1);         // a weak GPU: draw fewer pixels
  if (slow > 45) { ink.lower(); slow = 0; }
}
const quantType = (i) => {
  if (!quant.tex[i]) { const l = lines($("#ppl")); l[1].text = PAPER[i][0]; quant.tex[i] = ink.type(l); }
  return quant.tex[i];
};

// ---- input ------------------------------------------------------------------------------------------------------------
const lenis = REDUCED ? null : new Lenis({ lerp: 0.1 });
const goTo = (i, o) => { const y = Math.ceil(i * H); lenis ? lenis.scrollTo(y, { duration: 1.6, ...o }) : scrollTo(0, y); };
const stops = START.flatMap((s, i) => [s, ...Array.from({ length: Math.max(0, Math.ceil(holds[i]) - 1) }, (_, j) => s + j + 1)]);

document.addEventListener("click", (e) => { const g = e.target.closest("[data-go]"); if (g) { e.preventDefault(); goTo(START[g.dataset.go]); } });
addEventListener("keydown", (e) => {
  if (e.target.closest("a, button, input") && (e.key === " " || e.target.matches("input"))) return;
  const dir = { ArrowDown: 1, PageDown: 1, " ": e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (!dir) return;
  const y = scrollY / H, to = dir > 0 ? stops.find((s) => s > y + 0.05) : stops.findLast((s) => s < y - 0.05);
  if (to !== undefined) { e.preventDefault(); goTo(to); }
});
addEventListener("pointermove", (e) => {
  mouse.e = Math.min(1, mouse.e + Math.hypot(e.movementX, e.movementY) / 160);
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = e.clientX / W - 0.5; mouse.ny = e.clientY / H - 0.5;
});

const knob = $("#quant b"), radios = $$("#quant input");
function quantise(i) {
  radios[i].checked = true;
  gsap.to(knob, { left: `calc(${i * 25}% + 3px)`, duration: REDUCED ? 0.01 : held ? 0.6 : 1.4, ease: "power2.inOut" });
  $("#ppl .val").textContent = PAPER[i][0]; OTHERS.forEach((n, j) => (n.textContent = PAPER[i][j + 1]));
  quant.from = quant.to; quant.to = i; state.q = 0;
  gsap.to(state, { q: 1, duration: REDUCED ? 0.01 : held ? 0.9 : 2, ease: "sine.inOut", overwrite: "auto" });
}
// the numbers run by themselves until somebody picks one; pointing at the switch holds them
let held = REDUCED;
radios.forEach((r, i) => r.addEventListener("change", () => { held = true; quantise(i); }));
setInterval(() => { if (!held && !document.hidden && here.k === QUANT && here.f === 0 && !$("#quant").matches(":hover, :focus-within")) quantise((quant.to + 1) % 4); }, 5000);

// nobody is left looking at a half-melted scene: when the scroll comes to rest inside a change, glide on
if (lenis) {
  let rest;
  lenis.on("scroll", ({ direction }) => {
    ScrollTrigger.update(); clearTimeout(rest);
    rest = setTimeout(() => { const { k, f } = locate(scrollY / H, holds); if (f > 0.02 && f < 0.98) goTo(direction >= 0 ? (f > 0.12 ? START[k + 1] : START[k] + holds[k]) : f < 0.88 ? START[k] + holds[k] : START[k + 1], { duration: 1.1 }); }, 220);
  });
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
addEventListener("resize", () => {
  if (TOUCH && innerWidth === W && innerHeight >= H - 1 && innerHeight < H * 1.3) { // a browser bar slid away: uncover more ink, move nothing
    const c = $("#stage").clientHeight; if (c > C) { C = c; $("#ink").style.height = `${C}px`; ink?.resize(W, C); }
    return;
  }
  const at = scrollY / H; build(); scrollTo(0, at * H); ScrollTrigger.refresh();
});

// ---- loader: the page's own ink, from the first bubble on -----------------------------------------------------------------
const FONTS = ['italic 600 100px "Barlow"', '500 16px "Barlow"', '600 16px "Barlow"', '500 12px "Spline Sans Mono"'];
let done = 0, shown = 0, full;
const step = () => done++, seen = (() => { try { const v = sessionStorage.seen; sessionStorage.seen = 1; return !!v; } catch { return false; } })();
const loaded = new Promise((r) => (full = r)), RATE = seen ? 9 : 28; // ms per 1%: under three seconds the first time, quick after that
function gather(time, delta) {
  if (shown < 100) { // counts smoothly, never ahead of what has really loaded
    shown = Math.min(100, shown + Math.min(delta, 50) / RATE, (done / (FONTS.length + SHAPES + 1)) * 100);
    $("#pct").textContent = Math.floor(shown);
    if (shown >= 100) full();
  }
  if (!ink) return;
  const t = REDUCED ? 0 : time, g = state.glide, home = body("um", 0, t), w = W, h = H, k = Math.min(w * 0.4, h * 0.3), sway = (1 - g) * (REDUCED ? 0 : 1);
  const from = [w / 2 + k * (0.1 + Math.sin(t * 0.9) * 0.09 * sway), h / 2 + Math.cos(t * 1.3) * k * 0.06 * sway, k, shapes.um.r * k];
  const a = { shape: "um", box: from.map((v, i) => mix(v, home.box[i], g)), rot: [0, 0, Math.sin(t * 1.1) * 0.09 * sway] };
  ink.render({ a, b: { ...a, shape: "beads" }, m: 0, t, form: REDUCED ? 2 : g ? 1 + g : state.form + shown / 100, lerp: -1, typeA: ink.none, typeB: ink.none, water: REDUCED ? 0 : 1, drip: 0,
    meltA: 1, meltB: 1, ground: 1, front: 0, centre: [0, 0], mouse: [mouse.x, mouse.y, (mouse.e *= 0.94), 0], nav: [-99, 0, 20, 1], navPos: [0, 0] });
}

// ---- start --------------------------------------------------------------------------------------------------------------
const N = SMALL ? 6000 : 9000;
try { Object.assign(shapes, mould(N)); ink = createInk($("#ink"), shapes, N); } catch (e) { console.error("Ink is off, showing plain type instead.", e); }
// phones may drop the graphics context in the background: show plain type, then start over once it is back
$("#ink").addEventListener("webglcontextlost", (e) => { e.preventDefault(); ink = null; root.classList.remove("gl"); });
$("#ink").addEventListener("webglcontextrestored", () => location.reload());
root.classList.toggle("gl", !!ink);
root.classList.add("live"); lenis?.stop(); build();
gsap.ticker.add(gather);
await Promise.race([Promise.allSettled(FONTS.map((f) => document.fonts.load(f).finally(step))), new Promise((r) => setTimeout(r, 6000))]); // a stalled font must not hold the page
build();                                                        // again, now that the real letters have arrived
if (ink) lettering(0);
try { await buildShapes(shapes, N, step); } catch (e) { console.error("Ink is off, showing plain type instead.", e); ink = null; root.classList.remove("gl"); }
done = Infinity; await loaded;
const fresh = ink && !REDUCED && scrollY < 2;
gsap.to("#pct", { autoAlpha: 0, y: 30, duration: 0.4, ease: "power2.in" });
if (fresh) await gsap.to(state, { glide: 1, duration: 1.1, ease: "power1.inOut" });
else { if (ink && !REDUCED) await gsap.to(state, { form: -1.2, duration: 0.6, ease: "power1.in" }); Object.assign(state, { intro: 1, flood: 1, burst: 1 }); }
gsap.ticker.remove(gather); gsap.ticker.add(frame); frame(gsap.ticker.time, 16);
root.classList.remove("loading");
if (fresh) gsap.timeline().to(state, { flood: 1, duration: 1.2, ease: "power1.in" }).to(state, { burst: 1, duration: 1.6, ease: "none" }, 0).to(state, { intro: 1, duration: 1.7, ease: "power2.inOut" }, 0.5).call(() => lenis.start(), null, 1.2);
else lenis?.start();
