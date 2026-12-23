// Checks the craft's rules on the steps, the layout and the blocks. Run: node test/rules.mjs
import assert from 'node:assert/strict';
import { STEPS, colourAt, palette } from '../src/steps.js';
import { LAYOUTS, plan } from '../src/cloth.js';
import { eightfold } from '../src/blocks.js';
const last = STEPS.length - 1, light = (c) => (c[0] + c[1] + c[2]) / 3;
const white = colourAt({ w: 1 }, last), black = colourAt({ k: 1 }, last), red = colourAt({ r: 1 }, last), blue = colourAt({}, last);
assert(light(white) > 0.85); assert(light(black) < 0.1);
assert(red[0] > 0.45 && red[2] < 0.15); assert(blue[2] > 0.2 && blue[2] > 2 * blue[0]);
const without = (id, p) => colourAt(p, last, new Set([id]));
assert(light(without('kasai', { k: 1 })) > 0.25, 'iron does not go black without tannin');
assert(without('kharrh', { r: 1 })[2] > without('kharrh', { r: 1 })[0], 'without the mud, what should be red goes blue');
assert(light(without('kharrh', { w: 1 })) > 0.6, 'the lime alone still holds off the first dip'); 
assert(light(without('red', { r: 1 })) > 0.7, 'no red without the red vat');
assert(light(without('meena', { w: 1 })) < 0.5, 'without the second mud the white is lost in the second dip');
assert(light(without('indigo2', {})) > light(blue), 'one dip is a lighter blue than two');
assert(light(colourAt({ w: 1 }, 8)) < light(white), 'white is stained until the sun bleaches it');
assert.equal(palette(last).length, 32);
for (const kind of Object.keys(LAYOUTS)) {
  const p = plan(kind); // throws if a border does not hold a whole number of blocks
  const area = p.pieces.reduce((s, q) => s + (q.block ? q.s * q.s : q.w * q.h - (q.mitre ? q.mitre * q.mitre : 0)), 0);
  assert(Math.abs(area - p.w * p.h) < 1e-6, `${kind}: every part of the cloth is covered exactly once`);
  console.log(kind, `${p.w} x ${p.h} blocks,`, `${(p.w / p.h).toFixed(2)} to 1,`, p.pieces.filter((q) => q.block).length, 'presses for each colour');
}
assert.equal(new Set(eightfold([[0.3, 0.1]]).map(String)).size, 8);
console.log('ok');
