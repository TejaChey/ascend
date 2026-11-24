/* Liquid Navbar — ported from the Nimbus UI "Waterline" React component (guglielmogiannattasio.it) to
 * plain JS/Canvas/WebGL, the same way warp-carousel.js ported the Warp Carousel: the physics, the WebGL
 * water shader and the per-icon CSS micro-animations are kept as-is; only the React shell (hooks, JSX,
 * the SVG feDisplacementMap glass-refraction extra, which is the same kind of effect already flagged as
 * unreliable on Android WebView for the liquid-glass button) is dropped. The dock's own pill
 * (`.dock` — blur, border, shadow) already *is* the glass; this only adds the water blob that
 * stretches toward the active tab, splits into droplets on a long jump, and ripples on tap.
 */
const LiquidNav = (() => {

const PAD = 14; // canvas bleed around the pill, for shadows and ripples

const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG = `precision highp float;
uniform vec2 uRes;uniform float uDpr;uniform float uTime;uniform vec4 uPill;
uniform vec4 uBlob[6];uniform float uSy[6];uniform vec4 uRip[6];uniform vec3 uMouse;uniform float uDark;uniform float uAmb;uniform float uAlpha;uniform vec3 uTint;
float sdRB(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float sdCap(vec2 p,vec4 B,float sy){p-=B.xy;p.y/=sy;p.x=max(abs(p.x)-B.z,0.);return(length(p)-B.w)*min(1.,sy);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float dropD(vec2 p){float d=1e4;for(int i=0;i<6;i++){if(uBlob[i].w>.5){d=smin(d,sdCap(p,uBlob[i],uSy[i]),13.);}}return d;}
float pillD(vec2 p){vec2 h=uPill.zw*.5;return sdRB(p-uPill.xy-h,h,h.y);}
float lens(float d,float w){float t=clamp(-d/w,0.,1.);return sqrt(1.-(1.-t)*(1.-t));}
float waves(vec2 p){float w=0.;
 for(int i=0;i<6;i++){vec4 R=uRip[i];if(R.w>0.){float x=length(p-R.xy)-R.z*240.;w+=R.w*exp(-R.z*1.7)*sin(x*.3)*exp(-x*x/700.);}}
 vec2 m=p-uMouse.xy;w+=uMouse.z*3.6*exp(-dot(m,m)/1000.);
 w+=uAmb*(sin(p.x*.05+uTime*1.2)*.45+sin(p.x*.13-uTime*.85+p.y*.2)*.25);return w;}
float H(vec2 p){float dp=pillD(p);return lens(dp,uPill.w*.36)*2.4+lens(dropD(p),11.)*7.5+waves(p)*smoothstep(0.,7.,-dp);}
float caus(vec2 p,float t){vec2 q=p;float c=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.1+t),cos(q.x*1.3-t*.7))*.6;c+=1./(1.+16.*abs(sin(q.x)*sin(q.y)));}return c/3.;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
 float dp=pillD(p);float dd=dropD(p);
 float h0=H(p);vec3 n=normalize(vec3(h0-H(p+vec2(1.,0.)),h0-H(p+vec2(0.,1.)),1.));
 vec3 V=vec3(0.,0.,1.);
 float spec=pow(max(dot(reflect(-normalize(vec3(-.45,-.8,.85)),n),V),0.),70.);
 float spec2=pow(max(dot(reflect(-normalize(vec3(.6,.75,.7)),n),V),0.),22.)*.3;
 float fres=clamp((1.-n.z)*4.,0.,1.);
 vec3 irid=mix(uTint,vec3(1.),.5);
 float pm=smoothstep(1.,-1.,dp);float dm=smoothstep(1.,-1.,dd)*smoothstep(1.,-2.,dp);
 float sh=smoothstep(9.,-9.,dropD(p-vec2(0.,5.)))*(1.-dm)*pm*(.11+.07*uDark);
 vec3 c=uTint*.2*sh;float a=sh;
 float pa=clamp(pm*(fres*.35+spec*.6+spec2*.6),0.,1.);
 c=mix(vec3(1.),irid,.5*fres)*pa+c*(1.-pa);a=pa+a*(1.-pa);
 float th=lens(dd,11.);
 float cs=caus((p+n.xy*th*18.)*.085,uTime*.9);
 vec3 tint=mix(uTint,vec3(1.),.45);
 float rim=dm*(1.-smoothstep(0.,8.,-dd));
 float cres=dm*smoothstep(.12,.55,dot(n.xy,normalize(vec2(.55,.85))))*smoothstep(0.,3.,-dd);
 float body=.5+.5*clamp(-n.y*3.,-1.,1.);
 float da=dm*(.26+.14*body)*(1.-.35*uDark);vec3 dc=mix(tint,vec3(1.),body*.6);
 float la=rim*.22;vec3 lc=uTint*.8;dc=lc*la+dc*da*(1.-la);da=la+da*(1.-la);
 la=clamp(cres*.7+smoothstep(.6,1.,cs)*.08*th*dm,0.,1.);dc=vec3(1.)*la+dc*(1.-la);da=la+da*(1.-la);
 la=clamp(dm*(spec*1.2+spec2*.5),0.,1.);dc=vec3(1.)*la+dc*(1.-la);da=la+da*(1.-la);
 la=dm*smoothstep(-2.,0.,dd)*.4;dc=mix(vec3(1.),irid,.35)*la+dc*(1.-la);da=la+da*(1.-la);
 c=dc+c*(1.-da);a=da+a*(1.-da);
 gl_FragColor=vec4(c,a*uAlpha);
}`;

function initGL(canvas){
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(p, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const n of ["uRes", "uDpr", "uTime", "uPill", "uBlob", "uSy", "uRip", "uMouse", "uDark", "uAmb", "uAlpha", "uTint"]) u[n] = gl.getUniformLocation(p, n);
  return { gl, u };
}

function makeState(){
  return {
    a: { x: 0, v: 0 }, b: { x: 0, v: 0 },
    sy: { s: 1, v: 0 },
    lead: 0, lagFrom: 0,
    sats: [], rips: [],
    t: { x: 0, cy: 0, q: 0, r: 21 },
    q: 0,
    mouse: { x: 0, y: 0, s: 0, on: false },
    moving: false, split: false, ready: false,
    w: 0, h: 0, visible: true, reduce: false,
    raf: 0, last: 0, time: 0, glc: null,
  };
}

/* CSS: the glass pill is already the app's own .dock; this only adds the icon micro-animations
 * (unchanged from the reference) and the plain-div fallback blob for when WebGL isn't available. */
const NAV_CSS = `
.nv-water{position:absolute;z-index:0;pointer-events:none}
.nv-drop{display:none;position:absolute;border-radius:999px;z-index:0;pointer-events:none;will-change:transform,width;
  background:radial-gradient(120% 140% at 30% 0%,rgba(255,255,255,.2),rgba(255,255,255,0) 55%),rgba(var(--tint),.14);
  backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);
  box-shadow:inset 0 1px 1px rgba(255,255,255,.5),inset 0 -2px 6px rgba(var(--tint),.2),0 6px 16px -6px rgba(0,70,140,.3)}
nav.liquid-ready[data-gl="off"] .nv-drop{display:block}
.nv-ico{position:relative;display:inline-flex;flex:none}
.nv-ico svg{transition:transform .45s cubic-bezier(.3,1.6,.5,1)}
.nv-door{fill:transparent}
.nv-ico[data-fx="pop"] svg{animation:nvPop .5s cubic-bezier(.3,1.6,.5,1) both}
@keyframes nvPop{0%{transform:scale(.72)}60%{transform:scale(1.2)}100%{transform:scale(1)}}
.nv-ico[data-fx="spin"] svg{animation:nvSpin 1s cubic-bezier(.2,.75,.25,1) both}
@keyframes nvSpin{0%{transform:perspective(80px) rotateY(0)}100%{transform:perspective(80px) rotateY(360deg)}}
.nv-ico[data-fx="glow"] svg{animation:nvHop .8s cubic-bezier(.3,1.4,.5,1) both;transform-origin:50% 100%}
@keyframes nvHop{0%{transform:none}30%{transform:translateY(-5px) scale(1.04,.96)}55%{transform:translateY(0) scale(1.12,.88)}75%{transform:translateY(-2px) scale(.98,1.04)}100%{transform:none}}
.nv-ico[data-fx="glow"] .nv-door{animation:nvDoor 1.3s ease both}
@keyframes nvDoor{0%{fill:transparent}30%{fill:currentColor}100%{fill:transparent}}
.nv-ico[data-fx="wave"] svg{animation:nvWave .9s ease-in-out both;transform-origin:50% 92%}
@keyframes nvWave{0%{transform:none}20%{transform:rotate(-15deg)}40%{transform:rotate(12deg)}60%{transform:rotate(-8deg)}80%{transform:rotate(4deg)}100%{transform:none}}
.nv-ico[data-fx="drop"] svg{animation:nvDrop .95s cubic-bezier(.4,0,.3,1) both;transform-origin:50% 100%}
@keyframes nvDrop{0%{transform:none}26%{transform:translateY(-13px) scale(.88,1.12)}46%{transform:translateY(3px) scale(1.3,.68)}62%{transform:translateY(-3px) scale(.92,1.08)}80%{transform:translateY(0) scale(1.04,.97)}100%{transform:none}}
.nv-ico[data-fx="drop"]::before,.nv-ico[data-fx="drop"]::after{content:"";position:absolute;bottom:0;left:50%;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:currentColor;opacity:0;pointer-events:none}
.nv-ico[data-fx="drop"]::before{animation:nvSplashL .95s ease-out both}
.nv-ico[data-fx="drop"]::after{animation:nvSplashR .95s ease-out both}
@keyframes nvSplashL{0%,44%{opacity:0;transform:none}50%{opacity:.9;transform:translate(-5px,-6px)}75%,100%{opacity:0;transform:translate(-11px,1px) scale(.4)}}
@keyframes nvSplashR{0%,44%{opacity:0;transform:none}50%{opacity:.9;transform:translate(5px,-7px)}75%,100%{opacity:0;transform:translate(12px,1px) scale(.4)}}
@media (prefers-reduced-motion:reduce){.nv-ico svg,.nv-ico::before,.nv-ico::after,.nv-door{animation:none!important;transition:none}}
`;
let cssInjected = false;
function injectCss(){ if (cssInjected) return; cssInjected = true; const s = document.createElement("style"); s.textContent = NAV_CSS; document.head.appendChild(s); }

/**
 * Mounts the water-blob effect onto an existing nav bar. `navEl` already contains its buttons
 * (`itemSelector`, default ".nav") — this only adds a canvas layer behind them and wraps each
 * button's icon so it can play its `fx` animation on tap.
 * opts: { itemSelector, fx: string[] (one per item, by index), activeIndex, sound }
 * Returns { setActive(index), destroy() }.
 */
function mount(navEl, opts = {}){
  injectCss();
  const itemSelector = opts.itemSelector || ".nav";
  const items = Array.from(navEl.querySelectorAll(itemSelector));
  const fxList = opts.fx || [];
  const alpha = opts.alpha ?? 0.5;   // the bubble reads as glassy water, not an opaque blob
  const reduce = (() => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } })();

  // Wrap each item's icon svg in a .nv-ico span so the per-tap CSS animation has something to replay
  // (replaying needs a fresh element — toggling a class on the same node won't restart a keyframe).
  const icoWraps = items.map((btn, i) => {
    let svg = btn.querySelector("svg");
    if (!svg) return null;
    const wrap = document.createElement("span");
    wrap.className = "nv-ico";
    svg.parentNode.insertBefore(wrap, svg);
    wrap.appendChild(svg);
    return wrap;
  });

  // navEl (the .dock) is already position:fixed in CSS, which is itself a positioning context — don't
  // touch its own position or you'll fight the CSS that keeps it pinned to the bottom of the viewport.
  navEl.classList.add("liquid-ready");
  const canvas = document.createElement("canvas");
  canvas.className = "nv-water";
  canvas.setAttribute("aria-hidden", "true");
  navEl.insertBefore(canvas, navEl.firstChild);
  const dropEl = document.createElement("span");
  dropEl.className = "nv-drop";
  dropEl.setAttribute("aria-hidden", "true");
  navEl.insertBefore(dropEl, navEl.firstChild);

  const s = makeState();
  s.reduce = reduce;
  let current = opts.activeIndex || 0;
  let disposed = false;

  const resize = () => {
    const r = navEl.getBoundingClientRect();
    s.w = r.width; s.h = r.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = s.w + PAD * 2, H = s.h + PAD * 2;
    canvas.style.left = -PAD + "px"; canvas.style.top = -PAD + "px";
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
    }
  };

  const targetFor = (i) => {
    const el = items[i]; if (!el) return null;
    const navR = navEl.getBoundingClientRect(), r = el.getBoundingClientRect();
    return {
      cx: PAD + r.left - navR.left + r.width / 2,
      cy: PAD + r.top - navR.top + r.height / 2,
      q: Math.max(0, r.width / 2 - r.height / 2),
      r: r.height / 2,
    };
  };

  const measure = (jump) => {
    const T = s.t, tg = targetFor(current);
    if (!tg) return;
    T.r = tg.r; T.q = tg.q; T.cy = tg.cy;
    const nx = tg.cx;
    if (!s.ready) { s.a.x = s.b.x = nx; s.q = T.q; s.ready = true; }
    else if (jump && Math.abs(nx - T.x) > 0.5) {
      s.lead = Math.abs(nx - s.a.x) <= Math.abs(nx - s.b.x) ? 0 : 1;
      s.lagFrom = performance.now() + 70;
      s.moving = true; s.split = false;
    }
    T.x = nx;
  };

  const draw = () => {
    const T = s.t;
    const sep = Math.abs(s.a.x - s.b.x);
    const thin = Math.min(sep / (2 * (s.q + T.r) || 1), 1);
    const r = T.r * (1 - 0.3 * thin);
    if (s.glc) {
      const { gl: g, u } = s.glc;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      g.viewport(0, 0, g.drawingBufferWidth, g.drawingBufferHeight);
      g.uniform2f(u.uRes, s.w + PAD * 2, s.h + PAD * 2);
      g.uniform1f(u.uDpr, dpr);
      g.uniform1f(u.uTime, s.time);
      g.uniform4f(u.uPill, PAD, PAD, s.w, s.h);
      const blobs = new Float32Array(24);
      const sy = new Float32Array(6).fill(1);
      const head = s.lead === 0 ? s.a : s.b, tail = s.lead === 0 ? s.b : s.a;
      blobs.set([head.x, T.cy, s.q * (1 - 0.25 * thin), T.r * (1 - 0.12 * thin), tail.x, T.cy, s.q * (1 - 0.8 * thin), T.r * (1 - 0.5 * thin)], 0);
      sy[0] = sy[1] = s.sy.s;
      s.sats.slice(0, 4).forEach((d, i) => blobs.set([d.x, d.y, 0, d.r], 8 + i * 4));
      g.uniform4fv(u.uBlob, blobs);
      g.uniform1fv(u.uSy, sy);
      const rips = new Float32Array(24);
      s.rips.slice(-6).forEach((p, i) => rips.set([p.x, p.y, p.age, p.amp], i * 4));
      g.uniform4fv(u.uRip, rips);
      g.uniform3f(u.uMouse, s.mouse.x, s.mouse.y, s.mouse.s);
      g.uniform1f(u.uDark, 1);   // the dock is always a dark pill
      const tc = (getComputedStyle(navEl).getPropertyValue("--tint") || "").split(",").map(v => parseFloat(v) / 255);
      g.uniform3f(u.uTint, ...(tc.length === 3 && tc.every(Number.isFinite) ? tc : [0.04, 0.52, 1]));
      g.uniform1f(u.uAlpha, alpha);   // less opaque, so the dock's own glass shows through the blob
      g.uniform1f(u.uAmb, s.reduce ? 0 : 1);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT);
      g.drawArrays(g.TRIANGLES, 0, 3);
    } else {
      const left = Math.min(s.a.x, s.b.x) - s.q - r;
      const width = sep + 2 * (s.q + r);
      dropEl.style.width = width + "px";
      dropEl.style.height = T.r * 2 + "px";
      dropEl.style.top = T.cy - T.r + "px";
      dropEl.style.transform = `translateX(${left}px) scaleY(${s.sy.s})`;
    }
  };

  const step = (dt, now) => {
    const T = s.t;
    s.time += dt;
    s.q += (T.q - s.q) * Math.min(1, dt * 12);
    const bodies = [s.a, s.b];
    let still = true;
    if (s.reduce) {
      s.a.x = s.b.x = T.x; s.a.v = s.b.v = 0; s.sy.s = 1; s.sats = [];
    } else {
      bodies.forEach((B, i) => {
        const lead = i === s.lead;
        const k = lead ? 210 : 72, c = lead ? 25 : 13;
        const f = !lead && now < s.lagFrom ? 0.08 : 1;
        B.v += (k * (T.x - B.x) - c * B.v) * dt * f;
        B.x += B.v * dt;
        const lo = PAD + 6 + s.q + T.r - 3, hi = PAD + s.w - 6 - s.q - T.r + 3;
        if (B.x < lo || B.x > hi) { s.sy.v -= Math.min(Math.abs(B.v), 900) * 0.0016; B.x = Math.max(lo, Math.min(hi, B.x)); B.v *= -0.25; }
        if (Math.abs(T.x - B.x) > 0.3 || Math.abs(B.v) > 3) still = false;
      });
      const L = bodies[s.lead];
      const syT = 1 - 0.2 * Math.min(Math.abs(L.v) / 1500, 1);
      s.sy.v += (280 * (syT - s.sy.s) - 9 * s.sy.v) * dt;
      s.sy.s += s.sy.v * dt;
      if (Math.abs(s.sy.s - 1) > 0.002 || Math.abs(s.sy.v) > 0.02) still = false;
      const sep = Math.abs(s.a.x - s.b.x);
      const r = T.r * (1 - 0.3 * Math.min(sep / (2 * (T.q + T.r) || 1), 1));
      if (!s.split && s.moving && sep - 2 * T.q - 2 * r > -6) {
        s.split = true;
        const lo = bodies[1 - s.lead], hi = bodies[s.lead];
        [0.3, 0.5, 0.72].forEach((t, j) => {
          s.sats.push({
            x: lo.x + (hi.x - lo.x) * t + (Math.random() - 0.5) * 6,
            y: T.cy + (Math.random() - 0.5) * 10,
            vx: (lo.v + hi.v) * 0.45, vy: (Math.random() - 0.5) * 60,
            r: 5 + Math.random() * 3 - j * 0.5, k: 70 + Math.random() * 90,
          });
        });
      }
      s.sats = s.sats.filter((d) => {
        d.vx += (d.k * (T.x - d.x) - 9 * d.vx) * dt;
        d.vy += (90 * (T.cy - d.y) - 7 * d.vy) * dt;
        d.x += d.vx * dt; d.y += d.vy * dt;
        d.x = Math.max(PAD + 8 + d.r, Math.min(PAD + s.w - 8 - d.r, d.x));
        d.y = Math.max(T.cy - T.r + d.r, Math.min(T.cy + T.r - d.r, d.y));
        if (Math.abs(T.x - d.x) < T.q + T.r * 0.5) d.r -= dt * 26;
        return d.r > 0.6;
      });
      if (s.sats.length) still = false;
    }
    if (s.moving && still) { s.moving = false; if (s.split || !s.reduce) s.rips.push({ x: T.x, y: T.cy, age: 0, amp: s.split ? 1.2 : 0.7 }); }
    s.rips.forEach((p) => (p.age += dt));
    s.rips = s.rips.filter((p) => p.age < 2.4);
    const target = s.mouse.on ? 1 : 0;
    s.mouse.s += (target - s.mouse.s) * Math.min(1, dt * 7);
  };

  const loop = () => {
    if (s.raf) return;
    s.last = performance.now();
    const tick = (now) => {
      if (disposed) { s.raf = 0; return; }
      const dt = Math.min((now - s.last) / 1000, 1 / 30);
      s.last = now;
      step(dt, now);
      draw();
      const busy = s.moving || s.rips.length || s.sats.length || s.mouse.s > 0.01;
      if (s.visible && (!s.reduce || busy)) s.raf = requestAnimationFrame(tick);
      else s.raf = 0;
    };
    s.raf = requestAnimationFrame(tick);
  };

  s.glc = initGL(canvas);
  if (!s.glc) navEl.dataset.gl = "off"; else navEl.dataset.gl = "on";
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); s.glc = null; navEl.dataset.gl = "off"; });

  resize(); measure(false); loop();
  const ro = new ResizeObserver(() => { resize(); measure(false); draw(); });
  ro.observe(navEl);
  const io = new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (s.visible) loop(); });
  io.observe(navEl);
  const onVis = () => { s.visible = document.visibilityState === "visible"; if (s.visible) loop(); };
  document.addEventListener("visibilitychange", onVis);

  const local = (clientX, clientY) => { const r = navEl.getBoundingClientRect(); return { x: clientX - r.left + PAD, y: clientY - r.top + PAD }; };
  const onMove = (e) => { if (e.pointerType && e.pointerType !== "mouse") return; const p = local(e.clientX, e.clientY); s.mouse.x = p.x; s.mouse.y = p.y; s.mouse.on = true; loop(); };
  const onLeave = () => { s.mouse.on = false; loop(); };
  const onDown = (e) => { const p = local(e.clientX, e.clientY); if (!s.reduce) s.rips.push({ x: p.x, y: s.t.cy, age: 0, amp: 0.8 }); loop(); };
  navEl.addEventListener("pointermove", onMove);
  navEl.addEventListener("pointerleave", onLeave);
  navEl.addEventListener("pointerdown", onDown);

  let fxN = 0;
  function playFx(i){
    const wrap = icoWraps[i]; if (!wrap) return;
    const kind = fxList[i] || "pop";
    const svg = wrap.querySelector("svg");
    wrap.removeAttribute("data-fx");
    void wrap.offsetWidth;   // restart the keyframe
    wrap.dataset.fx = kind;
    fxN++;
  }

  return {
    setActive(i){
      if (i === current || i < 0 || i >= items.length) { current = i; return; }
      current = i;
      measure(true);
      playFx(i);
      loop();
    },
    destroy(){
      disposed = true;
      if (s.raf) cancelAnimationFrame(s.raf);
      ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      navEl.removeEventListener("pointermove", onMove);
      navEl.removeEventListener("pointerleave", onLeave);
      navEl.removeEventListener("pointerdown", onDown);
      if (s.glc) { s.glc.gl.deleteProgram(s.glc.gl.getParameter(s.glc.gl.CURRENT_PROGRAM)); }
      canvas.remove(); dropEl.remove();
    },
  };
}

return { mount };
})();
