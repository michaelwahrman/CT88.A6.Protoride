/* CT61.B6.Darkride room module -- the hall of windows.
 * The first corridor of the mine: round the corner from the entry way, a tall gallery with six leaded windows on its right (B2: the darkride
 * pictures 'leaded glass 2, 3'), grey rainy daylight coming through them in shafts through the dust and smoke, printing the lead cames on
 * the floor, rain running down outside; round the next corner out.  Exports hallWins, setGlass (G = other glass). */
(function () {
  'use strict';
  const ROOMS = window.CT61Rooms = window.CT61Rooms || {};
  const tun = (o) => Object.assign({ hw: 1.3, h: 2.9, speed: 0.6, zone: 'corner', floor: 'dirt', wall: 'rock', ceil: 'rock' }, o);
  ROOMS.windows = {
    title: 'the hall of windows',
    zones: { hall: 'the hall of windows' },
    /** the room's pieces of track, in order (o: options; prefix keeps the ids apart if the room is used twice) */
    pieces(o = {}) {
      return [
        tun({ id: 'corner1', kind: 'T', ang: 90, r: 2.5, hw: 1.5, h: 3.2 }),
        tun({ id: 'hallIn', kind: 'S', len: 1.5, hw: 1.5, h: 3.2, speed: 0.7 }),
        tun({ id: 'hall', kind: 'S', len: 17, hw: 1.75, h: 5.0, spring: 3.95, speed: 0.75, zone: 'hall', windows: 6, noLanterns: true, face: [[0, -40], [0.5, 35], [0.92, 0]],
          setsAt: Array.from({ length: 7 }, (_, k) => 1.6 + (k - 0.5) * 2.75) }),      // (timber sets between the windows)
        tun({ id: 'corner2', kind: 'T', ang: 90, r: 2.5, hw: 1.5, h: 3.2 }),
      ];
    },
    async build(ctx, inst) {
      const { T, C, scene, group, path, L, pieces, P, put, mat, MAT, getTex, specs, glows, anim, pool, A, opts, prev, next, bulbHalo, rod, carFactory } = ctx;
      const { clamp, sstep, rng, UP, D2R, ribbon, merge, frameBox, rockGeo, rockAmp, rockPanel, springOf, tunnelGeo, portal, canvasTexture, imgTex, vnoise, noiseField, archCanvas, leadedAsset } = C;
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));   // this room's pieces by their own names
      const R = rng(4404);
    // ---------------- the window hall
    const hall = Q.hall, hallWins = [];
    const beamMat = new T.ShaderMaterial({
      uniforms: { map: { value: null }, strength: { value: 1 }, fogD: { value: 0.04 }, time: { value: 0 } },
      vertexShader: `attribute float bt; attribute vec3 snorm; varying vec2 vUv; varying float vT; varying float vFace; varying float vDist;
        void main() { vUv = uv; vT = bt; vec4 wp = modelMatrix * vec4(position, 1.0); vec3 vd = cameraPosition - wp.xyz; vDist = length(vd);
          vFace = abs(dot(normalize(snorm), vd / max(vDist, 1e-3))); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform sampler2D map; uniform float strength; uniform float fogD; varying vec2 vUv; varying float vT; varying float vFace; varying float vDist;
        void main() { vec4 c = texture2D(map, vUv); float f = smoothstep(0.0, 0.08, vT) * pow(1.0 - vT, 0.7) * vFace;
          f *= smoothstep(1.0, 4.0, vDist) * exp(-fogD * fogD * vDist * vDist);
          gl_FragColor = vec4(c.rgb * c.a * f * strength, 1.0); }`,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    });
    const dustMat = new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, strength: { value: 1 }, scale: { value: 800 }, fogD: { value: 0.04 }, sprite: { value: bulbHalo } },
      vertexShader: `attribute vec3 col; attribute float seed; uniform float time; uniform float scale; varying vec3 vCol; varying float vDist;
        void main() { vec3 p = position + vec3(sin(time * 0.23 + seed * 40.0) * 0.12, sin(time * 0.17 + seed * 23.0) * 0.18 - fract(time * 0.01 + seed) * 0.2, cos(time * 0.19 + seed * 31.0) * 0.12);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); vDist = -mv.z; vCol = col * (0.55 + 0.45 * sin(time * 1.3 + seed * 90.0));
          gl_PointSize = clamp(scale * 0.012 / max(0.2, -mv.z), 1.0, 14.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D sprite; uniform float strength; uniform float fogD; varying vec3 vCol; varying float vDist;
        void main() { float a = texture2D(sprite, gl_PointCoord).a; gl_FragColor = vec4(vCol * a * strength * exp(-fogD * fogD * vDist * vDist) * smoothstep(0.3, 1.2, vDist), 1.0); }`,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    });
    const beamGroup = new T.Group(), dustGroup = new T.Group(); group.add(beamGroup, dustGroup);
    // B2: rain outside the leaded windows: streaks falling past beyond the glass, and drops running down it (over the picture, added light)
    const rainMat = new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uGain: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime, uGain; varying vec2 vUv;
        float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
        void main() {
          float a = 0.0;
          for (int i = 0; i < 3; i++) {                       // the rain beyond: thin slanted streaks falling fast
            float fi = float(i), cols = 70.0 + fi * 40.0;
            float x = vUv.x + vUv.y * 0.06, c = floor(x * cols), r = h1(c + fi * 17.0);
            float y = fract(vUv.y * (0.7 + fi * 0.25) + uTime * (1.6 + r * 1.1 + fi * 0.5) + r * 10.0);
            float dx = abs(fract(x * cols) - 0.5);
            a += step(y, 0.22) * (y / 0.22) * smoothstep(0.22, 0.0, dx) * (0.25 + 0.5 * r) * (0.55 - fi * 0.12);
          }
          for (int i = 0; i < 2; i++) {                       // drops running down the glass, a wet trail above each
            float fi = float(i), cols = 9.0 + fi * 7.0, c = floor(vUv.x * cols), r = h1(c * 3.1 + fi * 41.0);
            float y = fract(vUv.y + uTime * (0.03 + 0.06 * r) + r * 7.0);
            float dx = fract(vUv.x * cols) - 0.5 - 0.06 * sin(vUv.y * 20.0 + r * 9.0);
            float head = smoothstep(0.16, 0.0, length(vec2(dx, (y - 0.02) * 6.0)));
            float trail = smoothstep(0.05, 0.0, abs(dx)) * step(0.02, y) * smoothstep(0.5, 0.02, y) * 0.25;
            a += (head * 0.9 + trail) * step(0.45, r);
          }
          gl_FragColor = vec4(vec3(0.72, 0.78, 0.86) * a * uGain, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    });
    const WIN_BOTTOM = 1.25, WIN_H = 2.55, WIN_SPACING = 2.75, WIN_FIRST = 1.6;
    const SUN = new T.Vector3();          // per window, in that window's frame
    function sunDir(f) { return new T.Vector3().addScaledVector(f.l, 1).addScaledVector(UP, -1.0).addScaledVector(f.t, 0.3).normalize(); }
    const glassMat = [];
    for (let k = 0; k < hall.windows; k++) {
      const s = hall.s0 + WIN_FIRST + k * WIN_SPACING, f = path.frame(s);
      const C = f.p.clone().addScaledVector(f.l, -hall.hw + 0.012).addScaledVector(UP, WIN_BOTTOM + WIN_H / 2);
      const w = { k, s, f, C, d: sunDir(f), mesh: null, frame: null, beam: null, dust: null, spec: null };
      // the stone reveal round the window: a box frame + a sill (no shadow: the light comes through here)
      put('frame', frameBox(f.p, f.l, f.t, -hall.hw + 0.06, WIN_BOTTOM - 0.07, 0, 0.3, 0.14, 1.7), false);
      hallWins.push(w);
      // the glass: a quad facing into the hall
      const gm = new T.MeshBasicMaterial({ color: 0xffffff, alphaTest: 0.5, side: T.FrontSide, fog: true });
      glassMat.push(gm);
      w.mesh = new T.Mesh(new T.BufferGeometry(), gm); group.add(w.mesh);
      w.spec = { s, kind: 'sun', pos: new T.Vector3(), target: new T.Vector3(), color: new T.Color(0.86, 0.9, 1.0), intensity: 1600, angle: 0.3, penumbra: 0.05, distance: 22, near: 4, map: null, name: 'window ' + (k + 1) };   // (B2: a grey rainy day)
      specs.push(w.spec);
    }
    // pick the glass for the windows: alternately bright clear and red, from a seeded shuffle
    const bright = A.windows.map((w, i) => i).filter(i => A.windows[i].lum >= 0.19);
    const clear = bright.filter(i => A.windows[i].red < 0.1), red = bright.filter(i => A.windows[i].red >= 0.1);
    function setGlass(seed) {
      const R = rng(seed * 7919 + 13);
      const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const cs = shuffle(clear), rs = shuffle(red);
      const names = [];
      for (const w of hallWins) {
        const ai = (w.k + seed) % 2 === 0 ? cs[(w.k >> 1) % cs.length] : rs[(w.k >> 1) % rs.length];
        const asset = leadedAsset(A, w.k + seed, ((w.k * 3 + seed) >> 1) % 2); names.push(asset.name);      // (B2: leaded windows; B1 had boards)
        const H = WIN_H, W = Math.min(2.0, H * asset.aspect);
        const { f, C, d } = w;
        // corners as seen from inside: image left is toward +t
        const TL = C.clone().addScaledVector(f.t, W / 2).addScaledVector(UP, H / 2), TR = C.clone().addScaledVector(f.t, -W / 2).addScaledVector(UP, H / 2);
        const BL = C.clone().addScaledVector(f.t, W / 2).addScaledVector(UP, -H / 2), BR = C.clone().addScaledVector(f.t, -W / 2).addScaledVector(UP, -H / 2);
        // glass
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute([...TL.toArray(), ...TR.toArray(), ...BL.toArray(), ...BR.toArray()], 3));
        geo.setAttribute('uv', new T.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
        geo.setIndex([0, 2, 1, 1, 2, 3]);
        geo.computeVertexNormals();
        w.mesh.geometry.dispose(); w.mesh.geometry = geo;
        if (!w.rain) { w.rain = new T.Mesh(new T.BufferGeometry(), rainMat); w.rain.renderOrder = 2; group.add(w.rain); }     // (B2) the rain, just inside the glass
        w.rain.geometry.dispose(); w.rain.geometry = geo.clone().translate(f.l.x * 0.006, 0, f.l.z * 0.006);
        if (w.glassTex) w.glassTex.dispose();
        w.glassTex = canvasTexture(archCanvas(asset.img, 0.0), false);
        w.mesh.material.map = w.glassTex; w.mesh.material.needsUpdate = true;
        // the light: a spot outside, shining through the window along d, its map = the window as the light sees it
        const D = 7, lp = C.clone().addScaledVector(d, -D);
        let ang = 0;
        for (const c of [TL, TR, BL, BR]) ang = Math.max(ang, c.clone().sub(lp).angleTo(d));
        ang *= 1.12;
        const cam = new T.PerspectiveCamera(2 * ang * 180 / Math.PI, 1, 0.5, 40);
        cam.position.copy(lp); cam.lookAt(lp.clone().add(d)); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
        const px = 512, cv = document.createElement('canvas'); cv.width = cv.height = px;
        const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, px, px);
        const pr = (v) => { const q = v.clone().project(cam); return [(q.x + 1) / 2 * px, (1 - q.y) / 2 * px]; };
        const [x0, y0] = pr(TL), [x1, y1] = pr(TR), [x2, y2] = pr(BL);
        const src = archCanvas(asset.img, 0.07);
        g.setTransform((x1 - x0) / src.width, (y1 - y0) / src.width, (x2 - x0) / src.height, (y2 - y0) / src.height, x0, y0);
        g.filter = 'saturate(1.1) brightness(2.2) contrast(1.3)';      // (B2: the leaded glass is grey and dirty)
        g.drawImage(src, 0, 0);
        g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none';
        if (w.spec.map) w.spec.map.dispose();
        w.spec.map = canvasTexture(cv, false);
        w.spec.pos.copy(lp); w.spec.target.copy(lp).addScaledVector(d, D + 3); w.spec.angle = ang; w.spec.near = D - 1.5;
        w.spec.distance = D + 9;
        // the shaft: slices across the window, each from the glass along d to the floor or the far wall
        const K = 44, bpos = [], buv = [], bt = [], bn = [], bind = [];
        const sn = new T.Vector3().crossVectors(UP, d).normalize();
        const reach = (P0) => { const tf = (P0.y - f.p.y) / Math.max(0.05, -d.y), tw = (2 * hall.hw - 0.03) / Math.max(0.05, d.dot(f.l)); return Math.min(tf, tw); };
        for (let i = 0; i < K; i++) {
          const u = (i + 0.5) / K, a = W / 2 - u * W;
          const B = C.clone().addScaledVector(f.t, a).addScaledVector(UP, -H / 2), Tp = C.clone().addScaledVector(f.t, a).addScaledVector(UP, H / 2);
          const B2 = B.clone().addScaledVector(d, reach(B)), T2 = Tp.clone().addScaledVector(d, reach(Tp));
          const o = bpos.length / 3;
          bpos.push(...B.toArray(), ...Tp.toArray(), ...B2.toArray(), ...T2.toArray());
          buv.push(u, 0, u, 1, u, 0, u, 1); bt.push(0, 0, 1, 1);
          for (let q = 0; q < 4; q++) bn.push(sn.x, sn.y, sn.z);
          bind.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
        }
        const bg = new T.BufferGeometry();
        bg.setAttribute('position', new T.Float32BufferAttribute(bpos, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(buv, 2));
        bg.setAttribute('bt', new T.Float32BufferAttribute(bt, 1)); bg.setAttribute('snorm', new T.Float32BufferAttribute(bn, 3)); bg.setIndex(bind);
        if (w.beam) { w.beam.geometry.dispose(); w.beam.material.dispose(); beamGroup.remove(w.beam); }
        const bm = beamMat.clone(); bm.uniforms.map.value = canvasTexture(archCanvas(asset.img, 0.07), false);
        w.beam = new T.Mesh(bg, bm); w.beam.frustumCulled = false; beamGroup.add(w.beam);
        // dust in the shaft, coloured by the glass it fell through
        const sg = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
        const DN = 160, dp = [], dc = [], ds = [];
        for (let i = 0, tries = 0; i < DN && tries < 4000; tries++) {
          const u = R(), v = R(), t = Math.pow(R(), 0.8);
          const ix = Math.floor(u * (src.width - 1)), iy = Math.floor((1 - v) * (src.height - 1)), o = (iy * src.width + ix) * 4;
          const lum = (sg[o] + sg[o + 1] + sg[o + 2]) / 765 * sg[o + 3] / 255;
          if (lum < 0.18) continue;
          const P0 = C.clone().addScaledVector(f.t, W / 2 - u * W).addScaledVector(UP, (v - 0.5) * H);
          P0.addScaledVector(d, reach(P0) * t);
          dp.push(P0.x, P0.y, P0.z); dc.push(sg[o] / 255 * 1.4, sg[o + 1] / 255 * 1.4, sg[o + 2] / 255 * 1.4); ds.push(R());
          i++;
        }
        const dg = new T.BufferGeometry();
        dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3)); dg.setAttribute('col', new T.Float32BufferAttribute(dc, 3)); dg.setAttribute('seed', new T.Float32BufferAttribute(ds, 1));
        if (w.dust) { w.dust.geometry.dispose(); dustGroup.remove(w.dust); }
        w.dust = new T.Points(dg, dustMat); w.dust.frustumCulled = false; dustGroup.add(w.dust);
        w.asset = asset;
      }
      return names;
    }
      return { hallWins, setGlass,
        update(t, dt, cam, S) {
          beamMat.uniforms.time.value = t;
          for (const w of hallWins) { w.beam.material.uniforms.strength.value = S.sun * S.beams * 0.06; w.beam.material.uniforms.fogD.value = S.fog; }
          rainMat.uniforms.uTime.value = t; rainMat.uniforms.uGain.value = 0.5 * Math.min(1.6, S.sun);
          dustMat.uniforms.time.value = t; dustMat.uniforms.strength.value = S.dust ? S.sun * 0.72 : 0; dustMat.uniforms.fogD.value = S.fog;
          dustMat.uniforms.scale.value = opts.pixelScale ? opts.pixelScale() : 800;
          dustGroup.visible = !!S.dust;
          for (const m of glassMat) m.color.setScalar(0.25 + 1.15 * Math.min(1.6, S.sun));
        } };
    },
    stops(ctx, inst) {
      const Q = Object.fromEntries(inst.pieces.map((p, i) => [inst.ids[i].replace(inst.o.prefix || '', ''), p]));
      return [
        { s: Q.hall.s0 + 1.6 + 1 * 2.75 + 0.6, kind: 'show', hold: 2.5, name: 'the hall of windows' },
        { s: Q.hall.s0 + 1.6 + 4 * 2.75 + 0.6, kind: 'show', hold: 2.5, name: 'the hall of windows' },
      ];
    },
  };
})();
