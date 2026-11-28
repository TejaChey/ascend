/* Warp Carousel — ported from the Louis Studios React component (studios.lou15.com) to plain JS/Canvas/
 * WebGL so it runs inside Cheyme's single-file WebView app with no bundler. The math, the WebGL shader and
 * the Canvas 2D fallback are kept verbatim from the original; only the outer shell (React hooks, JSX,
 * TypeScript types) is replaced with a small imperative `mount(container, opts)` that returns a handle you
 * can `destroy()`. This is plain Canvas/WebGL — nothing about the visual effect needed React.
 */
const WarpCarousel = (() => {

const DEFAULT_FONT =
  '"Inter", "SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, system-ui, "Helvetica Neue", Arial, sans-serif';

/* ------------------------------------------------------------------ */
/* Geometry: measured from the reference and fitted frame by frame.    */
/* Stage units: the stage is 720 units wide; a card is 256 by 320.     */
/* ------------------------------------------------------------------ */

const CW = 256;
const CH = 320;
const CR = 10;
const FOCAL = 734.103;
const G = {
  qA: 0.46401,
  XLA: 165.774,
  zA: 35.354,
  psiA: 1.44638,
  a1: 1.31454,
  a2: 1.10948,
  qB: 0.74999,
  XB: 204.525,
  ZB: 355.405,
  bB: 0.69311,
  bE: 0.04614,
  vC: 203.134,
  aC: 229.260,
  kB: 0.01087,
  bP: 0.99129,
  qPR: 1.01828,
  bPL: 1.00920,
  qPL: 1.07139,
};

/** Pose of a card at ring offset q (0 front, +1 right, -1 left): centre x, depth behind the front plane, yaw. */
function poseAt(q0){
  let q = q0;
  if (Math.abs(q) < 1) q -= G.kB * Math.sin(Math.PI * q) ** 2;
  const s = q < 0 ? -1 : 1;
  const a = Math.abs(q);
  const half = CW / 2;
  if (a <= G.qA) {
    const t = a / G.qA;
    const xl = -half + (G.XLA + half) * Math.pow(t, G.a1);
    const zl = G.zA * t ** 4;
    const psi = G.psiA * Math.pow(t, G.a2);
    return [s * (xl + half * Math.cos(psi)), zl + half * Math.sin(psi), s * psi];
  }
  const dXL = ((G.XLA + half) * G.a1) / G.qA;
  const dZL = (G.zA * 4) / G.qA;
  const dps = (G.psiA * G.a2) / G.qA;
  // hinge (the edge away from the centre)
  let Hx, Hz;
  if (a <= G.qB) {
    const L = G.qB - G.qA;
    const t = (a - G.qA) / L;
    const hx = G.XLA + CW * Math.cos(G.psiA);
    const hz = G.zA + CW * Math.sin(G.psiA);
    const dhx = dXL - CW * Math.sin(G.psiA) * dps;
    const dhz = dZL + CW * Math.cos(G.psiA) * dps;
    const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
    const h10 = t ** 3 - 2 * t ** 2 + t;
    const h01 = -2 * t ** 3 + 3 * t ** 2;
    const h11 = t ** 3 - t ** 2;
    Hx = h00 * hx + h10 * L * dhx * G.bB + h01 * G.XB + h11 * L * G.vC * G.bE;
    Hz = h00 * hz + h10 * L * dhz * G.bB + h01 * G.ZB;
  } else {
    const d = a - G.qB;
    Hx = G.XB + G.vC * d + G.aC * d * d;
    Hz = G.ZB;
  }
  // yaw finishes later on the outgoing side, as in the reference
  const qP = s < 0 ? G.qPL : G.qPR;
  const bP = s < 0 ? G.bPL : G.bP;
  const LP = qP - G.qA;
  const tp = Math.min(1, (a - G.qA) / LP);
  const psi = (2 * tp ** 3 - 3 * tp ** 2 + 1) * G.psiA + (tp ** 3 - 2 * tp ** 2 + tp) * LP * dps * bP + (-2 * tp ** 3 + 3 * tp ** 2) * Math.PI;
  return [s * (Hx - half * Math.cos(psi)), Hz - half * Math.sin(psi), s * psi];
}

/* Spin curve: ring progress over one autoplay step, in reference frames (30 fps). */
const TK = [0, 3, 6, 8, 10, 11, 12, 13, 14, 16, 18, 21, 25, 30, 36, 45, 55, 70, 88, 110];
const TB = [0, 0.02175, 0.12069, 0.22549, 0.35493, 0.43254, 0.51436, 0.5952, 0.6751, 0.83199, 0.9709, 1.12669, 1.27958, 1.40975, 1.53561, 1.68385, 1.79183, 1.89191, 1.95233, 2];
const DRIFT = 0.06511; // the ring keeps creeping past rest by this much before the next spin
const REST_PHASE = 81.828; // where reference frame 1 sits inside a step, in frames
const STEP_FRAMES = 110;

const SLOPES = (() => {
  const n = TK.length;
  const h = TK.slice(1).map((x, i) => x - TK[i]);
  const dl = h.map((hi, i) => (TB[i + 1] - TB[i]) / hi);
  const d = new Array(n).fill(0);
  for (let k = 1; k < n - 1; k++) {
    if (dl[k - 1] * dl[k] <= 0) d[k] = 0;
    else {
      const w1 = 2 * h[k] + h[k - 1];
      const w2 = h[k] + 2 * h[k - 1];
      d[k] = (w1 + w2) / (w1 / dl[k - 1] + w2 / dl[k]);
    }
  }
  const v = (dl[0] + dl[n - 2]) / 2;
  d[0] = v;
  d[n - 1] = v;
  return d;
})();

/** Normalised spin curve over 110 reference frames: 0 at the start, 1 at the end, with the reference's slow creep at both ends. */
function spin(frames){
  if (frames <= 0) return 0;
  if (frames >= STEP_FRAMES) return 1;
  let i = 0;
  while (i < TK.length - 2 && frames > TK[i + 1]) i++;
  const h = TK[i + 1] - TK[i];
  const t = (frames - TK[i]) / h;
  const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
  const h10 = t ** 3 - 2 * t ** 2 + t;
  const h01 = -2 * t ** 3 + 3 * t ** 2;
  const h11 = t ** 3 - t ** 2;
  return (h00 * TB[i] + h10 * h * SLOPES[i] + h01 * TB[i + 1] + h11 * h * SLOPES[i + 1]) / 2;
}

/** The spin curve fitted into `n` frames: the fast part keeps its timing, only the slow tail stretches. */
function spinN(frames, n){
  if (n <= STEP_FRAMES + 0.5) return spin((frames * STEP_FRAMES) / Math.max(1, n));
  const knee = 80;
  if (frames <= knee) return spin(frames);
  return spin(knee + ((frames - knee) * (STEP_FRAMES - knee)) / (n - knee));
}

const LEAD = (STEP_FRAMES - REST_PHASE) / 30;


/* ------------------------------------------------------------------ */
/* Colour helpers                                                      */
/* ------------------------------------------------------------------ */

function parseColor(c, fallback = [0, 0, 0]){
  const s = (c || "").trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = h.split("").map((x) => x + x).join("");
    const n = parseInt(h.slice(0, 6), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map((x) => parseFloat(x));
    return [p[0] || 0, p[1] || 0, p[2] || 0];
  }
  if (typeof document !== "undefined" && s) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 1;
    const cx = cv.getContext("2d");
    if (cx) {
      cx.fillStyle = s;
      cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2]];
    }
  }
  return fallback;
}

function rgba(c, a){
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/* ------------------------------------------------------------------ */
/* Card painter                                                        */
/* ------------------------------------------------------------------ */

function bspline(t, out){
  const it = 1 - t;
  out[0] = (it * it * it) / 6;
  out[1] = (3 * t * t * t - 6 * t * t + 4) / 6;
  out[2] = (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6;
  out[3] = (t * t * t) / 6;
}

function meshGrid(mesh){
  const fallback = ["#1d1d3a", "#3b2f8f", "#2a6fd6", "#0d0d24"];
  const src = mesh && mesh.length ? mesh : fallback;
  const cols = src.map((c) => parseColor(c));
  const out = [];
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 6; i++) {
      if (cols.length === 42) out.push(cols[j * 6 + i]);
      else {
        const k = Math.min(cols.length - 1, Math.round(((j * 6 + i) / 41) * (cols.length - 1)));
        out.push(cols[k]);
      }
    }
  return out;
}

function paintMesh(ctx, w, h, mesh){
  const grid = meshGrid(mesh);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const wx = new Float32Array(w * 4);
  const ix = new Int32Array(w * 4);
  const tmp = [0, 0, 0, 0];
  for (let x = 0; x < w; x++) {
    const u = ((x + 0.5) / w) * 5;
    const i = Math.floor(u);
    bspline(u - i, tmp);
    for (let k = 0; k < 4; k++) {
      wx[x * 4 + k] = tmp[k];
      ix[x * 4 + k] = Math.min(5, Math.max(0, i - 1 + k));
    }
  }
  const row = new Float32Array(6 * 3);
  let seed = 1234567;
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h) * 6;
    const j = Math.floor(v);
    bspline(v - j, tmp);
    row.fill(0);
    for (let k = 0; k < 4; k++) {
      const jj = Math.min(6, Math.max(0, j - 1 + k));
      const wy = tmp[k];
      for (let i = 0; i < 6; i++) {
        const c = grid[jj * 6 + i];
        row[i * 3] += c[0] * wy;
        row[i * 3 + 1] += c[1] * wy;
        row[i * 3 + 2] += c[2] * wy;
      }
    }
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < 4; k++) {
        const wgt = wx[x * 4 + k];
        const i3 = ix[x * 4 + k] * 3;
        r += row[i3] * wgt;
        g += row[i3 + 1] * wgt;
        b += row[i3 + 2] * wgt;
      }
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const n = (seed / 0x7fffffff - 0.5) * 1.6;
      const o = (y * w + x) * 4;
      d[o] = r + n;
      d[o + 1] = g + n;
      d[o + 2] = b + n;
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function fontStr(weight, px, family){
  return `${weight} ${px}px ${family}`;
}

/** Font size whose digit cap height equals `cap` pixels. */
function sizeForCap(ctx, weight, family, cap, sample = "0"){
  ctx.font = fontStr(weight, 100, family);
  const m = ctx.measureText(sample);
  const asc = m.actualBoundingBoxAscent || 71;
  return (cap / asc) * 100;
}

/* Hunter card faces (docs/15 T15). A card's `frame` picks its ornaments: "system" (navy glass, cyan corner brackets,
   a header box), "shadow" (violet), "gate" (crimson), "trophy" (gold). Titles are Cinzel caps once the face has loaded
   (index.html waits for it before a carousel mounts), Jost otherwise. Cards are drawn in card units (256 x 320). */
const JOST = '"Jost", "Helvetica Neue", Arial, sans-serif';
const CINZEL = '"Jost", sans-serif';   // the name is kept; the face is Jost again
const FRAME_RGB = { system: "100,210,255", shadow: "154,107,255", gate: "232,23,60", trophy: "255,196,70" };
const BONE = [241, 233, 218];

function titleFace(){
  try {
    return typeof document !== "undefined" && document.fonts && !document.fonts.check('600 20px "Jost"') ? JOST : CINZEL;
  } catch { return JOST; }
}

/* The stat's colour bleeding in from the bottom-right corner, dark (25%), over the navy glass. */
function paintGlass(ctx, w, h, card){
  const c = parseColor(card.glow || "#64d2ff");
  const g = ctx.createRadialGradient(w, h, 0, w, h, w * 0.95);
  g.addColorStop(0, rgba(c, 0.25));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/* L-shaped corner brackets on a rectangle. */
function brackets(ctx, x0, y0, x1, y1, len){
  ctx.beginPath();
  ctx.moveTo(x0, y0 + len); ctx.lineTo(x0, y0); ctx.lineTo(x0 + len, y0);
  ctx.moveTo(x1 - len, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + len);
  ctx.moveTo(x1, y1 - len); ctx.lineTo(x1, y1); ctx.lineTo(x1 - len, y1);
  ctx.moveTo(x0 + len, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - len);
  ctx.stroke();
}

/* The header box: the stat's abbreviation, or "Level N" on a locked card. */
function headerBox(ctx, card, x, rgb){
  if (!card.tag) return;
  const text = String(card.tag).toUpperCase();
  ctx.font = fontStr(600, 11, CINZEL);
  const bw = ctx.measureText(text).width + 20;
  ctx.fillStyle = `rgba(${rgb}, 0.1)`;
  ctx.fillRect(x, 18, bw, 22);
  ctx.strokeStyle = `rgba(${rgb}, 0.8)`;
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x + 0.5, 18.5, bw - 1, 21);
  ctx.fillStyle = rgba(BONE, 0.96);
  ctx.textAlign = "center";
  ctx.fillText(text, x + bw / 2, 33);
  ctx.textAlign = "left";
}

function systemFrame(ctx, card){
  ctx.strokeStyle = `rgba(${FRAME_RGB.system}, 0.5)`;
  ctx.lineWidth = 0.8;
  ctx.strokeRect(6.5, 6.5, 243, 307);
  ctx.strokeStyle = `rgba(${FRAME_RGB.system}, 0.95)`;
  ctx.lineWidth = 1.6;
  brackets(ctx, 3, 3, 253, 317, 16);
  headerBox(ctx, card, 17, FRAME_RGB.system);
}

/* The Gate frame: a double border, arcs in the inner corners, a shield with the tier (army) or a diamond,
   and an HP line along the bottom edge for bosses (card.hp, 0 to 1). */
function gateFrame(ctx, card, rgb){
  ctx.strokeStyle = `rgba(${rgb}, 1)`;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(5, 5, 246, 310, 14); ctx.stroke();
  ctx.strokeStyle = `rgba(${rgb}, 0.45)`;
  ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.roundRect(10.5, 10.5, 235, 299, 10); ctx.stroke();
  ctx.strokeStyle = `rgba(${rgb}, 1)`;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(20, 20, 9, Math.PI, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(236, 20, 9, Math.PI * 1.5, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(236, 300, 9, 0, Math.PI * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(20, 300, 9, Math.PI * 0.5, Math.PI); ctx.stroke();
  if (card.tier) {
    ctx.beginPath();
    ctx.moveTo(115, 4); ctx.lineTo(141, 4); ctx.lineTo(141, 18);
    ctx.quadraticCurveTo(141, 30, 128, 37); ctx.quadraticCurveTo(115, 30, 115, 18);
    ctx.closePath();
    ctx.fillStyle = "rgba(8, 6, 16, 0.92)";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = rgba(BONE, 0.96);
    ctx.font = fontStr(700, 11, CINZEL);
    ctx.textAlign = "center";
    ctx.fillText(card.tier, 128, 23);
    ctx.textAlign = "left";
  } else {
    ctx.beginPath();
    ctx.moveTo(128, 7); ctx.lineTo(135, 14); ctx.lineTo(128, 21); ctx.lineTo(121, 14);
    ctx.closePath();
    ctx.fillStyle = `rgba(${rgb}, 1)`;
    ctx.fill();
  }
  if (typeof card.hp === "number") {
    const hp = Math.max(0, Math.min(1, card.hp));
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(22, 303, 212, 2.5);
    ctx.fillStyle = `rgba(${rgb}, 1)`;
    ctx.fillRect(22, 303, 212 * hp, 2.5);
  }
  headerBox(ctx, card, 34, rgb);
}

/* A locked card's art: a plain silhouette, drawn under the frame at 35%. */
function silhouette(ctx){
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.beginPath(); ctx.arc(128, 128, 24, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(128, 206, 58, 52, 0, Math.PI, Math.PI * 2); ctx.fill();
}

/* Draws the frame for a card. Expects the card-unit transform (k) to be set. */
function drawFrame(ctx, card){
  const f = card.frame;
  if (!f) return;
  ctx.save();
  if (card.locked) {
    ctx.globalAlpha = 0.35;
    if (!card.image) silhouette(ctx);
  }
  if (f === "system") systemFrame(ctx, card);
  else gateFrame(ctx, card, FRAME_RGB[f] || FRAME_RGB.gate);
  ctx.restore();
}

/* The footer, wrapped onto up to two lines so a long drop or "represents" string isn't cut off. */
function drawFooter(ctx, text, y){
  if (!text) return;
  const fp = sizeForCap(ctx, 300, JOST, 11, "H");
  ctx.font = fontStr(300, fp, JOST);
  ctx.fillStyle = rgba(BONE, 0.78);
  const words = String(text).split(" ");
  let line = "";
  const out = [];
  for (const word of words) {
    const t = line ? line + " " + word : word;
    if (ctx.measureText(t).width > CW - 34 && line) { out.push(line); line = word; }
    else line = t;
  }
  out.push(line);
  out.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 17, y + i * 14));
}

function paintCard(cv, card, family){
  const w = cv.width;
  const h = cv.height;
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const k = w / CW;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  paintMesh(ctx, w, h, card.mesh);
  if (card.frame === "system") paintGlass(ctx, w, h, card);
  if (card.frame) family = JOST;

  // Portrait mode (Shadow Army / Trophies): a photo fills the card, same frame and type as the
  // numeral cards so the three strips read as one system, just with an image instead of a stat.
  if (card.image){
    const iw = card.image.naturalWidth || card.image.width;
    const ih = card.image.naturalHeight || card.image.height;
    if (iw && ih){
      const cardAr = w / h, imgAr = iw / ih;
      let sx, sy, sw, sh;
      if (imgAr > cardAr) { sh = ih; sw = ih * cardAr; sx = (iw - sw) / 2; sy = 0; }
      else { sw = iw; sh = iw / cardAr; sx = 0; sy = (ih - sh) / 2; }
      ctx.drawImage(card.image, sx, sy, sw, sh, 0, 0, w, h);
    }
    const scrim = ctx.createLinearGradient(0, h * 0.55, 0, h);
    scrim.addColorStop(0, "rgba(5,6,10,0)");
    scrim.addColorStop(1, "rgba(5,6,10,0.92)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.textBaseline = "alphabetic";
    drawFrame(ctx, card);
    const tp = sizeForCap(ctx, 700, titleFace(), 15, "H");
    ctx.font = fontStr(700, tp, titleFace());
    ctx.fillStyle = rgba(BONE, 0.96);
    ctx.fillText(String(card.title || "").toUpperCase(), 17, 262);
    drawFooter(ctx, card.footer, 282);
    return;
  }

  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.textBaseline = "alphabetic";
  const white = [255, 255, 255];
  const accent = parseColor(card.accent || "#ffffff");
  drawFrame(ctx, card);

  // title (the stat name, Cinzel caps in bone) and footer
  const face = titleFace();
  const titlePx = sizeForCap(ctx, 700, face, 15, "H");
  ctx.font = fontStr(700, titlePx, face);
  ctx.fillStyle = rgba(BONE, 0.96);
  const lines = (card.title || "").split("\n");
  lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln.toUpperCase(), 17, 72 + i * 20));
  drawFooter(ctx, card.footer, 282);

  // numeral
  const big = sizeForCap(ctx, 300, family, 40);
  const unitPx = big * 0.31;
  ctx.font = fontStr(300, big, family);
  const value = card.value || "";
  const vw = ctx.measureText(value).width;
  ctx.font = fontStr(300, unitPx, family);
  const uw = card.unit ? ctx.measureText(card.unit).width + 4 : 0;
  const detail = card.detail || "none";
  const centre = detail === "wave" ? 112 : detail === "cross" ? 106 : 127;
  const x0 = centre - (vw + uw) / 2 + (detail === "cross" ? uw / 2 : 0);
  const n0 = parseColor((card.numeral && card.numeral[0]) || "#ffffff");
  const n1 = parseColor((card.numeral && card.numeral[1]) || "#ffffff");
  const grad = ctx.createLinearGradient(x0, 0, x0 + vw, 0);
  grad.addColorStop(0, rgba(n0, 1));
  grad.addColorStop(1, rgba(n1, 1));

  // detail under the numeral (drawn first so the numeral sits on top)
  if (detail === "ring") {
    const cx0 = 126, cy0 = 156;
    for (let i = 0; i < 132; i++) {
      const a = (i / 132) * Math.PI * 2 - Math.PI / 2;
      const seedLen = 0.5 + 0.5 * Math.sin(i * 12.9898) * Math.sin(i * 4.1414 + 1.3);
      const top = 0.5 + 0.5 * Math.cos(a + Math.PI / 2);
      const len = 4 + 4.5 * Math.abs(seedLen) + 2 * top;
      const fade = 0.22 + 0.5 * top * top;
      ctx.strokeStyle = rgba(accent, fade);
      ctx.lineWidth = 1.0 + 0.7 * top;
      const r1 = 68;
      ctx.beginPath();
      ctx.moveTo(cx0 + Math.cos(a) * r1, cy0 + Math.sin(a) * r1);
      ctx.lineTo(cx0 + Math.cos(a) * (r1 + len), cy0 + Math.sin(a) * (r1 + len));
      ctx.stroke();
    }
  } else if (detail === "slider") {
    const pct = Math.max(0, Math.min(100, parseFloat(value) || 0)) / 100;
    const xa = 24, xb = 232, y = 197.5;
    const kx = xa + 4 + (xb - xa - 8) * pct * 0.86;
    const lg = ctx.createLinearGradient(xa, 0, xb, 0);
    lg.addColorStop(0, rgba(accent, 0.15));
    lg.addColorStop(Math.max(0.01, (kx - xa) / (xb - xa)), rgba(accent, 0.85));
    lg.addColorStop(1, rgba(accent, 0.35));
    ctx.fillStyle = lg;
    ctx.fillRect(xa, y - 0.6, xb - xa, 1.2);
    ctx.save();
    ctx.shadowColor = rgba(accent, 0.95);
    ctx.shadowBlur = 9 * k;
    ctx.fillStyle = rgba(white, 1);
    ctx.beginPath();
    ctx.arc(kx, y, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const lab = card.labels || [];
    const lpx = sizeForCap(ctx, 400, family, 5.2, "H");
    ctx.font = fontStr(400, lpx, family);
    ctx.fillStyle = rgba(white, 0.6);
    if (lab[0]) ctx.fillText(lab[0], 14, 208);
    if (lab[1]) {
      ctx.textAlign = "right";
      ctx.fillText(lab[1], 230, 208);
      ctx.textAlign = "left";
    }
  } else if (detail === "wave") {
    ctx.fillStyle = "rgba(20, 0, 8, 0.32)";
    ctx.beginPath();
    ctx.arc(27, 157, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(white, 0.75);
    ctx.lineWidth = 0.9;
    const plus = (px, py, r) => {
      ctx.beginPath();
      ctx.moveTo(px - r, py);
      ctx.lineTo(px + r, py);
      ctx.moveTo(px, py - r);
      ctx.lineTo(px, py + r);
      ctx.stroke();
    };
    plus(27, 157, 3);
    plus(199, 157, 3);
    for (let i = 0; i < 56; i++) {
      const x = 43 + i * 3;
      const r1 = Math.abs(Math.sin(i * 1.7 + 0.4) * Math.cos(i * 0.53));
      const hh = 1.5 + 6.5 * r1;
      const mark = i === 23;
      ctx.fillStyle = mark ? rgba(accent, 0.95) : rgba(white, 0.3);
      ctx.fillRect(x, 204 - (mark ? 8 : hh), mark ? 1.4 : 0.9, mark ? 16 : hh * 2);
    }
  } else if (detail === "cross") {
    ctx.fillStyle = rgba(white, 0.28);
    ctx.fillRect(105.5, 66, 0.8, 182);
    ctx.fillRect(12, 156.5, 186, 0.8);
    const lab = card.labels || [];
    ctx.font = fontStr(300, big * 0.72, family);
    ctx.fillStyle = rgba(white, 0.07);
    ctx.textAlign = "center";
    ctx.fillText(String(Math.max(0, (parseFloat(value) || 0) - 8)), 106, 122);
    ctx.textAlign = "left";
    const badge = (x, y, t) => {
      ctx.fillStyle = "rgba(10, 0, 30, 0.35)";
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(white, 0.7);
      ctx.font = fontStr(500, 4.2, family);
      ctx.textAlign = "center";
      ctx.fillText(t, x, y + 1.5);
      ctx.textAlign = "left";
    };
    if (lab[1]) badge(28, 137, lab[1]);
    if (lab[2]) badge(181, 170, lab[2]);
    if (lab[0]) {
      ctx.font = fontStr(400, 5.2, family);
      const tw = ctx.measureText(lab[0]).width;
      const px = 208 - tw - 10;
      ctx.fillStyle = rgba(white, 0.1);
      ctx.beginPath();
      ctx.roundRect(px, 25, tw + 10, 11, 3);
      ctx.fill();
      ctx.fillStyle = rgba(white, 0.55);
      ctx.fillText(lab[0], px + 5, 32.5);
    }
  }

  ctx.save();
  ctx.shadowColor = card.frame === "system" ? rgba(n0, 0.6) : rgba(n1, 0.35);
  ctx.shadowBlur = (card.frame === "system" ? 16 : 10) * k;
  ctx.font = fontStr(300, big, family);
  ctx.fillStyle = grad;
  ctx.fillText(value, x0, 181);
  if (card.unit) {
    ctx.font = fontStr(300, unitPx, family);
    ctx.fillStyle = rgba(n1, 1);
    ctx.fillText(card.unit, x0 + vw + 4, 181 - 40 + unitPx * 0.72);
  }
  ctx.restore();
}

/**
 * The glow a card casts above and below the ring, as one whole soft ellipse: [centre u, half width, strength].
 */
function glowShape(pose){
  const [px, pz, ps] = pose;
  const c = Math.cos(ps);
  const sn = Math.sin(ps);
  if (c <= 0.02) return [0, 1, 0];
  const A = px;
  const B = FOCAL + pz;
  const tNear = B - 0.5 * CW * Math.abs(sn);
  let m = 0, mx = 0, mxx = 0;
  for (let u = -360; u <= 360; u += 3) {
    const h = Math.exp(-((Math.abs(u - 9) / 138) ** 4));
    if (h < 0.003) continue;
    const k = u / 1.8 / FOCAL;
    const den = sn * k - c;
    if (Math.abs(den) < 1e-4) continue;
    const s = (A - B * k) / den;
    const t = B + s * sn;
    if (t < 4) continue;
    if ((u / 1.8 / FOCAL) * t * sn - t * c >= 0) continue;
    const dsdk = (B * c - A * sn) / (den * den);
    const soft = Math.min(Math.abs(dsdk / FOCAL) * 2.2, 40) + 0.5;
    const cov = Math.max(0, Math.min(1, (CW * 0.5 - Math.abs(s)) / soft + 0.5));
    if (cov <= 0) continue;
    const near = Math.min(1, FOCAL / t);
    const rel = Math.exp(-((Math.max(t - tNear, 0) / 36) ** 1.5));
    const w = cov * near * near * rel * c * h;
    m += w;
    mx += w * u;
    mxx += w * u * u;
  }
  if (m < 0.5) return [0, 1, 0];
  const mu = mx / m;
  const sd = Math.sqrt(Math.max(1, mxx / m - mu * mu));
  const r = Math.max(6, sd / 0.581);
  return [mu, r, (m * 3) / (1.813 * r)];
}

/* ------------------------------------------------------------------ */
/* WebGL renderer                                                      */
/* ------------------------------------------------------------------ */

const VERT = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform vec2 uRes;
uniform float uUnit;
uniform vec4 uPose[8];
uniform vec3 uGlowCol[8];
uniform vec3 uGlowShape[8];
uniform vec3 uBg;
uniform float uWarp;
uniform float uMix;
out vec4 outColor;

const float F = ${FOCAL.toFixed(2)};
const float CW = ${CW.toFixed(1)};
const float CH = ${CH.toFixed(1)};
const float CR = ${CR.toFixed(1)};

float lensH(float a){
  if (a <= 232.0) return a;
  float k[9] = float[9](232.0, 238.0, 245.0, 253.0, 262.0, 275.0, 295.0, 325.0, 360.0);
  float d[9] = float[9](1.1759, 1.0671, 1.0156, 1.0965, 0.6487, 0.2700, -0.1991, -0.4782, -0.0318);
  float s = 232.0;
  for (int i = 0; i < 8; i++){
    if (a <= k[i]) break;
    float x = min(a, k[i+1]);
    float t = (x - k[i]) / (k[i+1] - k[i]);
    s += (x - k[i]) * mix(1.0, mix(d[i], d[i+1], t * 0.5), uWarp);
  }
  if (a > 360.0) s += (a - 360.0) * mix(1.0, d[8], uWarp);
  return s;
}
float lensS(float a){
  float t = clamp((a - 262.0) / 93.0, 0.0, 2.0);
  return 1.0 + uWarp * (0.42 * pow(t, 1.5) + 0.045 * smoothstep(320.0, 360.0, a));
}

float sdRound(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec4 shadeCard(vec4 pose, vec2 ps, float fx, float fy, out float depth){
  depth = 1e9;
  if (pose.w < 0.0) return vec4(0.0);
  float k = ps.x / F;
  float c = cos(pose.z), sn = sin(pose.z);
  float den = sn * k - c;
  if (abs(den) < 1e-5) return vec4(0.0);
  float A = pose.x, B = F + pose.y;
  float s = (A - B * k) / den;
  float t = B + s * sn;
  if (t < 4.0) return vec4(0.0);
  float y = t * ps.y / F;
  float dsdk = (B * c - A * sn) / (den * den);
  float fs = min(abs(dsdk / F) * fx, 48.0);
  float fyc = min(t / F * fy, 48.0);
  vec2 p = vec2(s, y);
  float d = sdRound(p, vec2(CW, CH) * 0.5, CR);
  vec2 q = abs(p) - vec2(CW, CH) * 0.5 + CR;
  vec2 n = q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  if (q.x > 0.0 && q.y > 0.0) n = normalize(q);
  float fp = length(vec2(fs * n.x, fyc * n.y)) + 1e-4;
  if (d > fp) return vec4(0.0);
  float cov = clamp(0.5 - d / fp, 0.0, 1.0);
  if (cov <= 0.0) return vec4(0.0);
  vec2 uv = vec2(s / CW + 0.5, 0.5 - y / CH);
  vec4 tex = textureGrad(uTex, vec3(uv, pose.w), vec2(fs / CW, 0.0), vec2(0.0, fyc / CH));
  depth = t;
  return vec4(tex.rgb, 1.0) * cov;
}

vec4 scene(vec2 ps, float fx, float fy, int base){
  vec4 col[4];
  float dep[4];
  for (int i = 0; i < 4; i++) col[i] = shadeCard(uPose[base + i], ps, fx, fy, dep[i]);
  for (int i = 0; i < 3; i++)
    for (int j = 0; j < 3; j++)
      if (j < 3 - i && dep[j] > dep[j+1]) {
        float td = dep[j]; dep[j] = dep[j+1]; dep[j+1] = td;
        vec4 tc = col[j]; col[j] = col[j+1]; col[j+1] = tc;
      }
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 4; i++) acc += (1.0 - acc.a) * col[i];
  return acc;
}

vec4 glowAt(vec2 pu, float halfH, int base){
  vec4 sum = vec4(0.0);
  float gH = min(halfH, 288.0);
  float dy = min(abs((gH - 11.0) - pu.y), abs(pu.y + (gH - 12.0)));
  if (dy > 40.0) return sum;
  for (int i = 0; i < 4; i++){
    vec3 sh = uGlowShape[base + i];
    if (sh.z <= 0.0) continue;
    float E = exp(-pow(abs(pu.x - sh.x) / sh.y, 4.0));
    if (E < 0.002) continue;
    float v = exp(-pow(dy / (18.5 * (0.45 + 0.55 * sqrt(E))), 3.0));
    float w = sh.z * E * v;
    sum += vec4(uGlowCol[base + i] * w, w);
  }
  return sum;
}

/* rgb unchanged from the original (still blended against uBg, so the card/glow math is bit-for-bit
 * what already shipped); .a is new — the real coverage at this pixel, so main() can strip uBg back out
 * and hand the browser a true straight-alpha pixel instead of an opaque rectangle. */
vec4 stage(vec2 pu, float halfH, int base){
  vec4 g = glowAt(pu, halfH, base);
  if (g.a <= 0.0) return vec4(uBg, 0.0);
  float I = clamp(g.a, 0.0, 1.0);
  vec3 drop = uBg - g.rgb / g.a;
  return vec4(uBg - drop * pow(vec3(I), vec3(0.8, 1.6, 1.0)), I);
}

vec4 render(vec2 pu, float halfH, int base){
  float au = min(abs(pu.x), 360.0);
  float px = 1.0 / uUnit;
  vec4 bgv = stage(pu, halfH, base);
  vec3 bg = bgv.rgb;
  if (au < 236.0 || uWarp <= 0.0) {
    vec4 c = scene(pu, px, px, base);
    float a = c.a + (1.0 - c.a) * bgv.a;
    return vec4(c.rgb + (1.0 - c.a) * bg, a);
  }
  float e = 0.064 * uWarp * smoothstep(275.0, 360.0, au);
  float S0 = lensS(au);
  float sg = pu.x < 0.0 ? -1.0 : 1.0;
  float blur = 1.0 + 30.0 * pow(smoothstep(240.0, 340.0, au), 1.5) * uWarp;
  float fyb = 1.0 + 15.0 * smoothstep(280.0, 352.0, au) * uWarp;
  float gain = 1.0 + 0.17 * smoothstep(285.0, 350.0, au) * uWarp;
  vec3 acc; float accA = bgv.a;
  for (int ch = 0; ch < 3; ch++){
    float off = uWarp * (ch == 0 ? -20.92 : (ch == 1 ? 0.0 : 11.91));
    float h = lensH(au) + off * smoothstep(289.8, 344.9, au);
    float h0 = lensH(au - 0.5) + off * smoothstep(289.8, 344.9, au - 0.5);
    float h1 = lensH(au + 0.5) + off * smoothstep(289.8, 344.9, au + 0.5);
    float fx = px * max(abs(h1 - h0), 0.02) * blur;
    float S = S0 * (ch == 0 ? 1.0 + e : (ch == 1 ? 1.0 : 1.0 - e));
    vec4 c = scene(vec2(sg * h, pu.y / S), fx, px / S * fyb, base);
    c.rgb = min(c.rgb * gain, vec3(c.a));
    acc[ch] = (c.rgb + (1.0 - c.a) * bg)[ch];
    if (ch == 1) accA = c.a + (1.0 - c.a) * bgv.a;   // the centre channel stands in for all three
  }
  return vec4(acc, accA);
}

void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 pu = (fc - 0.5 * uRes) / uUnit;
  float halfH = 0.5 * uRes.y / uUnit;
  vec4 col = render(pu, halfH, 0);
  if (uMix > 0.0) col = mix(col, render(pu, halfH, 4), uMix);
  // col.rgb was composited as if uBg were opaque behind it (same formula the shader always used);
  // strip that back out now that we have real coverage, so empty space is truly transparent, not a
  // solid rectangle, and the actual page (with its own HUD background) shows through underneath.
  float a = clamp(col.a, 0.0, 1.0);
  vec3 straight = a > 0.002 ? (col.rgb - (1.0 - a) * uBg) / a : uBg;
  outColor = vec4(straight, a);
}`;

function createGL(canvas){
  // alpha:true + straight (non-premultiplied) output, so empty space is real transparency and the
  // page's own background shows through instead of a solid uBg-coloured rectangle behind the cards.
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "aPos");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(prog));
    return null;
  }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  const loc = {};
  for (const n of ["uTex", "uRes", "uUnit", "uPose", "uGlowCol", "uGlowShape", "uBg", "uWarp", "uMix"]) loc[n] = gl.getUniformLocation(prog, n);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  tex.aniso = aniso;
  return { gl, prog, tex, loc, layers: 0, texW: 0 };
}

function uploadCards(st, canvases){
  const { gl, tex } = st;
  const w = canvases[0].width;
  const h = canvases[0].height;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, w, h, canvases.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  canvases.forEach((cv, i) => {
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  });
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = tex.aniso;
  if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  st.layers = canvases.length;
  st.texW = w;
}

/* ------------------------------------------------------------------ */
/* Canvas 2D fallback: per-strip affine approximation, no lens blur.   */
/* ------------------------------------------------------------------ */

function drawFallback(ctx, w, h, unit, poses, canvases, bg, glows){
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);   // transparent, not an opaque bg rect — same "no box" fix as the WebGL path
  const gH = Math.min(h / 2 / unit, 288);
  for (const p of poses) {
    if (p.layer < 0 || !glows) continue;
    const [mu, r, amp] = glowShape(p.pose);
    const a = Math.min(1, amp) * 0.9;
    if (a < 0.01) continue;
    const rx = r * 1.35 * unit;
    const col = glows[p.layer] || [127, 208, 240];
    const rgb = `${col[0]}, ${col[1]}, ${col[2]}`;
    for (const yy of [h / 2 - (gH - 11) * unit, h / 2 + (gH - 12) * unit]) {
      ctx.save();
      ctx.translate(w / 2 + mu * unit, yy);
      ctx.scale(1, (20 * unit) / rx);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      rg.addColorStop(0, `rgba(${rgb}, ${a})`);
      rg.addColorStop(0.55, `rgba(${rgb}, ${a * 0.55})`);
      rg.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
      ctx.restore();
    }
  }
  const proj = (X, Zb, Y) => {
    const D = FOCAL + Zb;
    return [w / 2 + ((X * FOCAL) / D) * unit, h / 2 - ((Y * FOCAL) / D) * unit];
  };
  const items = poses
    .filter((p) => p.layer >= 0)
    .map((p) => ({ ...p, depth: p.pose[1] }))
    .sort((a, b) => b.depth - a.depth);
  const strips = 32;
  const eps = 1.5 / Math.max(unit, 0.25);
  const half = CW / 2;
  const edgeY = (sv) => {
    const dx = Math.abs(sv) - (half - CR);
    if (dx <= 0) return CH / 2;
    return CH / 2 - CR + Math.sqrt(Math.max(0, CR * CR - Math.min(dx, CR) ** 2));
  };
  for (const it of items) {
    const [cx, zb, psi] = it.pose;
    const cv = canvases[it.layer];
    if (!cv) continue;
    const tpu = cv.width / CW;
    const cs = Math.cos(psi);
    const sn = Math.sin(psi);
    const at = (sv, y) => proj(cx + sv * cs, zb + sv * sn, y);
    for (let i = 0; i < strips; i++) {
      const s0 = -half + (CW * i) / strips - (i > 0 ? eps : 0);
      const s1 = -half + (CW * (i + 1)) / strips + (i < strips - 1 ? eps : 0);
      if (FOCAL + zb + s0 * sn < 10 || FOCAL + zb + s1 * sn < 10) continue;
      const n = Math.abs(s0) > half - CR - 1 || Math.abs(s1) > half - CR - 1 ? 6 : 1;
      ctx.save();
      ctx.beginPath();
      for (let k = 0; k <= n; k++) {
        const sv = Math.max(-half, Math.min(half, s0 + ((s1 - s0) * k) / n));
        const pt = at(sv, edgeY(sv));
        if (k === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      for (let k = n; k >= 0; k--) {
        const sv = Math.max(-half, Math.min(half, s0 + ((s1 - s0) * k) / n));
        const pt = at(sv, -edgeY(sv));
        ctx.lineTo(pt[0], pt[1]);
      }
      ctx.closePath();
      ctx.clip();
      const sm = (s0 + s1) / 2;
      const tl = at(s0, CH / 2);
      const tr = at(s1, CH / 2);
      const mt = at(sm, CH / 2);
      const mb = at(sm, -CH / 2);
      const sx0 = (s0 + half) * tpu;
      const sw = (s1 - s0) * tpu;
      const ov = 1.025;
      const a = (tr[0] - tl[0]) / sw;
      const b = (tr[1] - tl[1]) / sw;
      const c = ((mb[0] - mt[0]) / cv.height) * ov;
      const d = ((mb[1] - mt[1]) / cv.height) * ov;
      const smx = (sm + half) * tpu;
      const ox = (mt[0] + mb[0]) / 2 - a * smx - c * (cv.height / 2);
      const oy = (mt[1] + mb[1]) / 2 - b * smx - d * (cv.height / 2);
      ctx.setTransform(a, b, c, d, ox, oy);
      const x0 = Math.max(0, sx0 - 1);
      const x1 = Math.min(cv.width, sx0 + sw + 1);
      ctx.drawImage(cv, x0, 0, x1 - x0, cv.height, x0, 0, x1 - x0, cv.height);
      ctx.restore();
    }
  }
}

/* ------------------------------------------------------------------ */
/* mount(): the plain-JS stand-in for the React component's body.      */
/* ------------------------------------------------------------------ */

const mod = (a, n) => ((a % n) + n) % n;

/**
 * Mounts a Warp Carousel into `container` (any element; it fills it — give it a height).
 * opts: { cards, index, onIndexChange, autoplay, interval, step, background, glow, warp, font, ariaLabel }
 * Returns { destroy(), setIndex(i) }.
 */
function mount(container, opts = {}){
  const {
    cards: cardsIn,
    autoplay = true,
    interval = 3.6667,
    step = 2,
    background = "#0b0d14",
    glow,
    warp = 1,
    ambient = true,
    halo = true,
    spread = 1,
    zoom = 1,   // cards at this multiple of their usual size (the height of the box still caps it)
    font = DEFAULT_FONT,
    ariaLabel = "Stat cards",
    onIndexChange,
  } = opts;

  const list = (() => {
    const src = cardsIn && cardsIn.length ? cardsIn : [];
    const out = [];
    while (out.length < 4 && src.length) out.push(...src);
    return out;
  })();
  const realCount = cardsIn && cardsIn.length ? cardsIn.length : 1;
  const N = list.length || 1;
  const stepN = Math.max(1, Math.round(step));
  const gap = Math.max(0.5, interval);

  let current = opts.index !== undefined ? opts.index : (opts.defaultIndex || 0);

  const reduced = (() => {
    try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
  })();

  const wrap = document.createElement("div");
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-roledescription", "carousel");
  wrap.setAttribute("aria-label", ariaLabel);
  wrap.tabIndex = 0;
  Object.assign(wrap.style, {
    position: "relative", width: "100%", height: "100%", overflow: "hidden",
    background: "transparent", touchAction: "pan-y", userSelect: "none", cursor: "grab", outline: "none",
  });
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block" });
  wrap.appendChild(canvas);
  const live = document.createElement("div");
  live.setAttribute("aria-live", "polite");
  Object.assign(live.style, { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" });
  wrap.appendChild(live);

  // Per-card +/- (Stats only, via opts.adjustable): one real DOM control per visible slot (at most
  // 4 cards show at once), repositioned every frame onto that card's projected screen point. Only
  // shown while the card faces the viewer close enough to read.
  const adjustable = !!opts.adjustable;
  const ovl = document.createElement("div");
  Object.assign(ovl.style, { position: "absolute", inset: "0", pointerEvents: "none" });
  const ctrls = adjustable ? [0, 1, 2, 3].map(() => {
    const box = document.createElement("div");
    Object.assign(box.style, {
      position: "absolute", display: "none", pointerEvents: "auto", transform: "translate(-50%,-50%)",
      gap: "10px", alignItems: "center",
    });
    box.style.display = "none";
    const mkBtn = (label, delta) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.type = "button";
      Object.assign(b.style, {
        width: "28px", height: "28px", borderRadius: "14px", border: "none", cursor: "pointer",
        font: "600 16px Jost, system-ui, sans-serif", color: "#fff", background: "rgba(255,255,255,.14)",
        backdropFilter: "blur(6px)", boxShadow: "inset 0 1px 1px rgba(255,255,255,.3)",
      });
      b.addEventListener("pointerdown", e => e.stopPropagation());
      b.addEventListener("click", e => {
        e.stopPropagation();
        const layer = +box.dataset.layer;
        if (!Number.isNaN(layer)) opts.onAdjust?.(layer, delta);
      });
      return b;
    };
    const minus = mkBtn("−", -1), plus = mkBtn("+", 1);
    box.style.display = "none";
    box.style.flexDirection = "row";
    box.appendChild(minus);
    box.appendChild(plus);
    ovl.appendChild(box);
    return box;
  }) : [];
  wrap.appendChild(ovl);
  container.appendChild(wrap);

  let gls = createGL(canvas);
  let ctx2d = null;
  if (!gls) ctx2d = canvas.getContext("2d");
  let cardCanvases = [];
  let texW = 0;
  let raf = 0;
  let disposed = false;
  const bg = parseColor(background, [11, 13, 20]);
  const glowOverride = glow ? parseColor(glow) : null;
  const glowCols = list.map((c) => (glowOverride ? glowOverride : parseColor(c.glow || "#7fd0f0")));

  const paintAll = (w) => {
    cardCanvases = list.map((card) => {
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = Math.round((w * CH) / CW);
      paintCard(cv, card, font);
      return cv;
    });
    texW = w;
    if (gls) uploadCards(gls, cardCanvases);
  };

  let W = 0, H = 0, unit = 1, dpr = 1;
  const resize = () => {
    const r = wrap.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);   // 1.5 is sharp enough for cards this size and a third fewer pixels to shade than 2
    W = Math.max(2, Math.round(r.width * dpr));
    H = Math.max(2, Math.round(r.height * dpr));
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    unit = Math.min(W / 720 * zoom, H / 440);
    const want = Math.min(1024, Math.max(256, Math.round(CW * unit * 1.25)));
    if (want !== texW) paintAll(want);
  };

  const placeCard = q => { const p = poseAt(q); return [p[0] * spread, p[1], p[2]]; };
  const poseSet = (P) => {
    const ids = Array.from({ length: N }, (_, c) => ({ c, q: mod(c - P + N / 2, N) - N / 2 }))
      .sort((a, b) => Math.abs(a.q) - Math.abs(b.q))
      .slice(0, 4);
    return ids.map(({ c, q }) => (Math.abs(q) > 2.05 ? { pose: [0, 0, 0], layer: -1 } : { pose: placeCard(q), layer: c }));
  };

  const L = {
    P: current, from: current, to: current, t0: 0, n: STEP_FRAMES, v: 0, mode: "rest",
    nextAuto: Infinity, autoPending: false, fadeFrom: current, fadeT0: 0,
    dragX: 0, dragP: 0, downX: 0, moved: false, lastT: 0, visible: true, hiddenAt: 0,
  };
  let lastIndex = current;
  let warpK = ambient ? 1 : 0;
  const warpTarget = () => (ambient || L.mode !== "rest" ? 1 : 0);

  const request = (next) => {
    if (onIndexChange) onIndexChange(mod(next, realCount));
    applyIndex(next);
  };

  function applyIndex(next){
    const prev = lastIndex;
    lastIndex = next;
    if (prev === next) { current = next; return; }
    let delta = next - prev;
    const now = performance.now() / 1000;
    const fromAuto = L.autoPending;
    L.autoPending = false;
    if (reduced) {
      L.fadeFrom = L.P;
      L.P = Math.round(L.P) + delta;
      L.mode = "fade";
      L.fadeT0 = now;
    } else if (L.mode !== "spring") {
      const base = Math.round(L.P - DRIFT) + delta;
      L.from = L.P;
      L.to = base + DRIFT;
      L.t0 = now;
      L.n = fromAuto ? gap * 30 : STEP_FRAMES;
      L.mode = "spin";
    }
    if (!fromAuto) L.nextAuto = now + gap;
    current = next;
    kick();
  }

  const progressAt = (now) => {
    if (L.mode === "spin") {
      const f = (now - L.t0) * 30;
      L.P = L.from + (L.to - L.from) * spinN(f, L.n);
      if (f >= L.n) L.mode = "rest";
    } else if (L.mode === "spring") {
      const dt = Math.min(0.034, Math.max(0, now - L.lastT));
      L.lastT = now;
      const sub = 4;
      for (let i = 0; i < sub; i++) {
        const acc = -60 * (L.P - L.to) - 13 * L.v;
        L.v += (acc * dt) / sub;
        L.P += (L.v * dt) / sub;
      }
      if (Math.abs(L.P - L.to) < 4e-4 && Math.abs(L.v) < 3e-3) {
        L.P = L.to;
        L.v = 0;
        L.mode = "rest";
      }
    } else if (L.mode === "fade") {
      const m = Math.min(1, (now - L.fadeT0) / 0.45);
      if (m >= 1) L.mode = "rest";
      return { P: L.P, Pb: L.fadeFrom, mix: 1 - m * m * (3 - 2 * m) };
    }
    return { P: L.P, Pb: 0, mix: 0 };
  };

  const poseArr = new Float32Array(32);
  const glowArr = new Float32Array(24);
  const shapeArr = new Float32Array(24);
  const fill = (set, off) => {
    set.forEach((s, i) => {
      const j = off + i;
      poseArr[j * 4] = s.pose[0];
      poseArr[j * 4 + 1] = s.pose[1];
      poseArr[j * 4 + 2] = s.pose[2];
      poseArr[j * 4 + 3] = s.layer;
      const gc = s.layer >= 0 ? glowCols[s.layer] : [255, 255, 255];
      glowArr[j * 3] = gc[0] / 255;
      glowArr[j * 3 + 1] = gc[1] / 255;
      glowArr[j * 3 + 2] = gc[2] / 255;
      const gs = s.layer >= 0 && halo ? glowShape(s.pose) : [0, 1, 0];
      shapeArr[j * 3] = gs[0];
      shapeArr[j * 3 + 1] = gs[1];
      shapeArr[j * 3 + 2] = gs[2];
    });
  };

  const positionControls = (setA) => {
    if (!adjustable) return;
    const unitCss = unit / dpr;
    ctrls.forEach((box, i) => {
      const s = setA[i];
      if (!s || s.layer < 0) { box.style.display = "none"; return; }
      const [X, Z, psi] = s.pose;
      const facing = Math.cos(psi);
      if (facing < 0.35) { box.style.display = "none"; return; }
      const ly = CH / 2 - 212;   // just under the numeral, whose baseline sits at card y 181
      const wx = X, wz = Z; // local offset is 0 on the card's own centre line
      const D = FOCAL + wz;
      const sx = (W / 2 + (wx * FOCAL / D) * unit) / dpr;
      const sy = (H / 2 - (ly * FOCAL / D) * unit) / dpr;
      box.dataset.layer = String(s.layer);
      box.style.display = "flex";
      box.style.left = sx + "px";
      box.style.top = sy + "px";
      box.style.opacity = String(Math.max(0.15, facing));
      box.style.transform = `translate(-50%,-50%) scale(${Math.max(0.55, Math.min(1, (FOCAL / D) * 1.3))})`;
    });
  };

  const draw = (now) => {
    if (disposed) return;
    const { P, Pb, mix } = progressAt(now);
    warpK += (warpTarget() - warpK) * 0.2;
    if (Math.abs(warpTarget() - warpK) < 0.002) warpK = warpTarget();
    const setA = poseSet(P);
    positionControls(setA);
    if (gls) {
      const { gl, prog, loc } = gls;
      gl.viewport(0, 0, W, H);
      gl.useProgram(prog);
      fill(setA, 0);
      if (mix > 0) fill(poseSet(Pb), 4);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, gls.tex);
      gl.uniform1i(loc.uTex, 0);
      gl.uniform2f(loc.uRes, W, H);
      gl.uniform1f(loc.uUnit, unit);
      gl.uniform4fv(loc.uPose, poseArr);
      gl.uniform3fv(loc.uGlowCol, glowArr);
      gl.uniform3fv(loc.uGlowShape, shapeArr);
      gl.uniform3f(loc.uBg, bg[0] / 255, bg[1] / 255, bg[2] / 255);
      gl.uniform1f(loc.uWarp, Math.max(0, Math.min(1, warp)) * warpK);
      gl.uniform1f(loc.uMix, mix);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (ctx2d) {
      const css = `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`;
      drawFallback(ctx2d, W, H, unit, setA, cardCanvases, css, halo ? glowCols : null);
      if (mix > 0) {
        ctx2d.globalAlpha = mix;
        drawFallback(ctx2d, W, H, unit, poseSet(Pb), cardCanvases, css, halo ? glowCols : null);
        ctx2d.globalAlpha = 1;
      }
    }
  };

  let lastDrawT = 0;
  const loop = () => {
    raf = 0;
    if (disposed || !L.visible) return;
    const now = performance.now() / 1000;
    if (autoplay && L.mode !== "drag" && L.mode !== "spring" && now >= L.nextAuto) {
      L.nextAuto = Math.max(L.nextAuto + gap, now + gap * 0.5);
      L.autoPending = true;
      request(lastIndex + stepN);
    }
    // A 120 Hz phone does not need 120 shader passes: 60 a second while the cards move, 30 while they only drift.
    const gap = (L.mode === "rest" ? 1 / 30 : 1 / 60) - 0.004;
    if (now - lastDrawT >= gap) { lastDrawT = now; draw(now); }
    const busy = L.mode !== "rest" || autoplay || warpK !== warpTarget();
    if (busy) raf = requestAnimationFrame(loop);
  };
  function kick(){
    if (!raf && !disposed && L.visible) raf = requestAnimationFrame(loop);
  }

  const t0 = performance.now() / 1000;
  if (autoplay && !reduced) {
    L.from = current - stepN + DRIFT;
    L.to = current + DRIFT;
    L.t0 = t0 - REST_PHASE / 30;
    L.n = STEP_FRAMES;
    L.mode = "spin";
    L.P = L.from + (L.to - L.from) * spin(REST_PHASE);
    L.nextAuto = t0 + LEAD;
  } else {
    L.nextAuto = t0 + gap;
  }

  resize();
  const ro = new ResizeObserver(() => { resize(); draw(performance.now() / 1000); });
  ro.observe(wrap);

  const setVisible = (vis) => {
    const now = performance.now() / 1000;
    if (vis === L.visible) return;
    if (!vis) L.hiddenAt = now;
    else {
      const dt = now - L.hiddenAt;
      L.t0 += dt;
      L.fadeT0 += dt;
      L.nextAuto += dt;
      L.lastT = now;
    }
    L.visible = vis;
    if (vis) kick();
  };
  let inView = true;
  const io = new IntersectionObserver((ents) => {
    inView = ents.some((e) => e.isIntersecting);
    setVisible(inView && document.visibilityState === "visible");
  });
  io.observe(wrap);
  const onVis = () => setVisible(inView && document.visibilityState === "visible");
  document.addEventListener("visibilitychange", onVis);

  let lost = false;
  const onLost = (e) => { e.preventDefault(); lost = true; };
  const onRestored = () => {
    if (!lost) return;
    lost = false;
    gls = createGL(canvas);
    texW = 0;
    resize();
    kick();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  const fonts = document.fonts;
  const repaint = () => { if (disposed) return; texW = 0; resize(); draw(performance.now() / 1000); };
  fonts?.addEventListener?.("loadingdone", repaint);

  draw(t0);
  kick();

  // interaction
  const onPointerDown = (e) => {
    if (e.button > 0) return;
    wrap.setPointerCapture?.(e.pointerId);
    L.mode = "drag";
    L.dragX = e.clientX;
    L.downX = e.clientX;
    L.dragP = L.P;
    L.v = 0;
    L.moved = false;
    L.lastT = performance.now() / 1000;
    kick();
  };
  const onPointerMove = (e) => {
    if (L.mode !== "drag") return;
    const r = wrap.getBoundingClientRect();
    const unitCss = Math.min(r.width / 720, r.height / 440);
    const now = performance.now() / 1000;
    const P = L.dragP - (e.clientX - L.dragX) / (unitCss * 300);
    const dt = Math.max(1 / 240, now - L.lastT);
    L.v = 0.6 * L.v + 0.4 * ((P - L.P) / dt);
    L.P = P;
    L.lastT = now;
    if (Math.abs(e.clientX - L.downX) > 5) L.moved = true;
    draw(performance.now() / 1000);
  };
  const onPointerUp = (e) => {
    if (L.mode !== "drag") return;
    const now = performance.now() / 1000;
    L.nextAuto = now + gap;
    if (!L.moved) {
      L.mode = "rest";
      const r = wrap.getBoundingClientRect();
      const u = (e.clientX - r.left - r.width / 2) / Math.min(r.width / 720, r.height / 440);
      if (u > 168) request(lastIndex + 1);
      else if (u < -168) request(lastIndex - 1);
      else opts.onTap?.(mod(lastIndex, realCount));
      return;
    }
    if (now - L.lastT > 0.08) L.v = 0;
    const target = Math.round(L.P + L.v * 0.16);
    const from = Math.round(L.dragP - DRIFT);
    L.to = target;
    L.mode = "spring";
    L.lastT = now;
    const next = lastIndex + (target - from);
    if (next !== lastIndex) {
      lastIndex = next;
      current = next;
      if (onIndexChange) onIndexChange(mod(next, realCount));
    }
    kick();
  };
  const onKeyDown = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    request(lastIndex + (e.key === "ArrowRight" ? 1 : -1));
  };
  wrap.addEventListener("pointerdown", onPointerDown);
  wrap.addEventListener("pointermove", onPointerMove);
  wrap.addEventListener("pointerup", onPointerUp);
  wrap.addEventListener("pointercancel", onPointerUp);
  wrap.addEventListener("keydown", onKeyDown);

  function updateLive(){
    const front = list[mod(current, N)];
    live.textContent = front ? `${front.title.replace("\n", " ")}: ${front.value}${front.unit || ""}. ${front.footer || ""}` : "";
  }
  updateLive();

  return {
    destroy(){
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      fonts?.removeEventListener?.("loadingdone", repaint);
      if (gls) { gls.gl.deleteTexture(gls.tex); gls.gl.deleteProgram(gls.prog); }
      wrap.remove();
    },
    setIndex(i){ applyIndex(i); updateLive(); },
    /** Repaints one card's texture in place — no teardown/remount, no reset of drag position or
     * autoplay timing. Use this when a card's own data changes (e.g. a stat was just allocated). */
    setCardData(index, data){
      if (index < 0 || index >= list.length || !cardCanvases[index]) return;
      list[index] = { ...list[index], ...data };
      paintCard(cardCanvases[index], list[index], font);
      if (gls) {
        const { gl, tex } = gls;
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, index, cardCanvases[index].width, cardCanvases[index].height, 1, gl.RGBA, gl.UNSIGNED_BYTE, cardCanvases[index]);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      }
      updateLive();
      draw(performance.now() / 1000);
    },
  };
}

return { mount };
})();
