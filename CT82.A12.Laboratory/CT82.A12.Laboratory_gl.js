/* CT82.A10.Laboratory — the picture: the warehouse, its windows and light shafts, the coil and Jacob's ladder,
 * the wall panel, the lightning, and the film look (monochrome, flicker, bloom). A5: no smoke or fog, no grain, no plasma colour.
 * A6: the coil is off in the show; only the left quarter of the wall panel is left, with no labels or plates.
 * A7 (item 33, for frame rate): the wall panel is gone entirely, and half the windows (4 of 8) are bricked up.
 * three.js r186 (bundled in lib/). All textures are drawn in code; nothing is loaded from outside.
 * (c) 2026 Michael Wahrman. All rights reserved.
 */
'use strict';
(function (global) {
const L = global.CT82L, LAY = L.LAY;
const V3 = THREE.Vector3;

// ------------------------------------------------------------------ incandescent colour (the CT71 black-body table, Wyman-Sloan-Shirley CIE fit)
function cmf(l) {
  const g = (x, m, s1, s2) => { const t = (x - m) * (x < m ? s1 : s2); return Math.exp(-0.5 * t * t); };
  return [1.056 * g(l, 599.8, 0.0264, 0.0323) + 0.362 * g(l, 442.0, 0.0624, 0.0374) - 0.065 * g(l, 501.1, 0.0490, 0.0382),
          0.821 * g(l, 568.8, 0.0213, 0.0247) + 0.286 * g(l, 530.9, 0.0613, 0.0322),
          1.217 * g(l, 437.0, 0.0845, 0.0278) + 0.681 * g(l, 459.0, 0.0385, 0.0725)];
}
function planckXYZ(T) {
  let X = 0, Y = 0, Z = 0;
  for (let l = 380; l <= 780; l += 5) { const m = l * 1e-9, B = 1 / (Math.pow(m, 5) * (Math.exp(0.0143877735 / (m * T)) - 1)); const [x, y, z] = cmf(l); X += B * x; Y += B * y; Z += B * z; }
  return [X, Y, Z];
}
const toRGB = ([X, Y, Z]) => [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.2040 * Y + 1.0570 * Z];
const LUT = (function () {
  const N = 256, out = new Float32Array(N * 3), Y0 = planckXYZ(2700)[1], wb = toRGB(planckXYZ(3400)), wy = planckXYZ(3400)[1], bal = wb.map(c => c / wy);
  for (let i = 0; i < N; i++) { const h = i / (N - 1) * 1.3, rgb = toRGB(planckXYZ(300 + 2400 * h)); for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.max(0, rgb[c] / bal[c] / Y0); }
  return out;
})();
function filament(h, out) { const i = Math.max(0, Math.min(255, Math.round(h / 1.3 * 255))) * 3; out.setRGB(LUT[i], LUT[i + 1], LUT[i + 2], THREE.LinearSRGBColorSpace); return out; }

const TONES = { silver: [0.97, 0.99, 1.03], sepia: [1.08, 0.96, 0.80], neutral: [1, 1, 1], cyan: [0.86, 1.0, 1.08] };

// ------------------------------------------------------------------ procedural textures (canvas)
function canvasTex(w, h, draw, rep, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (rep) t.repeat.set(rep[0], rep[1]);
  return t;
}
const R = (a, b) => a + Math.random() * (b - a);
function grime(g, w, h, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${R(0, a)})`; const r = R(2, 40); g.beginPath(); g.ellipse(R(0, w), R(0, h), r, r * R(0.3, 1.5), R(0, 3), 0, 7); g.fill(); } }
const texBrick = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#3a3a38'; g.fillRect(0, 0, w, h);
  const rows = 22, bh = h / rows, bw = w / 6;
  for (let r = 0; r < rows; r++) for (let c = -1; c < 7; c++) {
    const v = Math.round(R(70, 120)); g.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
    g.fillRect(c * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 4, bh - 4);
  }
  grime(g, w, h, 300, 0.12);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${R(0.05, 0.2)})`; g.fillRect(R(0, w), 0, R(2, 14), h); }   // water streaks
});
const texFloor = () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#4a4844'; g.fillRect(0, 0, w, h);
  const n = 16, pw = w / n;
  for (let i = 0; i < n; i++) for (let y = 0; y < h;) { const l = R(150, 600), v = Math.round(R(55, 95)); g.fillStyle = `rgb(${v},${v - 3},${v - 7})`; g.fillRect(i * pw + 1, y + 1, pw - 2, l - 2); y += l; }
  grime(g, w, h, 500, 0.18);
});
const texSlate = () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#26282a'; g.fillRect(0, 0, w, h); grime(g, w, h, 400, 0.08); });
const texWind = () => canvasTex(128, 512, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const cols = 6, rows = 14, pw = w / cols, ph = h / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const broken = Math.random() < 0.06, v = broken ? 255 : Math.round(R(150, 235)); g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(c * pw + 2, r * ph + 2, pw - 4, ph - 4);
    if (!broken && Math.random() < 0.3) { g.fillStyle = `rgba(0,0,0,${R(0.2, 0.6)})`; g.fillRect(c * pw + 2, r * ph + 2, pw - 4, ph - 4); }
  }
}, null);
const texWinding = () => canvasTex(64, 1024, (g, w, h) => { for (let y = 0; y < h; y += 4) { const v = Math.round(R(120, 170)); g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(0, y, w, 3); g.fillStyle = '#222'; g.fillRect(0, y + 3, w, 1); } });
function texDial(name) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8e4d8'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
    g.strokeStyle = '#111'; g.fillStyle = '#111'; g.lineWidth = 2;
    for (let i = 0; i <= 50; i++) { const a = Math.PI * (1.25 - 1.5 * i / 50), r1 = 100, r2 = i % 5 ? 90 : 80; g.beginPath(); g.moveTo(128 + Math.cos(a) * r1, 128 - Math.sin(a) * r1); g.lineTo(128 + Math.cos(a) * r2, 128 - Math.sin(a) * r2); g.stroke(); }
    g.font = 'bold 15px Georgia, serif'; g.textAlign = 'center';
    for (let i = 0; i <= 10; i += 2) { const a = Math.PI * (1.25 - 1.5 * i / 10); g.fillText(String(i * 10), 128 + Math.cos(a) * 64, 133 - Math.sin(a) * 64); }
    if (name) { g.font = 'bold 17px Georgia, serif'; g.fillText(name, 128, 190); }
    g.beginPath(); g.arc(128, 128, 104, Math.PI * 0.25 - 0.5, Math.PI * -0.25 + 0.2, true); g.lineWidth = 6; g.strokeStyle = '#5a1010'; g.stroke(); // danger arc near full scale
  }, null);
}
function texLabel(text, wpx = 256, font = 'bold 40px Georgia, serif', bg = '#9a8c6a') {
  return canvasTex(wpx, 64, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#141210'; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); }, null);
}

// ------------------------------------------------------------------ shaders
const NOISE = `
float hash3(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash3(i+vec3(0,0,0)),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return 0.55*vnoise(p)+0.3*vnoise(p*2.03+3.1)+0.15*vnoise(p*4.1+7.7); }`;

const BOLT_VS = `
attribute vec3 aA; attribute vec3 aB; attribute vec3 aS; attribute float aW; attribute float aI; attribute vec3 aC;
uniform float uPx;
varying float vSide; varying float vI; varying vec3 vC;
void main(){
  vec4 va = modelViewMatrix*vec4(aA,1.0), vb = modelViewMatrix*vec4(aB,1.0);
  vec2 d = vb.xy/max(0.1,-vb.z) - va.xy/max(0.1,-va.z);
  vec2 dir = length(d) > 1e-6 ? normalize(d) : vec2(0.0,1.0);
  vec2 perp = vec2(-dir.y, dir.x);
  vec4 v = mix(va, vb, aS.x);
  float w = clamp(aW, uPx * 2.5 * max(0.1,-v.z), uPx * 14.0 * max(0.1,-v.z));   // A2: never more than ~14 px wide, so a bolt passing the camera stays a bolt
  float ext = (aS.x*2.0-1.0) * w * 0.04;   // A2: barely past the ends (overlapping ends had piled up into fat white bands)
  v.xy += dir * ext * max(0.1,-v.z) / max(0.1,-v.z) + perp * aS.y * w;
  gl_Position = projectionMatrix * v;
  vSide = aS.y; vI = aI * min(1.0, aW / w * 1.6 + 0.25); vC = aC;
}`;
const BOLT_FS = `
varying float vSide; varying float vI; varying vec3 vC;
void main(){
  float s = abs(vSide);
  float core = exp(-s*s*110.0), glow = exp(-s*s*7.0)*0.35;
  float tinted = step(0.001, 3.0 - (vC.r + vC.g + vC.b));
  gl_FragColor = vec4((vec3(1.0)*core*3.0 + vC*glow*(0.7 + tinted*1.4)) * vI, 1.0);
}`;

const SHAFT_VS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const SHAFT_FS = NOISE + `
uniform float uI, uT; varying vec2 vUv; varying vec3 vW;
void main(){
  float across = pow(max(0.0, sin(3.14159*vUv.x)), 1.6);
  float along = smoothstep(0.0, 0.06, vUv.y) * pow(1.0 - vUv.y, 1.4);
  float n = fbm(vW*0.12 + vec3(uT*0.05, uT*0.02, -uT*0.03));
  float a = across * along * (0.25 + 1.1*n*n) * uI;
  gl_FragColor = vec4(vec3(a), 1.0);
}`;

const SPRITE_FS = `uniform vec3 uCol; uniform float uI; varying vec2 vUv; void main(){ float r = length(vUv-0.5)*2.0; float a = exp(-r*r*4.0)*(1.0-smoothstep(0.85,1.0,r)); gl_FragColor = vec4(uCol*a*uI, 1.0); }`;
const SPRITE_VS = `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(0.0,0.0,0.0,1.0); vec3 sc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), 1.0); mv.xy += position.xy*sc.xy; gl_Position = projectionMatrix*mv; }`;

const POST_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const BRIGHT_FS = `uniform sampler2D uSrc; uniform float uTh; varying vec2 vUv;
void main(){ vec3 c = texture2D(uSrc, vUv).rgb; float l = dot(c, vec3(0.2126,0.7152,0.0722)); gl_FragColor = vec4(c * smoothstep(uTh, uTh*2.5+0.5, l), 1.0); }`;
const BLUR_FS = `uniform sampler2D uSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){ vec3 c = texture2D(uSrc, vUv).rgb*0.227;
  c += (texture2D(uSrc, vUv+uDir*1.385).rgb + texture2D(uSrc, vUv-uDir*1.385).rgb)*0.316;
  c += (texture2D(uSrc, vUv+uDir*3.231).rgb + texture2D(uSrc, vUv-uDir*3.231).rgb)*0.070;
  gl_FragColor = vec4(c, 1.0); }`;
const FINAL_FS = `
uniform sampler2D uSrc, uB1, uB2; uniform float uT, uExp, uFlick, uWeave, uSeed; uniform vec3 uTone; uniform vec2 uRes;
varying vec2 vUv;
float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))+uSeed)*43758.5453); }
void main(){
  vec2 uv = vUv + vec2(sin(uT*1.3)*0.0006, sin(uT*2.1+1.0)*0.0009) * uWeave;
  vec3 c = texture2D(uSrc, uv).rgb + texture2D(uB1, uv).rgb*0.9 + texture2D(uB2, uv).rgb*1.1;
  c *= uExp * uFlick;
  c = 1.0 - exp(-c);                                     // a soft film shoulder
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  float m = smoothstep(-0.02, 1.02, l);                  // a little toe and shoulder
  m = m*m*(3.0-2.0*m)*0.35 + m*0.65;
  vec3 col = m * uTone;                                  // A5 (item 28): fully monochrome, plasma included
  vec2 q = vUv - 0.5; col *= 1.0 - dot(q*vec2(1.2,1.0), q*vec2(1.2,1.0)) * 1.25;          // vignette
  float sx = fract(uSeed*0.137); if (uSeed > 0.0 && fract(uSeed*3.7) < 0.08) col *= 1.0 - 0.35*exp(-pow((vUv.x - sx)*uRes.x/1.5, 2.0)); // an occasional scratch
  col = pow(max(col, 0.0), vec3(1.0/2.2));
  gl_FragColor = vec4(col, 1.0);
}`;

// ------------------------------------------------------------------ create
function create(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030303);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
  const clickables = [];
  const room = LAY.room, C = LAY.coil, PN = LAY.panel;

  // environment for the metal (a dim room with bright windows), so polished parts reflect something
  {
    const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.BoxGeometry(80, 40, 80), new THREE.MeshBasicMaterial({ color: 0x101010, side: THREE.BackSide })));
    for (const i of [0, 2, 4]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(6, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); w.position.set(39, 4, -28 + i * 12); w.rotation.y = -Math.PI / 2; es.add(w); }   // A7: 3 of the 5, matching the windows left
    scene.environment = pm.fromScene(es, 0.04).texture; scene.environmentIntensity = 0.6; pm.dispose();
  }

  const M = (color, rough = 0.8, metal = 0, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra || {}));
  const add = (geo, mat, x, y, z, parent = scene, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };
  /** world-space texture coordinates on an axis-aligned box, so the brick and planks keep their size */
  function worldUV(mesh, tile) {
    const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, o = mesh.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + o.x, y = p.getY(i) + o.y, z = p.getZ(i) + o.z, ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ax >= ay && ax >= az) uv.setXY(i, z / tile, y / tile); else if (ay >= az) uv.setXY(i, x / tile, z / tile); else uv.setXY(i, x / tile, y / tile);
    }
    uv.needsUpdate = true; return mesh;
  }

  // ---------------- the building
  const brick = texBrick(), brickMat = M(0x9a968e, 0.95, 0, { map: brick });
  const floorTex = texFloor(), floorMat = M(0x8a8680, 0.55, 0, { map: floorTex });
  const floor = add(new THREE.BoxGeometry(room.x1 - room.x0, 0.4, room.z1 - room.z0), floorMat, 0, -0.2, (room.z0 + room.z1) / 2, scene, false);
  worldUV(floor, 8);
  const roof = add(new THREE.BoxGeometry(room.x1 - room.x0 + 2, 0.6, room.z1 - room.z0 + 2), M(0x1a1a1a, 1), 0, room.h + 0.3, (room.z0 + room.z1) / 2);
  roof.receiveShadow = false;
  const glassTex = texWind();
  const windows = [];               // { mesh (the glass), mat }
  /** a wall along an axis with rectangular window openings; holes = [[u0,u1,v0,v1]] in wall coordinates */
  function wall(axis, fixed, u0, u1, holes, thick) {
    const T = thick || 0.8, H = room.h;
    const cuts = [u0, u1]; holes.forEach(h => cuts.push(h[0], h[1])); cuts.sort((a, b) => a - b);
    const box = (ua, ub, va, vb) => {
      if (ub - ua < 0.01 || vb - va < 0.01) return;
      const cu = (ua + ub) / 2, cv = (va + vb) / 2, geo = axis === 'x' ? new THREE.BoxGeometry(T, vb - va, ub - ua) : new THREE.BoxGeometry(ub - ua, vb - va, T);
      const m = axis === 'x' ? add(geo, brickMat, fixed, cv, cu) : add(geo, brickMat, cu, cv, fixed);
      worldUV(m, 4.5);
    };
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], h = holes.find(q => q[0] <= a + 1e-6 && q[1] >= b - 1e-6);
      if (!h) box(a, b, 0, H); else { box(a, b, 0, h[2]); box(a, b, h[3], H); }
    }
    for (const h of holes) {           // glass and the iron glazing bars (they cast the window's shadow pattern)
      if (h[4] === 'door') continue;
      const w = h[1] - h[0], ht = h[3] - h[2], cu = (h[0] + h[1]) / 2, cv = (h[2] + h[3]) / 2;
      const gm = new THREE.MeshBasicMaterial({ map: glassTex, color: 0xffffff, fog: false });
      const g = new THREE.Mesh(new THREE.PlaneGeometry(w, ht), gm);
      if (axis === 'x') { g.position.set(fixed + Math.sign(fixed) * 0.3, cv, cu); g.rotation.y = fixed > 0 ? -Math.PI / 2 : Math.PI / 2; }
      else { g.position.set(cu, cv, fixed + Math.sign(fixed) * 0.3); }
      scene.add(g); windows.push({ mesh: g, mat: gm });
      const bar = M(0x161616, 0.7, 0.3);
      for (let k = 1; k < 6; k++) { const u = h[0] + w * k / 6; axis === 'x' ? add(new THREE.BoxGeometry(0.12, ht, 0.1), bar, fixed, cv, u) : add(new THREE.BoxGeometry(0.1, ht, 0.12), bar, u, cv, fixed); }
      for (let k = 1; k < 14; k++) { const v = h[2] + ht * k / 14; axis === 'x' ? add(new THREE.BoxGeometry(0.12, 0.09, w), bar, fixed, v, cu) : add(new THREE.BoxGeometry(w, 0.09, 0.12), bar, cu, v, fixed); }
    }
  }
  const rightHoles = [-26, -4, 18].map(   // A7 (item 33): the windows at z -15 and 7 are bricked up
    z => [z - 3.4, z + 3.4, 4, 19]);
  wall('x', room.x1 + 0.4, room.z0, room.z1, rightHoles);
  wall('x', room.x0 - 0.4, room.z0, room.z1, []);
  const backHoles = [-12].map(x => [x - 3, x + 3, 3, 20]).concat([[-7.5, -2.5, 0, 6, 'door']]);   // A7 (item 33): the back window at x 12 and the small high one over the middle are bricked up
  wall('z', room.z0 - 0.4, room.x0 - 0.8, room.x1 + 0.8, backHoles);
  wall('z', room.z1 + 0.4, room.x0 - 0.8, room.x1 + 0.8, [[5.5, 10.5, 0, 6, 'door']]);
  // A2: the corridors the track comes in by and leaves by, each turning a corner (old brick, low ceiling, a few bulbs)
  const cBrick = M(0x7a7670, 0.95, 0, { map: brick }), cFloor = M(0x6a6660, 0.7, 0, { map: floorTex }), pipeM = M(0x3a3a3a, 0.5, 0.6);
  const cbox = (x0, x1, y0, y1, z0, z1, mat) => worldUV(add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat === cFloor ? 8 : 4.5);
  const CH = 5.5;
  function corridor(floors, walls) {
    for (const [x0, x1, z0, z1] of floors) { cbox(x0, x1, -0.4, 0, z0, z1, cFloor); cbox(x0, x1, CH, CH + 0.5, z0, z1, cBrick); }
    for (const [x0, x1, z0, z1] of walls) cbox(x0, x1, 0, CH, z0, z1, cBrick);
  }
  corridor([[5.5, 10.5, 30.8, 40.5], [10.5, 34, 35.5, 40.5]],                                   // A: in from +x, turn, through the front door
    [[5.0, 5.5, 30.8, 41.0], [5.0, 34.5, 40.5, 41.0], [10.5, 11.0, 30.8, 35.5], [10.5, 34.5, 35.0, 35.5], [34, 34.5, 35.0, 41.0]]);
  corridor([[-7.5, -2.5, -44.5, -34.8], [-32, -7.5, -44.5, -39.5]],                              // B: out the back door, turn, into the dark
    [[-2.5, -2.0, -45.0, -34.8], [-32.5, -2.0, -45.0, -44.5], [-8.0, -7.5, -39.5, -34.8], [-32.5, -7.5, -39.5, -39.0]]);   // A12 (item 50): the end wall at x -32 is gone; the ride fades to black into the dark
  for (const [a, b, z] of [[6, 34, 40.2], [-32, -3, -44.2]]) for (const y of [4.6, 4.9]) { const pm = add(new THREE.CylinderGeometry(0.09, 0.09, b - a, 8), pipeM, (a + b) / 2, y, z); pm.rotation.z = Math.PI / 2; }
  // piers on the long walls and the roof trusses
  const iron = M(0x2a2a2a, 0.6, 0.5);
  for (const z of [-31, -20.5, -9.5, 1.5, 12.5, 23.5]) { worldUV(add(new THREE.BoxGeometry(1.2, room.h, 1.4), brickMat, room.x1 - 0.4, room.h / 2, z), 4.5); worldUV(add(new THREE.BoxGeometry(1.2, room.h, 1.4), brickMat, room.x0 + 0.4, room.h / 2, z), 4.5); }
  for (let z = -30; z <= 26; z += 8) {
    add(new THREE.BoxGeometry(44, 0.45, 0.35), iron, 0, 21, z);
    for (let k = -5; k <= 5; k++) { const m = add(new THREE.BoxGeometry(0.18, 3.3, 0.2), iron, k * 4, 22.6, z); m.rotation.z = k % 2 ? 0.6 : -0.6; }
  }
  // a gantry and a steep stair up the left wall (as in the concept pictures)
  {
    const gy = 12.5;
    add(new THREE.BoxGeometry(3, 0.25, 50), iron, room.x0 + 1.9, gy, -9);
    for (let z = -33; z <= 15; z += 3) add(new THREE.BoxGeometry(0.06, 1.1, 0.06), iron, room.x0 + 3.3, gy + 0.6, z);
    add(new THREE.BoxGeometry(0.06, 0.06, 50), iron, room.x0 + 3.3, gy + 1.15, -9);
    const run = 15, n = 40, st = new THREE.Group(); st.position.set(room.x0 + 4.4, 0, 18); scene.add(st);
    for (const s of [-0.7, 0.7]) { const r = add(new THREE.BoxGeometry(0.12, 0.35, Math.hypot(run, gy)), iron, s, gy / 2, -run / 2, st); r.rotation.x = Math.atan2(gy, run); }
    for (let i = 0; i < n; i++) add(new THREE.BoxGeometry(1.4, 0.05, 0.3), iron, 0, (i + 0.5) / n * gy, -(i + 0.5) / n * run, st);
    for (const s of [-0.75, 0.75]) { const r = add(new THREE.BoxGeometry(0.05, 0.05, Math.hypot(run, gy)), iron, s, gy / 2 + 1, -run / 2, st); r.rotation.x = Math.atan2(gy, run); }
  }

  // ---------------- lights
  const sunDir = new V3(-1, -0.72, 0.32).normalize();
  const sun = new THREE.DirectionalLight(0xffffff, 3.0);
  sun.position.copy(new V3(0, 6, -6).addScaledVector(sunDir, -90)); sun.target.position.set(0, 6, -6); scene.add(sun.target);
  sun.castShadow = true;
  const big = renderer.capabilities.maxTextureSize >= 8192 && !/Mobi|Android/i.test(navigator.userAgent);
  sun.shadow.mapSize.set(big ? 4096 : 2048, big ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -74, right: 74, top: 74, bottom: -74, near: 10, far: 200 });   // A2: wide enough to cover the corridors' roofs
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xb0b0b0, 0x303030, 0.9); scene.add(hemi);
  const coilLight = new THREE.PointLight(0xffffff, 0, 0, 2); coilLight.position.set(C.x, C.top, C.z); scene.add(coilLight);
  const arcLight = new THREE.PointLight(0xffffff, 0, 0, 2); scene.add(arcLight);
  // A5 (item 26, read as LIGHTING): the strike light and the panel's glow light are gone, and half the hanging lamps
  // hanging works lamps
  const hangers = [];
  for (const [x, z, cor] of [[-9, -2], [12, 12], [8, 33.5, 1], [27, 38, 1], [-14, -42, 1]]) {
    const top = cor ? CH : room.h, by = cor ? 4.6 : 8.6;
    add(new THREE.CylinderGeometry(0.015, 0.015, top - by, 4), iron, x, (top + by) / 2, z, scene, false);
    add(new THREE.ConeGeometry(cor ? 0.35 : 0.7, cor ? 0.25 : 0.45, 20, 1, true), M(0x3a3a3a, 0.5, 0.6, { side: THREE.DoubleSide }), x, by - 0.05, z);
    const bulb = add(new THREE.SphereGeometry(cor ? 0.08 : 0.13, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), x, by - 0.25, z, scene, false);
    const l = new THREE.PointLight(0xffffff, 0, 0, 2); l.position.set(x, by - 0.45, z); scene.add(l);
    hangers.push({ bulb, l, ph: Math.random() * 10, cor: !!cor });
  }

  // ---------------- the apparatus: a giant Tesla coil with a Jacob's ladder on its front
  const appar = new THREE.Group(); scene.add(appar);
  const dark = M(0x262626, 0.7, 0.2), wood = M(0x4a4640, 0.85), copper = M(0xb0a898, 0.35, 0.9), polish = M(0xd0d0d0, 0.18, 1.0), ceramic = M(0xdedad0, 0.35);
  add(new THREE.BoxGeometry(8, C.baseH, 8), dark, C.x, C.baseH / 2, C.z, appar);
  add(new THREE.BoxGeometry(8.6, 0.25, 8.6), wood, C.x, C.baseH + 0.12, C.z, appar);
  for (let i = 0; i < 5; i++) { const t = add(new THREE.TorusGeometry(2.0 + i * 0.32, 0.06, 8, 48), copper, C.x, C.baseH + 0.4, C.z, appar); t.rotation.x = Math.PI / 2; }
  const windTex = texWinding(); windTex.repeat.set(3, 1);
  const colMat = M(0xbab4a8, 0.5, 0.4, { map: windTex, emissive: new THREE.Color(0, 0, 0) });
  add(new THREE.CylinderGeometry(C.colR, C.colR, C.colY1 - C.colY0, 48, 1), colMat, C.x, (C.colY0 + C.colY1) / 2, C.z, appar);
  for (let y = C.colY0 + 0.5; y < C.colY1; y += 0.85) { const t = add(new THREE.TorusGeometry(C.colR + 0.08, 0.07, 8, 48), copper, C.x, y, C.z, appar); t.rotation.x = Math.PI / 2; }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; add(new THREE.BoxGeometry(0.28, C.colY1 - C.baseH, 0.28), wood, C.x + Math.cos(a) * 2.3, (C.colY1 + C.baseH) / 2, C.z + Math.sin(a) * 2.3, appar);
    for (let y = 4; y < C.colY1; y += 4) { const b = add(new THREE.BoxGeometry(0.15, 0.15, 2.3), wood, C.x + Math.cos(a) * 1.75, y, C.z + Math.sin(a) * 1.75, appar); b.rotation.y = -a + Math.PI / 2; } }
  add(new THREE.CylinderGeometry(0.5, C.colR, C.top - C.colY1, 24), polish, C.x, (C.top + C.colY1) / 2, C.z, appar);
  const torus = add(new THREE.TorusGeometry(C.torR, C.torTube, 32, 96), polish, C.x, C.top, C.z, appar); torus.rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(C.torR, C.torR, 0.2, 48), polish, C.x, C.top, C.z, appar);
  // A2: two big industrial Jacob's ladders (the second is the "shadow" ladder): a transformer house with radiator fins,
  // tall bushing stacks, thick copper horns spreading 10 m at the top, ball ends, and a railing round the house
  for (const LD of LAY.ladders) {
    add(new THREE.BoxGeometry(5, 2.6, 7), dark, LD.x, 1.3, LD.z, appar);
    add(new THREE.BoxGeometry(5.4, 0.2, 7.4), iron, LD.x, 2.7, LD.z, appar);
    for (let k = 0; k < 9; k++) add(new THREE.BoxGeometry(0.6, 2.1, 0.08), iron, LD.x - 2.8, 1.25, LD.z - 3 + k * 0.75, appar);
    for (const s2 of [-1, 1]) {
      for (let k = 0; k < 9; k++) add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 20), ceramic, LD.x, 2.85 + k * 0.06, LD.z + s2 * LD.g0, appar);
      add(new THREE.CylinderGeometry(0.22, 0.22, LD.y0 - 2.8, 16), ceramic, LD.x, (LD.y0 + 2.8) / 2, LD.z + s2 * LD.g0, appar);
      const a = L.hornPt(LD, s2, 0), b = L.hornPt(LD, s2, 1), len = Math.hypot(b[1] - a[1], b[2] - a[2]);
      const rod = add(new THREE.CylinderGeometry(0.17, 0.17, len, 14), copper, LD.x, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, appar);
      rod.rotation.x = s2 * Math.atan2(b[2] - a[2], b[1] - a[1]) * s2;
      add(new THREE.SphereGeometry(0.42, 18, 12), polish, b[0], b[1], b[2], appar);
    }
    for (let k = 0; k <= 8; k++) { const z = LD.z - 4.2 + k * 1.05; add(new THREE.BoxGeometry(0.06, 1.1, 0.06), iron, LD.x - 3.3, 0.55, z, appar); }
    add(new THREE.BoxGeometry(0.05, 0.05, 8.4), iron, LD.x - 3.3, 1.1, LD.z, appar); add(new THREE.BoxGeometry(0.05, 0.05, 8.4), iron, LD.x - 3.3, 0.6, LD.z, appar);
  }
  // a railing between the track and the apparatus
  for (let z = 8; z >= -28; z -= 2.4) add(new THREE.BoxGeometry(0.07, 1.15, 0.07), iron, -3.4, 0.58, z);
  for (const y of [0.6, 1.12]) add(new THREE.BoxGeometry(0.05, 0.05, 36), iron, -3.4, y, -10);
  add(new THREE.BoxGeometry(2.2, 1.6, 1.4), dark, C.x + 5.5, 0.8, C.z + 4.5, appar);
  for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 12), ceramic, C.x + 4.9 + k * 0.6, 2.05, C.z + 4.5, appar);
  // the ground terminal: a polished ball on a pole
  const SP = LAY.sphere;
  add(new THREE.CylinderGeometry(0.12, 0.2, SP.y, 12), iron, SP.x, SP.y / 2, SP.z);
  add(new THREE.SphereGeometry(SP.r, 32, 24), polish, SP.x, SP.y, SP.z);
  add(new THREE.CylinderGeometry(1.2, 1.4, 0.3, 24), dark, SP.x, 0.15, SP.z);

  // ---------------- cables over the floor, benches and the like
  const rubber = M(0x101010, 0.6);
  const cable = (pts, r) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))); add(new THREE.TubeGeometry(c, 80, r, 6), rubber, 0, 0, 0, scene, true); };
  // A7 (item 33): the last panel-to-coil cable went with the panel
  cable([[C.x + 4.2, 0.07, C.z + 4.5], [8, 0.07, 0], [SP.x - 1.2, 0.07, SP.z + 0.5], [SP.x, 0.25, SP.z]], 0.07);
  function bench(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    add(new THREE.BoxGeometry(3.6, 0.1, 1.3), wood, 0, 1.0, 0, g);
    for (const a of [-1.65, 1.65]) for (const b of [-0.55, 0.55]) add(new THREE.BoxGeometry(0.1, 1.0, 0.1), wood, a, 0.5, b, g);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.25, envMapIntensity: 1.5 });
    add(new THREE.SphereGeometry(0.42, 24, 16), glass, -1.0, 1.5, 0, g, false);
    add(new THREE.CylinderGeometry(0.25, 0.25, 0.7, 24), M(0x9a9a9a, 0.4, 0.7, { map: windTex }), 0.6, 1.4, -0.1, g);
    for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.05, 0.06, R(0.2, 0.45), 10), glass, 1.1 + i * 0.12, 1.25, 0.35, g, false);
    return g;
  }
  bench(-16.5, 13.5, 0.1); bench(14, 15, -0.3);
  // an empty high-backed chair (as in the concept pictures), facing the coil
  { const g = new THREE.Group(); g.position.set(-14, 0, -12); g.rotation.y = 2.0; scene.add(g); const lea = M(0x1c1c1c, 0.5);
    add(new THREE.BoxGeometry(1.0, 0.5, 0.9), lea, 0, 0.55, 0, g); add(new THREE.BoxGeometry(1.0, 1.3, 0.18), lea, 0, 1.3, -0.4, g);
    for (const s of [-0.5, 0.5]) add(new THREE.BoxGeometry(0.15, 0.4, 0.9), lea, s, 0.95, 0, g); }

  // ---------------- A2: the ride's track (two rails on sleepers) from corridor A, across the hall, out into corridor B
  const TRACK = [[33, 38], [24, 38], [13, 38], [10.2, 37.6], [8.4, 36.2], [8, 33.5], [8, 29], [7.6, 24], [5, 18.5], [0, 13.5], [-4.6, 9], [-6.6, 3], [-7, -6], [-6.8, -17],
    [-6, -26], [-5.2, -31], [-5, -35], [-5, -38.5], [-5.6, -41], [-7.6, -42], [-11, -42], [-20, -42], [-31, -42]];
  const track = new THREE.CatmullRomCurve3(TRACK.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal');
  const trackLen = track.getLength();
  // A10 (item 43): the mine track of the other rooms (CT65.B3 / CT72 / CT75 / CT77 ride.js, "the track (mine rail)"), copied:
  // two dull steel rails 0.84 m apart worn bright on top, on rough timber sleepers 1.2 x 0.06 x 0.15 m every 0.55 m, laid a little
  // crooked (same random seed, 61061), with CT65's procedural 'timber' texture and the same material numbers.
  {
    const rng = (seed) => { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
    const timberTex = (() => {        // CT65.B3.Locusts_core.js texCanvas('timber', 7) with its noiseField, unchanged
      const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n;
      const g = cv.getContext('2d'), R = rng(7 + 'timber'.length * 101);
      const nf = new Float32Array(n * n); let amp = 1, tot = 0;
      for (let o = 0; o < 6; o++) {
        const gs = 4 << o, grid = new Float32Array(gs * gs); for (let i = 0; i < gs * gs; i++) grid[i] = R();
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const fx = x / n * gs, fy = y / n * gs, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          const A = grid[(y0 % gs) * gs + x0 % gs], B = grid[(y0 % gs) * gs + (x0 + 1) % gs], C = grid[((y0 + 1) % gs) * gs + x0 % gs], D = grid[((y0 + 1) % gs) * gs + (x0 + 1) % gs];
          nf[y * n + x] += amp * (A + (B - A) * sx + (C - A) * sy + (A - B - C + D) * sx * sy);
        }
        tot += amp; amp *= 0.5;
      }
      const img = g.createImageData(n, n), d = img.data;
      for (let i = 0; i < n * n; i++) {
        const v = nf[i] / tot, y = Math.floor(i / n); let k = 0.75 + (v - 0.5) * 0.9; k *= 0.85 + 0.25 * Math.sin(y / n * 220 + v * 30) * 0.5;
        d[i * 4] = Math.min(255, 0x5c * k); d[i * 4 + 1] = Math.min(255, 0x46 * k); d[i * 4 + 2] = Math.min(255, 0x30 * k); d[i * 4 + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      g.fillStyle = 'rgba(0,0,0,0.7)';
      for (let c = 0; c < 14; c++) { const x = R() * n, y = R() * n; g.fillStyle = 'rgba(20,12,6,0.6)'; g.beginPath(); g.ellipse(x, y, 4 + R() * 6, 8 + R() * 10, 0, 0, 6.3); g.fill(); }
      for (let c = 0; c < 20; c++) { const x = R() * n, y = R() * n; g.fillStyle = 'rgba(8,5,3,0.7)'; g.fillRect(x, y, 1.5, 30 + R() * 90); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    })();
    const steel = M(0x5a524c, 0.55, 0.75), railTop = M(0x9a9898, 0.3, 0.85), tieM = M(0x9a8670, 0.95, 0, { map: timberTex });
    const N = Math.ceil(trackLen / 0.15), fr = [];
    for (let i = 0; i <= N; i++) { const u = i / N, p = track.getPointAt(u), t = track.getTangentAt(u); fr.push([p, new V3(t.z, 0, -t.x).normalize()]); }
    /** a profile [lateral, height] swept along the track (CT65's ribbon) */
    const sweep = (prof, mat) => {
      const pos = [], idx = [], np = prof.length;
      for (const [p, l] of fr) for (const [c, h] of prof) pos.push(p.x + l.x * c, h, p.z + l.z * c);
      for (let i = 0; i < N; i++) for (let k = 0; k < np - 1; k++) { const a = i * np + k, b = a + np; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(Object.assign({}, { color: mat.color, roughness: mat.roughness, metalness: mat.metalness, side: THREE.DoubleSide })));
      m.castShadow = true; m.receiveShadow = true; scene.add(m);
    };
    for (const c of [0.42, -0.42]) {
      sweep([[c + 0.03, 0.05], [c + 0.03, 0.095], [c - 0.03, 0.095], [c - 0.03, 0.05]], steel);
      sweep([[c + 0.025, 0.1], [c - 0.025, 0.1]], railTop);
      sweep([[c + 0.03, 0.095], [c + 0.025, 0.1]], steel); sweep([[c - 0.025, 0.1], [c - 0.03, 0.095]], steel);
    }
    // A12 (item 49): the wooden sleepers as in CT85.A11.Edgerton: 1.55 x 0.09 x 0.24 m every 0.62 m, straight, in A10's timber texture;
    // set just under the rails (top at 0.05 m). (A10's CT65 sleepers never showed: the static-mesh merge below collapsed them.)
    const ns = Math.floor(trackLen / 0.62), ties = new THREE.InstancedMesh(new THREE.BoxGeometry(1.55, 0.09, 0.24), tieM, ns);   // (CT85's dark 0x2e2a26 can't be seen on this floor: A10's timber texture instead)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < ns; i++) {
      const u = (i + 0.5) / ns, p = track.getPointAt(u), t = track.getTangentAt(u);
      q.setFromAxisAngle(new V3(0, 1, 0), Math.atan2(t.x, t.z)); m.compose(new V3(p.x, 0.005, p.z), q, new V3(1, 1, 1)); ties.setMatrixAt(i, m);
    }
    ties.receiveShadow = true; ties.castShadow = true; scene.add(ties);
  }
  let sEntry = 0; for (let u = 0; u < 1; u += 0.001) if (track.getPointAt(u).z < 30.4) { sEntry = u * trackLen; break; }

  // A7 (item 33): the wall panel is gone (its slate, insulators, MAIN switch, meter and lamps)
  const haloMat = (c) => new THREE.ShaderMaterial({ vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, uniforms: { uCol: { value: c }, uI: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });

  // ---------------- lightning (camera-facing ribbons, additive)
  const MAXSEG = 24000;
  const bg = new THREE.BufferGeometry();
  const fC = new Float32Array(MAXSEG * 18), fA = new Float32Array(MAXSEG * 18), fB = new Float32Array(MAXSEG * 18), fS = new Float32Array(MAXSEG * 18), fW = new Float32Array(MAXSEG * 6), fI = new Float32Array(MAXSEG * 6);
  for (let i = 0; i < MAXSEG; i++) { const q = [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]; for (let k = 0; k < 6; k++) { fS[(i * 6 + k) * 3] = q[k][0]; fS[(i * 6 + k) * 3 + 1] = q[k][1]; } }
  const at = (a, n) => { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b; };
  bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXSEG * 18), 3));
  bg.setAttribute('aA', at(fA, 3)); bg.setAttribute('aB', at(fB, 3)); bg.setAttribute('aS', new THREE.BufferAttribute(fS, 3)); bg.setAttribute('aW', at(fW, 1)); bg.setAttribute('aI', at(fI, 1)); bg.setAttribute('aC', at(fC, 3));
  const boltMat = new THREE.ShaderMaterial({ vertexShader: BOLT_VS, fragmentShader: BOLT_FS, uniforms: { uPx: { value: 0.001 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const boltMesh = new THREE.Mesh(bg, boltMat); boltMesh.frustumCulled = false; boltMesh.renderOrder = 10; scene.add(boltMesh);
  let nseg = 0;
  let segC = [1, 1, 1];
  function seg(a, b, w, I) {
    if (nseg >= MAXSEG) return;
    const o = nseg * 18;
    for (let k = 0; k < 6; k++) { fA[o + k * 3] = a[0]; fA[o + k * 3 + 1] = a[1]; fA[o + k * 3 + 2] = a[2]; fB[o + k * 3] = b[0]; fB[o + k * 3 + 1] = b[1]; fB[o + k * 3 + 2] = b[2]; fW[nseg * 6 + k] = w; fI[nseg * 6 + k] = I; fC[o + k * 3] = segC[0]; fC[o + k * 3 + 1] = segC[1]; fC[o + k * 3 + 2] = segC[2]; }
    nseg++;
  }
  function path(p, w, I, col) { segC = col || [1, 1, 1]; for (let i = 0; i < p.length - 1; i++) seg(p[i], p[i + 1], w, I); }
  // corona glow around the top load, and the ionised air near it
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloMat(new THREE.Color())); corona.position.set(C.x, C.top, C.z); corona.renderOrder = 6; scene.add(corona);
  const ladGlows = LAY.ladders.map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloMat(new THREE.Color())); m.renderOrder = 6; scene.add(m); return m; });

  // ---------------- light shafts from the windows (A5: the smoke is gone)
  const shaftMeshes = [], look = { smoke: true, shadows: true };   // A7 (item 35/36): Smoke (the light shafts) and Shadows on by default; both are buttons
  const shaftMat = new THREE.ShaderMaterial({ vertexShader: SHAFT_VS, fragmentShader: SHAFT_FS, uniforms: { uI: { value: 0.1 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  function shaft(corners, len) {        // corners: 4 points of a window, in order around it; the beam goes along sunDir
    const pos = [], uv = [];
    for (let e = 0; e < 4; e++) {
      const a = corners[e], b = corners[(e + 1) % 4], a2 = a.clone().addScaledVector(sunDir, len), b2 = b.clone().addScaledVector(sunDir, len);
      pos.push(...a.toArray(), ...b.toArray(), ...b2.toArray(), ...a.toArray(), ...b2.toArray(), ...a2.toArray());
      uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, shaftMat); m.renderOrder = 3; m.frustumCulled = false; scene.add(m); shaftMeshes.push(m);
  }
  for (const h of rightHoles) { const x = room.x1; shaft([new V3(x, h[2], h[0]), new V3(x, h[2], h[1]), new V3(x, h[3], h[1]), new V3(x, h[3], h[0])], 46); }

  // ---------------- merge the static, opaque parts by material (about 1000 draw calls down to a few dozen)
  {
    scene.updateMatrixWorld(true);
    const groups = new Map(), drop = [];
    scene.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.hit ||   // A12: instanced meshes (the sleepers) are left alone; A10's merge collapsed them to one
          o.material.type !== 'MeshStandardMaterial' || o.material.transparent) return;
      const key = o.material.uuid + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : '');
      if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); g.applyMatrix4(o.matrixWorld);
      groups.get(key).geos.push(g); drop.push(o);
    });
    for (const o of drop) o.parent.remove(o);
    for (const { mat, cast, recv, geos } of groups.values()) {
      const n = geos.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let k = 0;
      for (const g of geos) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2); k += c; g.dispose(); }
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const m = new THREE.Mesh(mg, mat); m.castShadow = cast; m.receiveShadow = recv; scene.add(m);
    }
  }

  // ---------------- post-processing: scene -> bloom (two sizes) -> film
  const rtOpt = { type: THREE.HalfFloatType, depthBuffer: false };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const rtA = new THREE.WebGLRenderTarget(4, 4, rtOpt), rtB = new THREE.WebGLRenderTarget(4, 4, rtOpt), rtC = new THREE.WebGLRenderTarget(4, 4, rtOpt), rtD = new THREE.WebGLRenderTarget(4, 4, rtOpt);
  [rtA, rtB, rtC, rtD].forEach(r => { r.texture.minFilter = r.texture.magFilter = THREE.LinearFilter; });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), postScene = new THREE.Scene(); postScene.add(quad); quad.frustumCulled = false;
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: POST_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const brightM = mk(BRIGHT_FS, { uSrc: { value: null }, uTh: { value: 0.6 } });
  const blurM = mk(BLUR_FS, { uSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  const copyM = mk(BLUR_FS, { uSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  const finalM = mk(FINAL_FS, { uSrc: { value: rtScene.texture }, uB1: { value: rtA.texture }, uB2: { value: rtC.texture }, uT: { value: 0 }, uExp: { value: 1 },
    uFlick: { value: 1 }, uWeave: { value: 1 }, uSeed: { value: 0 }, uTone: { value: new V3(1, 1, 1) }, uRes: { value: new THREE.Vector2(1, 1) } });
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(postScene, quadCam); }

  // ---------------- camera rig
  const VIEWS = {
    ride: null,
    wide: { pos: [-12, 2.0, 24], tgt: [4, 7.5, -8] },
    low: { pos: [-3, 0.9, 9], tgt: [2.5, 11, -8] },
    ladder: { pos: [-4.5, 2.5, 9], tgt: [12, 10, -12] },
    gallery: { pos: [-18.5, 14.0, -18], tgt: [3, 7, -4] },
  };
  const VIEW_NAMES = Object.keys(VIEWS);
  const rig = { tgt: new V3(), az: 0, el: 0, dist: 10 }, goal = { tgt: new V3(), az: 0, el: 0, dist: 10 };
  let viewName = 'ride';
  const ride = { s: 0, v: 0, on: true, look: new V3(0, 2, 0), yaw: 0, pitch: 0, fade: 1, lastS: 0 };
  function setView(n, snap) {
    if (n === 'ride') { viewName = 'ride'; return; }
    const v = VIEWS[n]; if (!v) return; viewName = n;
    const p = new V3(...v.pos), t = new V3(...v.tgt), d = p.clone().sub(t);
    goal.tgt.copy(t); goal.dist = d.length(); goal.az = Math.atan2(d.x, d.z); goal.el = Math.asin(d.y / goal.dist);
    if (snap) { rig.tgt.copy(goal.tgt); rig.az = goal.az; rig.el = goal.el; rig.dist = goal.dist; }
  }
  setView('wide', true); viewName = 'ride';
  const orbit = (dx, dy) => { if (viewName === 'ride') { ride.yaw -= dx * 0.004; ride.pitch = Math.max(-1, Math.min(1, ride.pitch + dy * 0.004)); return; } goal.az -= dx * 0.005; goal.el = Math.max(-1.2, Math.min(1.3, goal.el + dy * 0.005)); viewName = ''; };
  const zoom = (f) => { if (viewName === 'ride') { camera.fov = Math.max(25, Math.min(75, camera.fov * f)); camera.updateProjectionMatrix(); return; } goal.dist = Math.max(1.5, Math.min(60, goal.dist * f)); viewName = ''; };
  const pan = (dx, dy) => { if (viewName === 'ride') return; const s = goal.dist * 0.0016, r = new V3().setFromMatrixColumn(camera.matrixWorld, 0), u = new V3().setFromMatrixColumn(camera.matrixWorld, 1); goal.tgt.addScaledVector(r, -dx * s).addScaledVector(u, dy * s); viewName = ''; };
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const COIL_PT = new V3(7, 8, -12);
  /** A8 (item 38): faster in the main room (z 30 to -34): 1.5 times in its first half, 2.5 times in its second half, back to 1 in corridor B */
  const roomMul = (z) => 1 + 0.5 * sm(30, 26, z) + 1.0 * sm(0, -6, z) - 1.5 * sm(-33, -38, z);
  /** A2: the ride: along the track at P.ride speed, looking ahead, turning to the apparatus as it passes (A7: no longer to the panel, which is gone); fades out at the end and starts again */
  function placeRide(dt) {
    const sp = (0.4 + L.P.ride * 3.1) * roomMul(track.getPointAt(Math.min(1, ride.s / trackLen)).z); ride.v = ride.on && !L.S.halt ? sp : 0;
    if (ride.on && !L.S.halt) ride.s += sp * dt;
    if (ride.s >= trackLen && window.PR && PR.inMenu) { ride.s = trackLen - 0.01; PR.end(); }     // (CT88.A1: one ride, then back to the menu)
    if (ride.s >= trackLen) ride.s = 0;
    if (ride.lastS < sEntry && ride.s >= sEntry && L.S.auto) L.setAuto(true);      // the show starts as we come through the door
    ride.lastS = ride.s;
    const u = ride.s / trackLen, p = track.getPointAt(u), ahead = track.getPointAt(Math.min(1, u + 7 / trackLen));
    camera.position.set(p.x, 1.75 + Math.sin(ride.s * 2.3) * 0.012, p.z);
    const cam = camera.position, dA = new V3(ahead.x, 1.6, ahead.z).sub(cam);
    if (u + 7 / trackLen > 1) dA.copy(track.getTangentAt(1)).setY(0);
    dA.normalize();
    const w1 = sm(29, 18, p.z) * sm(-33, -20, p.z) * 0.55;
    const dir = dA.multiplyScalar(Math.max(0.2, 1 - w1)).addScaledVector(COIL_PT.clone().sub(cam).normalize(), w1).normalize();
    const tgt = cam.clone().addScaledVector(dir, 10);
    const k = dt <= 0 ? 1 : 1 - Math.exp(-dt * 2.5);
    if (ride.look.distanceTo(cam) > 14 || ride.look.lengthSq() === 4) ride.look.copy(tgt); else ride.look.lerp(tgt, k);
    if (!drag) { ride.yaw *= Math.exp(-dt * 0.5); ride.pitch *= Math.exp(-dt * 0.5); }
    camera.lookAt(ride.look); camera.rotateY(ride.yaw); camera.rotateX(ride.pitch);
    ride.fade = Math.min(1, ride.s / 4) * Math.min(1, (trackLen - ride.s) / 7);
  }
  let drag = false;
  function placeCamera(dt) {
    if (viewName === 'ride') { placeRide(dt); return; }
    ride.fade = 1;
    if (ride.on && !L.S.halt) { ride.v = (0.4 + L.P.ride * 3.1) * roomMul(track.getPointAt(Math.min(1, ride.s / trackLen)).z); ride.s += ride.v * dt; if (ride.s >= trackLen) ride.s = 0; } else ride.v = 0;
    const k = 1 - Math.exp(-Math.max(0, dt) * 5);
    rig.tgt.lerp(goal.tgt, k); rig.dist += (goal.dist - rig.dist) * k; rig.el += (goal.el - rig.el) * k;
    let da = goal.az - rig.az; da = Math.atan2(Math.sin(da), Math.cos(da)); rig.az += da * k;
    const ce = Math.cos(rig.el);
    camera.position.set(rig.tgt.x + Math.sin(rig.az) * ce * rig.dist, rig.tgt.y + Math.sin(rig.el) * rig.dist, rig.tgt.z + Math.cos(rig.az) * ce * rig.dist);
    camera.position.x = Math.max(room.x0 + 0.6, Math.min(room.x1 - 0.6, camera.position.x)); camera.position.y = Math.max(0.3, Math.min(room.h - 1, camera.position.y));
    camera.position.z = Math.max(room.z0 + 0.6, Math.min(room.z1 - 0.6, camera.position.z));
    camera.lookAt(rig.tgt);
  }

  // ---------------- sizing, picking
  let W = 1, H = 1;
  function sizeExact(w, h) {
    W = w; H = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    rtScene.setSize(w, h); const q = Math.max(1, w >> 2), qh = Math.max(1, h >> 2), s = Math.max(1, w >> 4), sh = Math.max(1, h >> 4);
    rtA.setSize(q, qh); rtB.setSize(q, qh); rtC.setSize(s, sh); rtD.setSize(s, sh);
    finalM.uniforms.uRes.value.set(w, h);
  }
  function resize(cssW, cssH, pr) { sizeExact(Math.max(2, Math.round(cssW * pr)), Math.max(2, Math.round(cssH * pr))); }
  const ray = new THREE.Raycaster();
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const h = ray.intersectObjects(clickables, false)[0];
    return h ? h.object.userData.hit : null;
  }

  // ---------------- per frame
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color(), hv = new V3(), WHITE = new THREE.Color(1, 1, 1);
  const ang = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; };
  let T = 0;
  function render(dt) {
    T += dt;
    const S = L.S, P = L.P;
    placeCamera(dt);
    for (const h of hangers) { const f = h.cor ? 1 : S.main ? (1 - S.sag * 0.9) * (0.9 + 0.1 * Math.sin(T * 50 + h.ph)) : 0.0; h.l.intensity = (h.cor ? 75 : 12) * f; h.bulb.material.color.setScalar(3 * f + 0.02); }   // A3 (item 18): corridor bulbs steady and harsh, no flicker, no sag
    // the lightning
    nseg = 0;
    for (const b of L.bolts) for (const p of b.paths) path(p.p, p.w, b.I * (p.w > 0.3 ? 1 : 0.7));
    for (const a of L.arcs) if (a.pts.length) path(a.pts, 0.45, a.I * 1.5);
    for (const n of ['aA', 'aB', 'aW', 'aI', 'aC']) { const a = bg.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, nseg * 6 * a.itemSize); a.needsUpdate = true; }
    bg.setDrawRange(0, nseg * 6);
    boltMat.uniforms.uPx.value = 2 / (camera.projectionMatrix.elements[5] * H);
    const ch = S.charge;
    corona.scale.setScalar(5 + ch * 9); corona.material.uniforms.uCol.value.copy(WHITE); corona.material.uniforms.uI.value = ch * (0.25 + Math.random() * 0.1) + (S.coil ? Math.min(3, S.flash) * 0.06 : 0);   // A6: no glow on the coil's top while it is off
    let ay = 0, aI = 0, az = 0;
    L.arcs.forEach((a, i) => { const LD2 = LAY.ladders[i], y = a.pts.length ? a.pts[Math.floor(a.pts.length / 2)][1] : LD2.y0, g = ladGlows[i];
      g.position.set(LD2.x - 0.3, y, LD2.z); g.scale.setScalar(2 + a.h * 3); g.material.uniforms.uCol.value.copy(WHITE); g.material.uniforms.uI.value = a.I * 0.18;
      if (a.I >= aI) { aI = a.I; ay = y; az = LD2.z; } });
    coilLight.color.copy(WHITE); coilLight.intensity = ch * 200 + (S.coil ? Math.min(3, S.flash) * 350 : 0);   // A6: the coil's flash light only while it is on
    arcLight.position.set(LAY.ladders[0].x - 1.5, ay, az); arcLight.color.copy(WHITE); arcLight.intensity = aI * 260;
    colMat.emissive.copy(WHITE).multiplyScalar(ch * 0.04 + S.flash * 0.03);
    // windows and shafts (A5: no smoke)
    const sunI = 0.25 + P.shafts * 1.5;
    sun.intensity = 4.2 * sunI;
    for (const w of windows) w.mat.color.setScalar(1.6 * sunI);
    shaftMat.uniforms.uI.value = 0.07 * sunI * 1.06; shaftMat.uniforms.uT.value = T;   // A5: the old default smoke level (0.55) kept as a constant
    for (const m of shaftMeshes) m.visible = look.smoke; sun.castShadow = look.shadows;   // A7 (item 35)
    // render
    renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
    brightM.uniforms.uSrc.value = rtScene.texture; pass(brightM, rtA);
    blurM.uniforms.uSrc.value = rtA.texture; blurM.uniforms.uDir.value.set(1 / rtA.width, 0); pass(blurM, rtB);
    blurM.uniforms.uSrc.value = rtB.texture; blurM.uniforms.uDir.value.set(0, 1 / rtA.height); pass(blurM, rtA);
    copyM.uniforms.uSrc.value = rtA.texture; copyM.uniforms.uDir.value.set(0, 0); pass(copyM, rtC);
    blurM.uniforms.uSrc.value = rtC.texture; blurM.uniforms.uDir.value.set(1 / rtC.width, 0); pass(blurM, rtD);
    blurM.uniforms.uSrc.value = rtD.texture; blurM.uniforms.uDir.value.set(0, 1 / rtC.height); pass(blurM, rtC);
    const tone = TONES[S.tone] || TONES.silver, fu = finalM.uniforms;
    fu.uT.value = T; fu.uExp.value = Math.pow(2, (P.exposure - 0.5) * 4) * 1.6 * ride.fade * ride.fade;
    // A5: flicker and weave kept at the old default level (they hung off the grain slider, which is gone)
    fu.uFlick.value = 1 + (Math.random() - 0.5) * 0.025; fu.uWeave.value = 0.75; fu.uSeed.value = Math.random() * 100; fu.uTone.value.set(...tone);
    pass(finalM, null);
  }

  return { look, renderer, scene, camera, render, resize, sizeExact, pick, setView, orbit, zoom, pan, goal, VIEWS, VIEW_NAMES, TONES, ride, trackLen, sEntry, track,
    setDrag(v) { drag = v; },
    get viewName() { return viewName; } };
}
global.CT82GL = { create };
})(window);
