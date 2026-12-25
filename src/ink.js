// The ink. Two passes:
//  1. points are splatted into a small density field, which melts neighbours together like drops of liquid
//  2. one full-screen shader thresholds that field and the lettering, and XORs them with the ground: only ever two colours
import { textField } from "./sdf.js";

const POINTS_VS = `#version 300 es
in vec4 aA, aB, aR;
uniform float uM, uT, uForm, uFly, uPix, uWater, uDrip;
uniform vec2 uRes;
uniform vec4 uBA, uBB, uMouse;          // box: centre x, y, scale, splat radius (css px) · mouse: x, y, energy
uniform vec3 uRA, uRB;
out float vW;
const float TAU = 6.28318;
vec3 rot(vec3 p, vec3 r){
  float c = cos(r.x), s = sin(r.x); p = vec3(p.x*c + p.z*s, p.y, p.z*c - p.x*s);
  c = cos(r.y); s = sin(r.y); p = vec3(p.x, p.y*c - p.z*s, p.y*s + p.z*c);
  c = cos(r.z); s = sin(r.z); return vec3(p.x*c - p.y*s, p.x*s + p.y*c, p.z);
}
float h(float n){ return fract(sin(n * 91.17) * 43758.5453); }
void main(){
  vec3 a = rot(aA.xyz, uRA), b = rot(aB.xyz, uRB);
  float m = smoothstep(aR.x * .35, .65 + aR.x * .35, uM);
  float pa = 1. / (1. - a.z * .2), pb = 1. / (1. - b.z * .2);
  vec2 ca = mix(uBA.xy, uBB.xy, m);
  vec2 s = mix(uBA.xy + vec2(a.x, -a.y) * uBA.z * pa, uBB.xy + vec2(b.x, -b.y) * uBB.z * pb, m);
  float size = mix(uBA.w * pa, uBB.w * pb, m), w = mix(aA.w, aB.w, m);

  // between two shapes the ink travels as drops: every point belongs to one of 40
  float fly = sin(m * 3.14159) * uFly;                    // uFly 0: the ink stays put and only changes form
  float id = floor(aR.y * 40.), ang = h(id) * TAU + uT * .15, rad = (.12 + .5 * h(id + 7.)) * min(uRes.x, uRes.y);
  float dropR = 6. + 26. * h(id + 3.) * h(id + 5.);
  vec2 to = ca + vec2(cos(ang), sin(ang)) * rad + vec2(cos(aR.z * TAU), sin(aR.z * TAU)) * sqrt(aR.w) * dropR;
  s = mix(s, to, fly * fly * .94);
  w = mix(w, abs(w), fly);

  // the loader: bubbles appear, drift in and merge. uForm: 0..1 they gather, 1..2 they come to rest
  if (uForm >= 0.) {
    vec2 hub = rot(vec3(aB.xy, 0.), uRA).xy;
    float n1 = h(aB.x * 3.7 + aB.y * 9.1), n2 = h(n1 * 5.3 + 1.), calm = 1. - clamp(uForm - 1., 0., 1.);
    float g = clamp((.14 + .86 * uForm - n1 * .6) / .4, 0., 1.), grow = smoothstep(0., .4, g), near2 = g * g * g * (g * (g * 6. - 15.) + 10.);
    float join = smoothstep(.7, 1., g), turn = n2 * TAU + uT * (.35 + .5 * n1) * (n2 > .5 ? 1. : -1.);
    vec2 c = hub + vec2(cos(turn), sin(turn)) * (.45 + .6 * n2) * (1. - near2);
    c += vec2(sin(uT * 2.1 + n1 * 40.), cos(uT * 1.7 + n2 * 40.)) * .03 * calm * (1. - .8 * join);
    vec2 at = mix(c + aB.zw * grow * (.75 + .5 * n2), a.xy * pa + c - hub, join);
    s = uBA.xy + vec2(at.x, -at.y) * uBA.z; size = uBA.w * pa * max(grow, .05); w = aA.w * step(.001, g);
  }

  // water: the whole body sways, and runs from the cursor
  s += vec2(sin(s.y * .017 + uT * 1.15), cos(s.x * .015 + uT * .95)) * uWater * size * .3;
  vec2 d = s - uMouse.xy; float near = exp(-dot(d, d) / 9000.);
  s += normalize(d + .001) * near * uMouse.z * 34.;

  // a few points fall away as drops
  if (aR.w < .0016 * uDrip) {
    float life = fract(uT * (.09 + .1 * aR.z) + aR.y);
    s.y += life * life * uRes.y * .5; size = (9. + 12. * aR.z) * smoothstep(0., .12, life) * (1. - life * .7); w = 1.5;
  }
  vW = w;
  gl_Position = vec4(s / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  gl_PointSize = max(1., size * 2. * uPix);
}`;

const POINTS_FS = `#version 300 es
precision highp float;
in float vW; out vec4 o;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float k = max(0., 1. - dot(q, q)); o = vec4(vW * k * k, 0., 0., 1.); }`;

const QUAD_VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const INK_FS = `#version 300 es
precision highp float;
uniform sampler2D uField, uTA, uTB;
uniform vec2 uRes, uC;
uniform vec4 uRectA, uRectB, uMouse, uNav;      // nav: x, first y, gap, count
uniform vec2 uNavPos;                           // the moving drop and its tail
uniform float uPr, uT, uGround, uFront, uMeltA, uMeltB, uLerp, uWater;
out vec4 o;
float h(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
float xo(float a, float b){ return a + b - 2.*a*b; }
float field(sampler2D t, vec4 r, vec2 p){
  vec2 u = (p - r.xy) / r.zw;
  return r.z < 1. || any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.))) ? 60. : texture(t, u).r;
}
float melt(float d, float m, float blot){ return m <= 0. ? d : d + m * (blot * 110. - 24.) + m * m * 62.; }
float smin(float a, float b, float k){ float t = max(k - abs(a-b), 0.) / k; return min(a, b) - t*t*k*.25; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uPr - gl_FragCoord.y) / uPr;
  vec2 toM = p - uMouse.xy; float md = length(toM), near = exp(-md*md/11000.) * uMouse.z;
  vec2 q = p + toM / (md + 1.) * sin(md * .07 - uT * 7.) * near * 7.;                    // ripples round the cursor
  q += (vec2(vn(p * .013 + uT * .35), vn(p * .013 + 40. - uT * .3)) - .5) * 15. * uWater;
  float fine = vn(p * .55), mid = vn(p * .11 + uT * .1);

  float f = texture(uField, vec2(q.x, uRes.y - q.y) / uRes).r + (fine - .5) * .02 + (mid - .5) * .1 - near * max(0., mid - .45) * 1.6;
  float aa = max(fwidth(f), .02);
  float obj = smoothstep(.42 - aa, .42 + aa, f);

  float blot = vn(p * .017 + 9.), rough = (fine - .5) * .7 + (mid - .5) * 1.2 + near * max(0., mid - .42) * 46.;
  vec2 tq = mix(p, q, .35);
  float dA = field(uTA, uRectA, tq), dB = field(uTB, uRectB, tq), tA, tB;
  if (uLerp >= 0.) {                                                                     // one word flows into another
    float d = mix(dA, dB, uLerp) - sin(uLerp * 3.14159) * (10. + 26. * (blot - .5)) * min(1., uRes.x / 1200.) * smoothstep(1., 9., abs(dA - dB)) + rough; // letters that stay put do not swell
    tA = 1. - smoothstep(-.7, .7, d); tB = 0.;
  } else {
    tA = uMeltA >= 1. ? 0. : 1. - smoothstep(-.7, .7, melt(dA, uMeltA, blot) + rough);
    tB = uMeltB >= 1. ? 0. : 1. - smoothstep(-.7, .7, melt(dB, uMeltB, blot) + rough);
  }

  float nav = 0.;
  if (abs(p.x - uNav.x) < 24.) {
    float n = clamp(floor((p.y - uNav.y) / uNav.z + .5), 0., uNav.w - 1.);
    float d = length(p - vec2(uNav.x, uNav.y + n * uNav.z)) - 1.8;
    d = smin(d, length(p - vec2(uNav.x, uNavPos.x)) - 5.5, 9.);
    d = smin(d, length(p - vec2(uNav.x, uNavPos.y)) - 3.5, 12.);
    nav = 1. - smoothstep(-.6, .6, d);
  }

  float front = length(p - uC) + (vn(p * .011 + uT * .2) - .5) * 190. + (mid - .5) * 26.;
  float flip = uFront <= 0. ? 0. : 1. - smoothstep(-.8, .8, front - uFront);
  float ink = xo(xo(xo(xo(uGround, flip), obj), xo(tA, tB)), nav);
  o = vec4(mix(vec3(.7765, 1., 0.), vec3(0.), ink), 1.);                                 // #c6ff00 / black
}`;

export function createInk(canvas, shapes, count) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const float = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");

  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("\n"));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u, a: (n) => gl.getAttribLocation(p, n) };
  };
  const pts = program(POINTS_VS, POINTS_FS), ink = program(QUAD_VS, INK_FS);
  const buffer = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const rnd = buffer(Float32Array.from({ length: count * 4 }, Math.random));
  const bufs = {}, buf = (k) => (bufs[k] ??= buffer(shapes[k].d)); // shapes may still be arriving
  const vaoP = gl.createVertexArray(), vaoQ = gl.createVertexArray();
  gl.bindVertexArray(vaoQ); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(ink.a("p")); gl.vertexAttribPointer(ink.a("p"), 2, gl.FLOAT, false, 0, 0);
  const attr = (n, b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(pts.a(n)); gl.vertexAttribPointer(pts.a(n), 4, gl.FLOAT, false, 0, 0); };

  const texture = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const fieldTex = texture(), fbo = gl.createFramebuffer(), none = { tex: texture(), rect: [0, 0, 0, 0] };
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array([60]));
  let W = 1, H = 1, pr = 1, fw = 1, fh = 1, pix = 1, quality = 1;

  const size = () => {
    pr = Math.min(devicePixelRatio, 1.5) * quality;
    canvas.width = Math.round(W * pr); canvas.height = Math.round(H * pr);
    pix = Math.min(0.5, 900 / Math.max(W, H)); fw = Math.round(W * pix); fh = Math.round(H * pix);
    gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, fw, fh, 0, gl.RED, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); // shortcut: holes are lost without float targets, only very old GPUs
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTex, 0);
  };

  return {
    none,
    resize(w, h) { W = w; H = h; size(); },
    lower() { if (quality > 0.6) { quality -= 0.2; size(); } },
    type(lines, reuse, maxPixels) {
      const f = textField(lines, maxPixels), t = reuse ?? { tex: texture() };
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, f.w, f.h, 0, gl.RED, gl.FLOAT, f.data);
      t.rect = f.rect; return t;
    },
    free(t) { gl.deleteTexture(t.tex); },
    render(s) {
      let { p, u } = pts;
      gl.useProgram(p); gl.bindVertexArray(vaoP);
      attr("aA", buf(s.a.shape)); attr("aB", buf(s.b.shape)); attr("aR", rnd);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, fw, fh);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1f(u.uM, s.m); gl.uniform1f(u.uT, s.t); gl.uniform1f(u.uForm, s.form ?? -1); gl.uniform1f(u.uFly, s.fly ?? 1); gl.uniform1f(u.uPix, pix);
      gl.uniform1f(u.uWater, s.water); gl.uniform1f(u.uDrip, s.drip); gl.uniform2f(u.uRes, W, H);
      gl.uniform4fv(u.uBA, s.a.box); gl.uniform4fv(u.uBB, s.b.box); gl.uniform3fv(u.uRA, s.a.rot); gl.uniform3fv(u.uRB, s.b.rot);
      gl.uniform4fv(u.uMouse, s.mouse);
      gl.drawArrays(gl.POINTS, 0, count);

      ({ p, u } = ink);
      gl.useProgram(p); gl.bindVertexArray(vaoQ); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      [fieldTex, s.typeA.tex, s.typeB.tex].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u.uField, 0); gl.uniform1i(u.uTA, 1); gl.uniform1i(u.uTB, 2);
      gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uPr, canvas.height / H); gl.uniform1f(u.uT, s.t); gl.uniform1f(u.uWater, s.water);
      gl.uniform4fv(u.uRectA, s.typeA.rect); gl.uniform4fv(u.uRectB, s.typeB.rect);
      gl.uniform1f(u.uMeltA, s.meltA); gl.uniform1f(u.uMeltB, s.meltB); gl.uniform1f(u.uLerp, s.lerp);
      gl.uniform1f(u.uGround, s.ground); gl.uniform1f(u.uFront, s.front); gl.uniform2fv(u.uC, s.centre);
      gl.uniform4fv(u.uMouse, s.mouse); gl.uniform4fv(u.uNav, s.nav); gl.uniform2fv(u.uNavPos, s.navPos);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
