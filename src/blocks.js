// The blocks. Each one is a list of layers, and each layer is a list of paths to fill or stroke in one
// of four inks: W (stays white), K (black), R (the second colour) and G (the ground).
// A field block is a unit square centred on 0,0. It has the full symmetry of a square, so it meets
// itself on all four sides, which is what lets a block be turned or used on the back of the cloth.

export const INK = { W: '#ff0000', K: '#00ff00', R: '#0000ff', G: '#000000' };
const LINE = 0.013;           // every white line
export const DOT = 0.0105;    // every dot, in every block, is this size
const TAU = Math.PI * 2;

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- shapes, as lists of points ----
const polar = (r, a, cx = 0, cy = 0) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const ring = (r, cx = 0, cy = 0, n = 96) => Array.from({ length: n }, (_, i) => polar(r, (i / n) * TAU, cx, cy));
const star = (n, R, r, turn = 0, cx = 0, cy = 0) =>
  Array.from({ length: n * 2 }, (_, i) => polar(i % 2 ? r : R, turn + (i / (n * 2)) * TAU, cx, cy));
const place = (pts, a, cx = 0, cy = 0) => {
  const c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
};
// An almond lying along x from r0 to r1. `belly` moves the widest part towards the outer end.
function almond(r0, r1, w, belly = 0.5) {
  const out = [], n = 18, p = Math.log(0.5) / Math.log(belly);
  const half = (t) => (w / 2) * Math.pow(Math.sin(Math.PI * Math.pow(t, p)), 0.85);
  for (let i = 0; i <= n; i++) out.push([r0 + (r1 - r0) * (i / n), half(i / n)]);
  for (let i = n - 1; i > 0; i--) out.push([r0 + (r1 - r0) * (i / n), -half(i / n)]);
  return out;
}
// A cloud: lobes sitting round a centre, joined into one outline.
function cloud(r, lobe, n, turn, cx, cy) {
  const out = [];
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU;
    let far = r * 0.5;
    for (let j = 0; j < n; j++) {
      const d = a - (turn + (j / n) * TAU), side = r * Math.sin(d);
      if (Math.cos(d) > 0 && Math.abs(side) < lobe) far = Math.max(far, r * Math.cos(d) + Math.sqrt(lobe * lobe - side * side));
    }
    out.push(polar(far, a, cx, cy));
  }
  return out;
}

// ---- a small drawing kit ----
function kit() {
  const layers = [];
  const k = {
    layers,
    fill(shapes, ink) { layers.push({ shapes, ink, closed: true, width: 0 }); return k; },
    stroke(shapes, ink, width, closed = true) { layers.push({ shapes, ink, closed, width }); return k; },
    // A coloured shape with its white line, and a black shadow line outside it.
    shape(shapes, ink, shadow = 0) {
      if (shadow) k.stroke(shapes, 'K', LINE * 2 + shadow * 2);
      k.fill(shapes, ink);
      return k.stroke(shapes, 'W', LINE);
    },
    dots(points, r = DOT) { return k.fill(points.map(([x, y]) => ring(r, x, y, 12)), 'W'); },
    // Dots between two lines, the mark most often named as the sign of ajrak.
    pearls(shapes, width = 0.042, closed = true, count = 0) {
      k.stroke(shapes, 'W', width + LINE * 2, closed);
      k.stroke(shapes, 'K', width, closed);
      return k.dots(shapes.flatMap((s) => along(s, closed, count)));
    },
    flower(points, r = 0.05, ink = 'R', turn = 0) {
      const petals = points.flatMap(([x, y]) => Array.from({ length: 8 }, (_, i) => place(almond(r * 0.25, r, r * 0.42), turn + (i / 8) * TAU, x, y)));
      return k.fill(petals, 'W').fill(points.map(([x, y]) => ring(r * 0.36, x, y, 20)), ink);
    },
  };
  return k;
}
function along(pts, closed, count) {
  const p = closed ? [...pts, pts[0]] : pts;
  const at = [0];
  for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const len = at[at.length - 1];
  const n = count || Math.max(closed ? 4 : 1, Math.round(len / 0.036 / 8) * (closed ? 8 : 0) || Math.round(len / 0.036));
  const out = [];
  let j = 1;
  for (let i = 0; i < n; i++) {
    const d = (closed ? i / n : (i + 0.5) / n) * len;
    while (j < at.length - 1 && at[j] < d) j++;
    const t = (d - at[j - 1]) / (at[j] - at[j - 1] || 1);
    out.push([p[j - 1][0] + (p[j][0] - p[j - 1][0]) * t, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * t]);
  }
  return out;
}
const spokes = (n, shape, turn = 0, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => place(shape, turn + (i / n) * TAU, cx, cy));
const CORNER = [0.5, 0.5], EDGES = [[0.5, 0], [0, 0.5]];

// What sits at the heart of a block.
function heart(k, r, rand, inks = ['G', 'R']) {
  const n = rand() < 0.5 ? 8 : 16, [a, b] = rand() < 0.5 ? inks : [inks[1], inks[0]];
  k.shape([ring(r)], 'K');
  k.shape([star(n, r * 0.93, r * (n === 8 ? 0.58 : 0.68))], a);
  k.shape([ring(r * 0.46)], b);
  if (rand() < 0.5) k.flower([[0, 0]], r * 0.4, 'K', 0);
  else k.shape([star(8, r * 0.38, r * 0.17)], 'K').dots([[0, 0]]);
}
// What fills the place where four blocks meet.
function corner(k, r, rand, ink = 'R') {
  const pick = Math.floor(rand() * 3), [x, y] = CORNER;
  if (pick === 0) k.shape([star(8, r, r * 0.62, 0, x, y)], ink, 0.012).flower([CORNER], r * 0.55, 'K');
  if (pick === 1) k.shape(spokes(4, almond(r * 0.1, r * 1.1, r * 0.6), 0, x, y), ink, 0.01).shape([ring(r * 0.3, x, y, 32)], 'K').dots([CORNER]);
  if (pick === 2) k.shape([ring(r * 0.95, x, y, 48)], 'K').shape(spokes(8, almond(r * 0.22, r * 0.86, r * 0.34), 0, x, y), ink).dots([CORNER], DOT * 1);
}

// What sits half way along each side.
function edges(k, r, rand, ink = 'R') {
  const pick = Math.floor(rand() * 3);
  if (pick === 0) k.shape(EDGES.map(([x, y]) => star(8, r, r * 0.6, 0, x, y)), ink, 0.01).dots(EDGES);
  if (pick === 1) k.shape(EDGES.map(([x, y]) => star(4, r * 1.05, r * 0.45, 0, x, y)), 'K').dots(EDGES);
  if (pick === 2) k.shape(EDGES.map(([x, y]) => ring(r * 0.85, x, y, 40)), ink, 0.01).flower(EDGES, r * 0.6, 'K');
}

const MOTIFS = {
  // Coins: large circles that nearly touch, each with a star in it.
  riyal(k, rand) {
    const R = 0.44 + rand() * 0.02, n = [8, 12, 16][Math.floor(rand() * 3)], inner = 0.17 + rand() * 0.03;
    corner(k, 0.16, rand);
    k.shape([ring(R)], 'R');
    k.shape(spokes(n, almond(inner * 0.8, R - 0.055, (TAU * 0.3) / n * 0.95, 0.6)), rand() < 0.5 ? 'G' : 'K');
    if (n < 16) k.shape(spokes(n, almond(inner + 0.03, R - 0.095, (TAU * 0.12) / n * 0.95, 0.6)), 'R');
    if (n < 16) k.dots(Array.from({ length: n }, (_, i) => polar(R - 0.075, ((i + 0.5) / n) * TAU)));
    k.pearls([ring(R)]);
    heart(k, inner, rand);
  },
  // Millstones: circles wide enough to cross their neighbours.
  chakki(k, rand) {
    const R = 0.5 + rand() * 0.045, n = rand() < 0.5 ? 8 : 16, inner = 0.15 + rand() * 0.03;
    k.fill([ring(R)], 'R');
    const lens = [[0.5, 0], [0, 0.5]];
    corner(k, 0.13, rand, 'G');
    k.shape(spokes(n, almond(inner * 0.8, R * 0.76, n === 8 ? 0.13 : 0.075, 0.62)), 'G', 0.008);
    k.dots(Array.from({ length: n }, (_, i) => polar(R * 0.78, ((i + 0.5) / n) * TAU)));
    k.pearls([ring(R)], 0.038);
    k.shape(lens.map(([x, y]) => star(4, 0.07, 0.035, 0, x, y)), 'K');
    heart(k, inner, rand, ['G', 'R']);
  },
  // Dates on the diagonals and the medians. Only the second colour on the ground, with no black.
  kharek(k, rand) {
    const w = 0.105 + rand() * 0.025, a = 0.4 + rand() * 0.03, b = 0.5 + rand() * 0.05, belly = 0.5 + rand() * 0.12;
    k.shape(spokes(4, almond(0.09, a, w, belly)), 'R');
    k.shape(spokes(4, almond(0.13, b, w * 0.95, belly), TAU / 8), 'R');
    const vein = Math.floor(rand() * 3);
    if (vein === 0) k.stroke([...spokes(4, almond(0.15, a - 0.06, w * 0.36, belly)), ...spokes(4, almond(0.19, b - 0.06, w * 0.36, belly), TAU / 8)], 'W', LINE * 0.8);
    if (vein === 1) k.dots([0, 1, 2, 3].flatMap((i) => [polar(a * 0.5, (i / 4) * TAU), polar(a * 0.62, (i / 4) * TAU), polar(a * 0.74, (i / 4) * TAU), polar(b * 0.5, (i / 4 + 0.125) * TAU), polar(b * 0.62, (i / 4 + 0.125) * TAU), polar(b * 0.74, (i / 4 + 0.125) * TAU)]));
    if (vein === 2) k.shape([...spokes(4, almond(0.17, a - 0.07, w * 0.45, belly)), ...spokes(4, almond(0.21, b - 0.07, w * 0.45, belly), TAU / 8)], 'G');
    if (rand() < 0.5) k.shape(spokes(8, almond(0.12, 0.29, 0.05), TAU / 16), 'R');
    k.shape([star(8, 0.1, 0.06)], 'R').dots([[0, 0]]);
    if (rand() < 0.5) k.shape([star(8, 0.1, 0.055, 0, 0.5, 0.5)], 'R').dots([CORNER]);
    else k.shape(spokes(4, almond(0.01, 0.12, 0.07), 0, 0.5, 0.5), 'R');
    k.shape(EDGES.map(([x, y]) => star(4, 0.075, 0.03, 0, x, y)), 'R');
  },
  // A cross and a square in the middle, with loops running off them.
  jaleb(k, rand) {
    const s = 0.3 + rand() * 0.035, loop = 0.13 + rand() * 0.02;
    const square = [[-s, -s], [s, -s], [s, s], [-s, s]];
    corner(k, 0.12, rand);
    k.pearls(spokes(4, ring(loop, s + 0.03, 0, 48)), 0.034);
    k.shape(spokes(4, ring(loop * 0.55, s + 0.045, 0, 32)), 'R');
    if (rand() < 0.5) k.shape([place(square.map(([x, y]) => [x * 0.93, y * 0.93]), TAU / 8)], 'R', 0.014);
    else k.shape(spokes(4, almond(0.3, 0.3 + s * 0.95, 0.15, 0.55), TAU / 8), 'R', 0.012);
    k.shape([square], 'G', 0.02);
    k.pearls([square], 0.036);
    const L = s - 0.035, arm = 0.15 + rand() * 0.03;
    k.shape(spokes(4, almond(0.02, L, arm, 0.64)), 'R', 0.01);
    k.shape(spokes(4, almond(0.09, L - 0.04, arm * 0.48, 0.64)), rand() < 0.5 ? 'K' : 'G');
    k.flower(spokes(4, [[0.185, 0.185]]).map((p) => p[0]), 0.045, 'R');
    heart(k, 0.095, rand);
  },
  // Almonds pointing at the corners.
  badam(k, rand) {
    const tip = 0.6 + rand() * 0.04, w = 0.2 + rand() * 0.035, d = 0.44;
    if (rand() < 0.5) k.pearls([[[d, 0], [0, d], [-d, 0], [0, -d]]], 0.036); else k.pearls([ring(0.36)], 0.036);
    k.shape(spokes(4, almond(0.1, tip, w, 0.6), TAU / 8), 'R', 0.016);
    k.shape(spokes(4, almond(0.18, tip - 0.09, w * 0.56, 0.6), TAU / 8), rand() < 0.6 ? 'K' : 'G');
    k.dots(spokes(4, [[0.3, 0], [0.35, 0], [0.4, 0]], TAU / 8).flat());
    k.shape(spokes(4, almond(0.09, 0.36, 0.1, 0.55)), 'G', 0.008);
    edges(k, 0.1, rand);
    k.shape([star(4, 0.1, 0.045, 0, 0.5, 0.5)], 'K').dots([CORNER]);
    heart(k, 0.12 + rand() * 0.02, rand);
  },
  // Clouds, three lobes each, blown out along the medians.
  kakar(k, rand) {
    const far = 0.285 + rand() * 0.015, r = 0.07 + rand() * 0.008, lobe = 0.07;
    corner(k, 0.17, rand);
    const off = rand() < 0.45 ? TAU / 8 : 0, at = [0, 1, 2, 3].map((i) => polar(far, (i / 4) * TAU + off));
    k.stroke(at.map(([x, y], i) => cloud(r, lobe, 3, (i / 4) * TAU + off, x, y)), 'W', 0.085);
    k.stroke(at.map(([x, y], i) => cloud(r, lobe, 3, (i / 4) * TAU + off, x, y)), 'K', 0.06);
    k.shape(at.map(([x, y], i) => cloud(r, lobe, 3, (i / 4) * TAU + off, x, y)), 'R');
    k.shape(at.map(([x, y], i) => cloud(r * 0.5, lobe * 0.45, 3, (i / 4) * TAU + off, x, y)), 'G').dots(at);
    k.shape(spokes(4, almond(0.12, off ? 0.36 : 0.42, 0.085, 0.65), TAU / 8 - off), 'R', 0.01);
    edges(k, 0.085, rand);
    heart(k, 0.125, rand);
  },
};
export const MOTIF_INFO = {
  riyal: ['Riyal', 'coin'], chakki: ['Chakki', 'millstone'], kharek: ['Kharek', 'date'],
  jaleb: ['Jaleb', 'the sweet'], badam: ['Badam', 'almond'], kakar: ['Kakar', 'cloud'],
};

// ---- your own block ----
const EIGHT = [[1, 0, 0, 1], [-1, 0, 0, 1], [1, 0, 0, -1], [-1, 0, 0, -1], [0, 1, 1, 0], [0, -1, 1, 0], [0, 1, -1, 0], [0, -1, -1, 0]];
export const eightfold = (pts) => EIGHT.map(([a, b, c, d]) => pts.map(([x, y]) => [a * x + b * y, c * x + d * y]));
function own(k, strokes) {
  for (const { tool, pts } of strokes) {
    if (!pts.length) continue;
    if (tool === 'flower') k.flower(eightfold([pts[0]]).map((p) => p[0]), 0.055, 'R');
    else if (tool === 'shape' && pts.length > 3) {
      const [[x, y]] = pts, loop = pts.slice(); // a hand-drawn loop overshoots where it started, so trim the overlap
      while (loop.length > 6 && Math.hypot(loop.at(-1)[0] - x, loop.at(-1)[1] - y) < 0.03) loop.pop();
      k.shape(eightfold(loop), 'R', 0.014);
    }
    else if (pts.length > 1) k.pearls(eightfold(pts), 0.036, false);
    else k.dots(eightfold(pts).map((p) => p[0]));
  }
}

// ---- drawing layers on a canvas ----
export function paint(ctx, layers, wrapX, wrapY, inks = INK) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  const xs = wrapX ? [-1, 0, 1] : [0], ys = wrapY ? [-1, 0, 1] : [0];
  for (const l of layers) {
    ctx.beginPath();
    for (const dx of xs) for (const dy of ys) for (const s of l.shapes) {
      s.forEach(([x, y], i) => (i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy)));
      if (l.closed) ctx.closePath();
    }
    if (l.width) { ctx.strokeStyle = inks[l.ink]; ctx.lineWidth = l.width; ctx.stroke(); }
    else { ctx.fillStyle = inks[l.ink]; ctx.fill(); }
  }
}

// White stars scattered over whatever ground is still empty, biggest gap first.
function scatter(k, makeCanvas, most) {
  const N = 72, cv = makeCanvas(N, N), ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = INK.G; ctx.fillRect(0, 0, N, N);
  ctx.setTransform(N, 0, 0, N, N / 2, N / 2);
  paint(ctx, k.layers, true, true);
  const px = ctx.getImageData(0, 0, N, N).data, full = [], free = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, p = [(x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5];
    if (px[i] + px[i + 1] + px[i + 2] > 40) full.push(p);
    else if (p[0] >= -0.01 && p[1] >= -0.01 && p[1] <= p[0] + 0.01) free.push([Math.max(0, p[0]), Math.max(0, Math.min(p[0], p[1]))]);
  }
  const gap = (a, b) => { const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); return Math.hypot(Math.min(dx, 1 - dx), Math.min(dy, 1 - dy)); };
  // Pull points that are nearly on a mirror line onto it, so a star is never doubled against itself.
  const snap = ([x, y], r) => {
    if (y < r) y = 0;
    if (x > 0.5 - r) x = 0.5;
    if (x - y < r * 1.4) { x = y = (x + y) / 2; }
    return [x, y];
  };
  const room = free.map((p) => full.reduce((m, q) => Math.min(m, gap(p, q)), 1));
  for (let n = 0; n < most; n++) {
    let best = -1;
    room.forEach((r, i) => { if (best < 0 || r > room[best]) best = i; });
    if (best < 0 || room[best] < 0.03) break;
    const r = room[best], p = snap(free[best], Math.min(r, 0.06)), copies = eightfold([p]).map((q) => q[0]);
    const size = r > 0.075 ? Math.min(0.062, r * 0.72) : DOT;
    if (size === DOT) k.dots(copies); else k.flower(copies, size, 'R');
    const keep = size + 0.03;
    free.forEach((f, i) => { for (const c of copies) room[i] = Math.min(room[i], gap(f, c) - keep); });
    room[best] = 0;
  }
}

export function fieldBlock({ motif, seed, strokes }, makeCanvas) {
  const k = kit(), rand = rng(seed);
  if (motif === 'own') own(k, strokes); else MOTIFS[motif](k, rand);
  scatter(k, makeCanvas, motif === 'own' ? 14 : 5);
  return k.layers;
}

// ---- borders. These repeat along x only. y runs from -h/2 (outside) to h/2 (towards the field). ----
export const BORDERS = {
  // Buds on a running wave.
  pari: { h: 1, ground: 'G', draw(k) {
    const wave = Array.from({ length: 65 }, (_, i) => [-0.5 + i / 64, 0.17 * Math.cos((i / 64) * TAU)]);
    k.pearls([wave], 0.075, false, 12);
    k.shape([place(almond(0.0, 0.42, 0.3, 0.55), TAU / 4, 0, -0.44 - 0.0)], 'R', 0.02);
    k.shape([place(almond(0.0, 0.42, 0.3, 0.55), -TAU / 4, 0.5, 0.44)], 'R', 0.02);
    k.dots([[0, -0.2], [0, -0.26], [0.5, 0.2], [0.5, 0.26]], 0.021);
    k.flower([[0.25, -0.33], [-0.25, -0.33], [0.25, 0.33], [-0.25, 0.33]], 0.085, 'R');
  } },
  // Stars in linked lozenges.
  seleimi: { h: 1, ground: 'R', draw(k) {
    k.shape([[[0.5, 0], [0, 0.44], [-0.5, 0], [0, -0.44]]], 'G', 0.03);
    k.shape([star(8, 0.29, 0.17)], 'R', 0.02);
    k.shape([star(8, 0.15, 0.085)], 'K').dots([[0, 0]], 0.021);
    k.shape([star(4, 0.12, 0.05, 0, 0.5, 0)], 'K', 0);
    for (const s of [-1, 1]) {
      k.shape([place(almond(0, 0.33, 0.2, 0.6), s * TAU / 4, 0.5, s * 0.13)], 'G', 0.015);
      k.dots([[0.5, s * 0.33]], 0.021);
    }
  } },
  // The deep band across each end: a row of arches, each with a flowering stem.
  mehrab: { h: 1, ground: 'R', draw(k) {
    const arch = (w, top, base) => {
      const p = [[-w, base]];
      for (let i = 0; i <= 14; i++) { const t = i / 14; p.push([-w * Math.cos(t * TAU / 4) ** 0.8, -0.02 - (top) * Math.sin(t * TAU / 4) ** 1.25]); }
      for (let i = 13; i >= 0; i--) { const t = i / 14; p.push([w * Math.cos(t * TAU / 4) ** 0.8, -0.02 - (top) * Math.sin(t * TAU / 4) ** 1.25]); }
      p.push([w, base]);
      return p;
    };
    k.flower([[0.5, -0.36]], 0.085, 'K').dots([[0.5, -0.22], [0.42, -0.45], [0.58, -0.45]]);
    k.shape([arch(0.43, 0.42, 0.47)], 'G', 0.012);
    k.pearls([arch(0.375, 0.355, 0.44)], 0.036);
    k.stroke([[[0, 0.42], [0, -0.05]]], 'W', LINE, false);
    k.shape([place(almond(0, 0.26, 0.15, 0.5), -TAU / 4, 0, 0.0)], 'R', 0.01);
    for (const s of [-1, 1]) for (const [y, l] of [[0.36, 0.23], [0.24, 0.21], [0.12, 0.17]]) k.shape([place(almond(0.01, l, 0.075, 0.6), s > 0 ? -0.55 : Math.PI + 0.55, 0, y)], 'R');
    k.shape([star(8, 0.05, 0.03, 0, 0, -0.12)], 'K').dots([[0, -0.12]]);
  } },
};
export function borderBlock(name) {
  const k = kit(), b = BORDERS[name];
  k.fill([[[-1.6, -0.5], [1.6, -0.5], [1.6, 0.5], [-1.6, 0.5]]], b.ground);
  b.draw(k);
  return k.layers;
}
// The square that turns a corner between two borders.
export function cornerBlock() {
  const k = kit();
  k.fill([[[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]], 'R');
  k.shape([star(8, 0.44, 0.27)], 'G', 0.03).shape([ring(0.2)], 'K').shape([star(8, 0.17, 0.1)], 'R').dots([[0, 0]], 0.021);
  return k.layers;
}
// Plain lines, printed as long strips. Each entry is [ink, thickness], from outside in.
export const LINES = {
  naro: [['R', 1.2], ['W', 1], ['K', 1], ['W', 1], ['K', 1], ['W', 1], ['K', 1]],
  sadi: [['K', 1], ['W', 1], ['R', 4], ['W', 1], ['K', 1]],
  plain: [['R', 1]],
};
