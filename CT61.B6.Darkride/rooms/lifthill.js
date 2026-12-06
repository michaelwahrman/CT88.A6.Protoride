/* CT61.B6.Darkride room module -- up three levels: the lift hill.
 * B6: out of the room of locusts the track climbs, slowly, like a roller coaster's lift hill (a chain pulls the car, the anti-rollback
 * dogs clack), on an open timber trestle up the side of a tall dark pit: the sleepers have gaps between them and nothing under them, so you
 * see down through the track to the pit's floor, lantern-lit, with old cars on a spur, fallen timbers, rubble and black water, dropping
 * away beneath you as you go up.  Three dolls (CT68.A7's carolers, CT61.B6.Darkride_lib/ct68_carolers.js) stand beside the track on
 * level ledges at three heights, their candles lit, their heads turning to watch you go by.  At the top the track goes into a tunnel.
 *
 * Options: rise (m, default 10.8: three levels), grade (default 0.3), pit (how far the pit's floor is below the bottom of the climb, 3.5),
 * dolls (URL ?carolers=0 leaves them out).
 */
(function () {
  'use strict';
  const ROOMS = window.CT61Rooms = window.CT61Rooms || {};
  ROOMS.lifthill = {
    title: 'up three levels (the lift hill)',
    zones: { lifthill: 'the lift hill' },
    pieces(o = {}) {
      const G = o.grade || 0.3, rise = o.rise || 10.8, lenB = Math.max(1, rise / G - 6);
      const h = (x) => Object.assign({ kind: 'S', hw: 1.2, h: 2.8, speed: 0.5, zone: 'lifthill', room: true, trestle: true, lift: true, noDebris: true }, x);
      return [
        h({ id: 'hillIn', len: 6, rise: G * 3, ease: 'in' }),
        h({ id: 'hillB', len: lenB, rise: G * lenB, ease: 'lin', gaze: -32, face: [[0.04, -62], [0.35, -30], [0.5, -62], [0.8, -40]] }),
        h({ id: 'hillOut', len: 6, rise: G * 3, ease: 'out', speed: 0.55, face: [[0.3, 0]] }),
      ];
    },
    async build(ctx, inst) {
      const { T, C, group, path, put, mat, MAT, specs, glows, rod, opts, next, carFactory, scene } = ctx;
      const { clamp, rng, UP, frameBox, ribbon, rockPanel, portal, springOf, tunnelGeo, rockGeo } = C;
      const [pa, pb, pc] = inst.pieces, out = next(pc), o = inst.o || {};
      const fA = path.frame(pa.s0), fZ = path.frame(pc.s1), t = fA.t.clone(), l = fA.l.clone();
      const y0 = pa.y0, yTop = pc.y0 + (pc.rise || 0), FY = y0 - (o.pit != null ? o.pit : 3.5), CY = yTop + 4.6;
      const LEN = fZ.p.clone().sub(fA.p).dot(t), LL = 2.7, LR = -16, RA = 0.5;
      const W = (a, b, y) => new T.Vector3(fA.p.x + t.x * a + l.x * b, y, fA.p.z + t.z * a + l.z * b);
      const R = rng(7070);
      // ---------------- the pit: rock walls, roof and floor round the whole climb (the west wall above the locusts' floor is their east wall)
      put('dirt', frameBox(W(LEN / 2, (LL + LR) / 2, FY), l, t, 0, -0.05, 0, LL - LR + 1.2, 0.1, LEN + 2));
      put('rock', rockPanel(W(0, 0, CY), t, l, UP.clone().negate(), -0.6, LEN + 1.2, LR - 0.6, LL + 0.6, RA, 1.0));
      put('rock', rockPanel(W(0, LL, FY), t, UP, l.clone().negate(), -0.6, LEN + 1.2, -0.1, CY - FY + 0.5, RA, 0.9));
      put('rock', rockPanel(W(0, LR, FY), t, UP, l.clone(), -0.6, LEN + 1.2, -0.1, CY - FY + 0.5, RA, 0.9));
      put('rock', rockPanel(W(0.4, 0, FY), l, UP, t.clone(), LR - 0.6, LL + 0.6, -0.1, y0 - FY + 0.05, RA, 0.9));          // under the door from the locusts
      // the east wall: the tunnel at the top goes in through a timber-framed portal; rock below it down to the floor
      for (const q of portal(fZ.p, l, t, -1, 0, out.hw, springOf(out), LR - 0.6, LL + 0.6, CY - yTop + 0.5, RA)) put(q.key, q.geo);
      put('rock', rockPanel(W(LEN + RA + 0.02, 0, FY), l, UP, t.clone().negate(), LR - 0.6, LL + 0.6, -0.1, yTop - FY + 0.05, RA, 0.9));
      // a short timbered throat where the track comes through the wall from the locusts
      put('rock', tunnelGeo(path, pa.s0 - 0.9, pa.s0 + 0.7, pa.hw, pa.h, springOf(pa), 0.25, 1)); put('rock', tunnelGeo(path, pa.s0 - 0.9, pa.s0 + 0.7, pa.hw, pa.h, springOf(pa), 0.25, -1));

      // ---------------- the trestle: stringers under the rails, bents (two posts, a cap, cross braces) down to the pit floor every 1.8 m,
      // braces along between the bents; a plank catwalk with a handrail on the left; the chain in its trough between the rails
      const beam = (c) => [[c - 0.09, -0.36], [c + 0.09, -0.36], [c + 0.09, -0.03], [c - 0.09, -0.03], [c - 0.09, -0.36]];
      for (const c of [0.42, -0.42]) put('timber', ribbon(path, pa.s0, pc.s1, beam(c), 1, 1, 0.15));
      put('timber', ribbon(path, pa.s0, pc.s1, [[1.38, -0.05], [0.72, -0.05]], 1, 1, 0.3));                  // the catwalk (its boards are the sleepers' ends, longer)
      put('channel', ribbon(path, pa.s0, pc.s1, [[0.07, 0.03], [0.07, 0.09], [-0.07, 0.09], [-0.07, 0.03]], 1, 1, 0.15));   // the chain trough
      const bents = [];
      for (let s = pa.s0 + 0.9; s < pc.s1 - 0.3; s += 1.8) {
        const f = path.frame(s), top = f.p.y - 0.4, H = top - FY;
        bents.push([s, f, top]);
        for (const sd of [-1, 1]) put('timber', frameBox(new T.Vector3(f.p.x, FY, f.p.z), f.l, f.t, sd * 0.86, H / 2, 0, 0.18, H, 0.18, 1));
        put('timber', frameBox(f.p, f.l, f.t, 0, -0.42, 0, 2.0, 0.14, 0.22, 1));
        for (let y = FY + 2.6; y < top - 0.6; y += 2.6) put('timber', frameBox(new T.Vector3(f.p.x, y, f.p.z), f.l, f.t, 0, 0, 0, 1.9, 0.1, 0.12, 1));
        for (let y = FY + 0.2; y < top - 1.2; y += 2.6) {                        // X braces in each storey
          const y1 = Math.min(top - 0.5, y + 2.6), Pq = (lat, yy) => new T.Vector3(f.p.x, yy, f.p.z).addScaledVector(f.l, lat);
          rod('timber', Pq(-0.86, y), Pq(0.86, y1), 0.05, 4); rod('timber', Pq(0.86, y), Pq(-0.86, y1), 0.05, 4);
        }
        // the handrail post on the catwalk
        rod('steel', f.p.clone().addScaledVector(f.l, 1.36), f.p.clone().addScaledVector(f.l, 1.36).add(new T.Vector3(0, 1.05, 0)), 0.02, 5);
      }
      for (let i = 1; i < bents.length; i++) {
        const [, fa, ta] = bents[i - 1], [, fb, tb] = bents[i];
        for (const sd of [-1, 1]) {
          const A0 = new T.Vector3(fa.p.x, FY + (ta - FY) * 0.5, fa.p.z).addScaledVector(fa.l, sd * 0.86), B0 = new T.Vector3(fb.p.x, FY + (tb - FY) * 0.5, fb.p.z).addScaledVector(fb.l, sd * 0.86);
          rod('timber', A0, B0, 0.05, 4);
          if (i % 2) rod('timber', new T.Vector3(fa.p.x, FY + 0.3, fa.p.z).addScaledVector(fa.l, sd * 0.86), new T.Vector3(fb.p.x, tb - 0.6, fb.p.z).addScaledVector(fb.l, sd * 0.86), 0.045, 4);
        }
        rod('steel', fa.p.clone().addScaledVector(fa.l, 1.36).add(new T.Vector3(0, 1.05, 0)), fb.p.clone().addScaledVector(fb.l, 1.36).add(new T.Vector3(0, 1.05, 0)), 0.018, 5);
      }
      // lanterns hung on the handrail every few bents (the light that shows you the trestle and the drop)
      bents.forEach(([s, f], i) => {
        if (i % 5 !== 2) return;
        const lp = f.p.clone().addScaledVector(f.l, 1.45).add(new T.Vector3(0, 0.95, 0));
        glows.push([lp, 0xffa850, 0.3]);
        if (i % 10 === 2) specs.push({ s, kind: 'lamp', pos: lp.clone(), target: f.p.clone().addScaledVector(f.l, -3).addScaledVector(f.t, 1.5).setY(FY), color: new T.Color(1, 0.68, 0.38),
          intensity: 70, angle: 1.0, penumbra: 0.85, distance: f.p.y - FY + 6, near: 0.1, map: null, name: 'lift hill lantern' });
      });

      // ---------------- the pit's floor, far below: black water in a sump, old cars left on a spur, fallen timbers, rubble, crates; lanterns
      // standing on the floor light it in pools, so you see it fall away as you climb
      const at = (a, b, up = 0) => W(a, b, FY + up);
      {
        const sump = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshStandardMaterial({ color: 0x07090a, roughness: 0.03, metalness: 0.4 }));
        sump.rotation.x = -Math.PI / 2; sump.scale.set(5.2, 3.0, 1); sump.position.copy(at(LEN * 0.55, -10.5, 0.01)); sump.rotation.z = 0.3; sump.receiveShadow = true; group.add(sump);
        // the spur: two rails on sleepers across the floor, two old cars on it
        const spurA = at(LEN * 0.18, -8.5), dir = t.clone().applyAxisAngle(UP, 0.35), side = new T.Vector3(dir.z, 0, -dir.x);
        for (const c of [0.42, -0.42]) put('steel', frameBox(spurA.clone().addScaledVector(dir, 6), side, dir, c, 0.05, 0, 0.06, 0.1, 12));
        for (let k = 0; k < 20; k++) put('planks', frameBox(spurA.clone().addScaledVector(dir, k * 0.6 + 0.2), side, dir, (R() - 0.5) * 0.1, 0.02, 0, 1.2, 0.05, 0.15));
        const cars = carFactory();
        for (const [d, tilt, v] of [[3.0, 0, 3], [6.4, 0.12, 4]]) {
          const car = cars.make(v, 0); car.position.copy(spurA).addScaledVector(dir, d); car.position.y += 0.02;
          car.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir, UP, new T.Vector3().crossVectors(dir, UP))).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), tilt));
          group.add(car);
        }
        // a car off the end of the spur on its side
        { const car = cars.make(7, 0); car.position.copy(spurA).addScaledVector(dir, 13.2).addScaledVector(side, 0.6); car.position.y += 0.5;
          car.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir, UP, new T.Vector3().crossVectors(dir, UP))).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 1.45)); group.add(car); }
        // fallen timbers and boards
        for (let k = 0; k < 18; k++) {
          const a = R() * LEN, b = LR + 1 + R() * (-1.5 - LR - 1), len = 1.5 + R() * 3.5, g = new T.BoxGeometry(0.2, 0.2, len);
          g.applyMatrix4(new T.Matrix4().compose(at(a, b, 0.1 + R() * 0.3), new T.Quaternion().setFromEuler(new T.Euler((R() - 0.5) * 0.4, R() * Math.PI, (R() - 0.5) * 0.2, 'YXZ')), new T.Vector3(1, 1, 1)));
          put('timber', g);
        }
        // crates, some broken
        for (let k = 0; k < 9; k++) { const a = R() * LEN, b = LR + 1.5 + R() * 8, sz = 0.5 + R() * 0.4; put('planks', frameBox(at(a, b), l, t, 0, sz / 2, 0, sz * (1 + R() * 0.5), sz, sz, 1)); }
        // rubble (broken stones)
        const n = 140, im = new T.InstancedMesh(rockGeo(1331, 3), mat('rock'), n), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
        for (let i = 0; i < n; i++) { const r = 0.08 + R() * R() * 0.7, a = R() * LEN, b = LR + 0.5 + R() * (LL - LR - 1); im.setMatrixAt(i, m.compose(at(a, b, r * 0.3), q.setFromEuler(e.set(R() * 3, R() * 3, R() * 3)), new T.Vector3(r * (0.8 + R() * 0.6), r * 0.7, r))); }
        im.castShadow = im.receiveShadow = true; group.add(im);
        // lanterns standing on the floor (a post and a lamp) and the pools of light they throw
        const stand = [[LEN * 0.1, -6.0], [LEN * 0.3, -11.0], [LEN * 0.48, -7.5], [LEN * 0.66, -12.5], [LEN * 0.84, -9.0], [LEN * 0.98, -13.5]];
        stand.forEach(([a, b], k) => {
          const p = at(a, b, 1.6);
          put('timber', frameBox(at(a, b), l, t, 0, 0.8, 0, 0.1, 1.6, 0.1, 1));
          glows.push([p.clone(), 0xffa850, 0.55, 0.12]);
          const s = pa.s0 + clamp(a / LEN, 0, 1) * (pc.s1 - pa.s0) - 2;
          specs.push({ s, kind: 'lamp', flick: 0.1, pos: p.clone().add(new T.Vector3(0, 0.6, 0)), target: at(a + 1, b - 1.5, 0), color: new T.Color(1, 0.62, 0.32),
            intensity: 260, angle: 1.4, penumbra: 0.9, distance: 20, near: 0.15, map: null, name: 'the pit, lantern ' + (k + 1) });
        });
        // lanterns on iron brackets up the far wall of the pit, at every height: as you climb they sink past you
        for (let k = 0; k < 16; k++) {
          const a = 1.5 + (k + 0.5) / 16 * (LEN - 3), yy = FY + 1.2 + ((k * 7) % 16) / 15 * (yTop + 2.5 - FY - 1.2), p = at(a, LR + 0.55, yy - FY);
          rod('barRust', p.clone().addScaledVector(l, -0.5).add(new T.Vector3(0, 0.25, 0)), p.clone().add(new T.Vector3(0, 0.25, 0)), 0.02, 4);
          glows.push([p, 0xffa850, 0.45, 0.1]);
        }
        for (let k = 0; k < 6; k++) {                  // and a few on the near wall, behind the catwalk
          const a = 3 + k * (LEN - 6) / 5, yy = path.at(pa.s0 + a).y + 2.6 - (k % 2) * 1.3, p = at(a, LL - 0.45, yy - FY);
          glows.push([p, 0xffa850, 0.32, 0.1]);
        }
      }

      // ---------------- the three dolls, standing level on ledges beside the climbing track (CT68.A7's carolers)
      let carolers = null;
      const holders = [], spots = [];
      if (window.CT68Carolers && opts.carolers !== false) {
        try {
          carolers = await CT68Carolers.create(T, { scale: 1, lights: false, singing: false, autoBlink: true, flameLevel: 1 });
          const SC = 1.3;                                                         // (about 1.3 m: as tall as the B-series dolls)
          carolers.group.scale.setScalar(SC); scene.add(carolers.group);
          carolers.rigs.forEach((rig, i) => {
            const s = pb.s0 + [0.14, 0.5, 0.86][i] * pb.length, f = path.frame(s), lat = -1.75;
            const base = f.p.clone().addScaledVector(f.l, lat);                   // the ledge: level, its top at the track's height there
            put('planks', frameBox(base, f.l, f.t, 0, -0.04, 0, 1.25, 0.08, 1.25, 1));
            put('timber', frameBox(base, f.l, f.t, 0.45, -0.18, 0, 0.2, 0.2, 1.3, 1));
            for (const da of [-0.5, 0.5]) for (const db of [-0.5, 0.5]) { const p0 = base.clone().addScaledVector(f.t, da).addScaledVector(f.l, db); put('timber', frameBox(new T.Vector3(p0.x, FY, p0.z), f.l, f.t, 0, (base.y - 0.08 - FY) / 2, 0, 0.14, base.y - 0.08 - FY, 0.14, 1)); }
            rod('timber', base.clone().addScaledVector(f.l, 0.6).add(new T.Vector3(0, -0.1, 0)), new T.Vector3(base.x, base.y - 1.6, base.z).addScaledVector(f.l, 0.9), 0.05, 4);
            // she faces the track and a little down it, toward the cars coming up
            const face = f.l.clone().addScaledVector(f.t, -0.55).normalize();
            const hold = new T.Group(); hold.position.copy(base).divideScalar(SC); hold.rotation.y = Math.atan2(face.x, face.z);
            carolers.group.add(hold); rig.root.removeFromParent(); rig.root.position.set(0, 0, 0); rig.root.rotation.set(0, 0, 0); hold.add(rig.root);
            holders.push({ hold, rig, yaw: 0, nod: 0 });
            // her candle's light on her (a warm spot just in front of her, shining back at her), flickering like a candle
            const cp = base.clone().addScaledVector(face, 0.9).add(new T.Vector3(0, 1.2, 0));
            specs.push({ s: s - 2.5, kind: 'candle', pos: cp, target: base.clone().add(new T.Vector3(0, 0.7, 0)), color: new T.Color(1, 0.62, 0.3), intensity: 22, angle: 0.9, penumbra: 0.8,
              distance: 5, near: 0.1, map: null, name: 'doll ' + (i + 1) });
            spots.push(cp);
          });
          carolers.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        } catch (e) { console.warn('CT61 lift hill: the dolls could not be made', e); carolers = null; }
      }
      const tmp = new T.Vector3();
      return { carolers,
        update(t, dt, cam) {
          if (!carolers) return;
          const near = cam.position.distanceTo(W(LEN / 2, -2, (y0 + yTop) / 2)) < 40;
          carolers.group.visible = near; if (!near) return;
          carolers.update(t);
          for (const h of holders) {                    // each turns her head (and eyes) to watch you; she cannot turn further than 70 deg
            tmp.copy(cam.position); h.hold.worldToLocal(tmp);
            const yaw = Math.atan2(tmp.x, tmp.z) * 180 / Math.PI, nod = Math.atan2(tmp.y - 0.9, Math.hypot(tmp.x, tmp.z)) * 180 / Math.PI;
            const k = 1 - Math.exp(-dt * 2.2);
            h.yaw += (clamp(yaw, -90, 90) - h.yaw) * k; h.nod += (clamp(nod, -25, 25) - h.nod) * k;
            const ht = clamp(h.yaw, -70, 70);
            h.rig.setPose({ headTurn: ht, headNod: h.nod, eyeX: clamp((h.yaw - ht) / 30 + h.yaw * 0.004, -1, 1) });
          }
        } };
    },
    stops: () => [],
  };
})();
