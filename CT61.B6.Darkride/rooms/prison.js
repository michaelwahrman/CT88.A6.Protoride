/* CT61.B6.Darkride room module -- the room of jails.
 * B3-B4: an abandoned lock-up cut in the rock, four rusted cells of iron bars along each side, their doors standing open (one hanging off
 * its hinge, one lying on the floor); iron cots, buckets, chains and shackles on the rock, straw.  Dark, but three caged bulbs on the vault
 * to see by (the middle one failing). */
(function () {
  'use strict';
  const ROOMS = window.CT61Rooms = window.CT61Rooms || {};
  const tun = (o) => Object.assign({ hw: 1.3, h: 2.9, speed: 0.6, zone: 'corner', floor: 'dirt', wall: 'rock', ceil: 'rock' }, o);
  ROOMS.prison = {
    title: 'the room of jails',
    zones: { prison: 'the room of jails' },
    /** the room's pieces of track, in order (o: options; prefix keeps the ids apart if the room is used twice) */
    pieces(o = {}) {
      return [
        tun({ id: 'prison', kind: 'S', len: 13, hw: 4.3, h: 4.6, spring: 2.9, speed: 0.4, zone: 'prison', face: [[0.05, 55], [0.3, -55], [0.55, 55], [0.8, -50], [0.95, 0]] }),
        tun({ id: 'cellOut', kind: 'S', len: 2.5, hw: 1.3, h: 2.9, speed: 0.5 }),
      ];
    },
    async build(ctx, inst) {
      const { T, C, scene, group, path, L, pieces, P, put, mat, MAT, getTex, specs, glows, anim, pool, A, opts, prev, next, bulbHalo, rod, carFactory } = ctx;
      const { clamp, sstep, rng, UP, D2R, ribbon, merge, frameBox, rockGeo, rockAmp, rockPanel, springOf, tunnelGeo, portal, canvasTexture, imgTex, vnoise, noiseField, archCanvas, leadedAsset } = C;
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));   // this room's pieces by their own names

    // ---------------- B3: the prison: an abandoned lock-up cut in the rock, four rusted cells of iron bars along each side, their doors standing
    // open (one hanging off its hinge, one lying on the floor); iron cots, buckets, chains on the rock.  Dark: three caged bulbs, one failing.
    {
      const Pr = Q.prison, f0 = path.frame(Pr.s0), LEN = Pr.length, HWP = Pr.hw;
      const at = (along, lat, up = 0) => f0.p.clone().addScaledVector(f0.t, along).addScaledVector(f0.l, lat).addScaledVector(UP, up);
      const R = rng(1838), FRONT = 2.05, HB = 2.35, CW = 2.8, A0 = (LEN - 4 * CW) / 2;
      const bar = (a, b, r = 0.014, seg = 6) => rod('barRust', at(...a), at(...b), r, seg);
      const DOORS = [95, 70, 120, 40, 105, -60, 80, 'off'];
      let di = 0;
      for (const sd of [-1, 1]) {
        const lF = sd * FRONT, lB = sd * (HWP + 0.05);
        for (let c = 0; c <= 4; c++) {          // partitions between the cells, front to the rock
          const a = A0 + c * CW;
          for (let u = 0.12; u < HWP - FRONT; u += 0.14) bar([a, sd * (FRONT + u), 0], [a, sd * (FRONT + u), HB]);
          for (const y of [0.08, 1.15, HB]) bar([a, lF, y], [a, lB, y], 0.02);
          bar([a, lF, 0], [a, lF, HB + 0.02], 0.03);
        }
        for (let c = 0; c < 4; c++) {
          const a0 = A0 + c * CW, a1 = a0 + CW, hingeLeft = (c + (sd > 0 ? 1 : 0)) % 2 === 0, dw = 0.85;
          const d0 = hingeLeft ? a0 + 0.3 : a1 - 0.3 - dw, d1 = d0 + dw;
          for (let a = a0 + 0.12; a < a1 - 0.06; a += 0.12) if (a < d0 - 0.02 || a > d1 + 0.02) bar([a, lF, 0], [a, lF, HB]);
          for (const y of [0.08, 1.15]) { bar([a0, lF, y], [d0, lF, y], 0.02); bar([d1, lF, y], [a1, lF, y], 0.02); }
          bar([a0, lF, HB], [a1, lF, HB], 0.022);
          for (const a of [d0, d1]) bar([a, lF, 0], [a, lF, HB], 0.03);
          for (let a = a0 + 0.3; a < a1; a += 0.3) bar([a, lF, HB], [a, lB, HB], 0.012, 5);       // the top grille
          // the door, open: hinged at one side of its opening; swung out into the aisle (or in), at its angle
          const ang = DOORS[di++ % DOORS.length], hinge = at(hingeLeft ? d0 : d1, lF), along = f0.t.clone().multiplyScalar(hingeLeft ? 1 : -1);
          let dir, base = hinge.clone(), tilt = 0;
          if (ang === 'off') { dir = along.clone().applyAxisAngle(UP, -sd * 0.5); tilt = 0.18; base.y += 0.25; }            // off its top hinge, sagging
          else dir = along.clone().multiplyScalar(Math.cos(Math.abs(ang) * D2R)).addScaledVector(f0.l, -sd * Math.sign(ang) * Math.sin(Math.abs(ang) * D2R));      // (+: out into the aisle; -: into the cell)
          const DP = (u, y) => base.clone().addScaledVector(dir, u).add(new T.Vector3(0, y - u * tilt, 0));
          for (let u = 0; u <= dw + 1e-3; u += dw / 7) rod('barRust', DP(u, 0.04), DP(u, HB - 0.06), u < 0.01 || u > dw - 0.01 ? 0.026 : 0.014, 6);
          for (const y of [0.06, 1.15, HB - 0.08]) rod('barRust', DP(0, y), DP(dw, y), 0.022);
          put('barRust', frameBox(DP(dw - 0.06, 1.05), dir, UP, 0, 0, 0, 0.14, 0.18, 0.06));          // the lock
          // in the cell: an iron cot along the back, a bucket, chains on the rock, straw
          const ca = (a0 + a1) / 2, back = sd * (HWP - 0.55);
          if (R() < 0.75) {
            const ln = 1.8, cl = (u, y, w) => at(ca + u, back - sd * w, y);
            for (const u of [-ln / 2, ln / 2]) for (const w of [-0.35, 0.35]) bar([ca + u, back - sd * w, 0], [ca + u, back - sd * w, 0.45], 0.02);
            rod('barRust', cl(-ln / 2, 0.42, -0.35), cl(ln / 2, 0.42, -0.35), 0.022); rod('barRust', cl(-ln / 2, 0.42, 0.35), cl(ln / 2, 0.42, 0.35), 0.022);
            const tiltCot = R() < 0.3 ? 0.18 : 0;
            put('planks', frameBox(at(ca, back), f0.l, f0.t, 0, 0.46 - tiltCot * 0.3, 0, 0.7, 0.04, ln - 0.1));
          }
          if (R() < 0.7) { const p = at(ca + (R() - 0.5) * 1.6, sd * (FRONT + 0.5 + R() * 0.8)); const b = new T.Mesh(new T.CylinderGeometry(0.15, 0.12, 0.3, 14, 1, true), MAT.barRust); b.position.copy(p).add(new T.Vector3(0, 0.15, 0));
            if (R() < 0.4) { b.rotation.z = Math.PI / 2; b.position.y = 0.13 + f0.p.y; } b.castShadow = true; group.add(b); }
          for (let k = 0; k < 2; k++) {            // chains: a ring in the rock, links hanging down, a shackle at the end
            const ca2 = ca + (k - 0.5) * 1.1, top = 1.7 + R() * 0.4, nl = 7 + Math.floor(R() * 6);
            for (let j = 0; j < nl; j++) {
              const g = new T.TorusGeometry(0.035, 0.008, 5, 10); if (j % 2) g.rotateY(Math.PI / 2);
              const y = Math.max(0.03, top - j * 0.06), drift = j * 0.06 - top > 0 ? (j * 0.06 - top) : 0;
              g.translate(...at(ca2 + drift, sd * (HWP - 0.1 - drift * 0.2), y).toArray()); put('barRust', g);
            }
            const sh = new T.TorusGeometry(0.06, 0.012, 6, 14); sh.rotateX(Math.PI / 2); sh.translate(...at(ca2 + Math.max(0, nl * 0.06 - top), sd * (HWP - 0.15), 0.03).toArray()); put('barRust', sh);
          }
          for (let k = 0; k < 6; k++) { const g = rockGeo(500 + k, 1); g.scale(0.25 + R() * 0.3, 0.05, 0.2 + R() * 0.25); g.rotateY(R() * 3); g.translate(...at(ca + (R() - 0.5) * 1.8, sd * (FRONT + 0.4 + R() * 1.5), 0.02).toArray()); put('straw', g); }
        }
      }
      MAT.straw = new T.MeshStandardMaterial({ color: 0x5e5236, roughness: 1 });
      // a door off altogether, lying in the aisle's edge
      { const p0 = at(A0 + 2 * CW + 1.3, -1.45, 0.03), dir = f0.t.clone(), side = f0.l.clone().multiplyScalar(-1);
        for (let u = 0; u <= 0.85; u += 0.12) rod('barRust', p0.clone().addScaledVector(side, u), p0.clone().addScaledVector(side, u).addScaledVector(dir, 2.2), 0.014);
        for (const v of [0.05, 1.1, 2.15]) rod('barRust', p0.clone().addScaledVector(dir, v), p0.clone().addScaledVector(dir, v).addScaledVector(side, 0.85), 0.022); }
      // the lights: caged bulbs on the vault over the aisle, throwing their light into the cells; the middle one failing
      const top = Pr.h - 0.35;
      [[2.4, 1, 110, 0.08], [6.6, -1, 85, 0.5], [10.8, 1, 100, 0.12]]     // (B4: brighter: B3's prison was too dark to see)
      .forEach(([a, sd, inten, fl], k) => {
        const p = at(a, 0, top);
        rod('channel', p.clone().add(new T.Vector3(0, 0.1, 0)), p.clone().add(new T.Vector3(0, 0.6, 0)), 0.008, 4, false);
        const cage = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.2, 8, 1, true), new T.MeshStandardMaterial({ color: 0x2a2420, wireframe: true })); cage.position.copy(p); group.add(cage);
        glows.push([p.clone(), 0xffc070, 0.42, fl]);
        specs.push({ s: Pr.s0 + a - 1.5, kind: 'lamp', flick: fl, pos: p.clone().add(new T.Vector3(0, -0.1, 0)), target: at(a, sd * 3.2, 0), color: new T.Color(1, 0.74, 0.46), intensity: inten, angle: 1.25, penumbra: 0.8,
          distance: 10, near: 0.12, map: null, name: 'prison lamp ' + (k + 1) });
      });
    }
      return {};
    },
    stops(ctx, inst) {
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));
      return [
        { s: Q.prison.s0 + Q.prison.length * 0.45, kind: 'show', hold: 4, name: 'the room of jails' },
      ];
    },
  };
})();
