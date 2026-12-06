/* CT61.B6.Darkride room module -- going down a level.
 * B5-B6: a long fast run downhill in a rock tunnel at a steady grade (ease in, a straight, a bend, a straight, a bend back, ease out): it
 * curves but never turns back on itself.  The pieces say fast: true, so main.js lets the car run away downhill (pace + 15 x grade, braking
 * in time for the room below).  Mining infrastructure along the way: a rusty pipe on brackets along one wall, a cable on hooks along the other.
 *
 * Options: prefix (ids: prefix + In, A, BendA, B, BendB, Out; the room can be used more than once), drop (m), grade, lenA (the first
 * straight), ang1, ang2 (the bends, degrees, + = left), r (their radius), bulbs (lantern colour on the straights).  The second straight's
 * length is solved so the whole run drops `drop`.
 */
(function () {
  'use strict';
  const ROOMS = window.CT61Rooms = window.CT61Rooms || {};
  const D2R = Math.PI / 180;
  ROOMS.descent = {
    title: 'going down a level',
    zones: { descent: 'the way down' },
    pieces(o = {}) {
      const id = (s) => (o.prefix || 'down') + s, G = o.grade || 0.22, r = o.r || 9, a1 = o.ang1 != null ? o.ang1 : -40, a2 = o.ang2 != null ? o.ang2 : 40, lenA = o.lenA != null ? o.lenA : 12;
      const bend = (a) => r * Math.abs(a) * D2R, drop = o.drop || 8.4;
      const lenB = drop / G - (3 + lenA + bend(a1) + bend(a2) + 3);
      if (lenB < 0.5) console.warn('CT61 descent ' + id('') + ': too little drop for its bends', lenB);
      const t = (x) => Object.assign({ kind: 'S', hw: 1.3, h: 2.9, speed: 0.6, zone: 'descent', fast: true, floor: 'dirt', wall: 'rock', ceil: 'rock' }, x);
      return [
        t({ id: id('In'), len: 6, rise: -G * 3, ease: 'in' }),
        t({ id: id('A'), len: lenA, rise: -G * lenA, ease: 'lin', bulbs: o.bulbs }),
        t({ id: id('BendA'), kind: 'T', ang: a1, r, rise: -G * bend(a1), ease: 'lin', hw: 1.4 }),
        t({ id: id('B'), len: Math.max(0.5, lenB), rise: -G * Math.max(0.5, lenB), ease: 'lin', bulbs: o.bulbs }),
        t({ id: id('BendB'), kind: 'T', ang: a2, r, rise: -G * bend(a2), ease: 'lin', hw: 1.4 }),
        t({ id: id('Out'), len: 6, rise: -G * 3, ease: 'out' }),
      ];
    },
    async build(ctx, inst) {
      const { T, C, path, rod, put } = ctx;
      const { UP, rng, frameBox } = C;
      const s0 = inst.pieces[0].s0, s1 = inst.pieces[inst.pieces.length - 1].s1, R = rng(Math.round(s0 * 10) + 3);
      const hwAt = (s) => path.pieceAt(s).hw;
      // a rusty pipe (water or compressed air) along the left wall, 2 m up, on brackets every 3 m; a cable along the right wall on hooks,
      // sagging between them
      const P = (s, side, up) => { const f = path.frame(s); return f.p.clone().addScaledVector(f.l, side * (hwAt(s) - 0.18)).addScaledVector(UP, up); };
      for (let s = s0 + 0.3; s < s1 - 0.3; s += 0.6) rod('pipe', P(s, 1, 1.95), P(Math.min(s1 - 0.3, s + 0.6), 1, 1.95), 0.055, 8);
      for (let s = s0 + 1; s < s1 - 0.5; s += 3) {
        const f = path.frame(s), a = P(s, 1, 1.95);
        put('barRust', frameBox(a, f.l, f.t, 0.09, -0.07, 0, 0.2, 0.03, 0.05));
        if (R() < 0.12) rod('pipe', a, a.clone().add(new T.Vector3(0, -0.6, 0)), 0.02, 5);                       // a broken branch hanging down
      }
      for (let s = s0 + 1.5; s < s1 - 2; s += 2.5) {
        const a = P(s, -1, 2.15), b = P(s + 2.5, -1, 2.15), m = a.clone().add(b).multiplyScalar(0.5).add(new T.Vector3(0, -0.12 - R() * 0.1, 0));
        rod('channel', a, m, 0.012, 4, false); rod('channel', m, b, 0.012, 4, false);
      }
      return {};
    },
  };
})();
