/* CT61.B6.Darkride room module -- the doll room.
 * B2-B4: a bigger bore lined like a reception line with old carolers (the darkride pictures 'caroler 2, 3'), ten a side facing the track, a
 * few broken, and many more scattered behind them, all sizes, standing, leaning, sitting on suitcase stacks, fallen; no candle or lamp
 * works.  Battered suitcases from a grandparents' attic ('suitcases 1') in stacks and strewn about, two burst open.  Not in B6's ride:
 * ?dollroom=1 puts it after the jails. */
(function () {
  'use strict';
  const ROOMS = window.CT61Rooms = window.CT61Rooms || {};
  const tun = (o) => Object.assign({ hw: 1.3, h: 2.9, speed: 0.6, zone: 'corner', floor: 'dirt', wall: 'rock', ceil: 'rock' }, o);
  ROOMS.dolls = {
    title: 'the doll room',
    zones: { dolls: 'the doll room' },
    /** the room's pieces of track, in order (o: options; prefix keeps the ids apart if the room is used twice) */
    pieces(o = {}) {
      return [
        tun({ id: 'dolls', kind: 'S', len: 11, hw: 4.4, h: 4.6, spring: 2.8, speed: 0.4, zone: 'dolls', face: [[0.05, 55], [0.3, -55], [0.55, 60], [0.8, -50], [0.95, 0]] }),
        tun({ id: 'dollsOut', kind: 'S', len: 2.5, hw: 1.3, h: 2.9, speed: 0.5 }),
      ];
    },
    async build(ctx, inst) {
      const { T, C, scene, group, path, L, pieces, P, put, mat, MAT, getTex, specs, glows, anim, pool, A, opts, prev, next, bulbHalo, rod, carFactory } = ctx;
      const { clamp, sstep, rng, UP, D2R, ribbon, merge, frameBox, rockGeo, rockAmp, rockPanel, springOf, tunnelGeo, portal, canvasTexture, imgTex, vnoise, noiseField, archCanvas, leadedAsset } = C;
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));   // this room's pieces by their own names

    // ---------------- B3: the doll room (a bigger bore): many old dolls (carolers, as in B2, from the darkride pictures 'caroler 2, 3'),
    // broken and thrown away, scattered about: standing, leaning on the rock and on the suitcases, sitting, slumped, lying where they fell, one
    // with her head off; their candles not lit yet.  And the suitcases: battered old cases from a grandparents' attic (the darkride picture
    // 'suitcases 1'), in stacks and strewn about, two burst open.  Two lanterns and an oil lamp on the floor give enough light to see by.
    const candles = [];                      // (B3: none lit; kept for main.js)
    {
      const D = Q.dolls, f0 = path.frame(D.s0), LEN = D.length, HWD = D.hw;
      const at = (along, lat, up = 0) => f0.p.clone().addScaledVector(f0.t, along).addScaledVector(f0.l, lat).addScaledVector(UP, up);
      const q0 = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(f0.t, UP, f0.l.clone().negate()));
      const R = rng(1225);
      const imgTex = (img) => { const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
      /** a face picture with cracks (and, if broken, a piece gone), dust on it */
      const faceTex = (img, cracks, hole) => {
        const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
        const g = cv.getContext('2d'), w = cv.width, h = cv.height; g.drawImage(img, 0, 0);
        g.fillStyle = 'rgba(120,110,95,0.22)'; g.fillRect(0, 0, w, h);                                   // dust
        for (let c = 0; c < cracks; c++) {
          let x = w * (0.3 + R() * 0.4), y = h * (0.15 + R() * 0.5), an = R() * 6.3;
          g.strokeStyle = `rgba(30,20,14,${0.55 + R() * 0.35})`; g.lineWidth = 0.8 + R() * 1.4; g.beginPath(); g.moveTo(x, y);
          for (let s = 0, n = 5 + R() * 9; s < n; s++) { an += (R() - 0.5) * 1.2; x += Math.cos(an) * w * 0.035; y += Math.sin(an) * h * 0.035; g.lineTo(x, y); }
          g.stroke();
        }
        if (hole) {
          const cx = w * 0.66, cy = h * 0.62; g.fillStyle = 'rgb(12,9,7)'; g.beginPath();
          for (let k = 0; k < 9; k++) { const an = k / 9 * 6.3, r = w * (0.07 + R() * 0.07); g.lineTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r); }
          g.closePath(); g.fill(); g.strokeStyle = 'rgba(230,215,200,0.7)'; g.lineWidth = 2; g.stroke();
        }
        return canvasTexture(cv, false);
      };
      const faceMats = [0, 1, 2, 3, 4, 5].map(i => new T.MeshStandardMaterial({ map: faceTex(A.dolls.faces[i % 2].img, 2 + i, i >= 4), roughness: 0.5, color: 0xcabcb0 }));
      const dressMat = A.dolls.dresses.map(d => { const t = imgTex(d.img); t.wrapS = T.RepeatWrapping; t.repeat.set(3, 1); return new T.MeshStandardMaterial({ map: t, color: 0xb8b0a4, roughness: 1, side: T.DoubleSide }); });
      const bonnetMat = new T.MeshStandardMaterial({ map: imgTex(A.dolls.bonnet.img), color: 0x9a9284, roughness: 1, side: T.DoubleSide });
      const skin = new T.MeshStandardMaterial({ color: 0xc09c88, roughness: 0.55 });
      const hairMat = [new T.MeshStandardMaterial({ color: 0x4a3222, roughness: 1 }), new T.MeshStandardMaterial({ color: 0x7a5a36, roughness: 1 })];
      const ribbonM = new T.MeshStandardMaterial({ color: 0x5e1610, roughness: 0.9 });
      const wax = new T.MeshStandardMaterial({ color: 0xcfc2a6, roughness: 0.7 });
      const wick = new T.MeshStandardMaterial({ color: 0x141010, roughness: 1 });
      const limb = (parent, a, b, r, m) => {
        const A0 = new T.Vector3(...a), B0 = new T.Vector3(...b), len = A0.distanceTo(B0);
        const c = new T.Mesh(new T.CylinderGeometry(r * 0.85, r, len, 10), m);
        c.position.copy(A0).add(B0).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(UP, B0.clone().sub(A0).normalize()); parent.add(c); return c;
      };
      const mesh = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
      const dressGeo = new T.LatheGeometry([[0.001, 0], [0.29, 0], [0.3, 0.04], [0.26, 0.3], [0.19, 0.55], [0.125, 0.76], [0.115, 0.86], [0.15, 0.95], [0.155, 0.99], [0.07, 1.04], [0.001, 1.05]].map(([r, y]) => new T.Vector2(r, y)), 24);
      /** one doll, about 1.25 m (scale 1), facing +x; her candle unlit */
      function makeDoll(face, dress, pose) {
        const g = new T.Group(), body = new T.Group(), head = new T.Group(); g.add(body); body.add(head);
        mesh(body, dressGeo, dressMat[dress]);
        mesh(body, new T.CylinderGeometry(0.035, 0.042, 0.08, 10), skin, 0, 1.07, 0);
        head.position.set(0, 1.17, 0);
        mesh(head, new T.SphereGeometry(0.1, 20, 14), skin);
        mesh(head, new T.SphereGeometry(0.102, 28, 18, Math.PI - 1.3, 2.6, 0.2 * Math.PI, 0.62 * Math.PI), faceMats[face]);
        mesh(head, new T.SphereGeometry(0.108, 20, 14, -1.45, 2.9, 0, 0.78 * Math.PI), hairMat[face % 2]);
        mesh(head, new T.SphereGeometry(0.106, 20, 8, 0, 2 * Math.PI, 0, 0.26 * Math.PI), hairMat[face % 2]);
        const bon = mesh(head, new T.SphereGeometry(0.135, 22, 14, -1.8, 3.6, 0, 0.6 * Math.PI), dress === 0 ? dressMat[0] : bonnetMat); bon.rotation.z = 0.25; bon.position.set(-0.01, 0.015, 0);
        mesh(head, new T.BoxGeometry(0.04, 0.05, 0.1), ribbonM, 0.07, -0.115, 0);
        for (const sd of [-1, 1]) { const st = mesh(head, new T.BoxGeometry(0.01, 0.2, 0.03), ribbonM, 0.085, -0.22, sd * 0.03); st.rotation.x = sd * 0.15; }
        for (const sd of [-1, 1]) {
          if (pose === 'slump' && sd > 0) continue;                                   // an arm gone
          limb(body, [0, 0.97, sd * 0.155], [0.12, 0.84, sd * 0.12], 0.042, dressMat[dress]);
          limb(body, [0.12, 0.84, sd * 0.12], [0.2, 0.86, sd * 0.045], 0.036, dressMat[dress]);
          mesh(body, new T.SphereGeometry(0.03, 10, 8), skin, 0.21, 0.865, sd * 0.035);
        }
        // (B4: no candles at all: her hands are empty)
        if (pose === 'lean') body.rotation.z = 0.24 + R() * 0.12;
        if (pose === 'slump') { body.rotation.z = -0.32; head.rotation.set(0.25, 0, -0.35); }
        if (pose === 'fallen') { body.rotation.x = Math.PI / 2 - 0.08; body.position.y = 0.24; head.rotation.z = 0.5; }
        if (pose === 'face') { body.rotation.z = -Math.PI / 2 + 0.06; body.position.y = 0.2; head.rotation.set(0.4, 0, 0.3); }        // on her face
        if (pose === 'back') { body.rotation.z = Math.PI / 2 - 0.12; body.position.y = 0.22; head.rotation.set(-0.3, 0, -0.4); }      // on her back
        if (pose === 'headless') { body.remove(head); g.add(head); head.position.set(0.32, 0.1, 0.28); head.rotation.set(1.3, 0.4, 2.2); }
        if (pose === 'sit' || pose === 'perch') { body.scale.set(1, 0.78, 1); body.position.y = pose === 'sit' ? 0.47 : 0; head.rotation.set(0.15, 0, 0.32 * (R() < 0.5 ? 1 : -1)); }
        if (pose === 'sit') { const crate = mesh(g, new T.BoxGeometry(0.62, 0.47, 0.7), crateDollMat, -0.05, 0.235, 0); crate.rotation.y = 0.2; }
        return g;
      }
      const crateDollMat = new T.MeshStandardMaterial({ map: imgTex(A.crates[1].img), color: 0x8a8278, roughness: 1 });
      const tmp = new T.Group();
      const occ = [];                         // [along, lat, radius]: what is on the floor
      const free = (a, b, r) => a > r && a < LEN - r && Math.abs(b) > 1.4 + r && Math.abs(b) < HWD - 0.25 - r * 0.5 && occ.every(([x, y, rr]) => Math.hypot(x - a, y - b) > r + rr);
      // the suitcases: each a box with its front picture on the two long sides and a strip of its leather on the rest
      const SIZES = [[0.76, 0.25, 0.47], [0.72, 0.235, 0.45], [0.82, 0.23, 0.5], [0.84, 0.25, 0.52]];
      const caseMat = A.suitcases.map(c => {
        const fr = imgTex(c.img), sk = imgTex(c.skinImg), f = new T.MeshStandardMaterial({ map: fr, bumpMap: fr, bumpScale: 1.5, color: 0xa89e92, roughness: 0.85 });
        const s = new T.MeshStandardMaterial({ map: sk, bumpMap: sk, bumpScale: 1, color: 0xa89e92, roughness: 0.9 });
        return [s, s, s, s, f, f];
      });
      const cases = [[], [], [], []], caseQ = (yaw, tx = 0, tz = 0) => q0.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(tx, yaw, tz, 'YXZ')));
      const addCase = (kind, a, b, y, yaw, sc = 1, tx = 0, tz = 0) => { const [w, h, d] = SIZES[kind]; cases[kind].push([at(a, b, y), caseQ(yaw, tx, tz), new T.Vector3(w * sc, h * sc, d * sc)]); return h * sc; };
      const tops = [];                        // places on top of a stack where a doll can sit
      // B4: a reception line: ten dolls a side, standing close to the track, facing it, as if greeting you as you pass
      const LINE = []; for (const sd of [-1, 1]) for (let k = 0; k < 10; k++) { const a = 0.55 + k * (LEN - 1.1) / 9 + sd * 0.12, b = sd * (1.62 + (R() - 0.5) * 0.08); LINE.push([a, b, sd, k]); occ.push([a, b, 0.32]); }
      // stacks, a little askew, against the walls
      for (const [a, b, n] of [[1.3, -3.4, 4], [3.9, 3.5, 3], [6.3, -3.3, 5], [8.4, 3.2, 2], [10.0, -3.0, 3], [5.6, 3.6, 2]]) {
        let y = 0; const yaw = (R() - 0.5) * 0.5;
        for (let k = 0; k < n; k++) { const kind = Math.floor(R() * 4), sc = 0.92 + R() * 0.16; y += addCase(kind, a + (R() - 0.5) * 0.06, b + (R() - 0.5) * 0.06, y + SIZES[kind][1] * sc / 2, yaw + (R() - 0.5) * 0.22, sc, 0, (R() - 0.5) * 0.04) * 1; }
        occ.push([a, b, 0.55]); tops.push([a, b, y]);
      }
      // strewn about: lying flat, on their ends, on their edges
      for (let tries = 0, n = 0; tries < 400 && n < 11; tries++) {
        const a = R() * LEN, b = (R() < 0.5 ? -1 : 1) * (1.6 + R() * (HWD - 1.9)); if (!free(a, b, 0.45)) continue;
        const kind = Math.floor(R() * 4), [w, h, d] = SIZES[kind], how = R();
        if (how < 0.55) addCase(kind, a, b, h / 2, R() * 6.3, 1, 0, (R() - 0.5) * 0.06);
        else if (how < 0.8) addCase(kind, a, b, d / 2, R() * 6.3, 1, Math.PI / 2, 0);           // on its long edge, handle up
        else addCase(kind, a, b, w / 2 - 0.02, R() * 6.3, 1, 0, Math.PI / 2 + (R() - 0.5) * 0.2); // on its end
        occ.push([a, b, 0.45]); n++;
      }
      for (let k = 0; k < 4; k++) {
        if (!cases[k].length) continue;
        const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), caseMat[k], cases[k].length), M = new T.Matrix4();
        cases[k].forEach(([p, q, s], i) => im.setMatrixAt(i, M.compose(p, q, s)));
        im.castShadow = im.receiveShadow = true; group.add(im);
      }
      // two burst open: the lid thrown back, the lining showing, clothes spilling out
      const lining = new T.MeshStandardMaterial({ color: 0x4a3430, roughness: 1, side: T.DoubleSide });
      for (const [a, b, kind, yaw] of [[2.6, 2.6, 0, 0.5], [7.4, -2.5, 2, -2.4]]) {
        if (!free(a, b, 0.6)) continue;
        const [w, h, d] = SIZES[kind], hb = h * 0.6, hl = h * 0.4, cg = new T.Group();
        cg.position.copy(at(a, b, 0)); cg.quaternion.copy(caseQ(yaw)); tmp.add(cg);
        const base = new T.Mesh(new T.BoxGeometry(w, hb, d), caseMat[kind]); base.position.y = hb / 2; cg.add(base);
        const inner = new T.Mesh(new T.PlaneGeometry(w - 0.04, d - 0.04), lining); inner.rotation.x = -Math.PI / 2; inner.position.y = hb + 0.002; cg.add(inner);
        const hinge = new T.Group(); hinge.position.set(0, hb, -d / 2); hinge.rotation.x = -1.95; cg.add(hinge);
        const lid = new T.Mesh(new T.BoxGeometry(w, hl, d), caseMat[kind]); lid.position.set(0, hl / 2, d / 2); hinge.add(lid);
        const lin2 = new T.Mesh(new T.PlaneGeometry(w - 0.04, d - 0.04), lining); lin2.rotation.x = Math.PI / 2; lin2.position.set(0, -0.002, d / 2); hinge.add(lin2);
        for (let k = 0; k < 4; k++) { const cl = new T.Mesh(new T.BoxGeometry(0.3 + R() * 0.25, 0.03, 0.2 + R() * 0.2), dressMat[k % 2]); cl.position.set((R() - 0.5) * w * 0.6, hb + 0.03 + k * 0.02, d * 0.3 + R() * 0.3);
          cl.rotation.set((R() - 0.5) * 0.4, R() * 3, (R() - 0.5) * 0.5); cg.add(cl); }
        occ.push([a, b, 0.6]);
      }
      // the reception line (B4): mostly standing straight, a few broken (an arm gone, one slumped, one leaning on her neighbour)
      for (const [a, b, sd, k] of LINE) {
        const pose = (k * 7 + (sd > 0 ? 3 : 0)) % 10 === 4 ? 'slump' : (k * 3 + (sd > 0 ? 1 : 0)) % 10 === 7 ? 'lean' : 'stand';
        const d = makeDoll(Math.floor(R() * 6), (k + (sd > 0 ? 1 : 0)) % 2, pose);
        d.position.copy(at(a, b)); d.scale.setScalar(0.88 + R() * 0.2);
        d.quaternion.copy(q0).multiply(new T.Quaternion().setFromAxisAngle(UP, (-sd * 90 + (R() - 0.5) * 16 + (pose === 'lean' ? 90 : 0)) * D2R)); tmp.add(d);
      }
      // the rest: many more, all sizes, scattered behind the line
      const NDOLL = opts.dolls != null ? opts.dolls : 16;     // (B4: as well as the 20 in the line)
      const POSES = ['stand', 'stand', 'stand', 'lean', 'fallen', 'fallen', 'face', 'back', 'slump', 'headless', 'sit', 'stand', 'slump', 'fallen'];
      let placed = 0;
      for (const [a, b, y] of tops) {           // some sit on the stacks of suitcases
        if (placed >= NDOLL || R() < 0.35) continue;
        const d = makeDoll(Math.floor(R() * 6), Math.floor(R() * 2), 'perch'), sc = 0.5 + R() * 0.25;
        d.position.copy(at(a, b, y - 0.02)); d.scale.setScalar(sc);
        d.quaternion.copy(q0).multiply(new T.Quaternion().setFromAxisAngle(UP, -Math.sign(b) * (90 + (R() - 0.5) * 80) * D2R)); tmp.add(d); placed++;
      }
      for (let tries = 0; tries < 1500 && placed < NDOLL; tries++) {
        const a = 0.3 + R() * (LEN - 0.6), side = R() < 0.5 ? -1 : 1, nearWall = R() < 0.45, b = side * (nearWall ? HWD - 0.55 - R() * 0.3 : 1.55 + R() * (HWD - 2.2));
        let pose = POSES[Math.floor(R() * POSES.length)]; if (pose === 'lean' && !nearWall) pose = 'stand';
        const sc = 0.55 + R() * 0.55, rr = (pose === 'fallen' || pose === 'face' || pose === 'back' ? 0.7 : 0.33) * sc;
        if (!free(a, b, rr)) continue;
        const d = makeDoll(Math.floor(R() * 6), Math.floor(R() * 2), pose);
        d.position.copy(at(a, b)); d.scale.setScalar(sc);
        const yaw = pose === 'lean' ? -side * 90 + 180 : -side * (90 + (R() - 0.5) * 120);       // (leaning: her back to the rock)
        d.quaternion.copy(q0).multiply(new T.Quaternion().setFromAxisAngle(UP, (pose === 'fallen' || pose === 'face' || pose === 'back' ? R() * 360 : yaw) * D2R));
        tmp.add(d); occ.push([a, b, rr]); placed++;
      }
      // all of it baked into one mesh per material (faces: six), so the many dolls cost few draw calls
      tmp.updateMatrixWorld(true);
      const byMat = new Map();
      tmp.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); const k = o.material; if (!byMat.has(k)) byMat.set(k, []); byMat.get(k).push(g); });
      for (const [m, geos] of byMat) {
        const isArr = Array.isArray(m);
        if (isArr) { for (const g of geos) { const mm = new T.Mesh(g, m); mm.castShadow = mm.receiveShadow = true; group.add(mm); } continue; }    // (the open cases' boxes: their faces' materials)
        const mm = new T.Mesh(merge(geos), m); mm.castShadow = mm.receiveShadow = true; group.add(mm);
      }
      // the light (B4): no lamp or candle works here; a dim fill from the dark of the vault (no fixture) and the work light, enough to see them by
      for (const [a, b] of [[LEN * 0.25, 0.6], [LEN * 0.72, -0.6]])
        specs.push({ s: D.s0 + a - 1.5, kind: 'lamp', flick: 0.02, pos: at(a, b, D.h - 0.2), target: at(a + 0.4, 0, 0), color: new T.Color(0.9, 0.78, 0.62),
          intensity: 45, angle: 1.35, penumbra: 0.95, distance: 12, near: 0.2, map: null, name: 'doll room (fill, no lamp)' });
    }
      return { candles };
    },
    stops(ctx, inst) {
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));
      return [
        { s: Q.dolls.s0 + Q.dolls.length * 0.4, kind: 'show', hold: 4, name: 'the doll room' },
      ];
    },
  };
})();
