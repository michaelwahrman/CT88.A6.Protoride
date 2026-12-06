/* CT61.B6.Darkride room module -- the room of locusts.
 * A9-B2: a huge dark cavern (CT61.B6.Darkride_plains.js with mine: true): rock walls and roof, a dark dirt floor with grit, dead locusts and
 * boulders, one cold shaft of daylight steeply down from a hole high in the roof, and a mass of locusts in their millions streaming through
 * it, motion-blurred, casting shadows in the shaft.  The track comes in through a timber-framed portal in a rock outcrop on the east wall,
 * runs out west, round a hairpin, and back east out of another portal in the same outcrop.  The pieces must head west into the room
 * (the hall is built round them, axis-aligned, its doors in its east wall).  Exports plains (main.js: plains.listen for the roar). */
(function () {
  'use strict';
  const ROOMS = window.CT61Rooms = window.CT61Rooms || {};
  const tun = (o) => Object.assign({ hw: 1.3, h: 2.9, speed: 0.6, zone: 'corner', floor: 'dirt', wall: 'rock', ceil: 'rock' }, o);
  ROOMS.locusts = {
    title: 'the room of locusts',
    zones: { plains: 'the room of locusts' },
    /** the room's pieces of track, in order (o: options; prefix keeps the ids apart if the room is used twice) */
    pieces(o = {}) {
      return [
        tun({ id: 'gate', kind: 'S', len: 2.5, hw: 1.5, h: 3.0 }),
        { id: 'plainsA', kind: 'S', len: 14, speed: 0.55, zone: 'plains', room: true, face: [[0.15, -70]] },
        { id: 'plainsB', kind: 'T', ang: 90, r: 5, speed: 0.55, zone: 'plains', room: true, face: [[0, -40], [0.5, 0]] },
        { id: 'plainsC', kind: 'T', ang: 90, r: 4, speed: 0.55, zone: 'plains', room: true, face: [[0.3, 60]] },
        { id: 'plainsD', kind: 'S', len: 15, speed: 0.6, zone: 'plains', room: true, face: [[0.3, -70], [0.85, 0]] },
      ];
    },
    async build(ctx, inst) {
      const { T, C, scene, group, path, L, pieces, P, put, mat, MAT, getTex, specs, glows, anim, pool, A, opts, prev, next, bulbHalo, rod, carFactory } = ctx;
      const { clamp, sstep, rng, UP, D2R, ribbon, merge, frameBox, rockGeo, rockAmp, rockPanel, springOf, tunnelGeo, portal, canvasTexture, imgTex, vnoise, noiseField, archCanvas, leadedAsset } = C;
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));   // this room's pieces by their own names
      const EXIT = next(Q.plainsD);                    // (the piece the track leaves the room by: its bore is the second door)
      if (Math.abs(Math.cos(Q.plainsA.th0) + 1) > 1e-3) console.warn('CT61 locusts: the track should head west into the room');
    // ---------------- the locust plains (A9): one big hall west of the bee room round the plains pieces (CT61.B5.Darkride_plains.js)
    let plains = null;
    {
      const fg = path.frame(Q.gate.s1), fc = path.frame(EXIT.s0), FY = Q.plainsA.y0;
      const X1 = Math.max(fg.p.x, fc.p.x);                     // the east wall, where the gate comes in and the climb goes out
      const trackPts = [];
      for (let ss = Q.gate.s0; ss < EXIT.s0 + 1; ss += 0.5) trackPts.push(path.frame(ss).p);
      const bx = { X0: X1 - 57, X1, Z0: -48, Z1: 26, FY, CY: FY + 24, track: trackPts,
        doors: [Q.gate, EXIT].map((q, k) => ({ z: (k ? fc : fg).p.z, hw: q.hw + rockAmp(q.hw) + 0.3, h: q.h + rockAmp(q.hw) + 0.3 })) };   // (B1: wide enough for the rock bore)
      const ctr = new T.Vector3((bx.X0 + X1) / 2 + 8, FY, -6);      // (B2: where the shaft of daylight comes down)
      plains = CT61Plains.make(scene, bx, { count: opts.locustCount, cloud: opts.locustCloud, size: opts.locustSize, blur: opts.locustBlur, pixelScale: opts.pixelScale,
        mine: true, shaft: { x: ctr.x, z: ctr.z, r: 15 } });
      Object.assign(plains, { box: bx });
      // B1: the plains are a chamber of the mine: the track comes out of a rocky outcrop through one timber-framed portal and goes back
      // into it through another (one rock face round both, a mound against the sky, facing west into the plains)
      {
        const RA = 0.6, l = fg.l, t = fg.t, O = fg.p.clone().addScaledVector(t, RA + 0.02);
        const holes = [{ lat: 0, hw: Q.gate.hw, hh: springOf(Q.gate) }, { lat: fc.p.clone().sub(fg.p).dot(l), hw: EXIT.hw, hh: springOf(EXIT) }].sort((a, b) => a.lat - b.lat);
        const [ha, hb] = holes, lo = ha.lat - ha.hw - 6.5, hi = hb.lat + hb.hw + 6.5, mid = (lo + hi) / 2, half = (hi - lo) / 2;
        const top = (u) => {
          const k = Math.max(0, 1 - Math.pow(Math.abs(u - mid) / half, 3.2)) * (0.75 + 0.25 * vnoise(u * 0.12 + 9, 2.5, 0.5));
          let v = 0.12 + k * (5.2 + 3.2 * vnoise(u * 0.3 + 3, 0.5, 1.5) + 1.4 * vnoise(u * 1.1 + 7, 1.5, 2.5));
          for (const h of holes) if (Math.abs(u - h.lat) < h.hw + 0.9) v = Math.max(v, h.hh + 1.1);
          return v;
        };
        for (const [u0, u1] of [[lo, ha.lat - ha.hw], [ha.lat + ha.hw, hb.lat - hb.hw], [hb.lat + hb.hw, hi]]) put('rock', rockPanel(O, l, UP, t, u0, u1, -0.05, 0, RA, 0.3, top));
        for (const h of holes) {
          put('rock', rockPanel(O, l, UP, t, h.lat - h.hw, h.lat + h.hw, h.hh, 0, RA, 0.3, top));
          for (const sd of [-1, 1]) put('timber', frameBox(fg.p, l, t, h.lat + sd * (h.hw + 0.08), (h.hh + 0.1) / 2, RA + 0.02, 0.24, h.hh + 0.1, 0.32, 1));
          put('timber', frameBox(fg.p, l, t, h.lat, h.hh + 0.13, RA + 0.02, 2 * h.hw + 0.62, 0.26, 0.34, 1));
        }
        plains.outcrop = { lo, hi, dx: fc.p.x - fg.p.x };
      }
      // B2: no sky: a vast dark cavern.  Rough rock walls and roof round the hall (not casting: the shaft comes in through the roof), the east
      // wall behind the outcrop with holes for the two tunnels
      {
        const RA = 1.4, X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1), Hh = bx.CY - FY;
        put('rock', rockPanel(new T.Vector3(0, FY, bx.Z0), X, UP, Z, bx.X0 - 1, X1 + 1, -0.1, Hh + 1, RA, 1.0), false);
        put('rock', rockPanel(new T.Vector3(0, FY, bx.Z1), X, UP, Z.clone().negate(), bx.X0 - 1, X1 + 1, -0.1, Hh + 1, RA, 1.0), false);
        put('rock', rockPanel(new T.Vector3(bx.X0, FY, 0), Z, UP, X, bx.Z0 - 1, bx.Z1 + 1, -0.1, Hh + 1, RA, 1.0), false);
        put('rock', rockPanel(new T.Vector3(0, bx.CY, 0), X, Z, UP.clone().negate(), bx.X0 - 1, X1 + 1, bx.Z0 - 1, bx.Z1 + 1, RA * 1.5, 1.3), false);
        const ex = X1 + 0.4, NX = X.clone().negate(), O = new T.Vector3(ex, FY, 0), doors = bx.doors.slice().sort((a, b) => a.z - b.z);
        let z = bx.Z0 - 1;
        for (const d of doors) {
          put('rock', rockPanel(O, Z, UP, NX, z, d.z - d.hw, -0.1, Hh + 1, 0.3, 1.0), false);
          put('rock', rockPanel(O, Z, UP, NX, d.z - d.hw, d.z + d.hw, d.h, Hh + 1, 0.3, 1.0), false);
          z = d.z + d.hw;
        }
        put('rock', rockPanel(O, Z, UP, NX, z, bx.Z1 + 1, -0.1, Hh + 1, 0.3, 1.0), false);
      }
      // the light: one cold shaft of daylight down from a hole in the roof (shadowed: the swarm's shadows on the floor), its beam through the
      // dust; on while you are anywhere from the gate to the top of the climb
      const hole = ctr.clone().addScaledVector(plains.sunDir, (bx.CY - FY - 0.8) / plains.sunDir.y);
      specs.push({ s: Q.plainsA.s0, from: Q.gate.s0 - 2, to: EXIT.s0 + 3, kind: 'sun', pos: hole, target: ctr,
        color: plains.sunColor.clone(), intensity: 3200, angle: 0.62, penumbra: 0.55, distance: 0, near: 3, map: null, shadowSize: opts.sunShadow || 4096, name: 'the shaft of daylight' });
      glows.push([hole.clone(), 0xc8d6ec, 14, 0.02]);
      {
        const len = hole.distanceTo(ctr), cv = document.createElement('canvas'); cv.width = 4; cv.height = 128;
        const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0.15)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
        const shaftMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), color: 0xa8b8d0, transparent: true, opacity: 0.05, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
        const cone = new T.Mesh(new T.CylinderGeometry(1.4, len * Math.tan(0.62) * 0.7, len, 40, 1, true), shaftMat);
        cone.position.copy(hole).add(ctr).multiplyScalar(0.5); cone.quaternion.setFromUnitVectors(UP, hole.clone().sub(ctr).normalize()); group.add(cone);
        anim.push((t, cam, S) => { shaftMat.opacity = 0.05 * S.sun * S.beams; cone.visible = plains.group.visible; });
      }
    }
      return { plains, update(t, dt, cam, S) {        // the room's haze (fading in through the doorway)
        plains.update(t, cam);
        const k = plains.blend(cam.position);
        if (k > 0) { scene.fog.color.setRGB(0, 0, 0).lerp(plains.haze, k); scene.fog.density = S.fog + (0.02 - S.fog) * k; }
      } };
    },
    stops(ctx, inst) {
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));
      return [
        { s: Q.plainsA.s0 + Q.plainsA.length * 0.6, kind: 'show', hold: 5, name: 'the room of locusts' },
      ];
    },
  };
})();
