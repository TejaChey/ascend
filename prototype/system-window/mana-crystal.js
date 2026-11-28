/* Mana crystal (T11): today's Mana as a faceted, glowing blue gem, drawn by one raymarched WebGL fragment shader.
   No libraries. The SVG manaCrystal() in index.html stays in the markup and stays visible whenever WebGL or the
   shader is unavailable, so the fallback needs no code here.

   Markup (todayManaBar in index.html):
     <div class="mana-crystal-host" data-mana-crystal data-ratio="0.6" data-tone="normal">…SVG fallback…</div>
   Every such host is mounted here; a host that leaves the page is unmounted (its loop stops). One WebGL context is
   made once and its canvas is moved into the current host, so a re-render does not build a new context.
   API: ManaCrystal.mount(el, { ratio, tone }) → { setRatio(ratio, tone), destroy() }. */
(() => {
  "use strict";

  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const TILT_MAX = 25 * D2R;          // the surface never tilts past 25 degrees
  const STIFF = 6, DAMP = 4.5;        // the heavy spring: stiffness 6, damping 4.5, mass 1
  const SPIN_S = 24;                  // seconds per turn
  const FILL_MS = 600;                // a ratio change eases the fill over 600 ms
  const FRAME_MS = 1000 / 30;         // 30 fps cap
  const PLANE_N = 18;                 // 6 upper facets, 6 lower facets, 6 girdle facets
  const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const clampTilt = v => Math.max(-TILT_MAX, Math.min(TILT_MAX, v));
  const clamp01 = v => Math.min(1, Math.max(0, Number(v) || 0));

  // Crystal geometry: the gem is the inside of 18 planes (an uneven cut, so no two facets match). The fill
  // level uses the same extent as a bipyramid with flats at R and tips at ±H, which is close to this shape.
  const R = 0.42, H = 0.85;
  const TONES = {
    normal: { top: [89, 230, 255], deep: [20, 110, 255] },
    warn: { top: [255, 196, 107], deep: [107, 58, 11] },
    low: { top: [255, 122, 122], deep: [90, 11, 20] }
  };

  // Height on the crystal's axis at which the liquid holds `r` of the crystal's volume. A cross-section at height y
  // is a hexagon with inradius R·(1 − |y|/H), so its area is 2√3 · inradius².
  const LEVEL = (() => {
    const N = 512, dy = 2 * H / N, area = y => 2 * Math.sqrt(3) * (R * (1 - Math.abs(y) / H)) ** 2;
    const cum = [0];
    for (let i = 0; i < N; i++) cum.push(cum[i] + area(-H + (i + 0.5) * dy) * dy);
    const total = cum[N], out = new Float32Array(257);
    let j = 0;
    for (let k = 0; k <= 256; k++) {
      const want = total * k / 256;
      while (j < N - 1 && cum[j + 1] < want) j++;
      const f = Math.min(1, Math.max(0, (want - cum[j]) / Math.max(1e-12, cum[j + 1] - cum[j])));
      out[k] = -H + (j + f) * dy;
    }
    return out;
  })();
  const levelFor = r => {
    const x = clamp01(r) * 256, i = Math.min(255, Math.floor(x)), f = x - i;
    return LEVEL[i] * (1 - f) + LEVEL[i + 1] * f;
  };

  // The gem's planes, each as (normal.x, normal.y, normal.z, offset). Fixed numbers: the same gem every time.
  const hashJ = n => { const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
  const PLANES = (() => {
    const out = new Float32Array(PLANE_N * 4);
    for (let i = 0; i < PLANE_N; i++) {
      let th, ph, d;
      // Upper and lower facets share one tilt and depth, so each ring meets at a sharp tip; only the azimuths
      // are uneven. The girdle facets lean a little, which gives the gem its belly.
      if (i < 6) { th = i * TAU / 6 + 0.26 + 0.25 * (hashJ(i) - 0.5); ph = 0.70; d = 0.56; }                               // upper facets
      else if (i < 12) { const j = i - 6; th = j * TAU / 6 + 0.52 + 0.25 * (hashJ(i) - 0.5); ph = -0.62; d = 0.50; }        // lower facets
      else { const j = i - 12; th = j * TAU / 6 + 0.1 * hashJ(i); ph = 0.3 * (hashJ(i + 7) - 0.5); d = 0.40 + 0.03 * hashJ(i); }  // girdle
      const cp = Math.cos(ph);
      out.set([Math.cos(th) * cp, Math.sin(ph), Math.sin(th) * cp, d], i * 4);
    }
    return out;
  })();

  const VERT = `attribute vec2 aP;
void main(){ gl_Position = vec4(aP, 0.0, 1.0); }`;

  const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform float uTime;
uniform float uSpin;
uniform vec2 uTilt;
uniform float uLevel;
uniform vec3 uTop;
uniform vec3 uDeep;
uniform vec4 uPlanes[${PLANE_N}];

const float CRYS = 0.1396263;   // the crystal stands 8 degrees off upright
const vec3 BOX = vec3(0.52, 0.95, 0.52);

vec3 rotZ(vec3 v, float a){
  float c = cos(a), s = sin(a);
  return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z);
}

float hash1(float n){ return fract(sin(n * 12.9898 + 78.233) * 43758.5453); }

// The gem's signed distance (the largest plane distance). m2 is the second largest, which is near 0 only on an
// edge, and id is the plane that is nearest, so each facet can get its own shade.
float gem(vec3 p, out float m2, out float id){
  float m1 = -1e9;
  m2 = -1e9;
  id = 0.0;
  for (int i = 0; i < ${PLANE_N}; i++){
    vec4 P = uPlanes[i];
    float v = dot(p, P.xyz) - P.w;
    if (v > m1){ m2 = m1; m1 = v; id = float(i); }
    else if (v > m2){ m2 = v; }
  }
  return m1;
}
float gemD(vec3 p){ float a, b; return gem(p, a, b); }

vec3 gradN(vec3 p){
  const float e = 0.0015;
  vec3 a = vec3(1.0, -1.0, -1.0), b = vec3(-1.0, -1.0, 1.0), c = vec3(-1.0, 1.0, -1.0), d = vec3(1.0, 1.0, 1.0);
  return normalize(a * gemD(p + a * e) + b * gemD(p + b * e) + c * gemD(p + c * e) + d * gemD(p + d * e));
}

float trace(vec3 ro, vec3 rd, float t, float tEnd){
  for (int i = 0; i < 64; i++){
    float d = gemD(ro + rd * t);
    if (d < 0.0015) return t;
    t += d * 0.85;
    if (t > tEnd) break;
  }
  return -1.0;
}

// Distance from a point inside the crystal to the wall it leaves through.
float exitDist(vec3 p, vec3 rd){
  float t = 0.01;
  for (int i = 0; i < 24; i++){
    float d = gemD(p + rd * t);
    if (d > -0.003) return t;
    t += max(-d, 0.006);
  }
  return t;
}

void main(){
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  // The camera orbits the crystal, which is the spin. The liquid's surface is set by the phone, not by the spin.
  vec3 fwd = vec3(-sin(uSpin), 0.0, -cos(uSpin));
  vec3 right = vec3(cos(uSpin), 0.0, -sin(uSpin));
  vec3 rdW = normalize(fwd * 3.2 + right * uv.x + vec3(0.0, 1.0, 0.0) * uv.y);
  vec3 roW = -fwd * 3.0;
  vec3 ro = rotZ(roW, -CRYS);
  vec3 rd = rotZ(rdW, -CRYS);

  vec3 inv = 1.0 / (rd + vec3(0.000001));
  vec3 ta = (-BOX - ro) * inv, tb = (BOX - ro) * inv;
  vec3 tmn = min(ta, tb), tmx = max(ta, tb);
  float tN = max(max(tmn.x, tmn.y), max(tmn.z, 0.0));
  float tF = min(min(tmx.x, tmx.y), tmx.z);
  if (tF <= tN) { gl_FragColor = vec4(0.0); return; }
  float t1 = trace(ro, rd, tN, tF);
  if (t1 < 0.0) { gl_FragColor = vec4(0.0); return; }

  vec3 p1 = ro + rd * t1;
  vec3 n1 = gradN(p1);
  float cosv = clamp(dot(-rd, n1), 0.0, 1.0);
  float m2, id;
  gem(p1, m2, id);
  // Thin dark line on every edge where two facets meet.
  float border = 1.0 - smoothstep(0.0, 0.014, -m2);
  float facetB = 0.55 + 0.45 * hash1(id);   // each facet has its own brightness

  // The liquid's surface: a plane whose normal is the phone's tilt, in the crystal's frame.
  float ca = cos(uTilt.x), sa = sin(uTilt.x), cb = cos(uTilt.y), sb = sin(uTilt.y);
  vec3 nl = rotZ(vec3(-sa, ca * cb, ca * sb), -CRYS);
  float wv = 0.017 * (sin(p1.x * 9.0 + uTime * 1.3) + sin(p1.z * 7.0 - uTime * 0.9));
  float off = uLevel * nl.y + wv;
  float s0 = dot(p1, nl) - off;          // > 0 above the liquid
  vec3 rr = refract(rd, n1, 1.0 / 1.45); // the light that goes on into the glass
  float L = exitDist(p1, rr);
  float sd = dot(rr, nl);
  float tc = abs(sd) > 0.0001 ? -s0 / sd : -1.0;

  bool liq = false;
  float Lq = 0.0;
  if (s0 < 0.0) { liq = true; Lq = sd > 0.0 ? clamp(tc, 0.0, L) : L; }
  else if (sd < 0.0 && tc > 0.0 && tc < L) { liq = true; Lq = L - tc; }
  bool crossing = tc > 0.0 && tc < L;
  float aLiq = liq ? 1.0 - exp(-Lq * 2.6) : 0.0;
  vec3 liqCol = mix(uTop, uDeep, smoothstep(0.05, 0.75, Lq)) * 1.7;   // glowing inside

  // Specks drifting in the liquid.
  float spk = 0.0;
  for (int i = 0; i < 7; i++){
    float fi = float(i);
    vec3 sp = vec3(sin(fi * 2.3 + 0.4) * 0.2, -0.5 + 0.8 * fract(fi * 0.37 + 0.2), cos(fi * 1.7) * 0.13);
    sp += vec3(sin(uTime * 0.25 + fi * 1.3), sin(uTime * 0.18 + fi), cos(uTime * 0.2 + fi * 2.1)) * 0.035;
    if (!liq || dot(sp, nl) > off) continue;
    float tcl = clamp(dot(sp - p1, rr), 0.0, L);
    float dd = length(p1 + rr * tcl - sp);
    spk += exp(-dd * dd / 0.0005) * 0.9;
  }

  // The meniscus where the level meets the glass, and a sheen where the path crosses the surface.
  float line = exp(-s0 * s0 / 0.0006) * 0.9;
  float sheen = crossing ? 0.3 : 0.0;

  // The body: facets lit from one side, so the gem reads even when the liquid is low.
  vec3 ll = rotZ(normalize(vec3(-0.45, 0.75, 0.55)), -CRYS);
  float lit = 0.35 + 0.65 * max(dot(n1, ll), 0.0);
  vec3 body = mix(uDeep * 0.6, uTop, clamp(facetB * lit * 0.75, 0.0, 1.0));

  vec3 col = mix(body, liqCol, aLiq);
  col += vec3(0.9, 0.97, 1.0) * (0.5 * line + sheen);
  col += vec3(0.85, 0.95, 1.0) * spk;
  col += uTop * pow(1.0 - cosv, 2.0) * 0.45;   // a soft glow at the silhouette
  col = mix(col, vec3(0.0), border);
  float a = clamp(0.62 + 0.38 * aLiq + 0.5 * line + 0.4 * spk + 0.3 * pow(1.0 - cosv, 2.0) + border, 0.0, 1.0);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), a);
}`;

  const R_ = { tried: false, dead: false, gl: null, canvas: null, u: null, askedOri: false };
  let cur = null, shownRatio = null, io = null;

  function compile(gl, type, src){
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("mana crystal shader:", gl.getShaderInfoLog(s)); gl.deleteShader(s); return null; }
    return s;
  }

  // Builds the context, the program and the one canvas, once. Any failure leaves the SVG fallback in place.
  function initGL(){
    if (R_.tried) return R_.gl;
    R_.tried = true;
    try {
      const canvas = document.createElement("canvas");
      canvas.className = "mana-crystal-canvas";
      canvas.setAttribute("aria-hidden", "true");
      const opts = { alpha: true, premultipliedAlpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" };
      const gl = canvas.getContext("webgl", opts) || canvas.getContext("experimental-webgl", opts);
      if (!gl) return null;
      const vs = compile(gl, gl.VERTEX_SHADER, VERT), fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) return null;
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn("mana crystal link:", gl.getProgramInfoLog(prog)); return null; }
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "aP");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const u = {};
      for (const n of ["uRes", "uTime", "uSpin", "uTilt", "uLevel", "uTop", "uDeep", "uPlanes"]) u[n] = gl.getUniformLocation(prog, n);
      gl.uniform4fv(u.uPlanes, PLANES);   // the gem's planes never change
      canvas.addEventListener("webglcontextlost", e => {
        e.preventDefault();
        R_.dead = true; R_.gl = null;
        if (cur) detach(cur);
      });
      R_.canvas = canvas; R_.u = u; R_.gl = gl;
      return gl;
    } catch (err) {
      console.warn("mana crystal:", err);
      return null;
    }
  }

  function sizeCanvas(inst){
    const r = inst.el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (R_.canvas.width !== w || R_.canvas.height !== h) { R_.canvas.width = w; R_.canvas.height = h; }
  }

  // The fill eases from where it was shown to the new target over 600 ms.
  function fillAt(inst, now){
    if (inst.reduced) return inst.target;
    const k = Math.min(1, Math.max(0, (now - inst.t0) / FILL_MS)), e = 1 - (1 - k) ** 3;
    return inst.from + (inst.target - inst.from) * e;
  }

  // One frame of physics: the spin turns, the surface springs toward the phone's tilt (or follows a drag 1:1).
  function step(inst, dt){
    inst.clock += dt;
    inst.spin += dt * TAU / SPIN_S;
    if (inst.drag) { inst.tx = inst.drag.x; inst.ty = inst.drag.y; inst.vx = inst.vy = 0; return; }
    const h = dt / 2;
    for (let i = 0; i < 2; i++){
      inst.vx += (-STIFF * (inst.tx - inst.gx) - DAMP * inst.vx) * h;
      inst.tx += inst.vx * h;
      inst.vy += (-STIFF * (inst.ty - inst.gy) - DAMP * inst.vy) * h;
      inst.ty += inst.vy * h;
    }
    inst.tx = clampTilt(inst.tx);
    inst.ty = clampTilt(inst.ty);
  }

  function draw(inst, now){
    const gl = R_.gl;
    if (!gl || R_.dead || inst.dead || R_.canvas.parentNode !== inst.el) return;
    const fill = fillAt(inst, now);
    shownRatio = fill;
    const u = R_.u, tn = TONES[inst.tone] || TONES.normal;
    gl.viewport(0, 0, R_.canvas.width, R_.canvas.height);
    gl.uniform2f(u.uRes, R_.canvas.width, R_.canvas.height);
    gl.uniform1f(u.uTime, inst.reduced ? 0 : inst.clock);
    gl.uniform1f(u.uSpin, inst.reduced ? 0 : inst.spin);
    gl.uniform2f(u.uTilt, inst.tx, inst.ty);
    gl.uniform1f(u.uLevel, levelFor(fill));
    gl.uniform3f(u.uTop, tn.top[0] / 255, tn.top[1] / 255, tn.top[2] / 255);
    gl.uniform3f(u.uDeep, tn.deep[0] / 255, tn.deep[1] / 255, tn.deep[2] / 255);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // The loop runs only while the crystal is on screen, the page is visible and motion is allowed.
  function start(inst){
    if (inst.running) return;
    inst.running = true;
    inst.last = 0;
    inst.raf = requestAnimationFrame(t => frame(inst, t));
  }
  function stop(inst){
    inst.running = false;
    if (inst.raf) cancelAnimationFrame(inst.raf);
    inst.raf = 0;
  }
  function frame(inst, now){
    inst.raf = 0;
    if (!inst.running) return;
    inst.raf = requestAnimationFrame(t => frame(inst, t));
    if (inst.last && now - inst.last < FRAME_MS - 1) return;   // 30 fps cap
    const dt = inst.last ? Math.min(0.05, (now - inst.last) / 1000) : 1 / 30;
    inst.last = now;
    step(inst, dt);
    draw(inst, now);
  }
  function sync(inst){
    const run = !inst.dead && inst.gl && inst.visible && !document.hidden && !inst.reduced;
    if (run) start(inst); else stop(inst);
  }

  function attachOri(inst){
    if (inst.oriOn) return;
    window.addEventListener("deviceorientation", inst.onOri);
    inst.oriOn = true;
  }

  function tap(inst){
    if (!inst.reduced) inst.el.animate?.(
      [{ transform: "scale(1, 1)" }, { transform: "scale(1.06, 0.94)", offset: 0.5 }, { transform: "scale(1, 1)" }],
      { duration: 240, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
    // The same Mana info the card's link opens.
    setTimeout(() => inst.el.closest(".manacard")?.querySelector("[data-go-mana]")?.click(), 120);
  }

  function detach(inst){
    stop(inst);
    inst.dead = true;
    io?.unobserve(inst.el);
    inst.el.removeEventListener("pointerdown", inst.onDown);
    inst.el.removeEventListener("pointermove", inst.onMove);
    inst.el.removeEventListener("pointerup", inst.onUp);
    inst.el.removeEventListener("pointercancel", inst.onCancel);
    if (inst.oriOn) { window.removeEventListener("deviceorientation", inst.onOri); inst.oriOn = false; }
    if (R_.canvas?.parentNode === inst.el) R_.canvas.remove();
    inst.el.classList.remove("mc-on");
    inst.el.removeAttribute("role");
    if (cur === inst) cur = null;
  }

  function mount(el, opts = {}){
    if (!el) return null;
    if (cur && cur.el === el) return cur.handle;
    if (cur) detach(cur);
    const gl = initGL();
    const reduced = reducedMotion();
    const target = clamp01(opts.ratio ?? el.dataset.ratio);
    const inst = {
      el, gl: !!gl, reduced, dead: false, visible: true, running: false, raf: 0, last: 0, oriOn: false,
      tone: opts.tone || el.dataset.tone || "normal",
      from: shownRatio ?? target, target, t0: performance.now(),
      spin: 0, clock: 0, tx: 0, ty: 0, vx: 0, vy: 0, gx: 0, gy: 0, b0: null, g0: null, drag: null
    };
    inst.handle = {
      setRatio(r, tone){
        if (cur !== inst) return;
        const now = performance.now();
        inst.from = fillAt(inst, now);
        inst.t0 = now;
        inst.target = clamp01(r);
        if (tone) inst.tone = tone;
        if (inst.reduced) { draw(inst, now); return; }
        sync(inst);
      },
      destroy(){ if (cur === inst) detach(inst); }
    };

    inst.onOri = e => {
      if (e.beta == null || e.gamma == null) return;
      if (inst.b0 == null) { inst.b0 = e.beta; inst.g0 = e.gamma; }
      inst.gy = clampTilt((e.beta - inst.b0) * D2R);
      inst.gx = clampTilt((e.gamma - inst.g0) * D2R);
    };
    inst.onDown = e => {
      const r = inst.el.getBoundingClientRect();
      inst.el.setPointerCapture?.(e.pointerId);
      if (typeof window.DeviceOrientationEvent?.requestPermission === "function" && !R_.askedOri) {
        R_.askedOri = true;
        window.DeviceOrientationEvent.requestPermission().then(s => { if (s === "granted" && !inst.dead && !inst.reduced) attachOri(inst); }).catch(() => {});
      }
      inst.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, bx: inst.tx, by: inst.ty, w: r.width / 2 || 70, h: r.height / 2 || 100, moved: 0, t0: performance.now() };
    };
    inst.onMove = e => {
      const d = inst.drag;
      if (!d || e.pointerId !== d.id || inst.reduced) return;
      const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      d.moved = Math.max(d.moved, Math.hypot(dx, dy));
      d.x = clampTilt(d.bx + dx / d.w * TILT_MAX);
      d.y = clampTilt(d.by + dy / d.h * TILT_MAX);
    };
    inst.onUp = e => {
      const d = inst.drag;
      if (!d || e.pointerId !== d.id) return;
      inst.drag = null;
      if (d.moved < 6 && performance.now() - d.t0 < 400) tap(inst);
    };
    inst.onCancel = () => { inst.drag = null; };

    if (gl) {
      el.appendChild(R_.canvas);
      el.classList.add("mc-on");
      const label = el.querySelector("svg")?.getAttribute("aria-label");
      el.setAttribute("role", "img");
      if (label) el.setAttribute("aria-label", label);
      sizeCanvas(inst);
      el.addEventListener("pointerdown", inst.onDown);
      el.addEventListener("pointermove", inst.onMove);
      el.addEventListener("pointerup", inst.onUp);
      el.addEventListener("pointercancel", inst.onCancel);
      if (!inst.reduced && typeof window.DeviceOrientationEvent?.requestPermission !== "function") attachOri(inst);
      io ??= window.IntersectionObserver ? new IntersectionObserver(entries => {
        for (const en of entries) if (cur && en.target === cur.el) { cur.visible = en.isIntersecting; sync(cur); }
      }) : null;
      io?.observe(el);
    }
    cur = inst;
    if (gl) { draw(inst, performance.now()); sync(inst); }   // a reduced-motion page gets this one still frame
    return inst.handle;
  }

  // Mounts every new host the page renders, and lets go of the one that left the page.
  function scan(){
    if (cur && !cur.el.isConnected) detach(cur);
    const host = document.querySelector("[data-mana-crystal]:not([data-mc-mounted])");
    if (host) { host.dataset.mcMounted = "1"; mount(host); }
  }

  function init(){
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
    document.addEventListener("visibilitychange", () => { if (cur) sync(cur); });
    window.addEventListener("resize", () => { if (cur?.gl && !cur.dead) { sizeCanvas(cur); if (!cur.running) draw(cur, performance.now()); } });
  }
  window.ManaCrystal = { mount, levelFor };
  if (document.body) init(); else document.addEventListener("DOMContentLoaded", init, { once: true });
})();
