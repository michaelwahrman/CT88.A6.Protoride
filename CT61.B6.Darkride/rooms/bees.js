/* CT61.B6.Darkride room module -- the room of bees.
 * A4-B4: a tall dark vaulted cavern, always dark (the work light is off here, main.js), lit only by eight bare bulbs hanging along its
 * walls at different heights; a swarm of honeybees just buzzing around in it, in slow motion (CT61.B6.Darkride_bees.js, from CT54.A7),
 * backlit by the bulbs.  Exports swarm (main.js uses swarm.nearness for the buzz). */
(function () {
  'use strict';
  const ROOMS = window.CT61Rooms = window.CT61Rooms || {};
  const tun = (o) => Object.assign({ hw: 1.3, h: 2.9, speed: 0.6, zone: 'corner', floor: 'dirt', wall: 'rock', ceil: 'rock' }, o);
  ROOMS.bees = {
    title: 'the room of bees',
    zones: { bees: 'the room of bees' },
    /** the room's pieces of track, in order (o: options; prefix keeps the ids apart if the room is used twice) */
    pieces(o = {}) {
      return [
        { id: 'bees', kind: 'S', len: 12.3, hw: 4.6, h: 6.0, speed: 0.5, zone: 'bees', bees: true, floor: 'dirt', wall: 'rock', ceil: 'rock', face: [[0.15, 65], [0.5, -65], [0.85, 0]] },
      ];
    },
    async build(ctx, inst) {
      const { T, C, scene, group, path, L, pieces, P, put, mat, MAT, getTex, specs, glows, anim, pool, A, opts, prev, next, bulbHalo, rod, carFactory } = ctx;
      const { clamp, sstep, rng, UP, D2R, ribbon, merge, frameBox, rockGeo, rockAmp, rockPanel, springOf, tunnelGeo, portal, canvasTexture, imgTex, vnoise, noiseField, archCanvas, leadedAsset } = C;
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));   // this room's pieces by their own names
      const QUEEN = false;            // (A7's queen, off since A8)
    // ---------------- the bee room (A4, where the grave was; A5: black; A6: bare bulbs): a tall black hall, lit only by five large bare
    // bulbs hanging from the ceiling on cords of different lengths, and a swarm of honeybees milling through the whole of it (CT61.B5.Darkride_bees.js), backlit by the lamps
    const beeRoom = Q.bees;
    let swarm = null;
    {
      const GL = beeRoom.length, HW = beeRoom.hw, H = beeRoom.h, f0 = path.frame(beeRoom.s0);
      const at = (along, lat, up = 0) => f0.p.clone().addScaledVector(f0.t, along).addScaledVector(f0.l, lat).addScaledVector(UP, up);   // (the room is straight)
      // the lamps: [along, lateral (+ = left), height]; clear of the pods (they turn) and above your head
      // (A9: along the walls, 0.5 m out from them, four a side, staggered, 2.2 .. 4.8 m up)
      const LAMPS = [[1.3, 4.1, 3.6], [2.8, -4.1, 2.4], [4.3, 4.1, 4.8], [5.8, -4.1, 3.2], [7.3, 4.1, 2.2], [8.8, -4.1, 4.4], [10.3, 4.1, 3.0], [11.6, -4.1, 2.6]];
      const lampPos = LAMPS.map(([a, b, y]) => at(a, b, y));
      // each: a large bare bulb (a glowing globe 0.24 m across), a brass cap, a cord up to the ceiling, and a big soft glow
      const bulbMat = new T.MeshBasicMaterial({ color: new T.Color(1, 0.86, 0.62).multiplyScalar(0.75) });     // (B4: dimmer)
      const bulbGeo = new T.SphereGeometry(0.12, 24, 16), capGeo = new T.CylinderGeometry(0.035, 0.05, 0.08, 14);
      const spB = springOf(beeRoom);
      for (const [li, p] of lampPos.entries()) {
        const top = f0.p.y + spB + (H - spB) * Math.sqrt(Math.max(0, 1 - (LAMPS[li][1] / HW) ** 2)), len = top - p.y - 0.16;   // (B1: up to the vault)
        const cord = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, len, 5), MAT.channel); cord.position.copy(p).setY(top - len / 2); group.add(cord);
        const cap = new T.Mesh(capGeo, MAT.giltFrame); cap.position.copy(p).add(new T.Vector3(0, 0.14, 0)); group.add(cap);
        const bulb = new T.Mesh(bulbGeo, bulbMat); bulb.position.copy(p); group.add(bulb);
        glows.push([p.clone(), 0x9a6a3a, 1.2]);      // (B4: the bee cavern dimmer: smaller, duller glows)
      }
      // the light they throw down: pools on the floor under the two lamps the pool can afford (main.js's light pool), shadowed
      specs.push({ s: beeRoom.s0 + GL * 0.3, kind: 'lamp', pos: lampPos[2].clone().add(new T.Vector3(0, -0.05, 0)), target: lampPos[2].clone().setY(f0.p.y), color: new T.Color(1, 0.72, 0.42), intensity: 14, angle: 1.1, penumbra: 0.8,
        distance: 7, near: 0.2, map: null, name: 'bee room lamp 3' });
      specs.push({ s: beeRoom.s0 + GL * 0.7, kind: 'lamp', pos: lampPos[5].clone().add(new T.Vector3(0, -0.05, 0)), target: lampPos[5].clone().setY(f0.p.y), color: new T.Color(1, 0.72, 0.42), intensity: 14, angle: 1.1, penumbra: 0.8,
        distance: 7, near: 0.2, map: null, name: 'bee room lamp 6' });
      // A7: the queen hangs from the tip of a mass of comb that comes down from the ceiling, ahead on your left at the stop (the pods face
      // her there, about 4 m away), and watches you
      const qHang = at(7.8, 3.6, H - 1.6);
      if (QUEEN) {
      if (!MAT.comb) MAT.comb = new T.MeshStandardMaterial({ map: getTex('comb'), bumpMap: getTex('comb'), bumpScale: 1.5, roughness: 0.55, color: 0x8a6a4a });
      const lump = new T.Mesh(new T.CylinderGeometry(0.85, 0.3, 1.7, 28, 4), MAT.comb); lump.position.copy(qHang).add(new T.Vector3(0, 0.8, 0)); lump.castShadow = true; group.add(lump);
      specs.push({ s: beeRoom.s0 + GL * 0.5, kind: 'lamp', pos: at(6.6, 1.6, 0.3), target: qHang.clone().add(new T.Vector3(0, -1.4, 0)), color: new T.Color(1, 0.7, 0.4), intensity: 45, angle: 0.5, penumbra: 0.7,
        distance: 9, near: 0.2, map: null, name: 'the queen' });
      }
      // the swarm, lit by all five lamps (in its own shader: lit from the front, and glowing round the edges and through the wings against them)
      swarm = CT61Bees.make(scene, { origin: f0.p.clone(), t: f0.t.clone(), l: f0.l.clone(), length: GL, hw: HW, h: H }, { count: opts.beeCount, size: opts.beeSize, timeScale: opts.beeTime,
        lamps: lampPos, lampColor: new T.Color(1, 0.74, 0.45).multiplyScalar(0.5), queen: QUEEN ? { hang: qHang, length: 2.6 } : null });
    }
      return { swarm, update(t, dt, cam, S, cars) { if (swarm) swarm.update(dt, cam, cars); } };
    },
    stops(ctx, inst) {
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));
      return [
        { s: Q.bees.s0 + Q.bees.length * 0.5, kind: 'show', hold: 4, name: 'the room of bees' },
      ];
    },
  };
})();
