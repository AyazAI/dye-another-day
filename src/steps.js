// What each stage of the craft does to the cloth. The page never stores a finished picture:
// every colour comes from running these steps, in order, on a point of cloth.
//
// A point is described by which blocks touched it:
//   w  the outline block (lime and gum)
//   k  the black block (iron)
//   r  the mud block with alum in it (the part that will turn red)
// A point touched by none of them is left open to the indigo.

export const STEPS = [
  { id: 'cloth', name: 'Cloth', kind: 'still', text: 'Plain cotton, still full of oil and starch. Nothing would stick to it yet.' },
  { id: 'saaj', name: 'Saaj', kind: 'soak', text: 'The cloth is steamed, then soaked in oil and camel dung and left in a bundle for days. It comes out soft and ready to drink dye.' },
  { id: 'kasai', name: 'Kasai', kind: 'soak', text: 'A soak in tannin turns it yellow. The black needs this: iron only goes dark where it meets tannin.' },
  { id: 'kiryana', name: 'Kiryana', kind: 'print', text: 'The first block prints the outline in lime and gum. You are drawing with what will stay white.' },
  { id: 'kut', name: 'Kut', kind: 'print', text: 'The second block prints iron paste. It meets the tannin and turns black.' },
  { id: 'kharrh', name: 'Kharrh', kind: 'print', text: 'Mud goes over everything that must not turn blue. The mud carries alum, which red dye will hold on to later.' },
  { id: 'indigo', name: 'Indigo', kind: 'dip', text: 'Into the vat. The cloth comes out green and turns blue as the air reaches it.' },
  { id: 'vicharrh', name: 'Vicharrh', kind: 'soak', text: 'The cloth is beaten and washed. The mud and lime fall away and the pattern shows for the first time.' },
  { id: 'red', name: 'Red', kind: 'soak', text: 'Hours in a hot copper vat of madder or alizarin. Red grips where the alum was. The white goes pink for now.' },
  { id: 'tapai', name: 'Tapai', kind: 'soak', text: 'Laid in the sun and sprinkled with water, dried, and sprinkled again. The pink bleaches out of the white.' },
  { id: 'meena', name: 'Meena', kind: 'print', text: 'Mud again, over all that is not blue, dusted dry with powdered dung.' },
  { id: 'indigo2', name: 'Indigo again', kind: 'dip', text: 'A second dip takes the blue down to midnight.' },
  { id: 'wash', name: 'River wash', kind: 'soak', text: 'One last wash takes off the mud, and it is done.' },
];

const mul = (a, b) => a.map((v, i) => v * b[i]);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Colour of one point after steps 0..upto, leaving out any step in `skip`.
// Returns [r, g, b, paste], paste being 1 where wet mud or lime sits on top.
export function colourAt(point, upto, skip = new Set()) {
  const c = { ready: 0, tannin: 0, lime: 0, mud: 0, iron: 0, alum: 0, indigo: 0, madder: 0, sun: 0 };
  const open = () => !c.lime && !c.mud;
  const washOff = () => { c.lime = 0; c.mud = 0; };
  const act = {
    cloth() {},
    saaj() { c.ready = 1; },
    kasai() { c.tannin = 1; },
    kiryana() { if (point.w) c.lime = 1; },
    kut() { if (point.k && !c.lime) c.iron = 1; },
    kharrh() { if (point.w || point.k || point.r) c.mud = 1; if (point.r && !c.lime && !c.iron) c.alum = 1; },
    indigo() { if (open()) c.indigo++; },
    vicharrh: washOff,
    red() { if (open()) c.madder = 1; },
    tapai() { c.sun = 1; },
    meena() { if (point.w || point.k || point.r) c.mud = 1; },
    indigo2() { if (open()) c.indigo++; },
    wash: washOff,
  };
  for (let i = 0; i <= upto; i++) if (!skip.has(STEPS[i].id)) act[STEPS[i].id]();

  const hold = c.ready ? 1 : 0.6; // cloth that was never prepared takes dye badly
  let col = c.ready ? [0.90, 0.86, 0.76] : [0.83, 0.77, 0.65];
  if (c.tannin && !c.sun) col = mul(col, [0.97, 0.89, 0.66]);
  if (c.sun) col = [0.95, 0.915, 0.83];
  if (c.madder) {
    if (c.alum) col = lerp(col, [0.56, 0.07, 0.085], hold);
    else if (!c.sun) col = mul(col, [0.96, 0.74, 0.68]);
  }
  if (c.indigo) {
    const blue = c.indigo > 1 ? [0.075, 0.10, 0.25] : [0.17, 0.28, 0.52];
    const under = lerp([1, 1, 1], col, 0.55);
    col = lerp(col, mul(blue, under.map((v) => 0.35 + 0.75 * v)), hold);
  }
  if (c.iron) col = c.tannin ? lerp(col, [0.075, 0.06, 0.075], 0.6 + 0.38 * hold) : mul(col, [0.86, 0.68, 0.48]);
  let paste = 0;
  if (c.mud) { col = lerp(col, [0.50, 0.38, 0.27], 0.88); paste = 1; }
  else if (c.lime) { col = lerp(col, [0.97, 0.96, 0.92], 0.8); paste = 0.6; }
  return [...col, paste];
}

// The eight ways three blocks can overlap, as one flat array for the shader.
export function palette(upto, skip) {
  const out = [];
  for (let i = 0; i < 8; i++) out.push(...colourAt({ w: i & 1, k: i & 2, r: i & 4 }, upto, skip));
  return out;
}
