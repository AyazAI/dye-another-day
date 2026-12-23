// Where every block goes. Measured in field blocks: a field block is 1 by 1.
import { INK, LINES, paint, fieldBlock, borderBlock, cornerBlock, rng } from './blocks.js';

export const LAYOUTS = {
  naro: { name: 'Naro', cols: 8, rows: 4 },
  three: { name: 'Three borders', cols: 9, rows: 3 },
};

// Returns the cloth as { w, h, field, pieces }. A piece is one press of one block, or one printed line.
export function plan(kind) {
  const { cols, rows } = LAYOUTS[kind], pieces = [];
  let box = { x: 0, y: 0, w: cols, h: rows };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) pieces.push({ block: 'field', cx: i + 0.5, cy: j + 0.5, s: 1, turn: 0 });

  const line = (name, x, y, w, h, side, mitre = 0) => pieces.push({ line: name, x, y, w, h, side, mitre });
  const run = (block, x, y, len, s, side) => { // side: 0 top, 1 right, 2 bottom, 3 left (the outside edge)
    const n = len / s;
    if (Math.abs(n - Math.round(n)) > 1e-9) throw new Error(`${block} does not fit: ${len} / ${s}`);
    for (let i = 0; i < Math.round(n); i++) {
      const along = (i + 0.5) * s;
      pieces.push({ block, s, turn: side, cx: side % 2 ? x + s / 2 : x + along, cy: side % 2 ? y + along : y + s / 2 });
    }
  };
  const grow = (l, t) => { box = { x: box.x - l, y: box.y - t, w: box.w + 2 * l, h: box.h + 2 * t }; };
  const frameLine = (name, t) => {
    const b = box; grow(t, t);
    line(name, box.x, box.y, box.w, t, 0, t); line(name, box.x, b.y + b.h, box.w, t, 2, t);
    line(name, box.x, box.y, t, box.h, 3, t); line(name, b.x + b.w, box.y, t, box.h, 1, t);
  };
  const frame = (block, s) => {
    const b = box; grow(s, s);
    run(block, b.x, box.y, b.w, s, 0); run(block, b.x, b.y + b.h, b.w, s, 2);
    run(block, box.x, b.y, b.h, s, 3); run(block, b.x + b.w, b.y, b.h, s, 1);
    for (const [x, y] of [[box.x, box.y], [b.x + b.w, box.y], [box.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) pieces.push({ block: 'corner', s, turn: 0, cx: x + s / 2, cy: y + s / 2 });
  };
  const long = (name, t) => { const b = box; grow(0, t); line(name, b.x, box.y, b.w, t, 0); line(name, b.x, b.y + b.h, b.w, t, 2); };
  const endLine = (name, t) => { const b = box; grow(t, 0); line(name, box.x, b.y, t, b.h, 3); line(name, b.x + b.w, b.y, t, b.h, 1); };
  const end = (block, s) => { const b = box; grow(s, 0); run(block, box.x, b.y, b.h, s, 3); run(block, b.x + b.w, b.y, b.h, s, 1); };

  if (kind === 'three') {
    frameLine('sadi', 0.25); frame('pari', 0.5);
    frameLine('sadi', 0.25); frame('seleimi', 0.5);
    frameLine('sadi', 0.25); frame('pari', 0.5);
    long('sadi', 0.25);
  } else {
    long('naro', 0.25); long('plain', 0.25);
  }
  // Both ends: two bands with triple lines between them.
  endLine('naro', 0.25); end(kind === 'three' ? 'seleimi' : 'pari', 0.5);
  endLine('naro', 0.25); end('mehrab', 1);
  endLine('sadi', 0.25);

  const { x, y } = box;
  for (const p of pieces) { if (p.line) { p.x -= x; p.y -= y; } else { p.cx -= x; p.cy -= y; } }
  return { w: box.w, h: box.h, field: { x: -x, y: -y, w: cols, h: rows }, pieces };
}

// A block as three stamps, one for each printing: white, black, second colour.
function stamps(layers, px, wrapY, makeCanvas) {
  const bleed = Math.max(2, Math.round(px * 0.012)), n = px + bleed * 2;
  const cv = makeCanvas(n, n), ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = INK.G; ctx.fillRect(0, 0, n, n);
  ctx.setTransform(px, 0, 0, px, n / 2, n / 2);
  paint(ctx, layers, true, wrapY);
  const src = ctx.getImageData(0, 0, n, n);
  return { n, bleed, inks: [0, 1, 2].map((ch) => {
    const one = makeCanvas(n, n), c = one.getContext('2d'), out = c.createImageData(n, n);
    for (let i = 0; i < src.data.length; i += 4) { out.data[i + ch] = src.data[i + ch]; out.data[i + 3] = 255; }
    c.putImageData(out, 0, 0);
    return one;
  }) };
}

// Prints the whole cloth. The red, green and blue of the result say how much of each block touched
// that point. `hand` is how unsteady the printer is, from 0 to 1: each press of each block lands on its own.
export function print(design, unit, makeCanvas) {
  const p = plan(design.layout), rand = rng(design.seed ^ 0x5ee1), hand = design.hand ?? 0.3;
  const cv = makeCanvas(Math.round(p.w * unit), Math.round(p.h * unit)), ctx = cv.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.globalCompositeOperation = 'lighter';
  const made = {};
  const stampsFor = (block, s) => (made[block + s] ||= stamps(
    block === 'field' ? fieldBlock(design, makeCanvas) : block === 'corner' ? cornerBlock() : borderBlock(block),
    Math.round(s * unit), block === 'field', makeCanvas));
  const lines = p.pieces.filter((q) => q.line), blocks = p.pieces.filter((q) => q.block);
  for (const q of lines) {
    const parts = LINES[q.line], total = parts.reduce((a, b) => a + b[1], 0), t = q.side % 2 ? q.w : q.h;
    let at = 0;
    for (const [ink, thick] of parts) {
      const d0 = (at / total) * t, d = (thick / total) * t; at += thick;
      ctx.fillStyle = INK[ink];
      const r = [[q.x, q.y + d0, q.w, d], [q.x + q.w - d0 - d, q.y, d, q.h], [q.x, q.y + q.h - d0 - d, q.w, d], [q.x + d0, q.y, d, q.h]][q.side];
      ctx.save();
      if (q.mitre) { // four lines that make a frame meet at 45 degrees
        const { x, y, w, h, mitre: m } = q, u = (a, b) => [a * unit, b * unit];
        const cut = [
          [u(x, y), u(x + w, y), u(x + w - m, y + h), u(x + m, y + h)], [u(x + w, y), u(x + w, y + h), u(x, y + h - m), u(x, y + m)],
          [u(x + m, y), u(x + w - m, y), u(x + w, y + h), u(x, y + h)], [u(x, y), u(x + w, y + m), u(x + w, y + h - m), u(x, y + h)]][q.side];
        ctx.beginPath(); cut.forEach((c, i) => (i ? ctx.lineTo(...c) : ctx.moveTo(...c))); ctx.clip();
      }
      ctx.fillRect(...r.map((v) => v * unit));
      ctx.restore();
    }
  }
  const slip = unit * 0.022 * hand, tilt = 0.012 * hand;
  for (const ch of [0, 1, 2]) for (const q of blocks) {
    const st = stampsFor(q.block, q.s);
    ctx.save();
    ctx.translate(q.cx * unit + (rand() - 0.5) * slip, q.cy * unit + (rand() - 0.5) * slip);
    ctx.rotate((q.turn * Math.PI) / 2 + (rand() - 0.5) * tilt);
    ctx.globalAlpha = 1 - rand() * 0.16 * hand;
    const z = (q.s * unit) / Math.round(q.s * unit);
    ctx.scale(z, z);
    ctx.drawImage(st.inks[ch], -st.n / 2, -st.n / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  return { canvas: cv, plan: p };
}
