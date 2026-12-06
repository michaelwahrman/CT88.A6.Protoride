/* CT61.B6.Darkride room module -- the entry way (the loading area).
 * B1-B5: a cavern in the rock where the cars load: a plank platform on timber along the right of the track, iron lamp shades on cords from
 * the vault, junk left behind (crates, barrels).  It is two pieces: the head (where the ride starts, the dispatch point at its end) and the
 * tail (where the cars come back in, before the head, closing the loop): put { room: 'station', part: 'head' } first in the ride and
 * { room: 'station', part: 'tail' } last.  B6: the ride ends in the tail (endS): main.js stops your car there for good.
 */
(function () {
  'use strict';
  const ROOMS = window.CT61Rooms = window.CT61Rooms || {};
  const cav = (o) => Object.assign({ kind: 'S', hw: 3.0, h: 4.6, speed: 0.9, zone: 'station', floor: 'dirt', wall: 'rock', ceil: 'rock', noLanterns: true, noDebris: true, rubbleSides: [1] }, o);
  ROOMS.station = {
    title: 'the entry way',
    zones: { station: 'the entry way' },
    pieces: () => [cav({ id: 'station', len: 16 })],
    tailPieces: () => [cav({ id: 'return', len: 15 })],
    async build(ctx) {
      const { T, C, group, path, L, P, put, mat, MAT, specs, glows } = ctx;
      const { rng, frameBox, springOf } = C;
      const st = P.station, ret = P['return'];
      // the platform on the right, from the tail into the head
      for (const [s0, s1] of [[ret.s0 + 1, L], [0, st.s1 - 1.5]]) {
        const f = path.frame((s0 + s1) / 2);
        put('planks', frameBox(f.p, f.l, f.t, -2.2, 0.31, 0, 1.6, 0.06, s1 - s0));
        put('timber', frameBox(f.p, f.l, f.t, -1.45, 0.14, 0, 0.18, 0.28, s1 - s0));
        put('timber', frameBox(f.p, f.l, f.t, -2.9, 0.14, 0, 0.18, 0.28, s1 - s0));
      }
      // hanging lamps: iron shades on cords from the vault, under the timber caps
      const shadeMat = new T.MeshStandardMaterial({ color: 0x3a2c20, side: T.DoubleSide, roughness: 0.7, metalness: 0.5 });
      for (let k = 0; k < 6; k++) {
        const s = ret.s0 + 2 + k * 4.3, f = path.frame(s), lat = k % 2 ? 1.6 : -1.6;
        const pos = f.p.clone().addScaledVector(f.l, lat).add(new T.Vector3(0, 3.0, 0)), sp = springOf(st), vault = sp + (st.h - sp) * Math.sqrt(1 - (lat / st.hw) ** 2);
        put('channel', frameBox(pos, f.l, f.t, 0, (vault - 3.0) / 2, 0, 0.02, vault - 3.0, 0.02), false);
        const shade = new T.Mesh(new T.ConeGeometry(0.26, 0.22, 20, 1, true), shadeMat);
        shade.position.copy(pos); group.add(shade);
        glows.push([pos.clone().add(new T.Vector3(0, -0.12, 0)), 0xffb060, 0.6]);
      }
      // the lamp light: soft spots over the tail, the queue and the dispatch point
      for (const s of [ret.s0 + 4.5, st.s0 + 6, st.s0 + 13.5]) {
        const f = path.frame(s);
        specs.push({ s, kind: 'lamp', pos: f.p.clone().add(new T.Vector3(0, 3.0, 0)).addScaledVector(f.l, -0.6), target: f.p.clone().addScaledVector(f.t, 0.5),
          color: new T.Color(1, 0.72, 0.42), intensity: 130, angle: 1.05, penumbra: 0.7, distance: 14, near: 0.2, map: null, name: 'entry way lamp' });
      }
      // junk left behind: crates and barrels on the left, a couple on the platform's back edge (B5: no sign: no labels in the mine)
      for (const [s, lat, kind, rot] of [[st.s0 + 2.5, 2.45, 'crate', 0.2], [st.s0 + 3.2, 2.55, 'barrel', 0], [st.s0 + 2.5, 2.45, 'crate2', 0.6], [st.s0 + 9, 2.5, 'barrel', 0],
        [st.s0 + 9.8, 2.55, 'barrel', 0], [st.s0 + 5, -2.6, 'crate', 0.1], [ret.s0 + 3, 2.45, 'crate', -0.3], [ret.s0 + 3, 2.45, 'crate2', 0.9]]) {
        const f = path.frame(s), base = kind === 'crate2' ? 0.62 : lat < 0 ? 0.34 : 0;
        if (kind === 'barrel') { const b = new T.Mesh(new T.CylinderGeometry(0.27, 0.27, 0.8, 16), MAT.timber); b.position.copy(f.p).addScaledVector(f.l, lat).add(new T.Vector3(0, base + 0.4, 0)); b.castShadow = b.receiveShadow = true; group.add(b);
          for (const y of [0.12, 0.68]) { const hoop = new T.Mesh(new T.CylinderGeometry(0.275, 0.275, 0.05, 16, 1, true), MAT.steel); hoop.position.copy(b.position).setY(f.p.y + base + y); group.add(hoop); } }
        else { const sz = kind === 'crate2' ? 0.45 : 0.62, c = new T.Mesh(new T.BoxGeometry(sz, sz, sz), mat('planks')); c.position.copy(f.p).addScaledVector(f.l, lat).add(new T.Vector3(0, base + sz / 2, 0)); c.rotation.y = rot; c.castShadow = c.receiveShadow = true; group.add(c); }
      }
      void rng;
      return { endS: ret.s0 + 7 };          // (B6: where your car stops when the ride is over, by the platform)
    },
    stops: (ctx) => [{ s: ctx.P.station.s1 - 1.4, kind: 'dispatch', name: 'dispatch' }],
  };
})();
