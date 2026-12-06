/* CT61.B6.Darkride -- the bee room's swarm: honeybees just buzzing around (milling), as in CT54.A7.CombinedSwarms.
 *
 * The flight is CT54.A7's MILLING mode (CT54.A7.CombinedSwarms_sim.js, mode 0), with its numbers, in its units (feet,
 * seconds), in the room's own frame (a = along the track, b = to the left, y = up from the floor):
 *   * each bee turns with an Ornstein-Uhlenbeck turn rate (wanderTheta 2.0 /s, wanderSigma 22) and flies at an OU target
 *     speed (mean 13 ft/s, sigma 9, theta 1.2, 4..24.6 ft/s; Wenner 1963), reached at speedResponse 5 /s;
 *   * every 4th step (staggered per bee) it looks at the bees it can see -- the centre of mass of the bees in the 3x3x3
 *     block of 4-ft cells round it -- and steers toward it (cohesionGain 8), and keeps clear of bees closer than 3 in
 *     (sepRadius 0.25 ft, sepGain 40);
 *   * beyond 70 % of the cloud's radius it turns back (cloudWallStart 0.7, cloudWallGain 9), and it keeps 3 ft off the floor;
 *   * forces only turn it (the part along its heading is removed), then it moves along its heading.
 * What is new here: the cloud is the room (an ellipsoid filling it, centred on it, instead of the open air round the
 * flying bees' centroid); the walls, floor and ceiling are hard (a bee that reaches one turns back off it); and the bees
 * keep out of the way of the cars and of you (they steer off anything within 4 ft, like the wall of the cloud).
 * The queen, the scent, landing and the cluster are not used: nothing ever calls them in, they just mill.
 *
 * The bees are drawn as in CT54: metal bodies with narrow black and broad gold stripes, five red eyes, two beating
 * wings of thin glass (one InstancedMesh each, sharing one instance matrix). They are drawn larger than life (?beesize=,
 * default 2.5 x a 12.8 mm worker) so they read at the ride's distances.
 *
 * A5: the room is black and lit only by lamps hanging in it (opts.lamps, world positions). The bees are lit by those lamps in their own
 * shaders (no scene lights needed, so the rest of the ride pays nothing): a little light on the side facing a lamp, and BACKLIGHT -- a
 * bright rim round a bee that is between you and a lamp, and its glass wings glowing as the light comes through them -- falling off
 * with the square of the distance. So the swarm shows as sparks against the dark round each lamp.
 *
 * A7: SLOW MOTION. The swarm's clock runs at opts.timeScale (default 0.35, ?beespeed=) of real time: the same flight, every turn and
 * every speed change, slowed down so you can see what they are (CT54's numbers are unchanged; only time is stretched).
 * THE QUEEN (opts.queen = { hang: world point on the ceiling, length m }): a giant queen hangs head-down from a lump of comb on the
 * ceiling and swings her head round to watch you (the camera), slowly, never above the horizontal; her eyes glow. Same materials as the
 * bees (so she is backlit by the lamps too); the bees keep clear of her.
 */
(function (global) {
  'use strict';
  const T = THREE;
  const FT = 0.3048;                       // metres per foot
  // CT54.A7's milling numbers (feet, seconds)
  const P = {
    speedMean: 13.0, speedSigma: 9.0, speedTheta: 1.2, speedMin: 4.0, speedMax: 24.6, speedResponse: 5.0,
    wanderTheta: 2.0, wanderSigma: 22.0, groundClear: 1.0,
    sepRadius: 0.25, sepGain: 40.0, cohesionGain: 8.0, coarse: 4,
    cloudWallStart: 0.7, cloudWallGain: 9.0,
    workerMM: 12.8, droneFrac: 0.03, droneMM: 16,
  };
  const DT = 1 / 120;                      // CT54 steps its bees at 120 Hz
  const FT_PER_MM = 1 / 304.8;

  /** room: { origin (Vector3, the middle of the room's floor at its start), t (along), l (left), length, hw, h } in metres */
  function make(scene, room, opts = {}) {
    const N = opts.count || 2500, EX = opts.size || 2.5, TS = opts.timeScale || 0.35;
    // A5: the lamps (world, up to 8) and their colour, for the bees' own lighting
    const lamps = (opts.lamps || []).slice(0, 8), NL = Math.max(1, lamps.length);
    const uLamp = { value: Array.from({ length: NL }, (_, k) => (lamps[k] ? lamps[k].clone() : new T.Vector3(0, -1e4, 0))) };
    const uLampCol = { value: (opts.lampColor || new T.Color(1, 0.75, 0.45)).clone() };
    const LAMP_GLSL = `
      #define NLAMP ${NL}
      uniform vec3 uLamp[NLAMP]; uniform vec3 uLampCol;
      varying vec3 vBW; varying vec3 vBN;
      // front: light on the side facing the lamp; back: the lamp behind the bee as you see it (V points from the bee to you)
      vec3 lampLight(vec3 N, float front, float back, float rimPow) {
        vec3 V = normalize(cameraPosition - vBW), acc = vec3(0.0);
        for (int k = 0; k < NLAMP; k++) {
          vec3 Lv = uLamp[k] - vBW; float d2 = dot(Lv, Lv); vec3 L = Lv * inversesqrt(d2);
          float fall = 1.0 / (0.35 + d2);
          float behind = pow(max(dot(-V, L), 0.0), 3.0);
          float rim = pow(1.0 - abs(dot(N, V)), rimPow);
          acc += uLampCol * fall * (front * max(dot(N, L), 0.0) + back * behind * rim);
        }
        return acc;
      }`;
    const LAMP_VS = (vs) => vs.replace('#include <common>', '#include <common>\nvarying vec3 vBW; varying vec3 vBN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 bwm = modelMatrix * instanceMatrix; vBW = (bwm * vec4(position, 1.0)).xyz; vBN = normalize(mat3(bwm) * objectNormal);`);
    const LA = room.length / FT, HB = room.hw / FT, HY = room.h / FT;          // room size in feet: a 0..LA, b -HB..HB, y 0..HY
    const M = 0.4;                                                             // ft: how close a bee comes to a wall
    let seed = 0x5ee5 >>> 0;
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    let spare = null;
    const gauss = () => { if (spare !== null) { const g = spare; spare = null; return g; }
      let u = 0, v = 0, s = 0; do { u = rnd() * 2 - 1; v = rnd() * 2 - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      const k = Math.sqrt(-2 * Math.log(s) / s); spare = v * k; return u * k; };

    // per bee: position (ft), heading (unit), speed, turn noise, target speed, body length (ft), caste
    const pos = new Float32Array(N * 3), hd = new Float32Array(N * 3), sp = new Float32Array(N), w = new Float32Array(N * 3), ts = new Float32Array(N);
    const len = new Float32Array(N), caste = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      // start spread through the cloud (uniform in the ellipsoid, 0.7 of the way out)
      let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
      pos[i * 3] = LA / 2 + x * LA / 2 * 0.7; pos[i * 3 + 1] = HY / 2 + y * HY / 2 * 0.7; pos[i * 3 + 2] = z * HB * 0.7;
      let a = gauss(), b = gauss() * 0.4, c = gauss(); const n = Math.hypot(a, b, c) || 1;
      hd[i * 3] = a / n; hd[i * 3 + 1] = b / n; hd[i * 3 + 2] = c / n;
      ts[i] = P.speedMean + gauss() * 3; sp[i] = ts[i];
      caste[i] = rnd() < P.droneFrac ? 1 : 0;
      len[i] = (caste[i] ? P.droneMM : P.workerMM * (0.95 + rnd() * 0.1)) * FT_PER_MM;
    }

    // the 'bees I can see' grid (4-ft cells) and the 1-ft hash for keeping clear
    const CS = P.coarse, CX = Math.ceil(LA / CS) + 1, CY = Math.ceil(HY / CS) + 1, CZ = Math.ceil(2 * HB / CS) + 1;
    const cd = new Float32Array(CX * CY * CZ);
    const FX = Math.ceil(LA) + 1, FY = Math.ceil(HY) + 1, FZ = Math.ceil(2 * HB) + 1, NC = FX * FY * FZ;
    const head = new Int32Array(NC), next = new Int32Array(N);
    const cellOf = (x, y, z) => { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z + HB);
      return ix < 0 || iy < 0 || iz < 0 || ix >= FX || iy >= FY || iz >= FZ ? -1 : (ix * FY + iy) * FZ + iz; };
    function rebuild() {
      cd.fill(0); head.fill(-1);
      for (let i = 0; i < N; i++) {
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        const jx = Math.floor(x / CS), jy = Math.floor(y / CS), jz = Math.floor((z + HB) / CS);
        if (jx >= 0 && jy >= 0 && jz >= 0 && jx < CX && jy < CY && jz < CZ) cd[(jx * CY + jy) * CZ + jz]++;
        const c = cellOf(x, y, z); if (c >= 0) { next[i] = head[c]; head[c] = i; } else next[i] = -1;
      }
    }

    const obs = [];                       // obstacles this frame, room feet: [a, y, b, radius]
    let step = 0;
    function stepOnce() {
      if ((step & 1) === 0) rebuild();    // (CT54 rebuilds its grids every SUB steps)
      const sq = Math.sqrt(DT), cx = LA / 2, cy = HY / 2, rA = LA / 2, rY = HY / 2, rB = HB;
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        let px = pos[o], py = pos[o + 1], pz = pos[o + 2], dx = hd[o], dy = hd[o + 1], dz = hd[o + 2], s = sp[i];
        // --- flight noise (OU turn rate, OU target speed)
        let wx = w[o], wy = w[o + 1], wz = w[o + 2];
        wx += -P.wanderTheta * wx * DT + P.wanderSigma * sq * gauss();
        wy += -P.wanderTheta * wy * DT + P.wanderSigma * 0.6 * sq * gauss();
        wz += -P.wanderTheta * wz * DT + P.wanderSigma * sq * gauss();
        w[o] = wx; w[o + 1] = wy; w[o + 2] = wz;
        let t = ts[i] + P.speedTheta * (P.speedMean - ts[i]) * DT + P.speedSigma * sq * gauss();
        t = t < P.speedMin ? P.speedMin : t > P.speedMax ? P.speedMax : t; ts[i] = t;
        let ax = wx, ay = wy, az = wz;
        const slow = ((step + i) & 3) === 0;
        if (slow) {
          // --- milling: drawn toward the bees it can see (3x3x3 block of 4-ft cells)
          const ix = Math.floor(px / CS), iy = Math.floor(py / CS), iz = Math.floor((pz + HB) / CS);
          let m = 0, mx = 0, my = 0, mz = 0;
          for (let a = -1; a <= 1; a++) { const jx = ix + a; if (jx < 0 || jx >= CX) continue;
            for (let b = -1; b <= 1; b++) { const jy = iy + b; if (jy < 0 || jy >= CY) continue;
              for (let c = -1; c <= 1; c++) { const jz = iz + c; if (jz < 0 || jz >= CZ) continue;
                const q = cd[(jx * CY + jy) * CZ + jz]; if (q === 0) continue;
                m += q; mx += q * (jx + 0.5) * CS; my += q * (jy + 0.5) * CS; mz += q * ((jz + 0.5) * CS - HB); } } }
          if (m > 1) { const k = 4 * P.cohesionGain / (1.5 * CS); ax += k * (mx / m - px); ay += k * (my / m - py); az += k * (mz / m - pz); }
          // --- keep clear of close neighbours (same and adjacent 1-ft cells)
          const c0 = cellOf(px, py, pz);
          if (c0 >= 0) {
            const R2 = P.sepRadius * P.sepRadius; let rx = 0, ry = 0, rz = 0;
            const ux = px - Math.floor(px), uy = py - Math.floor(py), uz = (pz + HB) - Math.floor(pz + HB), sr = P.sepRadius;
            const a0 = ux < sr ? -1 : 0, a1 = ux > 1 - sr ? 1 : 0, b0 = uy < sr ? -1 : 0, b1 = uy > 1 - sr ? 1 : 0, e0 = uz < sr ? -1 : 0, e1 = uz > 1 - sr ? 1 : 0;
            for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (let e = e0; e <= e1; e++) {
              const cc = c0 + (a * FY + b) * FZ + e; if (cc < 0 || cc >= NC) continue;
              for (let j = head[cc]; j !== -1; j = next[j]) {
                if (j === i) continue;
                const ex = px - pos[j * 3], ey = py - pos[j * 3 + 1], ez = pz - pos[j * 3 + 2], d2 = ex * ex + ey * ey + ez * ez;
                if (d2 < R2 && d2 > 1e-12) { const d1 = Math.sqrt(d2), k = (sr - d1) / (sr * d1); rx += ex * k; ry += ey * k; rz += ez * k; }
              }
            }
            ax += 2 * P.sepGain * rx; ay += 2 * P.sepGain * ry; az += 2 * P.sepGain * rz;
          }
        }
        // --- stay with the swarm: the cloud is the room
        { const ux = (px - cx) / rA, uy = (py - cy) / rY, uz = pz / rB, q = Math.sqrt(ux * ux + uy * uy + uz * uz);
          if (q > P.cloudWallStart) {
            const k = P.cloudWallGain * (q - P.cloudWallStart) / (1 - P.cloudWallStart);
            const vx = cx - px, vy = cy - py, vz = -pz, vn = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
            ax += k * vx / vn; ay += k * vy / vn; az += k * vz / vn;
          } }
        // --- the floor (CT54's ground clearance)
        const gc = P.groundClear * 3; if (py < gc) ay += 9 * (gc - py) / gc;
        // --- the cars and you: steer off anything within 4 ft (harder the closer)
        for (let k = 0; k < obs.length; k += 4) {
          const ex = px - obs[k], ey = py - obs[k + 1], ez = pz - obs[k + 2], r = obs[k + 3], d2 = ex * ex + ey * ey + ez * ez;
          if (d2 < r * r && d2 > 1e-9) { const d1 = Math.sqrt(d2), g = 60 * (r - d1) / r / d1; ax += ex * g; ay += ey * g; az += ez * g; }
        }
        // --- integrate: pure turning, then move
        const along = ax * dx + ay * dy + az * dz;
        ax -= along * dx; ay -= along * dy; az -= along * dz;
        dx += ax * DT; dy += ay * DT; dz += az * DT;
        const n = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= n; dy /= n; dz /= n;
        s += (t - s) * P.speedResponse * DT;
        px += dx * s * DT; py += dy * s * DT; pz += dz * s * DT;
        // --- the walls, floor and ceiling are hard: turn back off them
        if (px < M) { px = M; if (dx < 0) dx = -dx; } else if (px > LA - M) { px = LA - M; if (dx > 0) dx = -dx; }
        if (py < M) { py = M; if (dy < 0) dy = -dy; } else if (py > HY - M) { py = HY - M; if (dy > 0) dy = -dy; }
        if (pz < -HB + M) { pz = -HB + M; if (dz < 0) dz = -dz; } else if (pz > HB - M) { pz = HB - M; if (dz > 0) dz = -dz; }
        pos[o] = px; pos[o + 1] = py; pos[o + 2] = pz; hd[o] = dx; hd[o + 1] = dy; hd[o + 2] = dz; sp[i] = s;
      }
      step++;
    }

    // ---------------- the bees' look (CT54.A7: B1 metal honeybees). Bee frame: +z = head, +y = back, length 1.
    const ell = (rx, ry, rz, x, y, z, ws, hs) => { const g = new T.SphereGeometry(1, ws, hs); g.rotateX(Math.PI / 2); g.scale(rx, ry, rz); g.translate(x, y, z); return g.toNonIndexed(); };
    const mergeAll = (gs) => {
      let n = 0; for (const g of gs) n += g.attributes.position.count;
      const pa = new Float32Array(n * 3), na = new Float32Array(n * 3); let o = 0;
      for (const g of gs) { pa.set(g.attributes.position.array, o); na.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; g.dispose(); }
      const m = new T.BufferGeometry(); m.setAttribute('position', new T.BufferAttribute(pa, 3)); m.setAttribute('normal', new T.BufferAttribute(na, 3)); return m;
    };
    const bodyGeo = mergeAll([ell(0.165, 0.155, 0.30, 0, -0.01, -0.20, 10, 8), ell(0.150, 0.150, 0.150, 0, 0.02, 0.20, 8, 6), ell(0.130, 0.120, 0.095, 0, 0.0, 0.40, 8, 6)]);
    const eyeGeo = mergeAll([ell(0.045, 0.07, 0.05, 0.105, 0.03, 0.415, 6, 4), ell(0.045, 0.07, 0.05, -0.105, 0.03, 0.415, 6, 4),
      ell(0.018, 0.018, 0.018, 0, 0.118, 0.44, 4, 3), ell(0.016, 0.016, 0.016, 0.04, 0.11, 0.40, 4, 3), ell(0.016, 0.016, 0.016, -0.04, 0.11, 0.40, 4, 3)]);
    const bodyMat = new T.MeshStandardMaterial({ color: 0xffffff, metalness: 0.85, roughness: 0.32 });
    bodyMat.onBeforeCompile = (sh) => {
      sh.uniforms.uLamp = uLamp; sh.uniforms.uLampCol = uLampCol;
      sh.vertexShader = LAMP_VS(sh.vertexShader).replace('#include <common>', '#include <common>\nvarying vec3 vBee;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBee = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        ${LAMP_GLSL}
        varying vec3 vBee;
        float beeGold() { float z = vBee.z; if (z > 0.31) return 0.0; if (z > 0.06) return 0.45; if (z < -0.46) return 0.0;
          float f = fract((z + 0.5) / 0.095); return smoothstep(0.30, 0.36, f) * (1.0 - smoothstep(0.96, 1.0, f)); }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n float gk = beeGold(); diffuseColor.rgb *= mix(vec3(0.025, 0.022, 0.02), vec3(1.0, 0.72, 0.28), gk);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(0.5, 0.9, gk);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += lampLight(normalize(vBN), 0.2, 16.0, 1.5) * mix(vec3(0.35), vec3(1.0, 0.8, 0.5), gk);');
    };
    bodyMat.customProgramCacheKey = () => 'ct61bee';
    const eyeMat = new T.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1a0a, emissiveIntensity: 0.5, metalness: 0.2, roughness: 0.25 });
    // wings: two ellipses posed in the vertex shader; aFlap = the stroke angle (sampled at a new phase every frame: a blur, as filmed)
    const wingGeo = (() => {
      const NW = 20, A = 0.28, B = 0.095, pts = [];
      for (const side of [-1, 1]) for (let k = 0; k < NW; k++) {
        const t0 = k / NW * Math.PI * 2, t1 = (k + 1) / NW * Math.PI * 2;
        pts.push(A, 0, side, A + A * Math.cos(t0), B * Math.sin(t0), side, A + A * Math.cos(t1), B * Math.sin(t1), side);
      }
      const g = new T.BufferGeometry(), a = new Float32Array(pts);
      g.setAttribute('aWing', new T.BufferAttribute(a, 3)); g.setAttribute('position', new T.BufferAttribute(new Float32Array(a.length), 3));
      g.boundingSphere = new T.Sphere(new T.Vector3(), 1); return g;
    })();
    const aFlap = new T.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(T.DynamicDrawUsage);
    wingGeo.setAttribute('aFlap', aFlap);
    const wingMat = new T.MeshBasicMaterial({ color: 0xd6e6f5, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending });
    wingMat.onBeforeCompile = (sh) => {
      sh.uniforms.uLamp = uLamp; sh.uniforms.uLampCol = uLampCol;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aWing; attribute float aFlap;\nvarying vec3 vBW; varying vec3 vBN;')
        .replace('#include <begin_vertex>', `float side = aWing.z, phi = 1.25; vec3 dir = vec3(side * sin(phi), 0.0, -cos(phi)), perp = vec3(dir.z, 0.0, -dir.x) * side;
          float fa = side * aFlap, wc = cos(fa), ws = sin(fa); vec3 w = dir * aWing.x + perp * aWing.y;
          w = vec3(wc * w.x - ws * w.y, ws * w.x + wc * w.y, w.z); vec3 transformed = vec3(side * 0.06, 0.155, 0.2) + w;
          mat4 bwm = modelMatrix * instanceMatrix; vBW = (bwm * vec4(transformed, 1.0)).xyz; vBN = normalize(mat3(bwm) * vec3(-ws, wc, 0.0));`);
      // the wing: faint by itself, glowing with the lamp's light coming through it (the rim term is flat for a thin plate: rimPow 0)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LAMP_GLSL)
        .replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * 0.06 + lampLight(normalize(vBN), 0.1, 12.0, 0.0);\n#include <opaque_fragment>');
    };
    wingMat.customProgramCacheKey = () => 'ct61wing';
    const body = new T.InstancedMesh(bodyGeo, bodyMat, N), eyes = new T.InstancedMesh(eyeGeo, eyeMat, N), wings = new T.InstancedMesh(wingGeo, wingMat, N);
    body.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const group = new T.Group();
    for (const m of [body, eyes, wings]) { m.instanceMatrix = body.instanceMatrix; m.frustumCulled = false; group.add(m); }
    wings.renderOrder = 5; body.castShadow = true;
    scene.add(group);
    // A7: the queen: one instance of the same body, eyes and wings, with her own (glowing) eyes and her own wing stroke
    const Q = opts.queen ? (() => {
      const wg = wingGeo.clone(), qFlap = new T.InstancedBufferAttribute(new Float32Array(1), 1).setUsage(T.DynamicDrawUsage); wg.setAttribute('aFlap', qFlap);
      const qEyeMat = eyeMat.clone(); qEyeMat.emissiveIntensity = 2.2;
      const qb = new T.InstancedMesh(bodyGeo, bodyMat, 1), qe = new T.InstancedMesh(eyeGeo, qEyeMat, 1), qw = new T.InstancedMesh(wg, wingMat, 1);
      qb.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (const m of [qb, qe, qw]) { m.instanceMatrix = qb.instanceMatrix; m.frustumCulled = false; group.add(m); }
      qb.castShadow = true; qw.renderOrder = 5;
      return { qb, qFlap, hang: opts.queen.hang.clone(), L: opts.queen.length || 2.6, dir: new T.Vector3(0, -1, 0), t: 0 };
    })() : null;
    const _d = new T.Vector3(), _u = new T.Vector3(), _x = new T.Vector3();
    function updateQueen(dt, cam) {
      // her head turns toward you (from where she hangs), slowly, and never comes up above the horizontal
      _d.copy(cam.position).sub(Q.hang).normalize();
      if (_d.y > -0.25) { _d.y = -0.25; _d.normalize(); }
      Q.dir.lerp(_d, 1 - Math.exp(-dt * 0.8)).normalize();
      Q.t += dt;
      const z = Q.dir, L = Q.L, w = L * 0.77;                                 // a queen is slimmer than a worker (width / length 0.25 vs 0.33)
      _u.set(0, 1, 0).addScaledVector(z, -z.y).normalize();                   // her back: toward the ceiling, square to her body
      _x.crossVectors(_u, z);
      const c = Q.hang.clone().addScaledVector(z, 0.5 * L);                   // the tip of her abdomen (z = -0.5) at the hanging point
      c.y += 0.02 * L * Math.sin(Q.t * 0.9);                                  // breathing
      Q.qb.instanceMatrix.array.set([_x.x * w, _x.y * w, _x.z * w, 0, _u.x * w, _u.y * w, _u.z * w, 0, z.x * L, z.y * L, z.z * L, 0, c.x, c.y, c.z, 1]);
      Q.qb.instanceMatrix.needsUpdate = true;
      Q.qFlap.array[0] = 0.12 * Math.sin(Q.t * 2.1) + 0.05 * Math.sin(Q.t * 7.3); Q.qFlap.needsUpdate = true;   // her wings tremble
      Q.c = c;
    }

    // room feet -> world metres
    const O = room.origin, TT = room.t, LL = room.l;
    const toWorld = (a, y, b, out) => out.set(O.x + (TT.x * a + LL.x * b) * FT, O.y + y * FT, O.z + (TT.z * a + LL.z * b) * FT);
    const toRoom = (v, out, k) => { const rx = v.x - O.x, rz = v.z - O.z; out[k] = (rx * TT.x + rz * TT.z) / FT; out[k + 1] = (v.y - O.y) / FT; out[k + 2] = (rx * LL.x + rz * LL.z) / FT; };
    const _p = new T.Vector3(), mid = new T.Vector3(); toWorld(LA / 2, HY / 2, 0, mid);
    let acc = 0, frame = 0;
    /** advance the swarm by dt (s) and draw it. cam: the camera; cars: [{mesh}] (the bees keep clear of them) */
    function update(dt, cam, cars) {
      // far from the room: nothing to see; keep the bees still and skip the drawing
      const near = cam.position.distanceTo(mid) < Math.max(room.length, 2 * room.hw) / 2 + 18;
      group.visible = near; body.castShadow = near;
      if (!near) return;
      obs.length = 0;
      toRoom(cam.position, obs, 0); obs[3] = 4.0;
      if (cars) for (const c of cars) { if (c.mesh.position.distanceToSquared(mid) > 900) continue; const k = obs.length; toRoom(c.mesh.position, obs, k); obs[k + 1] -= 0.8 / FT; obs[k + 3] = 5.0; }
      if (Q) { updateQueen(dt, cam); const k = obs.length; toRoom(Q.c, obs, k); obs[k + 3] = 0.75 * Q.L / FT; }
      acc += Math.min(dt, 0.1) * TS;                                         // (A7: slow motion)
      while (acc >= DT) { stepOnce(); acc -= DT; }
      // matrices: head along the heading, back up; drawn EX x life size
      const a = body.instanceMatrix.array, fl = aFlap.array, ph = (frame++) * 2.39996;
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        const zx = TT.x * hd[o] + LL.x * hd[o + 2], zy = hd[o + 1], zz = TT.z * hd[o] + LL.z * hd[o + 2];
        let ux = -zy * zx, uy = 1 - zy * zy, uz = -zy * zz; const un = Math.hypot(ux, uy, uz) || 1; ux /= un; uy /= un; uz /= un;
        const xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx;
        const L = len[i] * FT * EX, sxy = L * (caste[i] ? 1.05 : 1);
        toWorld(pos[o], pos[o + 1], pos[o + 2], _p);
        const m = i * 16;
        a[m] = xx * sxy; a[m + 1] = xy * sxy; a[m + 2] = xz * sxy; a[m + 3] = 0;
        a[m + 4] = ux * sxy; a[m + 5] = uy * sxy; a[m + 6] = uz * sxy; a[m + 7] = 0;
        a[m + 8] = zx * L; a[m + 9] = zy * L; a[m + 10] = zz * L; a[m + 11] = 0;
        a[m + 12] = _p.x; a[m + 13] = _p.y; a[m + 14] = _p.z; a[m + 15] = 1;
        fl[i] = 0.75 * Math.sin(ph + i * 2.3999);
      }
      body.instanceMatrix.needsUpdate = true; aFlap.needsUpdate = true;
    }
    /** how close to the swarm a point is, 0 (far) .. 1 (in the room) -- for the buzz */
    const _r = [0, 0, 0];
    function nearness(v) {
      toRoom(v, _r, 0);
      const da = Math.max(0, -_r[0], _r[0] - LA) * FT;
      return Math.max(0, 1 - da / 8);
    }
    return { update, nearness, count: N, group, queen: Q };
  }

  global.CT61Bees = { make };
})(window);
