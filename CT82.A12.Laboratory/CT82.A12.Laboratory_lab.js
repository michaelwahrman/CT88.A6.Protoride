/* CT82.A10.Laboratory — the laboratory's state (no drawing here): the switches, the coil's drive, the lightning bolts,
 * the Jacob's ladder arc, the panel lamps (incandescent filaments, the CT71 model) and meters,
 * and the automatic show. Fantasy (label F, unconfirmed): nothing here is a physical simulation of a Tesla coil.
 * (c) 2026 Michael Wahrman. All rights reserved.
 */
'use strict';
(function (global) {
// ------------------------------------------------------------------ layout (metres, world space; y up)
const LAY = {
  room: { x0: -22, x1: 22, z0: -34, z1: 30, h: 24 },
  coil: { x: 2, z: -8, baseH: 1.4, colR: 1.25, colY0: 1.6, colY1: 15.4, top: 17.0, torR: 2.8, torTube: 1.0 },
  // A2: two big industrial Jacob's ladders side by side (the second is the "shadow" ladder); their horns spread along z, facing the track
  ladders: [{ x: 12, z: -4, y0: 3.4, y1: 19.5, g0: 0.35, g1: 5.0 }, { x: 12, z: -20, y0: 3.4, y1: 19.5, g0: 0.35, g1: 5.0 }],
  sphere: { x: 14, y: 7.8, z: 12, r: 1.15 },
  // the wall panel: local x runs along the panel (world z = PZ - x), local z out of it (world x = PX + z)
  panel: { x: -21.35, z: 7, scale: 0.55, w: 15, y0: 0.4, y1: 9.4, sw: [-5.4, -1.8, 1.8, 5.4], swY: 2.2, blade: 1.3, knobs: [-1.8, 1.8], knobY: 2.7, meterY: 6.9, meters: [-5.4, -1.8, 1.8, 5.4] },
};
const SW = ['main', 'ladder', 'coil', 'over'];
const SW_NAMES = { main: 'MAIN', ladder: 'LADDER', coil: 'COIL', over: 'OVERLOAD' };
const KNOBS = ['voltage', 'rate'];          // A5 (item 28): the PLASMA COLOUR knob is gone

const DEF = { voltage: 0.75, rate: 0.55, ride: 0.45, shafts: 0.7, exposure: 0.5 };     // A5: no plasma colour, coronas, smoke or grain
const P = Object.assign({}, DEF);
const NAMES = { voltage: 'Voltage', rate: 'Bolt rate', ride: 'Ride speed', shafts: 'Window light', exposure: 'Exposure' };
const S = { main: true, ladder: true, coil: false, over: true, auto: false,   // A7 (item 35): starts with the ladder and its bolts going, show off
  showT: 0, t: 0, charge: 0, ladderDrive: 0, flash: 0, strikeFlash: 0, sag: 0,
  tone: 'silver', halt: false };
const swAnim = { main: 1, ladder: 1, coil: 0, over: 1 };   // A7 (item 35)          // 0 = off (blade out), 1 = on (blade in the jaws)
const anchor = { lastStrike: [LAY.coil.x, 0, LAY.coil.z] };

const rnd = Math.random, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;

// ------------------------------------------------------------------ lightning: midpoint displacement with branches
function zigzag(a, b, rough, levels) {
  let pts = [a, b];
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(d[0], d[1], d[2]) || 1, u = d.map(x => x / len);
  let disp = len * rough;
  for (let l = 0; l < levels; l++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      let r = [gauss(), gauss(), gauss()]; const k = r[0] * u[0] + r[1] * u[1] + r[2] * u[2];
      r = [r[0] - k * u[0], r[1] - k * u[1], r[2] - k * u[2]];
      out.push([(p[0] + q[0]) / 2 + r[0] * disp, (p[1] + q[1]) / 2 + r[1] * disp, (p[2] + q[2]) / 2 + r[2] * disp], q);
    }
    pts = out; disp *= 0.52;
  }
  return pts;
}
function branchy(a, b, rough, levels, w, depth, paths) {
  const pts = zigzag(a, b, rough, levels);
  paths.push({ p: pts, w });
  if (depth <= 0) return;
  const n = pts.length;
  for (let i = 2; i < n - 3; i++) {
    if (rnd() > 0.10 * (depth + 0.4)) continue;
    const p = pts[i], q = pts[i + 1];
    const dir = [q[0] - p[0] + gauss() * 0.8, q[1] - p[1] + gauss() * 0.8, q[2] - p[2] + gauss() * 0.8], dl = Math.hypot(...dir) || 1;
    const rest = Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]);
    const L = rest * (0.15 + rnd() * 0.35);
    const e = [p[0] + dir[0] / dl * L, p[1] + dir[1] / dl * L, p[2] + dir[2] / dl * L];
    branchy(p, e, rough * 1.1, Math.max(2, levels - 2), w * 0.45, depth - 1, paths);
  }
}
/** the point on the top torus nearest to the target, pushed out to the tube's surface */
function torusPoint(t) {
  const C = LAY.coil, th = Math.atan2(t[2] - C.z, t[0] - C.x) + gauss() * 0.5;
  const cx = C.x + Math.cos(th) * C.torR, cz = C.z + Math.sin(th) * C.torR;
  const dy = t[1] - C.top, dh = Math.hypot(t[0] - cx, t[2] - cz), ph = Math.atan2(dy, dh) * 0.7 + gauss() * 0.3;
  return [cx + Math.cos(th) * Math.cos(ph) * C.torTube, C.top + Math.sin(ph) * C.torTube, cz + Math.sin(th) * Math.cos(ph) * C.torTube];
}
const bolts = [];
/** A5 (item 28): no coloured coronas; every bolt is white like the rest of the picture */
const pickTint = () => -1;
function spawn(kind, I0, life, target, w, rough, levels, depth, from) {
  const a = from || torusPoint(target), paths = [];
  branchy(a, target, rough, levels, w, depth, paths);
  const b = { kind, I0, life, age: 0, I: 0, paths, end: target, tint: pickTint() };
  bolts.push(b); return b;
}
/** a point on a ladder's horn: s = -1 or +1 (which horn), h = 0 (bottom) .. 1 (top) */
function hornPt(L, s, h) { return [L.x, lerp(L.y0, L.y1, h), L.z + s * lerp(L.g0, L.g1, h)]; }
/** A2: a bolt jumping from the first ladder to the shadow ladder */
function crossArc() {
  const [A, B] = LAY.ladders, h = 0.35 + rnd() * 0.65, h2 = Math.min(1, Math.max(0.2, h + gauss() * 0.15));
  spawn('cross', 0.7 + rnd() * 0.4, 0.08 + rnd() * 0.25, hornPt(B, 1, h2), 0.4, 0.2, 6, 1, hornPt(A, -1, h));
  S.sag = Math.min(0.6, S.sag + 0.08);
}
function strikeTarget() {
  const C = LAY.coil, R = LAY.room, ch = 0.5 + S.charge * 0.6, x = rnd();
  if (x < 0.30) { const a = rnd() * Math.PI * 2, r = (5 + rnd() * 13) * ch; return [clamp(C.x + Math.cos(a) * r, R.x0 + 1, R.x1 - 1), 0.02, clamp(C.z + Math.sin(a) * r, R.z0 + 1, R.z1 - 1)]; }
  if (x < 0.55) { const s = LAY.sphere, a = rnd() * Math.PI * 2; return [s.x + Math.cos(a) * s.r * 0.7 - 0.5, s.y + 0.3 + rnd() * 0.6, s.z + Math.sin(a) * s.r * 0.7]; }
  if (x < 0.68) return [lerp(-14, 16, rnd()), 21.2, lerp(-26, 4, rnd())];               // the roof trusses
  if (x < 0.80) return [lerp(-16, 16, rnd()), lerp(3, 19, rnd()), R.z0 + 0.4];        // the back wall
  if (x < 0.90) { const L = LAY.ladders[rnd() < 0.6 ? 0 : 1]; return hornPt(L, rnd() < 0.5 ? -1 : 1, 0.6 + rnd() * 0.4); }   // the ladders' horns
  return [R.x1 - 0.4, lerp(2, 18, rnd()), lerp(-20, 8, rnd())];                        // the window wall
}
function strike(force) {
  const t = strikeTarget();
  const b = spawn('strike', (force || 1) * (0.8 + rnd() * 0.4), 0.10 + rnd() * 0.28, t, 0.5, 0.16, 7, 2);
  S.sag = Math.min(0.6, S.sag + 0.25); anchor.lastStrike = t; S.strikeFlash = 1;
  return b;
}
function streamer() {
  const C = LAY.coil, a = rnd() * Math.PI * 2, up = rnd() * 0.9 - 0.25, L = (3 + rnd() * 7) * (0.45 + S.charge * 0.8);
  const t = [C.x + Math.cos(a) * (C.torR + L), C.top + up * L, C.z + Math.sin(a) * (C.torR + L)];
  spawn('air', 0.35 + rnd() * 0.3, 0.04 + rnd() * 0.12, t, 0.3, 0.22, 5, 1);
}

// ------------------------------------------------------------------ the Jacob's ladder arcs (A2: one per ladder, each climbing on its own)
const arcs = LAY.ladders.map(() => ({ h: 0, v: 0, gap: Math.random() * 0.8, pts: [], I: 0, tint: -1, nIgnite: 0, nBreak: 0 }));   // A10: counts for the sound
function stepArc(arc, L, dt) {
  if (S.ladderDrive < 0.05) { arc.I = Math.max(0, arc.I - dt * 8); if (arc.I === 0) arc.h = 0; arc.pts = arc.I ? arc.pts : []; return; }
  if (arc.gap > 0) { arc.gap -= dt; arc.I = 0; arc.pts = []; if (arc.gap <= 0) { arc.h = 0; arc.v = 0.03; arc.tint = pickTint(); arc.nIgnite++; } return; }
  arc.v += dt * (0.08 + arc.h * 0.2) * (0.6 + S.ladderDrive * 0.6); arc.h += arc.v * dt;     // hot air rises faster as it climbs
  if (arc.h >= 1) { arc.gap = 0.15 + rnd() * 0.5; arc.h = 1; arc.nBreak++; S.sag = Math.min(0.6, S.sag + 0.1); }
  const hh = arc.h * arc.h * 0.25 + arc.h * 0.75;
  const a = hornPt(L, -1, hh), b = hornPt(L, 1, hh); a[1] = b[1] = lerp(L.y0 + 0.2, L.y1, arc.h);
  const pts = zigzag(a, b, 0.05 + arc.h * 0.04, 6);
  const bow = 0.2 + Math.abs(b[2] - a[2]) * 0.18;                                      // the arc bows upward, as hot air carries it
  for (let i = 0; i < pts.length; i++) { const s = i / (pts.length - 1); pts[i][1] += Math.sin(s * Math.PI) * bow; }
  arc.pts = pts; arc.I = S.ladderDrive * (0.75 + rnd() * 0.35);
}

// ------------------------------------------------------------------ the panel: lamps (filaments) and meters
const lamps = [];
(function buildLamps() {
  const pn = LAY.panel;
  pn.sw.forEach((x, i) => lamps.push({ role: 'ind', sw: SW[i], x, y: 4.15, r: 0.17 }));
  for (let i = 0; i < 14; i++) lamps.push({ role: 'chase', i, x: -6.5 + i, y: 5.25, r: 0.11 });
  for (let i = 0; i < 8; i++) lamps.push({ role: 'lad', i, x: -7.0, y: 0.9 + i * 0.52, r: 0.1 });
  for (let i = 0; i < 8; i++) lamps.push({ role: 'chg', i, x: 7.0, y: 0.9 + i * 0.52, r: 0.1 });
})();
const heat = new Float32Array(lamps.length);
const meters = [{ name: 'KILOVOLTS', v: 0, vel: 0 }, { name: 'AMPERES', v: 0, vel: 0 }, { name: 'CYCLES', v: 0, vel: 0 }, { name: 'LADDER', v: 0, vel: 0 }];
let chase = 0;
function stepPanel(dt) {
  chase += dt * (2 + S.charge * 14) * (S.over ? 1.8 : 1);
  const on = S.main ? 1 - S.sag * 0.8 : 0;
  const kOn = 1 - Math.exp(-dt / 0.03);
  for (let i = 0; i < lamps.length; i++) {
    const l = lamps[i]; let tg = 0;
    if (l.role === 'ind') tg = l.sw === 'main' ? 1 : (S[l.sw] ? 1 : 0.0);
    else if (l.role === 'chase') { const d = ((chase - l.i) % 14 + 14) % 14; tg = S.coil ? (d < 1 ? 1 : d < 3 ? 0.45 : 0.12) : 0.18; if (S.over && rnd() < 0.15) tg = rnd(); }
    else if (l.role === 'lad') tg = S.ladder && arcs[0].h * 8 > l.i ? 1 : 0.05;
    else if (l.role === 'chg') tg = S.charge * 8 > l.i ? 1 : 0.05;
    tg *= on * (0.92 + P.voltage * 0.18);
    const h = heat[i];
    if (tg > h) heat[i] = h + (tg - h) * kOn;
    else { const tn = (300 + 2400 * h) / 2700; heat[i] = h + (tg - h) * (1 - Math.exp(-dt * tn * tn * tn / 0.09)); }
  }
  const tgt = [S.charge * (S.over ? 1.0 : 0.82) + S.flash * 0.05 * gauss(), Math.min(1, S.flash * 0.45 + S.charge * 0.15), S.coil && S.main ? 0.6 + 0.02 * Math.sin(S.t * 7) : 0, S.ladderDrive > 0.05 ? arcs[0].h * 0.9 : 0];
  for (let i = 0; i < 4; i++) {
    const m = meters[i], a = (tgt[i] - m.v) * 90 - m.vel * 9;
    m.vel += a * dt; m.v += m.vel * dt;
    if (m.v < 0) { m.v = 0; m.vel = -m.vel * 0.3; } if (m.v > 1.05) { m.v = 1.05; m.vel = -m.vel * 0.3; }
  }
}

// ------------------------------------------------------------------ switches (A4: no scientist; the show and the panel throw them directly)
const queue = [];
function request(sw, val) { setSwitch(sw, val); }
function setSwitch(sw, val) {
  if (val === undefined) val = !S[sw];
  S[sw] = val;
}
function toggle(sw, val) { setSwitch(sw, val); }

// ------------------------------------------------------------------ the automatic show
// A3 (item 17): OVERLOAD is on by default: thrown straight after COIL, and left on until the shut-down
const SHOW = [[0.5, 'main', true], [2.5, 'ladder', true], [6.5, 'over', true], [30, 'over', false], [34, 'ladder', false], [37, 'main', false]];   // A6 (item 30): the show no longer turns the COIL on
const SHOW_LEN = 41;
let showIdx = 0;
function stepShow(dt) {
  if (!S.auto) return;
  S.showT += dt;
  if (S.showT >= SHOW_LEN) { S.showT = 0; showIdx = 0; }
  while (showIdx < SHOW.length && S.showT >= SHOW[showIdx][0]) { const [, sw, v] = SHOW[showIdx++]; request(sw, v); }
  if (S.showT > 4.5 && S.showT < 17) P.voltage = lerp(0.35, 0.92, (S.showT - 4.5) / 12.5);
}
function setAuto(on) { S.auto = on; if (on) { S.showT = 0; showIdx = 0; } }

// ------------------------------------------------------------------ step
let strikeAcc = 0, airAcc = 0, crossAcc = 0;
function step(dt) {
  if (S.halt) return;
  S.t += dt;
  stepShow(dt);
  for (const k of SW) swAnim[k] += ((S[k] ? 1 : 0) - swAnim[k]) * Math.min(1, dt * 14);
  const drive = S.main && S.coil ? P.voltage * (S.over ? 1.3 : 1) : 0;
  S.charge += (drive - S.charge) * Math.min(1, dt * (drive > S.charge ? 0.9 : 2.5));
  S.ladderDrive += ((S.main && S.ladder ? 0.7 + P.voltage * 0.3 : 0) - S.ladderDrive) * Math.min(1, dt * 3);
  const c = Math.max(0, S.charge - 0.08);
  strikeAcc += dt * P.rate * Math.pow(c, 1.2) * 7 * (S.over ? 2.4 : 1);      // A4 (item 22): half the A3 rate (was 14)
  airAcc += dt * c * (12.5 + P.rate * 30);                                   // A4: half (was 25 + rate*60)
  while (strikeAcc > 1) { strikeAcc -= 1 + rnd() * 0.6; strike(); }
  while (airAcc > 1) { airAcc -= 1; streamer(); }
  crossAcc += dt * S.ladderDrive * (0.3 + P.rate * 1.0) * (S.over ? 2.5 : 1) * (S.charge > 0.2 ? 1.6 : 1);   // A4: half (was 0.6 + rate*2)
  while (crossAcc > 1) { crossAcc -= 1 + rnd() * 0.5; crossArc(); }
  let fl = 0;
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i]; b.age += dt;
    if (b.age >= b.life) { bolts.splice(i, 1); continue; }
    const x = b.age / b.life, flick = rnd() < 0.25 ? 0.25 + rnd() * 0.3 : 0.75 + rnd() * 0.25;
    b.I = b.I0 * flick * (x < 0.15 ? 1 : 1 - (x - 0.15) * 0.8);
    fl += b.I * (b.kind === 'strike' ? 1 : b.kind === 'cross' ? 0.5 : 0.12);
  }
  S.flash = fl;
  S.strikeFlash = Math.max(0, S.strikeFlash - dt * 9);
  S.sag = Math.max(0, S.sag - dt * 5);
  arcs.forEach((a, i) => stepArc(a, LAY.ladders[i], dt));
  stepPanel(dt);
}

function reset() {
  Object.assign(P, DEF);
  for (const k of SW) { S[k] = false; swAnim[k] = 0; }
  Object.assign(S, { charge: 0, ladderDrive: 0, flash: 0, sag: 0, halt: false });
  bolts.length = 0; queue.length = 0; for (const a of arcs) { a.h = 0; a.pts = []; a.I = 0; } heat.fill(0);
  S.main = S.ladder = S.over = true; swAnim.main = swAnim.ladder = swAnim.over = 1; setAuto(false);   // A7 (item 35): back to ladder + bolts on, show off
}

global.CT82L = { LAY, SW, SW_NAMES, KNOBS, P, DEF, NAMES, S, swAnim, anchor, bolts, arcs, lamps, hornPt, crossArc, heat, meters,
  step, reset, toggle, request, setAuto, strike, streamer, clamp };
})(window);
