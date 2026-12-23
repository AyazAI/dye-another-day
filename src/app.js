import { STEPS, colourAt, palette } from './steps.js';
import { MOTIF_INFO, fieldBlock, paint } from './blocks.js';
import { LAYOUTS, print } from './cloth.js';
import { makeView } from './view.js';

const $ = (id) => document.getElementById(id);
const makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const LAST = STEPS.length - 1;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = (c) => `rgb(${c.slice(0, 3).map((v) => Math.round(v * 255))})`;

const design = { layout: 'naro', motif: 'riyal', seed: 77, field: 'blue', hand: 0.3, strokes: [] };
const skip = new Set();
let pos = 0, playing = false, made = null, tool = 'line';
let zoomed = false, mid = null, mag = 0, sway = 0, clock = 0, last = 0, asked = false;

// ---- links ----
const pack = () => btoa(JSON.stringify([1, design.layout, design.motif, design.seed, design.field, design.hand,
  design.strokes.map((s) => [s.tool[0], s.pts.flat().map((v) => Math.round(v * 500))]), [...skip]])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function unpack(text) {
  try {
    const [v, layout, motif, seed, field, hand, strokes, skipped] = JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/')));
    if (v !== 1 || !LAYOUTS[layout] || !(motif in MOTIF_INFO || motif === 'own')) return;
    const names = { l: 'line', s: 'shape', f: 'flower' };
    design.strokes = strokes.slice(0, 60).filter(([t]) => names[t]).map(([t, flat]) => {
      const pts = [];
      for (let i = 0; i + 1 < Math.min(flat.length, 600); i += 2) pts.push([+flat[i] / 500 || 0, +flat[i + 1] / 500 || 0]);
      return { tool: names[t], pts };
    });
    Object.assign(design, { layout, motif, seed: seed >>> 0, field: field === 'red' ? 'red' : 'blue', hand: Math.min(1, Math.max(0, +hand || 0)) });
    for (const id of skipped) if (STEPS.some((s, i) => i && s.id === id)) skip.add(id);
  } catch { /* a broken link just opens the default cloth */ }
}
if (location.hash.length > 1) unpack(location.hash.slice(1));

// ---- the cloth ----
const canvas = $('cloth'), view = makeView(canvas);
if (!view) $('stage').textContent = 'This page needs WebGL 2 to show the cloth, and this browser has it turned off.';

function reprint() {
  if (!view) return;
  const wide = Math.min(view.maxSize, innerWidth < 700 ? 3072 : 4096);
  made = print(design, Math.floor(wide / (LAYOUTS[design.layout].cols + 8)), makeCanvas);
  view.load(made.canvas);
  if (!zoomed) mid = null;
  look();
}
const turned = () => canvas.clientHeight > canvas.clientWidth;
function camera() {
  const dpr = canvas.width / canvas.clientWidth, t = turned(), p = made.plan;
  const [w, h] = t ? [canvas.height, canvas.width] : [canvas.width, canvas.height];
  const fit = Math.min(w / (p.w * 1.05), h / (p.h * 1.14));
  const near = Math.max(fit * 1.8, Math.min(330 * dpr, h / 1.8));
  return { scale: fit * (near / fit) ** mag, turn: t, fit, near };
}
function state() {
  const i = Math.ceil(pos), cam = camera(), p = made.plan;
  const ease = mag, c = mid || [p.w / 2, p.h / 2];
  return {
    plan: p, scale: cam.scale, turn: cam.turn, mid: [p.w / 2 + (c[0] - p.w / 2) * ease, p.h / 2 + (c[1] - p.h / 2) * ease],
    redField: design.field === 'red', t: i ? pos - (i - 1) : 1, time: clock, sway, kind: STEPS[i].kind,
    before: palette(Math.max(0, i - 1), skip), after: palette(i, skip),
  };
}
const look = () => { if (!asked) { asked = true; requestAnimationFrame(frame); } };
function frame(now) {
  asked = false;
  if (!view || !made) return;
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  const w = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)), h = Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 2));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  let busy = false;
  if (playing) { advance(dt); busy = true; }
  const want = zoomed ? 1 : 0;
  if (Math.abs(mag - want) > 0.002) { mag += (want - mag) * (calm ? 1 : Math.min(1, dt * 7)); busy = true; } else mag = want;
  const drift = !calm && !zoomed && pos === LAST && !playing ? 1 : 0;
  sway += (drift - sway) * Math.min(1, dt * 1.2);
  if (sway > 0.004) { clock += dt; busy = true; } else { sway = drift ? sway : 0; busy ||= !!drift; }
  view.draw(state());
  if (busy) look(); else last = 0;
}

// ---- moving through the stages ----
const TIME = { still: 0.5, soak: 1.5, print: 1.7, dip: 2.6 };
function advance(dt) {
  const i = Math.min(LAST, Math.floor(pos) + 1), s = STEPS[i], before = Math.ceil(pos);
  pos += dt / (skip.has(s.id) ? 0.25 : TIME[s.kind]);
  if (pos >= i) { pos = Math.min(pos, i + 0.0001); if (i === LAST) { pos = LAST; playing = false; } }
  if (Math.ceil(pos) !== before || !playing) tell();
}
function play(from) { if (from !== undefined) pos = from; playing = true; tell(); look(); }
function goTo(i) { playing = false; pos = i; tell(); look(); }
function tell() {
  const i = Math.ceil(pos), s = STEPS[i];
  $('step-name').textContent = s.name;
  $('step-text').textContent = skip.has(s.id) ? 'Left out. Look at what it does to the stages after it.' : s.text;
  $('skip').textContent = skip.has(s.id) ? 'Put this stage back' : 'What if you skip this?';
  $('skip').hidden = i === 0;
  $('play').textContent = playing ? 'Pause' : pos >= LAST ? 'Play again' : 'Play';
  [...$('rail').querySelectorAll('button')].forEach((b, j) => {
    if (j === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    b.classList.toggle('off', skip.has(STEPS[j].id));
  });
  const li = $('rail').children[i];
  if ($('rail').scrollWidth > $('rail').clientWidth) $('rail').scrollTo({ left: li.offsetLeft - $('rail').offsetLeft - 100, behavior: calm ? 'auto' : 'smooth' });
}
// Each stage is shown as what it does to the four parts of the cloth.
function drawRail() {
  [...$('rail').querySelectorAll('canvas')].forEach((cv, i) => {
    const c = cv.getContext('2d'), col = (p) => css(colourAt(p, i, skip)), { width: w, height: h } = cv;
    c.fillStyle = col({}); c.fillRect(0, 0, w, h);
    const disc = (r, ink) => { c.fillStyle = ink; c.beginPath(); c.arc(w / 2, h / 2, r * w, 0, 7); c.fill(); };
    disc(0.42, col({ w: 1 })); disc(0.38, col({ k: 1 })); disc(0.28, col({ w: 1 })); disc(0.24, col({ r: 1 })); disc(0.07, col({ w: 1 }));
    c.fillStyle = col({ w: 1 });
    for (const [x, y] of [[0.5, 0.1], [0.14, 0.12], [0.86, 0.12], [0.5, 0.9], [0.14, 0.88], [0.86, 0.88]]) { c.beginPath(); c.arc(x * w, y * h, w * 0.045, 0, 7); c.fill(); }
  });
}
STEPS.forEach((s, i) => {
  const li = document.createElement('li'), b = document.createElement('button');
  b.append(makeCanvas(60, 102), s.name); b.onclick = () => goTo(i);
  li.append(b); $('rail').append(li);
});
$('play').onclick = () => { if (playing) { playing = false; tell(); } else play(pos >= LAST ? 0 : undefined); };
$('skip').onclick = () => {
  const id = STEPS[Math.ceil(pos)].id;
  if (skip.has(id)) skip.delete(id); else skip.add(id);
  drawRail(); play();
};

// ---- choosing a block ----
const inks = { W: css(colourAt({ w: 1 }, LAST)), K: css(colourAt({ k: 1 }, LAST)), R: css(colourAt({ r: 1 }, LAST)), G: css(colourAt({}, LAST)) };
function drawBlock(cv, d) {
  const c = cv.getContext('2d'), n = cv.width;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = inks.G; c.fillRect(0, 0, n, n);
  c.setTransform(n, 0, 0, n, n / 2, n / 2);
  paint(c, fieldBlock(d, makeCanvas), true, true, inks);
}
const seeds = Object.fromEntries(Object.keys(MOTIF_INFO).map((m, i) => [m, 77 + i]));
for (const [m, [name, means]] of [...Object.entries(MOTIF_INFO), ['own', ['Draw', 'your own']]]) {
  const b = document.createElement('button'), n = document.createElement('b');
  n.textContent = name; b.dataset.motif = m;
  if (m === 'own') { const s = document.createElement('span'); s.className = 'blank'; b.append(s, n, means); } else b.append(makeCanvas(156, 156), n, means);
  b.onclick = () => { design.motif = m; if (m !== 'own') design.seed = seeds[m]; changed(); };
  $('motifs').append(b);
}
for (const [id, l] of Object.entries(LAYOUTS)) {
  const b = document.createElement('button'); b.textContent = l.name; b.dataset.layout = id; b.setAttribute('role', 'radio');
  $('layouts').append(b);
}
const pick = (group, key, on, set) => group.querySelectorAll('button').forEach((b) => {
  b.setAttribute('aria-checked', b.dataset[key] === on());
  b.onclick = () => { set(b.dataset[key]); };
});
function panel() {
  $('motifs').querySelectorAll('button').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.motif === design.motif);
    const cv = b.querySelector('canvas');
    if (cv && cv.dataset.seed !== `${seeds[b.dataset.motif]}`) { drawBlock(cv, { motif: b.dataset.motif, seed: seeds[b.dataset.motif] }); cv.dataset.seed = seeds[b.dataset.motif]; }
  });
  pick($('layouts'), 'layout', () => design.layout, (v) => { design.layout = v; changed(); });
  pick($('fields'), 'field', () => design.field, (v) => { design.field = v; panel(); look(); });
  pick($('tools'), 'tool', () => tool, (v) => { tool = v; panel(); });
  $('carver').hidden = design.motif !== 'own';
  $('another').hidden = design.motif === 'own';
  $('hand').value = design.hand;
  if (design.motif === 'own') drawPad();
  $('said').textContent = '';
}
function changed() { panel(); reprint(); if (playing) goTo(LAST); }
$('another').onclick = () => { design.seed = seeds[design.motif] = Math.floor(Math.random() * 1e9); changed(); };
$('hand').onchange = (e) => { design.hand = +e.target.value; changed(); };

// ---- drawing your own ----
const pad = $('pad');
let stroke = null;
function drawPad() {
  drawBlock(pad, stroke ? { ...design, strokes: [...design.strokes, stroke] } : design);
  if (design.strokes.length || stroke) return;
  const c = pad.getContext('2d');
  c.lineWidth = 0.004; c.strokeStyle = 'rgba(242,235,218,.45)'; c.setLineDash([0.015, 0.015]);
  c.beginPath(); for (const [x, y] of [[0.5, 0], [0, 0.5], [0.5, 0.5], [0.5, -0.5]]) { c.moveTo(-x, -y); c.lineTo(x, y); } c.stroke(); c.setLineDash([]);
}
const spot = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5]; };
let padAsked = false;
pad.onpointerdown = (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); stroke = { tool, pts: [spot(e)] }; drawPad(); };
pad.onpointermove = (e) => {
  if (!stroke) return;
  const p = spot(e), q = stroke.pts[stroke.pts.length - 1];
  if (stroke.tool === 'flower') stroke.pts = [p];
  else if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.014 && stroke.pts.length < 280) stroke.pts.push(p);
  if (!padAsked) { padAsked = true; requestAnimationFrame(() => { padAsked = false; drawPad(); }); }
};
pad.onpointerup = pad.onpointercancel = () => { if (!stroke) return; design.strokes.push(stroke); stroke = null; changed(); };
$('undo').onclick = () => { design.strokes.pop(); changed(); };
$('clear').onclick = () => { design.strokes = []; changed(); };

// ---- looking closer ----
const where = (e) => {
  const r = canvas.getBoundingClientRect(), s = state(), k = canvas.width / r.width;
  let x = (e.clientX - r.left - r.width / 2) * k, y = (e.clientY - r.top - r.height / 2) * k;
  if (s.turn) [x, y] = [y, -x];
  return [x / s.scale + s.mid[0], y / s.scale + s.mid[1]];
};
const clampMid = () => { const p = made.plan; mid = [Math.min(p.w, Math.max(0, mid[0])), Math.min(p.h, Math.max(0, mid[1]))]; };
function zoomTo(at) {
  zoomed = !!at; if (at) { mid = at; clampMid(); }
  $('stage').classList.toggle('close', zoomed); $('zoom').textContent = zoomed ? 'Whole cloth' : 'Look closer'; look();
}
$('zoom').onclick = () => { const f = made?.plan.field; if (f) zoomTo(zoomed ? null : [f.x + 2, f.y + f.h / 2]); };
let grab = null;
canvas.onpointerdown = (e) => { if (!made) return; grab = { x: e.clientX, y: e.clientY, mid, moved: false }; if (zoomed) canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = (e) => {
  if (!grab) return;
  let dx = e.clientX - grab.x, dy = e.clientY - grab.y;
  if (Math.hypot(dx, dy) > 6) grab.moved = true;
  if (!zoomed || !grab.moved) return;
  const cam = camera(), k = canvas.width / canvas.clientWidth / cam.scale;
  if (cam.turn) [dx, dy] = [dy, -dx];
  mid = [grab.mid[0] - dx * k, grab.mid[1] - dy * k]; clampMid(); look();
};
canvas.onpointerup = (e) => { if (grab && !grab.moved) zoomTo(zoomed ? null : where(e)); grab = null; };
canvas.onpointercancel = () => { grab = null; };

// ---- taking it away ----
$('save').onclick = () => {
  if (!made) return;
  const p = made.plan, scale = 220, m = 0.35, w = Math.round((p.w + m * 2) * scale), h = Math.round((p.h + m * 2) * scale), strip = 100;
  const keep = [canvas.width, canvas.height];
  canvas.width = w; canvas.height = h;
  view.draw({ ...state(), scale, turn: false, mid: [p.w / 2, p.h / 2], sway: 0, bare: true });
  const out = makeCanvas(w, h + strip), c = out.getContext('2d');
  c.fillStyle = '#c3c8b7'; c.fillRect(0, 0, w, h + strip); c.drawImage(canvas, 0, 0);
  [canvas.width, canvas.height] = keep; look();
  c.fillStyle = '#161a33'; c.font = '500 44px Anek, sans-serif'; c.textBaseline = 'middle';
  c.fillText('A pattern made on a screen. Real ajrak is printed and dyed by hand in Sindh and Kutch.', m * scale, h + strip / 2 - 20);
  out.toBlob((b) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'dye-another-day.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
};
$('link').onclick = async () => {
  history.replaceState(null, '', `#${pack()}`);
  try { await navigator.clipboard.writeText(location.href); $('said').textContent = 'Link copied'; }
  catch { $('said').textContent = 'The link is in the address bar'; }
};

addEventListener('resize', look);
addEventListener('visibilitychange', () => { last = 0; look(); });
drawRail(); panel(); tell();
// Let the page paint before the first, slowest print.
setTimeout(() => { reprint(); if (calm) goTo(LAST); else play(0); }, 30);
// A handle for the tests and the film.
globalThis.dye = { design, skip, seeds, canvas, play, goTo, changed, panel, zoomTo, reprint, drawBlock, drawRail, state: () => ({ pos, playing, made, zoomed }), set: (v) => { pos = v; playing = false; tell(); }, step: (o) => { ({ sway = sway, clock = clock, mag = mag, mid = mid } = o); view.draw(state()); } };
