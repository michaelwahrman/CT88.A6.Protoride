/* CT61.B6.Darkride -- the locust plains (A9; A10)
 *
 * A plague of locusts over the plains of Africa: one big hall round the track (ride.js gives its box and doors), painted as a hazy
 * sky that the camera sees by direction (so its walls read as a far horizon: low hills, a dusty sun, the sky itself darkened by
 * drifting clouds of the swarm), a floor of dense dry grass and soil, and termite mounds.  (A10: no trees; the grass ten times as dense.)
 *
 * THE LOCUSTS are drawn entirely on the GPU (nothing is stepped on the CPU), so there can be millions:
 *  - CLOSE (A10): within about 4 m of you, a detailed locust (head, compound eyes, antennae, the saddle of the pronotum, a segmented
 *    abdomen, six legs, the big hind legs with their black herringbone) with translucent wings: veined, spotted leathery forewings and
 *    clear fan-shaped hindwings that glow when the sun is behind them.
 *  - NEAR: a simpler locust (opts.count, default 24,000) in a 24 m box that wraps round the camera, so the space near you is always
 *    full: each streams downwind (2.2-4 m/s, its own heading within +-23 deg of the wind, wavering), wobbles, and beats its wings at
 *    18 Hz (forewings and hindwings out of phase).
 *  - FAR: a cloud of points (opts.cloud, default 1,200,000) in a larger wrapping box, the same flight, a pixel or two each.
 *  - BEYOND: the sky shader's drifting swarm clouds.
 *  A10: brown, with black markings and a hint of green.  MOTION BLUR: each locust is drawn several times over the shutter (1/30 s)
 *  and its wings more times still, each a little transparent, so a fast one is a streak and a beating wing a blurred fan.  THE SWARM
 *  is thicker and thinner in patches that drift with the wind (swarmDens, the same on the GPU and in listen()).  SHADOWS: a third
 *  set of locusts that only casts shadows, placed so its shadows fall round you (the sun is low, so a locust 10 m up throws its shadow
 *  20 m away), into the sun's shadow map (4096); beyond them the ground and the grass are darkened by the swarm's shadow on average.
 *  listen(cam, t) tells the sound how thick the swarm is round you, on which side, and which locusts are going past your head.
 * Locusts outside the hall's box are not drawn; near the edges of their wrapping box they shrink away (no popping).
 *
 * make(scene, box, opts) -> { group, update(t, cam), blend(p), nearness(p), listen(cam, t), haze, sunDir, sunColor, count, cloud }
 *   box  = { X0, X1, Z0, Z1, FY, CY, doors: [{ z, hw, h }] on the east wall (x = X1), track: [Vector3] }
 *   opts = { count, cloud, size, blur, pixelScale() }
 */
/* B2 (2026-11-05): opts.mine: the plains are a vast dark cavern of the mine (ride.js builds its rock): no sky, no grass, no termite mounds;
 * a dark dirt floor strewn with boulders; the "sun" is a cold shaft of daylight coming steeply down from a hole in the roof (opts.shaft:
 * where it reaches the floor, its radius), and the locusts are lit by it only inside the shaft (`shaftK`), in a dark brown haze outside. */
/* CT65.B1 (2026-11-14): opts.open: out of doors, on a cliff top at dusk (CT65.B3.Locusts_world.js draws the sky, the sea and the land): only
 * the locusts are made here (no sky, walls, ground, grass or mounds).  The sun is opts.sun (a Vector3 the caller moves as the sun sets),
 * its colour opts.sunColor and the sky's light opts.amb (Colors the caller changes); the shadow casters lean with the sun.  opts.band:
 * how high the swarm flies over the ground (m, 13 before).  blend() is 1 everywhere inside the box. */
(function () {
  'use strict';
  const T = THREE;
  const rng = (seed) => { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const fract = (x) => x - Math.floor(x);

  const HAZE = new T.Color(0.66, 0.52, 0.34);                    // the dust haze (also the fog colour in the hall)
  const SUN = new T.Vector3(-0.34, 0.88, -0.32).normalize();    // (B2: steep, down the shaft from the hole in the roof; was low in the south-west)
  const SUNCOL = new T.Color(0.66, 0.72, 0.86);                  // (B2: cold grey daylight; was the warm sun)
  const DARK = new T.Color(0.035, 0.03, 0.026);                  // (B2: the haze in the dark cavern)
  const MOONCOL = new T.Color(0.42, 0.52, 0.78);                 // (CT65.B3: night: moonlight down the shaft, cold blue and dimmer)
  const W2 = new T.Vector2(0.55, 0.84).normalize();              // the wind
  const LEAN = new T.Vector2(SUN.x / SUN.y, SUN.z / SUN.y);      // a locust h m up throws its shadow h * LEAN away from the sun
  const BEAT = 18;                                               // wingbeats a second
  const MED_BOX = 24, CLOSE_BOX = 9, CAST_BOX = 16;             // the wrapping boxes (m, across)
  const v2 = (v) => `vec2(${v.x.toFixed(5)}, ${v.y.toFixed(5)})`;

  const NOISE_GLSL = `
    float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }`;

  // A10: the swarm is thick and thin in patches 15-25 m across drifting downwind at 2.8 m/s (0.2 .. 1: the share of locusts there)
  const DENS_GLSL = `
    const vec2 WIND2 = ${v2(W2)};
    uniform float uDensAdd;     // (CT65.B1: a surge: the swarm thicker everywhere, smoothly)
    float swarmDens(vec2 p, float t) {
      vec2 q = p - WIND2 * 2.8 * t;
      float f = 0.5 + 0.22 * sin(0.11 * q.x + 0.07 * q.y + 1.3) + 0.18 * sin(-0.05 * q.x + 0.13 * q.y + 4.1) + 0.14 * sin(0.17 * q.x - 0.09 * q.y + 2.2);
      return 0.2 + 0.8 * smoothstep(0.15, 0.85, f) + uDensAdd;
    }`;
  const densJS = (x, z, t) => {
    const qx = x - W2.x * 2.8 * t, qy = z - W2.y * 2.8 * t;
    const f = 0.5 + 0.22 * Math.sin(0.11 * qx + 0.07 * qy + 1.3) + 0.18 * Math.sin(-0.05 * qx + 0.13 * qy + 4.1) + 0.14 * Math.sin(0.17 * qx - 0.09 * qy + 2.2);
    return 0.2 + 0.8 * sstep(0.15, 0.85, f) + densAdd;
  };
  let densAdd = 0;     // (CT65.B1: the surge, as uDensAdd)

  // the flight, shared by every set of locusts: where locust `seed` is at `time`, in a box of uBox wrapped round uCam (round the point
  // whose shadow falls on uCam, for the shadow casters: uLean); sc 0..1 its size (0: not there)
  const FLIGHT_GLSL = `
    uniform float uTime, uSize, uShutter, uLayers, uLayerA, uGain, uWingA, uLeanRef, uOnN, uOnW; uniform vec3 uCam, uBox, uMin, uMax, uSun, uSunCol, uAmb; uniform vec2 uLean; uniform vec4 uShaft;
    // B2: how much of the shaft's light reaches P (1 inside it, nearly none outside); uShaft = (x, z where its axis meets the floor, radius, on)
    float shaftK(vec3 P) { if (uShaft.w < 0.5) return 1.0; vec2 a = uShaft.xy + ${v2(LEAN)} * (P.y - uMin.y); return 0.03 + 0.97 * smoothstep(uShaft.z, uShaft.z * 0.35, length(P.xz - a)); }
    attribute vec4 seed;
    ${DENS_GLSL}
    vec3 fly(float time, out vec3 vel, out float sc, out float r) {
      r = seed.w;
      float spd = 2.2 + 1.8 * fract(r * 7.31);
      float hj = (fract(r * 13.7) - 0.5) * 0.8 + 0.25 * sin(time * 0.23 + r * 40.0);
      float c = cos(hj), s = sin(hj);
      vec2 dir = vec2(WIND2.x * c - WIND2.y * s, WIND2.x * s + WIND2.y * c);
      float ph = r * 60.0;
      vec3 wob = vec3(sin(time * 1.3 + ph), 0.6 * sin(time * 1.9 + ph * 1.7), cos(time * 1.1 + ph * 2.3)) * 0.5;
      vec3 dwob = vec3(1.3 * cos(time * 1.3 + ph), 1.14 * cos(time * 1.9 + ph * 1.7), -1.1 * sin(time * 1.1 + ph * 2.3)) * 0.5;
      float y = uMin.y + 0.35 + uBox.y * pow(seed.y, 1.7) + wob.y;
      vec2 ctr = uCam.xz + uLean * (y - uMin.y - uLeanRef);     // (CT65.B1: uLeanRef: the height above the floor whose shadows fall round you)
      vec2 pxz = seed.xz * uBox.xz + dir * spd * time + wob.xz;
      vec2 rel = mod(pxz - ctr + 0.5 * uBox.xz, uBox.xz) - 0.5 * uBox.xz;
      vec3 P = vec3(ctr.x + rel.x, y, ctr.y + rel.y);
      sc = smoothstep(0.5, 0.4, max(abs(rel.x) / uBox.x, abs(rel.y) / uBox.z));     // shrink away near the wrap
      vec3 q = min(P - uMin, uMax - P); sc *= smoothstep(0.0, 0.8, min(min(q.x, q.y), q.z));   // only inside the hall
      sc *= smoothstep(-0.04, 0.04, swarmDens(P.xz, time) - fract(r * 5.13));        // only where the swarm is thick enough for it
      sc *= 1.0 - smoothstep(uOnN - uOnW, uOnN, floor(float(gl_InstanceID) / uLayers + 0.001));   // (CT65.B2: how many fly: the last ones fade in and out as the count changes, so a surge brings more without popping)
      vel = vec3(dir.x * spd, 0.0, dir.y * spd) + dwob;
      return P;
    }
    // motion blur: instance k of a locust is drawn at the k-th moment of the shutter (seed is shared by uLayers instances)
    float layerTime() { float layer = mod(float(gl_InstanceID), uLayers); return uTime - uShutter * layer / max(uLayers - 1.0, 1.0); }
    void frame(vec3 vel, out vec3 F, out vec3 Up, out vec3 Rt) { F = normalize(vel); Rt = normalize(cross(F, vec3(0.0, 1.0, 0.0))); Up = cross(Rt, F); }`;

  // the wings' shapes (uv: u along the span, v across it, 0 at the leading edge)
  const WING_GLSL = `
    bool foreOut(vec2 uv) { float tip = max(uv.x - 0.72, 0.0) / 0.28, w = (uv.y - 0.5) * 2.0; return tip * tip + w * w > 1.0; }
    bool hindOut(vec2 uv) { return uv.x * uv.x + uv.y * uv.y * 0.9 > 1.15; }`;

  function make(scene, box, opts = {}) {
    const { X0, X1, Z0, Z1, FY, CY } = box;
    const group = new T.Group(); scene.add(group);
    const R = rng(0x10c057);
    const MINE = !!opts.mine, sh = opts.shaft, OPEN = !!opts.open, BAND = opts.band || 13;
    const LIGHTC = opts.night ? MOONCOL : SUNCOL, VEG = MINE && !!opts.veg;     // (CT65.B3: night, and plants on the cavern floor)
    const SUNV = OPEN && opts.sun ? opts.sun : SUN;     // (CT65.B1)
    const ambC = MINE ? new T.Color(0.012, 0.011, 0.01) : new T.Color(0.17, 0.15, 0.12);

    // ---------------- the sky (the walls and the ceiling, seen by direction from the camera)
    const skyMat = new T.ShaderMaterial({
      uniforms: { uSun: { value: SUN }, uTime: { value: 0 }, uHaze: { value: HAZE }, uGain: { value: 1 } },
      vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uSun, uHaze; uniform float uTime, uGain; varying vec3 vW;
        ${NOISE_GLSL}
        void main() {
          vec3 d = normalize(vW - cameraPosition);
          float e = d.y;
          vec3 col = mix(uHaze, vec3(0.34, 0.33, 0.31), smoothstep(0.0, 0.65, e));
          float sd = max(dot(d, uSun), 0.0);
          col += vec3(1.0, 0.72, 0.42) * (pow(sd, 6.0) * 0.35 + pow(sd, 60.0) * 0.9) + vec3(1.0, 0.9, 0.72) * smoothstep(0.9993, 0.9996, sd) * 2.5;
          // the swarm darkening the sky: drifting clouds of locusts, thickest low down, and the speckle of single far ones
          vec2 uv = d.xz / (max(e, 0.02) + 0.25);
          float n = fbm(uv * 1.6 + vec2(uTime * 0.03, uTime * 0.012)), n2 = fbm(uv * 7.0 - vec2(uTime * 0.09, uTime * 0.05));
          float dens = smoothstep(0.35, 0.75, n) * (0.55 + 0.45 * n2);
          col *= 1.0 - 0.62 * dens * (1.0 - 0.6 * smoothstep(0.0, 0.7, e));
          float sp = vnoise(uv * 90.0 + vec2(uTime * 0.6, uTime * 0.4));
          col *= 1.0 - 0.35 * smoothstep(0.78, 0.92, sp) * (1.0 - e);
          // far hills, hazy, and the haze below the horizon
          float az = atan(d.z, d.x);
          float hill = 0.01 + 0.04 * fbm(vec2(cos(az), sin(az)) * 2.5 + 7.0);
          col = mix(col, mix(vec3(0.40, 0.34, 0.28), uHaze, 0.5), smoothstep(hill + 0.002, hill - 0.002, e));
          col = mix(col, uHaze * 0.95, smoothstep(0.0, -0.02, e));
          gl_FragColor = vec4(col * uGain, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: T.DoubleSide, fog: false, depthWrite: true,
    });
    const W = X1 - X0, D = Z1 - Z0, H = CY - FY;
    const plane = (w, h, x, y, z, ry, rx = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), skyMat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); group.add(m); return m; };
    if (!MINE && !OPEN) {                                           // (B2: in the mine ride.js builds rock instead)
    plane(W, H, (X0 + X1) / 2, FY + H / 2, Z0, 0);                 // south
    plane(W, H, (X0 + X1) / 2, FY + H / 2, Z1, Math.PI);           // north
    plane(D, H, X0, FY + H / 2, (Z0 + Z1) / 2, Math.PI / 2);       // west
    plane(W, D, (X0 + X1) / 2, CY, (Z0 + Z1) / 2, 0, Math.PI / 2); // the ceiling
    {                                                               // east, with the doorways
      const doors = (box.doors || []).slice().sort((a, b) => a.z - b.z);
      let z = Z0;
      const strip = (za, zb, y0) => { if (zb - za > 0.01 && CY - y0 > 0.01) plane(zb - za, CY - y0, X1, (y0 + CY) / 2, (za + zb) / 2, -Math.PI / 2); };
      for (const d of doors) { strip(z, d.z - d.hw, FY); strip(d.z - d.hw, d.z + d.hw, FY + d.h); z = d.z + d.hw; }
      strip(z, Z1, FY);
    }
    }

    // ---------------- A10: the swarm's shadow on the ground and the grass beyond the shadow casters (on average: a patchy, drifting
    // darkening of the sunlight, as thick as the swarm toward the sun), and its shade of the sky's light
    const shadeU = { uSwT: { value: 0 }, uSwCam: { value: new T.Vector3() } };
    const SHADE_GLSL = `uniform float uSwT; uniform vec3 uSwCam; varying vec3 vSwW;
      ${NOISE_GLSL}
      ${DENS_GLSL}
      float swarmShade(vec3 p, float dens) {
        vec2 rel = abs(p.xz - uSwCam.xz);
        float m = smoothstep(0.4, 0.5, max(rel.x, rel.y) / ${CAST_BOX.toFixed(1)});
        float n = vnoise((p.xz - WIND2 * 3.0 * uSwT) * 1.7);
        return 1.0 - m * 0.42 * dens * (0.55 + 0.9 * n);
      }`;
    const shaded = (mat) => {
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, shadeU);
        sh.vertexShader = 'varying vec3 vSwW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
          { vec4 swP = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            swP = instanceMatrix * swP;
          #endif
            vSwW = (modelMatrix * swP).xyz; }`);
        sh.fragmentShader = SHADE_GLSL + '\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          { float swd = swarmDens(vSwW.xz + ${v2(LEAN)} * 4.0, uSwT);
            reflectedLight.directDiffuse *= swarmShade(vSwW, swd); totalEmissiveRadiance *= 1.0 - 0.3 * swd; }`);
      };
      mat.customProgramCacheKey = () => 'ct61-swarm-shade';
      return mat;
    };

    // ---------------- the ground: dry grass and soil
    const cvTex = (n, draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = n; draw(cv.getContext('2d'), n); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
    const soil = MINE ? cvTex(512, (g, n) => {                       // (B2) the cavern's floor: dark dirt, grit, stones, dead locusts
      g.fillStyle = '#3c3229'; g.fillRect(0, 0, n, n);
      const r = rng(78);
      // (CT65.A4: every mark is drawn wrapped round the edges too, so the texture tiles without seams: no squares like paving)
      const wrap = (draw) => { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.save(); g.translate(ox, oy); draw(); g.restore(); } };
      for (let i = 0; i < 300; i++) { const x = r() * n, y = r() * n, rad = 8 + r() * 50, fs = `rgba(${r() < 0.5 ? '20,16,12' : '90,76,60'},${0.1 + r() * 0.15})`; wrap(() => { g.fillStyle = fs; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }); }
      for (let i = 0; i < 1500; i++) { const x = r() * n, y = r() * n, rr = 1 + r() * r() * 6, fs = r() < 0.5 ? `rgba(110,98,84,${0.3 + r() * 0.4})` : `rgba(12,10,8,${0.3 + r() * 0.4})`, rot = r() * 3; wrap(() => { g.fillStyle = fs; g.beginPath(); g.ellipse(x, y, rr, rr * 0.7, rot, 0, 6.3); g.fill(); }); }
      for (let i = 0; i < 220; i++) { const x = r() * n, y = r() * n, a = r() * 6.3, ss = `rgba(${60 + r() * 30},${40 + r() * 15},${18},0.8)`; wrap(() => { g.strokeStyle = ss; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); }); }
    }) : cvTex(512, (g, n) => {
      g.fillStyle = '#a8865a'; g.fillRect(0, 0, n, n);
      const r = rng(77);
      for (let i = 0; i < 260; i++) { const x = r() * n, y = r() * n, rad = 8 + r() * 40, l = r(); g.fillStyle = `rgba(${l < 0.5 ? '120,88,52' : '196,164,112'},${0.12 + r() * 0.15})`; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
      for (let i = 0; i < 6000; i++) {                              // dry grass stalks (A10: more)
        const x = r() * n, y = r() * n, a = -Math.PI / 2 + (r() - 0.5) * 2.2, len = 6 + r() * 18, c = r();
        g.strokeStyle = c < 0.6 ? `rgba(214,184,120,${0.4 + r() * 0.4})` : `rgba(110,84,48,${0.3 + r() * 0.4})`; g.lineWidth = 0.8 + r() * 1.2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
      }
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,70,50' : '200,180,150'},0.6)`; g.fillRect(r() * n, r() * n, 2, 2); }
    });
    soil.wrapS = soil.wrapT = T.RepeatWrapping; soil.repeat.set(W / 5.3, D / 5.3);
    // keep things off the track
    const track = box.track || [];
    // CT65.A4: in the mine the floor is uneven: low humps and hollows and lumps, level only along the track (so the rails stay on it),
    // and lighter and darker patches over the whole floor, so the dirt texture no longer repeats like paving
    const vn = window.CT61Core && window.CT61Core.vnoise;
    const trackGrid = new Map(), TG = 4;
    for (const p of track) { const k = Math.floor(p.x / TG) + ',' + Math.floor(p.z / TG); if (!trackGrid.has(k)) trackGrid.set(k, []); trackGrid.get(k).push(p); }
    const trackDist = (x, z) => {
      let d2 = 1e9; const gx = Math.floor(x / TG), gz = Math.floor(z / TG);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of trackGrid.get((gx + i) + ',' + (gz + j)) || []) { const dx = p.x - x, dz = p.z - z; d2 = Math.min(d2, dx * dx + dz * dz); }
      return Math.sqrt(d2);
    };
    const groundH = (x, z) => {
      if (!MINE || !vn) return 0;
      const h = 0.9 * (vn(x * 0.09, 0.5, z * 0.09) - 0.5) + 0.45 * (vn(x * 0.33 + 7, 1.5, z * 0.33) - 0.5) + 0.16 * (vn(x * 1.1 + 3, 2.5, z * 1.1) - 0.5) + 0.05 * (vn(x * 3.7, 3.5, z * 3.7 + 9) - 0.5);
      return h * sstep(1.4, 3.5, trackDist(x, z));
    };
    const groundMat = shaded(new T.MeshStandardMaterial({ map: soil, roughness: 1, metalness: 0, emissive: ambC, emissiveMap: soil, vertexColors: MINE && !!vn }));
    const CELL = MINE && vn ? 0.25 : 0, gGeo = new T.PlaneGeometry(W, D, CELL ? Math.ceil(W / CELL) : 1, CELL ? Math.ceil(D / CELL) : 1);
    gGeo.rotateX(-Math.PI / 2); gGeo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    if (CELL) {
      const P = gGeo.attributes.position, col = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), z = P.getZ(i), y = groundH(x, z);
        P.setY(i, y);
        const v = 0.72 + 0.4 * vn(x * 0.06 + 11, 4.5, z * 0.06) + 0.18 * (vn(x * 0.23, 5.5, z * 0.23 + 4) - 0.5) - 0.6 * Math.max(0, -y);   // (the hollows a little darker)
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = Math.max(0.35, v);
      }
      gGeo.setAttribute('color', new T.BufferAttribute(col, 3)); gGeo.computeVertexNormals();
    }
    const ground = new T.Mesh(gGeo, groundMat);
    ground.position.y = FY - 0.005; ground.receiveShadow = true; if (!OPEN) group.add(ground);     // (CT65.B1: the world draws the land)
    const clearOf = (x, z, r) => { for (const p of track) { const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz < r * r) return false; } return true; };
    const place = (r, margin, clear) => { for (let k = 0; k < 200; k++) { const x = X0 + margin + R() * (W - 2 * margin), z = Z0 + margin + R() * (D - 2 * margin); if (clearOf(x, z, clear)) return [x, z]; } return null; };

    // CT65.B3: the cavern grown over, and dead in a drought: dry grass, shrivelled shrubs and dead ferns on the uneven floor, kept off the track;
    // lit by the lanterns and the moon.  (Straw, tan, grey-brown; stalks broken off, leaves curled and few, fronds hanging.)
    if (VEG) {
      const sheet = (seed, draw) => cvTex(256, (g, n) => draw(g, n, rng(seed)));
      const dry = (r, k = 1) => { const c = r();     // a dead plant's colour: straw, tan, grey-brown, a few nearly black
        const [R0, G0, B0] = c < 0.4 ? [196, 168, 112] : c < 0.7 ? [150, 118, 74] : c < 0.92 ? [118, 104, 86] : [64, 52, 40];
        const v = (0.82 + r() * 0.3) * k; return `rgb(${Math.round(R0 * v)},${Math.round(G0 * v)},${Math.round(B0 * v)})`; };
      const grass = sheet(15, (g, n, r) => {
        for (let i = 0; i < 160; i++) {
          const x0 = n / 2 + (r() - 0.5) * n * 0.7, lean = (r() - 0.5) * n * 0.9, broken = r() < 0.3, ht = n * (broken ? 0.12 + r() * 0.25 : 0.35 + r() * 0.6);
          g.strokeStyle = dry(r); g.lineWidth = 1.2 + r() * 2.2; g.lineCap = 'round';
          const mx = x0 + lean * 0.3, my = n - ht * 0.6, ex = x0 + lean, ey = n - ht;
          g.beginPath(); g.moveTo(x0, n); g.quadraticCurveTo(mx, my, ex, ey);
          if (!broken && r() < 0.45) { const fl = ht * (0.15 + r() * 0.25), sd = lean > 0 ? 1 : -1; g.lineTo(ex + sd * fl * 0.6, ey + fl); }     // (the dry tip folded over)
          g.stroke();
          if (!broken && r() < 0.25) { g.fillStyle = dry(r, 0.9); g.beginPath(); g.ellipse(ex, ey - 4, 2.5, 8, Math.atan2(lean, ht), 0, 6.3); g.fill(); }   // (a dead seed head)
        }
      });
      const leafy = sheet(25, (g, n, r) => {          // a shrivelled shrub: thin brittle twigs, a few curled dead leaves
        const twig = (x, y, a, len, w, d) => {
          const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
          g.strokeStyle = dry(r, 0.75); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke();
          if (d > 0) for (let k = 0; k < 2; k++) twig(x1, y1, a + (r() - 0.5) * 1.3, len * (0.55 + r() * 0.2), w * 0.65, d - 1);
          else if (r() < 0.5) {     // a curled leaf, hanging
            g.save(); g.translate(x1, y1); g.rotate(a + Math.PI / 2 + (r() - 0.5) * 1.5);
            const l = 10 + r() * 12, w2 = 3 + r() * 4;
            g.fillStyle = dry(r); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w2, l * 0.4, w2 * 0.3, l); g.quadraticCurveTo(-w2 * 0.6, l * 0.5, 0, 0); g.fill();
            g.restore();
          }
        };
        for (let i = 0; i < 7; i++) twig(n / 2 + (r() - 0.5) * 30, n, -Math.PI / 2 + (r() - 0.5) * 1.4, n * (0.18 + r() * 0.12), 3.5, 3);
      });
      const fern = sheet(35, (g, n, r) => {           // dead ferns: brown fronds hanging over, leaflets curled and many gone
        for (let i = 0; i < 8; i++) {
          const a0 = -Math.PI / 2 + (r() - 0.5) * 1.6, len = n * (0.45 + r() * 0.4), side = a0 < -Math.PI / 2 ? -1 : 1, droop = side * (1.6 + r() * 0.9);
          let x = n / 2, y = n, a = a0;
          const steps = 24, ds = len / steps, stem = dry(r, 0.8);
          for (let k = 0; k < steps; k++) {
            const nx = x + Math.cos(a) * ds, ny = y + Math.sin(a) * ds;
            g.strokeStyle = stem; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
            const ll = 11 * (1 - k / steps) + 2.5;
            for (const sd of [-1, 1]) {
              if (r() < 0.35) continue;     // (leaflets fallen off)
              const bb = a + sd * (0.7 + r() * 0.5);
              g.fillStyle = dry(r); g.beginPath(); g.ellipse(nx + Math.cos(bb) * ll * 0.45, ny + Math.sin(bb) * ll * 0.45 + 1.5, ll * 0.45, 1.8, bb + 0.4 * sd, 0, 6.3); g.fill();
            }
            x = nx; y = ny; a += droop / steps * (k / steps) * 2;     // (bending over more and more toward the tip)
          }
        }
      });
      const card = new T.PlaneGeometry(1, 1); card.translate(0, 0.5, 0);
      const cross3 = mergeTwo(mergeTwo(card, card.clone().rotateY(Math.PI / 3)), card.clone().rotateY(-Math.PI / 3));     // (three cards: full from any side)
      const plant = (tex, NT, hLo, hHi, wK, clear) => {
        const m = shaded(new T.MeshLambertMaterial({ map: tex, alphaTest: 0.45, side: T.DoubleSide, emissive: ambC, emissiveMap: tex }));
        const im = new T.InstancedMesh(cross3, m, NT), M = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3();
        let k = 0;
        for (let i = 0; i < NT * 3 && k < NT; i++) {
          const p = place(R, 0.8, clear); if (!p) continue;
          const h = hLo + R() * (hHi - hLo);
          q.setFromAxisAngle(new T.Vector3(0, 1, 0), R() * Math.PI); s.set(h * wK * (0.85 + R() * 0.4), h, h * wK * (0.85 + R() * 0.4));
          im.setMatrixAt(k++, M.compose(new T.Vector3(p[0], FY + groundH(p[0], p[1]) - 0.03, p[1]), q, s));
        }
        im.count = k; im.receiveShadow = true; group.add(im);
        return im;
      };
      const nVeg = opts.veg === true ? 1 : opts.veg;
      plant(grass, Math.round(14000 * nVeg), 0.3, 0.85, 1.2, 1.6);
      plant(leafy, Math.round(2600 * nVeg), 0.35, 0.8, 1.3, 1.8);
      plant(fern, Math.round(1300 * nVeg), 0.6, 1.4, 1.5, 2.2);
    }

    // tufts of grass: crossed cards (A10: 16,000 of them, was 3,200, each wider and twice as full)  (B2: none in the mine)
    if (!MINE && !OPEN) {
      const tuft = cvTex(256, (g, n) => {
        const r = rng(5);
        for (let i = 0; i < 160; i++) {
          const x0 = n / 2 + (r() - 0.5) * n * 0.6, lean = (r() - 0.5) * n * 0.8, ht = n * (0.4 + r() * 0.6), c = r();
          g.strokeStyle = c < 0.55 ? `rgb(${200 + r() * 30},${168 + r() * 30},${100 + r() * 30})` : c < 0.85 ? `rgb(${150 + r() * 30},${120 + r() * 20},${70})` : `rgb(${120},${110},${60})`;
          g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(x0, n); g.quadraticCurveTo(x0 + lean * 0.3, n - ht * 0.6, x0 + lean, n - ht); g.stroke();
        }
      });
      const card = new T.PlaneGeometry(1, 1); card.translate(0, 0.5, 0);
      const card2 = card.clone().rotateY(Math.PI / 2);
      const geo = mergeTwo(card, card2);
      const m = shaded(new T.MeshLambertMaterial({ map: tuft, alphaTest: 0.45, side: T.DoubleSide, emissive: ambC, emissiveMap: tuft }));
      const NT = 16000, im = new T.InstancedMesh(geo, m, NT), M = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3();
      let k = 0;
      for (let i = 0; i < NT * 3 && k < NT; i++) {
        const p = place(R, 0.5, 1.5); if (!p) continue;
        const h = 0.35 + R() * 0.7;
        q.setFromAxisAngle(new T.Vector3(0, 1, 0), R() * Math.PI); s.set(h * (1.1 + R() * 0.6), h, h * (1.1 + R() * 0.6));
        im.setMatrixAt(k++, M.compose(new T.Vector3(p[0], FY, p[1]), q, s));
      }
      im.count = k; im.receiveShadow = true; group.add(im);
    }

    // termite mounds (A10: the acacias are gone)  (B2: in the mine, boulders fallen from the roof instead)
    if (MINE) {
      // (B3: broken boulders with fracture faces, ledges and creases: the ride's rockGeo, much finer than B2's)
      const geo = window.CT61Ride && window.CT61Ride.rockGeo ? window.CT61Ride.rockGeo(91, 2) : new T.IcosahedronGeometry(1, 2), hr = rng(91);
      // (CT65.A4: no big rocks any more: only stones, 0.12 to 0.4 m, sitting on the uneven floor)
      // (CT65.A5: rock detail 2, about 2,400 triangles a stone, was 12,500: still smooth at this size, and far cheaper in the three shadow maps)
      const NB = 90, im = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: 0x4e443a, roughness: 0.95 }), NB), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
      let k = 0;
      for (let i = 0; i < NB * 4 && k < NB; i++) {
        const r = 0.12 + Math.pow(hr(), 2.5) * 0.28, p = place(R, 2, 1.6 + r); if (!p) continue;
        im.setMatrixAt(k++, M.compose(new T.Vector3(p[0], FY + groundH(p[0], p[1]) + r * 0.2, p[1]), q.setFromEuler(e.set(hr() * 6, hr() * 6, hr() * 6)), new T.Vector3(r * (0.8 + hr() * 0.5), r, r * (0.8 + hr() * 0.5))));
      }
      im.count = k; im.castShadow = im.receiveShadow = true; group.add(im);
    }
    else if (!OPEN) {
      const mound = new T.MeshStandardMaterial({ color: 0xa0603a, roughness: 1, flatShading: true, emissive: 0x2a180e });
      const termite = (x, z, h) => {
        const pts = []; const r = rng(Math.floor(x * 100 + z * 7));
        for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new T.Vector2(Math.max(0.05, (0.9 - 0.75 * Math.pow(t, 0.7)) * (0.9 + r() * 0.2)), t * h)); }
        const m = new T.Mesh(new T.LatheGeometry(pts, 9), mound); m.position.set(x, FY, z); m.castShadow = true; m.receiveShadow = true; group.add(m);
      };
      for (let i = 0; i < 4; i++) { const p = place(R, 3, 3); if (p) termite(p[0], p[1], 1.6 + R() * 1.8); }
    }

    // ---------------- the locusts
    const size = opts.size || 2.2, bodyLen = 0.07;
    const BLUR = Math.max(1, Math.round(opts.blur != null ? opts.blur : 3)), SHUTTER = 1 / 30;
    const common = (boxW, lean = false) => Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), {
      uTime: { value: 0 }, uSize: { value: size * bodyLen }, uCam: { value: new T.Vector3() }, uBox: { value: new T.Vector3(boxW, BAND, boxW) },
      uMin: { value: new T.Vector3(X0, FY, Z0) }, uMax: { value: new T.Vector3(X1 - 0.3, CY - 2, Z1) }, uLean: { value: lean ? LEAN.clone() : new T.Vector2() },
      uSun: { value: SUNV }, uSunCol: { value: OPEN ? opts.sunColor : LIGHTC.clone().multiplyScalar(MINE ? 1.6 : 1.1) }, uAmb: { value: OPEN ? opts.amb : MINE ? new T.Color(0.022, 0.019, 0.016) : new T.Color(0.2, 0.18, 0.15) }, uPx: { value: 800 },
      uIsLean: { value: lean },     // (CT65.B1: not in the shaders: which sets lean with the sun)
      uShaft: { value: MINE && sh ? new T.Vector4(sh.x, sh.z, sh.r, 1) : new T.Vector4() },
      uShutter: { value: SHUTTER }, uLayers: { value: 1 }, uLayerA: { value: 1 }, uFade: { value: new T.Vector4(-2, -1, 1e4, 2e4) },
      uGain: { value: 1 }, uWingA: { value: 1 }, uDensAdd: { value: 0 }, uLeanRef: { value: 0 }, uOnN: { value: 1e9 }, uOnW: { value: 1 },     // (CT65.A5: the Locust look panel: how bright they are, how much the wings show)
    });

    // one locust: x forward, y up, z to the side; 1 = a body length.  part: 0 thorax and abdomen, 1 head, 2 eye, 3 antenna, 4 leg,
    // 5 hind femur, 6 hind tibia, 7 pronotum; wings (their own mesh): 0 forewing, 1 hindwing (10, 11 in the shadow casters)
    const parts = () => ({ pos: [], nor: [], part: [], uv: [], idx: [] });
    const tube = (g, pts, rad, sides, part) => {                  // a tube through pts (radius rad[i] at each)
      const b = g.pos.length / 3, n = pts.length;
      for (let i = 0; i < n; i++) {
        const p = pts[i], a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
        const t = new T.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
        const u = new T.Vector3().crossVectors(t, new T.Vector3(0, 1, 0)); if (u.lengthSq() < 1e-6) u.set(0, 0, 1); u.normalize();
        const v = new T.Vector3().crossVectors(u, t);
        for (let j = 0; j < sides; j++) {
          const an = j / sides * 2 * Math.PI, cs = Math.cos(an), sn = Math.sin(an);
          const nx = u.x * cs + v.x * sn, ny = u.y * cs + v.y * sn, nz = u.z * cs + v.z * sn;
          g.pos.push(p[0] + nx * rad[i], p[1] + ny * rad[i], p[2] + nz * rad[i]); g.nor.push(nx, ny, nz); g.part.push(part); g.uv.push(0, 0);
        }
      }
      for (let i = 0; i + 1 < n; i++) for (let j = 0; j < sides; j++) { const a = b + i * sides + j, bb = b + i * sides + (j + 1) % sides; g.idx.push(a, a + sides, bb, bb, a + sides, bb + sides); }
    };
    const blob = (g, c, r, nu, nv, part) => {                     // an ellipsoid (its long axis along x)
      const b = g.pos.length / 3;
      for (let i = 0; i <= nv; i++) {
        const th = i / nv * Math.PI;
        for (let j = 0; j < nu; j++) {
          const ph = j / nu * 2 * Math.PI, ex = Math.cos(th), ey = Math.sin(th) * Math.cos(ph), ez = Math.sin(th) * Math.sin(ph);
          g.pos.push(c[0] + r[0] * ex, c[1] + r[1] * ey, c[2] + r[2] * ez);
          const nn = new T.Vector3(ex / r[0], ey / r[1], ez / r[2]).normalize(); g.nor.push(nn.x, nn.y, nn.z); g.part.push(part); g.uv.push(0, 0);
        }
      }
      for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = b + i * nu + j, bb = b + i * nu + (j + 1) % nu; g.idx.push(a, a + nu, bb, bb, a + nu, bb + nu); }
    };
    const both = (f) => { for (const s of [1, -1]) f(s); };
    const pts = (s, list) => list.map(([x, y, z]) => [x, y, z * s]);
    const body = (detail) => {
      const g = parts();
      if (detail === 'shadow') { tube(g, [[-0.6, 0, 0], [-0.25, 0, 0], [0.1, 0, 0], [0.42, 0, 0]], [0.01, 0.06, 0.08, 0.05], 4, 0); return g; }
      if (detail) {
        const xs = [0.14, 0.06, -0.02, -0.1, -0.18, -0.26, -0.33, -0.4, -0.46, -0.52, -0.57, -0.6];
        const rs = [0.07, 0.078, 0.08, 0.076, 0.071, 0.066, 0.06, 0.053, 0.044, 0.033, 0.02, 0.004];
        tube(g, xs.map((x) => [x, 0.005 * x, 0]), rs, 9, 0);                                   // thorax and abdomen
        blob(g, [0.2, 0.03, 0], [0.12, 0.09, 0.083], 8, 5, 7);                               // the pronotum
        blob(g, [0.35, 0.01, 0], [0.075, 0.095, 0.07], 8, 5, 1);                              // the head
        blob(g, [0.37, -0.08, 0], [0.04, 0.03, 0.035], 5, 3, 1);                              // mouthparts
        both((s) => {
          blob(g, [0.37, 0.045, 0.058 * s], [0.035, 0.05, 0.026], 6, 4, 2);                   // compound eyes
          tube(g, pts(s, [[0.40, 0.07, 0.025], [0.5, 0.13, 0.07], [0.62, 0.17, 0.12]]), [0.009, 0.007, 0.004], 3, 3);   // antennae
          tube(g, pts(s, [[0.24, -0.05, 0.05], [0.27, -0.12, 0.1], [0.33, -0.15, 0.1], [0.37, -0.17, 0.1]]), [0.016, 0.013, 0.011, 0.008], 4, 4);   // front legs
          tube(g, pts(s, [[0.1, -0.06, 0.06], [0.08, -0.13, 0.13], [0.02, -0.17, 0.14], [-0.02, -0.18, 0.14]]), [0.016, 0.013, 0.011, 0.008], 4, 4);  // middle legs
          tube(g, pts(s, [[0.02, -0.03, 0.07], [-0.1, 0.02, 0.1], [-0.25, 0.06, 0.115], [-0.36, 0.07, 0.11]]), [0.03, 0.045, 0.035, 0.018], 6, 5);  // hind femur
          tube(g, pts(s, [[-0.36, 0.07, 0.11], [-0.2, 0.0, 0.12], [-0.04, -0.06, 0.12], [0.04, -0.09, 0.115]]), [0.014, 0.012, 0.011, 0.007], 4, 6);  // hind tibia
        });
      } else {
        const prof = [[-0.6, 0.004], [-0.5, 0.035], [-0.25, 0.06], [0.0, 0.075], [0.2, 0.085], [0.3, 0.08]];
        tube(g, prof.map(([x]) => [x, 0, 0]), prof.map(([, r]) => r), 5, 0);
        blob(g, [0.36, 0.01, 0], [0.08, 0.09, 0.07], 5, 3, 1);
        both((s) => tube(g, pts(s, [[0.02, -0.03, 0.07], [-0.2, 0.05, 0.11], [-0.38, 0.07, 0.11], [0.02, -0.08, 0.12]]), [0.03, 0.04, 0.02, 0.008], 3, 5));
      }
      return g;
    };
    const wings = (g, fore, hind) => {                           // four flat quads at the hinge height (y 0.07), spread
      const quad = (c, p) => { const b = g.pos.length / 3; const uv = [[0, 0], [0, 1], [1, 1], [1, 0]];
        c.forEach((v, i) => { g.pos.push(...v); g.nor.push(0, 1, 0); g.part.push(p); g.uv.push(...uv[i]); }); g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
      both((s) => {
        quad(pts(s, [[0.15, 0.07, 0.035], [0.03, 0.07, 0.035], [-0.1, 0.07, 0.92], [0.03, 0.07, 0.95]]), fore);    // forewing: long, narrow
        quad(pts(s, [[0.06, 0.07, 0.035], [-0.33, 0.07, 0.035], [-0.42, 0.07, 0.66], [0.0, 0.07, 0.84]]), hind);   // hindwing: a broad fan
      });
      return g;
    };
    const toGeo = (g) => {
      const geo = new T.InstancedBufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(g.nor, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(g.uv, 2)); geo.setAttribute('part', new T.Float32BufferAttribute(g.part, 1)); geo.setIndex(g.idx);
      return geo;
    };
    const withSeeds = (geo, sd, n, per) => { geo.setAttribute('seed', new T.InstancedBufferAttribute(sd, 4, false, per)); geo.instanceCount = n * per; return geo; };
    const seeds = (n, r) => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };

    // CT65.B3: locusts on the ground: resting on the floor, still, wings folded along the back (the flyers' simple body with all six legs);
    // most near the track (where you see them), not on the rails; a few dead ones on their sides.  One instanced mesh, coloured by part.
    if (MINE && opts.ground) {
      const g = parts(), prof = [[-0.6, 0.004], [-0.5, 0.035], [-0.25, 0.06], [0.0, 0.075], [0.2, 0.085], [0.3, 0.08]];
      tube(g, prof.map(([x]) => [x, 0, 0]), prof.map(([, r]) => r), 8, 0);
      blob(g, [0.2, 0.03, 0], [0.12, 0.09, 0.083], 8, 5, 7);
      blob(g, [0.36, 0.01, 0], [0.08, 0.09, 0.07], 8, 5, 1);
      both((s) => {
        blob(g, [0.37, 0.045, 0.058 * s], [0.035, 0.05, 0.026], 6, 4, 2);
        tube(g, pts(s, [[0.40, 0.07, 0.025], [0.5, 0.12, 0.08], [0.6, 0.13, 0.14]]), [0.009, 0.007, 0.004], 3, 3);
        tube(g, pts(s, [[0.24, -0.05, 0.05], [0.27, -0.12, 0.1], [0.33, -0.16, 0.12]]), [0.016, 0.012, 0.008], 4, 4);
        tube(g, pts(s, [[0.1, -0.06, 0.06], [0.08, -0.13, 0.13], [0.0, -0.17, 0.15]]), [0.016, 0.012, 0.008], 4, 4);
        tube(g, pts(s, [[0.02, -0.03, 0.07], [-0.1, 0.03, 0.1], [-0.25, 0.07, 0.115], [-0.36, 0.08, 0.11]]), [0.03, 0.045, 0.035, 0.018], 6, 5);
        tube(g, pts(s, [[-0.36, 0.08, 0.11], [-0.2, -0.02, 0.12], [-0.06, -0.12, 0.125], [0.0, -0.17, 0.125]]), [0.014, 0.012, 0.011, 0.007], 4, 6);
        // the wings folded along the back, a little tented (forewing over hindwing)
        const b = g.pos.length / 3, W = [[0.12, 0.085, 0.012], [-0.78, 0.07, 0.01], [-0.8, 0.05, 0.07], [0.1, 0.07, 0.07]];
        W.forEach((v) => { g.pos.push(v[0], v[1], v[2] * s); g.nor.push(0, 0.9, 0.44 * s); g.part.push(8); g.uv.push(0, 0); });
        g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      });
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(g.nor, 3)); geo.setIndex(g.idx);
      const PC = { 0: [0.2, 0.12, 0.05], 1: [0.17, 0.11, 0.05], 2: [0.05, 0.04, 0.03], 3: [0.12, 0.08, 0.04], 4: [0.16, 0.1, 0.05], 5: [0.22, 0.14, 0.06], 6: [0.12, 0.07, 0.035], 7: [0.18, 0.12, 0.05], 8: [0.3, 0.24, 0.14] };
      const col = new Float32Array(g.part.length * 3); g.part.forEach((p, i) => col.set(PC[p] || PC[0], i * 3));
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
      geo.computeBoundingSphere();
      const N = Math.floor(opts.ground), S0 = size * bodyLen, hr = rng(4242);
      const gm = shaded(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.3 }));
      const im = new T.InstancedMesh(geo, gm, N), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), tint = new T.Color();
      let k = 0;
      for (let i = 0; i < N * 4 && k < N; i++) {
        let x, z;
        if (hr() < 0.7 && track.length) { const p = track[Math.floor(hr() * track.length)]; x = p.x + (hr() * 2 - 1) * 7; z = p.z + (hr() * 2 - 1) * 7; }
        else { x = X0 + 1 + hr() * (W - 2); z = Z0 + 1 + hr() * (D - 2); }
        if (x < X0 + 0.5 || x > X1 - 1 || z < Z0 + 0.5 || z > Z1 - 0.5 || trackDist(x, z) < 0.75) continue;     // (in the room, off the rails and sleepers)
        const sz = S0 * (0.8 + hr() * 0.4), dead = hr() < 0.12;
        e.set(dead ? (hr() < 0.5 ? 1 : -1) * (1.3 + hr() * 0.4) : (hr() - 0.5) * 0.15, hr() * Math.PI * 2, (hr() - 0.5) * 0.15, 'YXZ');
        sc.setScalar(sz);
        im.setMatrixAt(k, M.compose(new T.Vector3(x, FY + groundH(x, z) + (dead ? 0.09 : 0.165) * sz, z), q.setFromEuler(e), sc));
        im.setColorAt(k, tint.setScalar(0.75 + hr() * 0.5)); k++;
      }
      im.count = k; im.receiveShadow = true; im.frustumCulled = false; group.add(im);
    }

    const fades = `float d = length(P - cameraPosition);
          vA = uLayerA * smoothstep(uFade.x, uFade.y, d) * (1.0 - smoothstep(uFade.z, uFade.w, d)) * step(0.02, sc);
          if (vA < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          { vec4 cp = projectionMatrix * viewMatrix * vec4(P, 1.0);     // (CT65.A5: off the screen: nothing more to do; about half are behind you)
            float mg = 6.0 * uSize * projectionMatrix[1][1];
            if (cp.w < -mg || any(greaterThan(abs(cp.xy), vec2(cp.w + mg)))) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } }`;
    const tint = `float gr = 0.12 + 0.45 * pow(fract(r * 9.1), 2.0);                 // brown, a hint of green in some
          vTint = mix(vec3(0.19, 0.11, 0.045), vec3(0.13, 0.14, 0.05), gr) * (0.8 + 0.4 * fract(r * 2.9));
          vDark = 0.45 + 0.55 * fract(r * 4.7);`;
    const bodyMat = () => new T.ShaderMaterial({
      uniforms: null, fog: true, side: T.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `${FLIGHT_GLSL}
        uniform vec4 uFade; attribute float part;
        varying vec3 vL, vLit, vTint; varying float vPart, vA, vDark;
        #include <fog_pars_vertex>
        void main() {
          float tt = layerTime();
          vec3 vel; float sc, r; vec3 P = fly(tt, vel, sc, r);
          ${fades}
          vec3 F, Up, Rt; frame(vel, F, Up, Rt);
          vec3 Wp = P + (F * position.x + Up * position.y + Rt * position.z) * sc * uSize;
          vec3 N = normalize(F * normal.x + Up * normal.y + Rt * normal.z), V = normalize(cameraPosition - Wp);
          float lam = max(dot(N, uSun), 0.0);
          float rim = pow(1.0 - abs(dot(N, V)), 3.0) * pow(max(dot(-V, uSun), 0.0), 2.0);   // a bright rim when the sun is behind it
          vLit = (uAmb + uSunCol * shaftK(P) * (0.85 * lam + 0.8 * rim)) * uGain;
          vL = position; vPart = part;
          ${tint}
          vec4 mvPosition = viewMatrix * vec4(Wp, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `varying vec3 vL, vLit, vTint; varying float vPart, vA, vDark;
        #include <fog_pars_fragment>
        const vec3 BLACK = vec3(0.022, 0.018, 0.012);
        void main() {
          vec3 c = vTint; float x = vL.x;
          if (vPart < 0.5) {                                    // thorax and abdomen: black-edged segments, a darker back, a paler belly
            c = mix(c, BLACK, smoothstep(0.5, 0.8, fract(x * 16.0 + 0.3)) * step(x, 0.06) * 0.85 * vDark);
            c = mix(c, BLACK, step(0.72, fract(sin(dot(floor(vL * 45.0), vec3(12.9, 78.2, 37.7))) * 43758.5)) * 0.6 * vDark);   // black mottling
            c *= mix(1.2, 0.65, smoothstep(-0.03, 0.05, vL.y));
          } else if (vPart < 1.5) {                             // head: the face streaked
            c = mix(c * 1.1, BLACK, smoothstep(0.8, 0.95, fract(vL.z * 25.0 + 0.5)) * 0.35 * vDark);
          } else if (vPart < 2.5) c = vec3(0.07, 0.05, 0.03);   // compound eyes
          else if (vPart < 3.5) c *= 0.45;                      // antennae
          else if (vPart < 4.5) c *= 1.15;                      // legs
          else if (vPart < 5.5) {                               // hind femur: the black herringbone
            float ch = fract(vL.x * 24.0 + abs(vL.y - 0.3 * vL.x) * 20.0);
            c = mix(c * 1.25, BLACK, smoothstep(0.7, 0.9, ch) * 0.75 * vDark);
          } else if (vPart < 6.5) c = mix(c, vec3(0.3, 0.15, 0.05), 0.5);   // hind tibia
          else {                                                // pronotum: black sides, a pale keel
            c = mix(c, BLACK, smoothstep(0.045, 0.075, abs(vL.z)) * 0.55 * vDark);
            c *= 1.0 + 0.35 * (1.0 - smoothstep(0.0, 0.012, abs(vL.z)));
          }
          gl_FragColor = vec4(c * vLit, vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const wingMat = () => new T.ShaderMaterial({
      uniforms: null, fog: true, side: T.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `${FLIGHT_GLSL}
        uniform vec4 uFade; attribute float part;
        varying vec2 vUv; varying vec3 vLit, vGlow, vTint; varying float vPart, vA, vDark, vR;
        #include <fog_pars_vertex>
        void main() {
          float tt = layerTime();
          vec3 vel; float sc, r; vec3 P = fly(tt, vel, sc, r);
          ${fades}
          vec3 F, Up, Rt; frame(vel, F, Up, Rt);
          vec3 lp = position;                                   // a wing beats about its hinge along the body
          float sg = sign(lp.z), dz = abs(lp.z) - 0.035;
          float ph = tt * ${BEAT.toFixed(1)} * 6.2832 + r * 60.0;
          float th = part < 0.5 ? 0.7 * sin(ph - 0.7) + 0.12 : 1.0 * sin(ph) + 0.15;
          lp.y = 0.07 + dz * sin(th); lp.z = sg * (0.035 + dz * cos(th));
          vec3 ln = vec3(0.0, cos(th), -sg * sin(th));
          vec3 Wp = P + (F * lp.x + Up * lp.y + Rt * lp.z) * sc * uSize;
          vec3 N = normalize(F * ln.x + Up * ln.y + Rt * ln.z), V = normalize(cameraPosition - Wp);
          float shk = shaftK(P);
          vLit = (uAmb + uSunCol * shk * 0.6 * abs(dot(N, uSun))) * uGain;
          vGlow = uSunCol * shk * 1.6 * pow(max(dot(-V, uSun), 0.0), 3.0) * uGain;   // the sun through the wing
          vUv = uv; vPart = part; vR = r;
          ${tint}
          vec4 mvPosition = viewMatrix * vec4(Wp, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uWingA; varying vec2 vUv; varying vec3 vLit, vGlow, vTint; varying float vPart, vA, vDark, vR;
        #include <fog_pars_fragment>
        ${NOISE_GLSL}
        ${WING_GLSL}
        void main() {
          float u = vUv.x, v = vUv.y, a; vec3 c;
          if (vPart < 0.5) {                                    // forewing: leathery, translucent brown, long veins, dark spots
            if (foreOut(vUv)) discard;
            float lv = 1.0 - smoothstep(0.04, 0.1, abs(fract(v * 5.0 + u * 0.8) - 0.5));
            float cv = 1.0 - smoothstep(0.03, 0.07, abs(fract(u * 22.0 + v * 2.0) - 0.5));
            float sp = smoothstep(0.58, 0.72, vnoise(vec2(u * 16.0, v * 4.0) + vR * 91.0)) * vDark;
            c = mix(vec3(0.36, 0.28, 0.14), vTint * 1.3, 0.4);
            c = mix(c, vec3(0.06, 0.045, 0.03), max(sp * 0.85, max(lv * 0.45, cv * 0.2)));
            a = 0.4 + 0.25 * lv + 0.1 * cv + 0.4 * sp;
          } else {                                              // hindwing: a clear fan, dark radial veins, a smoky edge
            if (hindOut(vUv)) discard;
            float rv = 1.0 - smoothstep(0.025, 0.07, abs(fract(atan(v, u + 0.05) * 7.0) - 0.5));
            float edge = smoothstep(0.85, 1.12, u * u + v * v * 0.9);
            c = mix(vec3(0.44, 0.43, 0.34), vec3(0.08, 0.07, 0.05), max(rv * 0.7, edge * 0.5));
            a = 0.13 + 0.3 * rv + 0.25 * edge;
          }
          gl_FragColor = vec4(c * vLit + c * vGlow, min(1.0, a * uWingA) * vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    /** a set of locusts: its own seeds in a box boxW across; drawn `layers` times over the shutter, the wings `wl` times */
    const sets = [];
    const flock = (n, boxW, seedR, detail, layers, wl, fade, order, ymax = 1) => {
      if (n <= 0) return null;
      const sd = seeds(n, rng(seedR));
      for (let i = 1; i < sd.length; i += 4) sd[i] *= ymax;
      const U = common(boxW); U.uFade.value.copy(fade);
      const bm = bodyMat(), wm = wingMat();
      const bU = Object.assign({}, U, { uLayers: { value: layers }, uLayerA: { value: 1 - Math.pow(0.06, 1 / layers) } });
      const wU = Object.assign({}, U, { uLayers: { value: wl }, uLayerA: { value: Math.min(1, 3 / wl) } });
      bm.uniforms = bU; wm.uniforms = wU;
      const b = new T.Mesh(withSeeds(toGeo(body(detail)), sd, n, layers), bm), w = new T.Mesh(withSeeds(toGeo(wings(parts(), 0, 1)), sd, n, wl), wm);
      for (const m of [b, w]) { m.frustumCulled = false; group.add(m); }
      b.renderOrder = order; w.renderOrder = order + 1;
      sets.push(U);
      const st = { n, nOn: n, seeds: sd, U, boxW, b, w, layers, wl };     // (CT65.A4: b, w, layers, wl: how many are drawn can change, setSwarm)
      // CT65.A5: the motion blur can change live: the body and the wings drawn again with a new number of copies over the shutter
      st.relayer = (layers2, wl2) => {
        if (layers2 !== st.layers) { st.b.geometry.dispose(); st.b.geometry = withSeeds(toGeo(body(detail)), sd, n, layers2); bU.uLayers.value = layers2; bU.uLayerA.value = 1 - Math.pow(0.06, 1 / layers2); st.layers = layers2; }
        if (wl2 !== st.wl) { st.w.geometry.dispose(); st.w.geometry = withSeeds(toGeo(wings(parts(), 0, 1)), sd, n, wl2); wU.uLayers.value = wl2; wU.uLayerA.value = Math.min(1, 3 / wl2); st.wl = wl2; }
        st.b.geometry.instanceCount = st.nOn * st.layers; st.w.geometry.instanceCount = st.nOn * st.wl;
      };
      return st;
    };
    const NEAR = Math.max(0, Math.floor(opts.count != null ? opts.count : 24000)), FAR = Math.max(0, Math.floor(opts.cloud != null ? opts.cloud : 1200000));
    const CLOSE_Y = 0.62;                                          // (the close ones fly no higher than about 6 m: 13 * 0.62^1.7)
    const NCLOSE = Math.round(NEAR * CLOSE_Y * (CLOSE_BOX * CLOSE_BOX) / (MED_BOX * MED_BOX));
    // the near ones fade in from 3 to 4 m; the close (detailed) ones fade out there (and very close to you, from 0.8 m to 0.3 m)
    // CT65.A5: the copies each locust is drawn over the shutter, for blur b (1 = none): fewer than A4 (b 3: the near ones 2 + 4 wings, the close
    // ones 3 + 6), which cost most of the frame and drew a close locust as a row of bodies; now b 1 by default: one body, two wings for the close ones
    const LAYERS = (b) => ({ medium: [Math.max(1, b - 1), Math.max(1, b)], close: [b, Math.max(2, b * 2)] });
    const L0 = LAYERS(BLUR);
    const medium = flock(NEAR, MED_BOX, 11, false, L0.medium[0], L0.medium[1], new T.Vector4(3.0, 4.0, 1e4, 2e4), 2);
    const close = flock(NCLOSE, CLOSE_BOX, 31, true, L0.close[0], L0.close[1], new T.Vector4(0.3, 0.8, 3.0, 4.0), 4, CLOSE_Y);

    // the shadow casters: the same locusts again (simple, wings spread), only drawn into the sun's shadow map, each wrapped round the
    // point whose shadow falls by you; the hindwings let half the light through
    const NCAST = Math.round(NEAR * (CAST_BOX * CAST_BOX) / (MED_BOX * MED_BOX));
    let casters = null; const casterList = [];
    if (NCAST > 0) {
      const U = common(CAST_BOX, true);
      const g = toGeo(wings(body('shadow'), 10, 11));
      const depth = new T.ShaderMaterial({
        uniforms: U, side: T.DoubleSide,
        vertexShader: `${FLIGHT_GLSL}
          attribute float part; varying vec2 vUv; varying float vPart;
          void main() {
            vec3 vel; float sc, r; vec3 P = fly(uTime, vel, sc, r);
            if (sc < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            vec3 F, Up, Rt; frame(vel, F, Up, Rt);
            vec3 lp = position;
            if (part > 9.5) { float sg = sign(lp.z), dz = abs(lp.z) - 0.035; lp.y = 0.07 + dz * 0.12; lp.z = sg * (0.035 + dz * 0.99); }
            vec3 Wp = P + (F * lp.x + Up * lp.y + Rt * lp.z) * sc * uSize;
            gl_Position = projectionMatrix * viewMatrix * vec4(Wp, 1.0);
            vUv = uv; vPart = part;
          }`,
        fragmentShader: `varying vec2 vUv; varying float vPart;
          ${WING_GLSL}
          void main() {
            if (vPart > 10.5) { if (hindOut(vUv) || fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) > 0.5) discard; }
            else if (vPart > 9.5) { if (foreOut(vUv)) discard; }
            gl_FragColor = vec4(1.0);
          }`,
      });
      const nothing = new T.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', colorWrite: false, depthWrite: false });
      casters = new T.Mesh(withSeeds(g, seeds(NCAST, rng(47)), NCAST, 1), nothing); casters.userData.U = U;
      casters.customDepthMaterial = depth; casters.castShadow = true; casters.frustumCulled = false; group.add(casters);
      sets.push(U); casterList.push(casters);
      // CT65.B1: out of doors, a second set whose shadows pass through the air at the height of your eyes round you (the first set's shadows
      // fall on the ground round you, and at eye height they are 20 m and more toward the sun): the smoke pass sees them as dark streaks
      if (OPEN && opts.eyeH) {
        const U2 = common(CAST_BOX, true); U2.uLeanRef.value = opts.eyeH;
        const depth2 = depth.clone(); depth2.uniforms = U2;
        const NAIR = NCAST * 2, air = new T.Mesh(withSeeds(g, seeds(NAIR, rng(53)), NAIR, 1), nothing); air.userData.n = NAIR; air.userData.U = U2;     // (twice as many: thicker shadows in the air)
        air.customDepthMaterial = depth2; air.castShadow = true; air.frustumCulled = false; group.add(air);
        sets.push(U2); casterList.push(air);
      }
    }

    const farU = common(80); farU.uBox.value.y = BAND + 2;
    const farGeo = new T.BufferGeometry();
    farGeo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(FAR * 3), 3));
    farGeo.setAttribute('seed', new T.Float32BufferAttribute(seeds(FAR, rng(23)), 4));
    const farMat = new T.ShaderMaterial({
      uniforms: farU, fog: true, transparent: true, depthWrite: false,
      vertexShader: `${FLIGHT_GLSL}
        uniform float uPx; varying vec3 vCol; varying float vA;
        #include <fog_pars_vertex>
        void main() {
          vec3 vel; float sc, r; vec3 P = fly(uTime, vel, sc, r);
          float d = length(P - cameraPosition);
          float px = uPx * uSize * 0.5 / d;                       // (A10: a speck as big as a thin locust's area, softer)
          vA = sc * smoothstep(9.0, 12.0, d) * min(px, 1.0) * 0.75;
          gl_PointSize = vA > 0.003 ? clamp(px, 1.0, 2.0) : 0.0;
          vec3 body = mix(vec3(0.19, 0.11, 0.045), vec3(0.13, 0.14, 0.05), 0.12 + 0.45 * pow(fract(r * 9.1), 2.0));
          vCol = body * (uAmb + uSunCol * shaftK(P) * 0.3) * uGain;
          vec4 mvPosition = viewMatrix * vec4(P, 1.0);
          gl_Position = vA > 0.003 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);    // (none: off the screen)
          #include <fog_vertex>
        }`,
      fragmentShader: `varying vec3 vCol; varying float vA;
        #include <fog_pars_fragment>
        void main() {
          gl_FragColor = vec4(vCol, vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const far = new T.Points(farGeo, farMat); far.frustumCulled = false; far.renderOrder = 0; group.add(far);
    sets.push(farU);

    // ---------------- A10: what the sound hears: the same flight on the CPU (listen)
    const flyJS = (set, i, t, cx, cz, out, every) => {
      const sd = set.seeds, r = sd[i * 4 + 3], bw = set.boxW;
      const spd = 2.2 + 1.8 * fract(r * 7.31);
      const hj = (fract(r * 13.7) - 0.5) * 0.8 + 0.25 * Math.sin(t * 0.23 + r * 40);
      const c = Math.cos(hj), s = Math.sin(hj), dx = W2.x * c - W2.y * s, dz = W2.x * s + W2.y * c, ph = r * 60;
      const y = FY + 0.35 + BAND * Math.pow(sd[i * 4 + 1], 1.7) + 0.3 * Math.sin(t * 1.9 + ph * 1.7);
      const px = sd[i * 4] * bw + dx * spd * t + 0.5 * Math.sin(t * 1.3 + ph), pz = sd[i * 4 + 2] * bw + dz * spd * t + 0.5 * Math.cos(t * 1.1 + ph * 2.3);
      let rx = (px - cx + 0.5 * bw) % bw; if (rx < 0) rx += bw; rx -= 0.5 * bw;
      let rz = (pz - cz + 0.5 * bw) % bw; if (rz < 0) rz += bw; rz -= 0.5 * bw;
      out.x = cx + rx; out.y = y; out.z = cz + rz; out.vx = dx * spd; out.vz = dz * spd; out.r = r;
      let sc = 1 - sstep(0.4, 0.5, Math.max(Math.abs(rx), Math.abs(rz)) / bw);
      sc *= sstep(0, 0.8, Math.min(out.x - X0, X1 - 0.3 - out.x, out.z - Z0, Z1 - out.z, y - FY, CY - 2 - y));
      if (!every) sc *= sstep(-0.04, 0.04, densJS(out.x, out.z, t) - fract(r * 5.13));
      if (set.onN != null) sc *= 1 - sstep(set.onN - set.onW, set.onN, i);     // (CT65.B2: as in the shader)
      return sc;
    };
    const QUIET = { level: 0, bal: 0, flies: [] };
    let heard = QUIET, heardT = -1, Eref = 0;
    const tmp = {}, rgt = new T.Vector3();
    /** how loud the swarm is round the camera (level 0..~1.2), which side it is thicker on (bal -1 left .. 1 right), and the close
     *  locusts going past (flies: [{ id, amp, pan, f, dop }], the nearest six within 2.5 m) */
    function listen(cam) {
      const t = clock;                                          // (CT65.A4: the swarm's own clock, as drawn)
      const k = blend(cam.position);
      if (k <= 0 || !medium) return QUIET;
      if (heardT >= 0 && Math.abs(t - heardT) < 1 / 45) return heard;
      const p = cam.position; rgt.setFromMatrixColumn(cam.matrixWorld, 0).normalize();
      const sum = (every, p) => {
        let E = 0, ER = 0;
        for (let i = 0; i < medium.nOn; i += 3) {                  // (every third is enough to hear the mass)
          const sc = flyJS(medium, i, t, p.x, p.z, tmp, every); if (sc <= 0) continue;
          const ex = tmp.x - p.x, ey = tmp.y - p.y, ez = tmp.z - p.z, d2 = ex * ex + ey * ey + ez * ez;
          const w = sc * Math.exp(-d2 / 32); E += w; ER += w * (0.5 + 0.5 * (ex * rgt.x + ey * rgt.y + ez * rgt.z) / Math.sqrt(d2 + 1e-6));
        }
        return [E, ER];
      };
      if (!Eref) Eref = Math.max(1e-3, sum(true, new T.Vector3((X0 + X1) / 2, p.y, (Z0 + Z1) / 2))[0] * 0.6);   // (all of them, mid-hall: 1 = an average patch)
      const [E, ER] = sum(false, p);
      const flies = [];
      if (close) for (let i = 0; i < close.nOn; i++) {
        const sc = flyJS(close, i, t, p.x, p.z, tmp, false); if (sc <= 0) continue;
        const ex = tmp.x - p.x, ey = tmp.y - p.y, ez = tmp.z - p.z, d = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (d > 2.5 || d < 0.05) continue;
        flies.push({ id: i, d, amp: sc * k / (1 + (d / 0.5) * (d / 0.5)), pan: (ex * rgt.x + ey * rgt.y + ez * rgt.z) / d,
          f: 17 + 4 * fract(tmp.r * 3.3), dop: 1 - 0.04 * (tmp.vx * ex + tmp.vz * ez) / d });
      }
      flies.sort((a, b) => a.d - b.d); flies.length = Math.min(flies.length, 6);
      heard = { level: k * Math.min(1.3, E / Eref), bal: E > 1e-6 ? 2 * ER / E - 1 : 0, flies }; heardT = t;
      return heard;
    }

    // ---------------- per frame
    /** 0 outside, 1 inside the hall (fading in over the last few metres of the doorway corridors) */
    function blend(p) {
      if (p.z < Z0 || p.z > Z1 || p.x < X0 || p.y > CY + 1) return 0;
      return OPEN ? 1 : sstep(X1 + 3, X1 - 0.5, p.x);
    }
    const dz = (box.doors || []).map((d) => d.z), zLo = dz.length ? Math.min(...dz) - 4 : Z0, zHi = dz.length ? Math.max(...dz) + 4 : Z1;
    // CT65.A4: the locust controls, live: how many fly (a share of those built), how much of the far cloud shows, their size, how fast
    // they fly (the swarm keeps its own clock), and whether they cast shadows
    let flight = 1, clock = 0, lastT = null;
    // CT65.B2: how many fly = the share asked for (setSwarm) times 1 + the surge's extra (setMore), at most all of those built.  The count
    // is smooth: the last few percent of the instances fade in or out (uOnN, uOnW), and only as many as can show are drawn.
    let fBase = 1, fMore = 0;
    function applyOn() {
      const f = Math.min(1, fBase * (1 + fMore));
      const one = (n, U) => { const W = Math.max(1, 0.06 * n * Math.max(fBase, 0.05)), on = n * f + (f > 0 ? W : 0); U.uOnN.value = on; U.uOnW.value = W; return { on, W, k: Math.min(n, Math.ceil(on)) }; };
      for (const st of [medium, close]) if (st) { const o = one(st.n, st.U); st.onN = o.on; st.onW = o.W; st.nOn = o.k; st.b.geometry.instanceCount = o.k * st.layers; st.w.geometry.instanceCount = o.k * st.wl; }
      for (const c of casterList) if (c.userData.U) c.geometry.instanceCount = one(c.userData.n || NCAST, c.userData.U).k;
    }
    function setSwarm(f) { fBase = Math.min(1, Math.max(0, f)); applyOn(); }
    function setMore(e) { e = Math.max(0, e); if (Math.abs(e - fMore) < 1e-4) return; fMore = e; applyOn(); }
    const setCloud = (f) => far.geometry.setDrawRange(0, Math.round(FAR * Math.min(1, Math.max(0, f))));
    const setSize = (x) => { for (const u of sets) u.uSize.value = x * bodyLen; };
    const setFlight = (x) => { flight = Math.max(0, x); };
    const setShadows = (on) => { for (const c of casterList) c.visible = !!on; };
    // CT65.A5: the Locust look panel
    const setBlur = (b) => { b = Math.max(1, Math.min(6, Math.round(b))); const L = LAYERS(b); if (medium) medium.relayer(...L.medium); if (close) close.relayer(...L.close); };
    const setGain = (x) => { for (const u of sets) u.uGain.value = Math.max(0, x); };
    const setWings = (x) => { for (const u of sets) u.uWingA.value = Math.max(0, x); };
    const setDens = (x) => { densAdd = x; for (const u of sets) u.uDensAdd.value = x; };     // (CT65.B1)
    const setClose = (on) => { if (close) close.b.visible = close.w.visible = !!on; };
    function update(t, cam) {
      if (lastT === null || t < lastT) lastT = t;               // (Restart sets the time back: the swarm's clock just goes on)
      clock += (t - lastT) * flight; lastT = t; t = clock;
      const k = blend(cam.position);
      group.visible = OPEN || k > 0 || (cam.position.x < X1 + 8 && cam.position.z > zLo && cam.position.z < zHi);   // (A10: not from the bee room)
      if (OPEN) { const sy = Math.max(0.05, SUNV.y); for (const u of sets) if (u.uIsLean.value) u.uLean.value.set(SUNV.x / sy, SUNV.z / sy); }   // (CT65.B1: the shadows lean with the setting sun)
      if (!group.visible) return;
      skyMat.uniforms.uTime.value = t;     // (unused in the mine)
      shadeU.uSwT.value = t; shadeU.uSwCam.value.copy(cam.position);
      const px = opts.pixelScale ? opts.pixelScale() : 800;
      for (const u of sets) { u.uTime.value = t; u.uCam.value.copy(cam.position); u.uPx.value = px; }
    }
    return { group, update, blend, nearness: blend, listen, setSwarm, setMore, setCloud, setSize, setFlight, setShadows, setBlur, setGain, setWings, setClose, setDens, haze: MINE ? DARK : HAZE, sunDir: SUN, sunColor: LIGHTC, count: NEAR, close: NCLOSE, cloud: FAR };
  }

  /** two non-indexed-compatible geometries into one (both indexed, same attributes) */
  function mergeTwo(a, b) {
    const g = new T.BufferGeometry(), na = a.attributes.position.count;
    for (const k of ['position', 'normal', 'uv']) {
      const A = a.attributes[k].array, B = b.attributes[k].array, C = new Float32Array(A.length + B.length);
      C.set(A); C.set(B, A.length); g.setAttribute(k, new T.BufferAttribute(C, a.attributes[k].itemSize));
    }
    const ia = Array.from(a.index.array), ib = Array.from(b.index.array, (i) => i + na);
    g.setIndex(ia.concat(ib));
    return g;
  }

  window.CT61Plains = { make };
})();
