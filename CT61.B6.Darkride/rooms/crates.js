/* CT61.B6.Darkride room module -- the room of crates.
 * B2-B3: down the incline into a big dark chamber cut in the rock round an S-curve, piled high with old crates nobody has touched for years,
 * most stencilled like the darkride picture 'reichsbank 4'; dirt, broken boards and stones everywhere; water damage: the rock wet and
 * glistening, puddles, water dripping into them from the roof.  Three lanterns on cords.  Out down a short drop. */
(function () {
  'use strict';
  const ROOMS = window.CT61Rooms = window.CT61Rooms || {};
  const tun = (o) => Object.assign({ hw: 1.3, h: 2.9, speed: 0.6, zone: 'corner', floor: 'dirt', wall: 'rock', ceil: 'rock' }, o);
  ROOMS.crates = {
    title: 'the room of crates',
    zones: { crates: 'the room of crates' },
    /** the room's pieces of track, in order (o: options; prefix keeps the ids apart if the room is used twice) */
    pieces(o = {}) {
      return [
        tun({ id: 'cratesIn', kind: 'S', len: 10, rise: -1.2, hw: 1.2, h: 2.8, speed: 0.5, zone: 'lift', bulbs: 0xffa040 }),
        { id: 'cratesA', kind: 'T', ang: -60, r: 5, speed: 0.55, zone: 'crates', room: true, face: [[0, 50], [0.7, -45]] },
        { id: 'cratesB', kind: 'T', ang: 60, r: 5, speed: 0.55, zone: 'crates', room: true, face: [[0.3, 55], [0.85, 0]] },
        tun({ id: 'cratesOut', kind: 'S', len: 5, rise: -1.2, hw: 1.2, h: 2.8, speed: 0.55 }),
      ];
    },
    async build(ctx, inst) {
      const { T, C, scene, group, path, L, pieces, P, put, mat, MAT, getTex, specs, glows, anim, pool, A, opts, prev, next, bulbHalo, rod, carFactory } = ctx;
      const { clamp, sstep, rng, UP, D2R, ribbon, merge, frameBox, rockGeo, rockAmp, rockPanel, springOf, tunnelGeo, portal, canvasTexture, imgTex, vnoise, noiseField, archCanvas, leadedAsset } = C;
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));   // this room's pieces by their own names
      // the incline's lantern, low over the track where it comes into the room (B2)
      specs.push((() => { const p = Q.cratesIn, f = path.frame(p.s1 - 0.5); return { s: p.s1 - 0.5, kind: 'lamp', pos: f.p.clone().add(new T.Vector3(0, 1.85, 0)).addScaledVector(f.t, 0.6), target: f.p.clone().addScaledVector(f.t, -3),
        color: new T.Color(1, 0.62, 0.32), intensity: 30, angle: 0.6, penumbra: 0.7, distance: 9, map: null, name: 'incline lantern' }; })());
    // ---------------- B2: the crate store (where A2-B1's eye room was): a big dark chamber cut in the rock round the S-curve, piled high with
    // old crates nobody has touched for years; dirt and debris everywhere; water damage: the rock wet and glistening, puddles on the floor,
    // water dripping from the roof into them.  Two lanterns, one of them low.
    {
      const a = Q.cratesA, b = Q.cratesB, f0 = path.frame(a.s0), f1 = path.frame(b.s1);
      const loc = (v) => { const r = v.clone().sub(f0.p); return [r.dot(f0.t), r.dot(f0.l)]; };
      const [A1, B1] = loc(f1.p);                               // far door: forward A1, lateral B1 (negative = right)
      const bL = 4.6, bR = B1 - 4.6, H = 6.4, y0 = f0.p.y;
      const W = (fa, fb, up = 0) => f0.p.clone().addScaledVector(f0.t, fa).addScaledVector(f0.l, fb).addScaledVector(UP, up);
      const RA = 0.4;
      MAT.rockWet = new T.MeshStandardMaterial({ map: getTex('rock'), bumpMap: getTex('rock'), bumpScale: 4, color: 0x7c7a7c, roughness: 0.38, metalness: 0.08, side: T.DoubleSide });
      put('dirt', frameBox(W(A1 / 2, (bL + bR) / 2), f0.l, f0.t, 0, -0.05, 0, bL - bR + 1.4, 0.1, A1 + 1.4));
      put('rockWet', rockPanel(W(0, 0, H), f0.t, f0.l, UP.clone().negate(), -0.5, A1 + 0.5, bR - 0.5, bL + 0.5, RA, 0.3));
      put('rockWet', rockPanel(W(0, bL), f0.t, UP, f0.l.clone().negate(), -0.5, A1 + 0.5, -0.05, H + 0.4, RA, 0.28));
      put('rockWet', rockPanel(W(0, bR), f0.t, UP, f0.l.clone(), -0.5, A1 + 0.5, -0.05, H + 0.4, RA, 0.28));
      for (const q of portal(W(0, 0), f0.l, f0.t, 1, 0, Q.cratesIn.hw, springOf(Q.cratesIn), bR - 0.5, bL + 0.5, H + 0.4, RA)) put(q.key, q.geo);
      for (const q of portal(W(A1, 0), f0.l, f0.t, -1, B1, Q.cratesOut.hw, springOf(Q.cratesOut), bR - 0.5, bL + 0.5, H + 0.4, RA)) put(q.key, q.geo);
      // what is clear of the track, and inside the room
      const trk = []; for (let s = a.s0 - 1.5; s <= b.s1 + 1.5; s += 0.25) trk.push(loc(path.frame(s).p));
      const clear = (fa, fb, r) => trk.every(([x, y]) => (x - fa) ** 2 + (y - fb) ** 2 > r * r);
      const inRoom = (fa, fb, m) => fa > m - 0.2 && fa < A1 - m + 0.2 && fb < bL - m && fb > bR + m;
      const R = rng(2207), boxes = [], piles = [];
      const q0 = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(f0.t, UP, f0.l.clone().negate()));
      // piles of crates: one to three stacks side by side, one to four high, each crate a little askew
      const pile = (fa, fb, maxN) => {
        const cols = 1 + Math.floor(R() * 3), rot = R() * Math.PI;
        for (let c = 0; c < cols; c++) {
          const sx = 0.7 + R() * 0.7, sz = 0.55 + R() * 0.45, off = (c - (cols - 1) / 2) * 1.0;
          const ca = fa + Math.cos(rot) * off, cb = fb - Math.sin(rot) * off;
          let y = 0;
          for (let k = 0, n = 1 + Math.floor(R() * maxN); k < n; k++) {
            const w = sx * (k ? 0.75 + R() * 0.3 : 1), d = sz * (k ? 0.75 + R() * 0.3 : 1), h = 0.42 + R() * 0.45;
            boxes.push([ca + (R() - 0.5) * 0.12 * k, cb + (R() - 0.5) * 0.12 * k, y + h / 2, w, h, d, rot + (R() - 0.5) * (k ? 0.45 : 0.12), 0, R() < 0.72 ? 0 : 1]);   // (B3: most of them stencilled)
            y += h;
          }
        }
      };
      for (let tries = 0; tries < 900 && piles.length < 26; tries++) {
        const fa = -0.2 + R() * (A1 + 0.4), fb = bR + R() * (bL - bR);
        if (!inRoom(fa, fb, 0.7) || !clear(fa, fb, 2.1) || piles.some(([x, y]) => Math.hypot(x - fa, y - fb) < 2.3)) continue;
        piles.push([fa, fb]); pile(fa, fb, clear(fa, fb, 3.2) ? 4 : 2);
      }
      // a few knocked over, lying on their sides, and one burst open
      for (let tries = 0, n = 0; tries < 300 && n < 9; tries++) {
        const fa = R() * A1, fb = bR + R() * (bL - bR);
        if (!inRoom(fa, fb, 0.5) || !clear(fa, fb, 1.45) || piles.some(([x, y]) => Math.hypot(x - fa, y - fb) < 1.6)) continue;
        const w = 0.7 + R() * 0.5, h = 0.45 + R() * 0.35, d = 0.5 + R() * 0.3, tilt = R() < 0.5 ? Math.PI / 2 : 0.35 + R() * 0.3;
        boxes.push([fa, fb, tilt > 1 ? d / 2 : h / 2 + 0.12, w, h, d, R() * Math.PI, tilt, R() < 0.5 ? 0 : 1]); n++;
        piles.push([fa, fb]);
      }
      const crateTex = A.crates.map(c => { const t = new T.Texture(c.img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; });
      const crateMat = crateTex.map(t => new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, color: 0xc8bcb0, roughness: 1 }));    // (dusty)
      // B3: the first kind of crate is stencilled on its four sides like the darkride picture 'reichsbank 4' (the eagle, REICHSBANK, a number);
      // its lid and bottom are plain boards
      { const t = new T.Texture(A.crateLabel.img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
        const lab = new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, color: 0xb8aca0, roughness: 1 });
        crateMat[0] = [lab, lab, crateMat[0], crateMat[0], lab, lab]; }
      const cm = new T.Matrix4(), cq = new T.Quaternion(), ce = new T.Euler();
      for (const which of [0, 1]) {
        const list = boxes.filter(x => x[8] === which), im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), crateMat[which], list.length);
        list.forEach(([fa, fb, y, w, h, d, rot, tilt], i) => {
          cq.copy(q0).multiply(new T.Quaternion().setFromEuler(ce.set(tilt, rot, 0, 'YXZ')));
          im.setMatrixAt(i, cm.compose(W(fa, fb, y), cq, new T.Vector3(w, h, d)));
        });
        im.castShadow = im.receiveShadow = true; group.add(im);
      }
      // debris: broken boards from the burst crates, stones fallen from the roof
      for (let k = 0; k < 46; k++) {
        const fa = R() * A1, fb = bR + R() * (bL - bR); if (!inRoom(fa, fb, 0.3) || !clear(fa, fb, 1.1)) continue;
        const g = new T.BoxGeometry(0.1 + R() * 0.12, 0.025, 0.5 + R() * 1.1);
        g.applyMatrix4(new T.Matrix4().compose(W(fa, fb, 0.03 + R() * 0.05), q0.clone().multiply(new T.Quaternion().setFromEuler(ce.set((R() - 0.5) * 0.25, R() * Math.PI, (R() - 0.5) * 0.3, 'YXZ'))), new T.Vector3(1, 1, 1)));
        put('planks', g);
      }
      const stones = [];
      for (let k = 0; k < 160; k++) { const fa = R() * A1, fb = bR + R() * (bL - bR); if (inRoom(fa, fb, 0.2) && clear(fa, fb, 0.9)) stones.push([fa, fb, 0.03 + R() * R() * 0.3]); }
      for (let v = 0; v < 2; v++) {         // (B3: broken stones, `rockGeo`, not dodecahedra)
        const sl = stones.filter((x, i) => i % 2 === v), st = new T.InstancedMesh(rockGeo(71 + v, 3), mat('rock'), sl.length);
        sl.forEach(([fa, fb, r], i) => st.setMatrixAt(i, cm.compose(W(fa, fb, r * 0.4), cq.setFromEuler(ce.set(R() * 3, R() * 3, R() * 3)), new T.Vector3(r * (0.8 + R() * 0.6), r * 0.7, r))));
        st.castShadow = st.receiveShadow = true; group.add(st);
      }
      // puddles, and the water dripping into them from the roof
      const pudMat = new T.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.04, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const pud = [];
      for (let tries = 0; tries < 400 && pud.length < 8; tries++) {
        const fa = R() * A1, fb = bR + R() * (bL - bR), r = 0.35 + R() * 0.75;
        if (!inRoom(fa, fb, r) || !clear(fa, fb, 0.75 + r * 0.5)) continue;
        const m = new T.Mesh(new T.CircleGeometry(1, 28), pudMat);
        m.quaternion.copy(q0).multiply(new T.Quaternion().setFromEuler(ce.set(-Math.PI / 2, 0, R() * Math.PI, 'YXZ')));
        m.scale.set(r * (1.2 + R() * 0.8), r, 1); m.position.copy(W(fa, fb, 0.008)); m.receiveShadow = true; group.add(m);
        pud.push(W(fa, fb, 0.01));
      }
      const DR = pud.length, dripMesh = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), new T.MeshBasicMaterial({ color: 0x8a96a4 }), Math.max(1, DR));
      dripMesh.frustumCulled = false; dripMesh.instanceMatrix.setUsage(T.DynamicDrawUsage); group.add(dripMesh);
      const drips = pud.map((p) => ({ p, top: y0 + H - 0.25, per: 1.3 + R() * 2.6, ph: R() }));
      const zero = new T.Matrix4().makeScale(0, 0, 0), dv = new T.Vector3(), one = new T.Quaternion();
      anim.push((t, cam) => {
        if (cam.position.distanceTo(f0.p) > 30) { dripMesh.visible = false; return; }
        dripMesh.visible = true;
        drips.forEach((d, i) => {
          const tt = ((t / d.per + d.ph) % 1) * d.per, fall = Math.sqrt(2 * (d.top - d.p.y) / 9.8);
          if (tt > fall) { dripMesh.setMatrixAt(i, zero); return; }
          dv.copy(d.p).setY(d.top - 4.9 * tt * tt);
          dripMesh.setMatrixAt(i, cm.compose(dv, one, new T.Vector3(0.007, 0.007 + 0.03 * Math.min(1, tt / fall), 0.007)));
        });
        dripMesh.instanceMatrix.needsUpdate = true;
      });
      // two lanterns on cords from the roof (the second low over the crates by the far door), and their light
      for (const [fa, fb, up, inten] of [[A1 * 0.3, bL - 1.6, 3.4, 120], [A1 * 0.55, (bL + bR) / 2 + 0.6, 4.6, 70], [A1 * 0.78, bR + 1.7, 2.3, 60]]) {
        const p = W(fa, fb, up);
        const cord = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, H - up, 5), MAT.channel); cord.position.copy(p).add(new T.Vector3(0, (H - up) / 2 + 0.12, 0)); group.add(cord);
        const cage = new T.Mesh(new T.CylinderGeometry(0.07, 0.08, 0.22, 8, 1, true), MAT.steel); cage.position.copy(p); group.add(cage);
        glows.push([p.clone(), 0xffa850, 0.55, 0.16]);
        specs.push({ s: (a.s0 + b.s1) / 2 + (fa / A1 - 0.5) * 6, kind: 'lamp', pos: p.clone().add(new T.Vector3(0, -0.1, 0)), target: W(fa + 0.3, fb * 0.6, 0), color: new T.Color(1, 0.64, 0.34),
          intensity: inten, angle: 1.2, penumbra: 0.85, distance: 11, near: 0.15, map: null, name: 'crate store lantern' });
      }
    }
      return {};
    },
    stops(ctx, inst) {
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));
      return [
        { s: Q.cratesA.s0 + Q.cratesA.length * 0.8, kind: 'show', hold: 3.5, name: 'the room of crates' },
      ];
    },
  };
})();
