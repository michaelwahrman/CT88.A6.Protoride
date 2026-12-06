/* CT85.A11.Edgerton — evaluation mode (A5 items 29–33): ten candidate objects, and (A6) an eleventh, the composite of objects 2–10 on a finer mesh, for the thing at the centre of the room, shown one at a time or all together.
 * Inspired by the pictures in C:\Users\micha\Downloads\claude\images\edgerton (nothing from them is copied: every shape is made here from noise and cells).
 * Each object is a displaced sphere: its radius, its holes and its shading are worked out per vertex from 3D Perlin noise and 3D cells (Worley),
 * written from memory of the standard methods. Holes are cut in the fragment shader where the interpolated hole value is above 0.
 * (c) 2026 Michael Wahrman. All rights reserved.
 */
'use strict';
window.CT85Eval = (function () {

// ------------------------------------------------------------------ noise (seeded): 3D gradient (Perlin) noise and 3D cells (Worley)
function hash3(i, j, k, s) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177) ^ Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return h >>> 0;
}
const fr = (h, n) => ((Math.imul(h, 2654435761 + n * 40503) >>> 8) & 0xffff) / 65536;
function perlin(seed) {
  const G = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const g = (i, j, k, x, y, z) => { const v = G[hash3(i, j, k, seed) % 12]; return v[0] * x + v[1] * y + v[2] * z; };
  return function (x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
    const u = fade(x), v = fade(y), w = fade(z), L = (a, b, t) => a + (b - a) * t;
    return L(L(L(g(X, Y, Z, x, y, z), g(X + 1, Y, Z, x - 1, y, z), u), L(g(X, Y + 1, Z, x, y - 1, z), g(X + 1, Y + 1, Z, x - 1, y - 1, z), u), v),
             L(L(g(X, Y, Z + 1, x, y, z - 1), g(X + 1, Y, Z + 1, x - 1, y, z - 1), u), L(g(X, Y + 1, Z + 1, x, y - 1, z - 1), g(X + 1, Y + 1, Z + 1, x - 1, y - 1, z - 1), u), v), w);
  };
}
function fbm(n, x, y, z, oct) { let a = 0, f = 1, s = 0.5; for (let o = 0; o < oct; o++) { a += s * n(x * f, y * f, z * f); f *= 2.03; s *= 0.5; } return a; }
/** cells: F1, F2 (distances to the nearest two jittered points) and a random number for the nearest cell */
function worley(seed) {
  const out = { f1: 0, f2: 0, id: 0 };
  return function (x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    let f1 = 9, f2 = 9, id = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const h = hash3(X + i, Y + j, Z + k, seed);
      const dx = X + i + 0.1 + 0.8 * fr(h, 1) - x, dy = Y + j + 0.1 + 0.8 * fr(h, 2) - y, dz = Z + k + 0.1 + 0.8 * fr(h, 3) - z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < f1) { f2 = f1; f1 = d; id = fr(h, 4); } else if (d < f2) f2 = d;
    }
    out.f1 = f1; out.f2 = f2; out.id = id; return out;
  };
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function rnd(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ the base sphere: an icosphere, welded so the normals are smooth
function baseSphere(detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position.array;
  const map = new Map(), dirs = [], idx = new Uint32Array(p.length / 3);
  for (let i = 0; i < p.length / 3; i++) {
    const x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2];
    const key = Math.round(x * 1e5) + ',' + Math.round(y * 1e5) + ',' + Math.round(z * 1e5);
    let v = map.get(key); if (v === undefined) { v = dirs.length / 3; map.set(key, v); dirs.push(x, y, z); }
    idx[i] = v;
  }
  g.dispose();
  return { dirs: new Float32Array(dirs), index: idx };
}

// ------------------------------------------------------------------ shaders: self-lit (the fireball is its own light)
const SKIN_VS = `
attribute float aHole; attribute float aShade;
varying float vHole; varying float vShade; varying vec3 vN; varying vec3 vV;
void main(){ vHole = aHole; vShade = aShade; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalMatrix*normal; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`;
const SKIN_FS = `
uniform float uLum; uniform float uBack; uniform float uRim; uniform vec3 uTint;
varying float vHole; varying float vShade; varying vec3 vN; varying vec3 vV;
void main(){
  if (vHole > 0.0) discard;
  float ndv = abs(dot(normalize(vN), normalize(vV)));
  float l = uLum*vShade*mix(0.5, 1.0, pow(ndv, 0.6));          // a little darker toward the edge
  l += uRim*smoothstep(-0.05, 0.0, vHole);                       // the lips of the holes glow
  if (!gl_FrontFacing) l *= uBack;                                // the inside, seen through the holes, is dimmer
  gl_FragColor = vec4(uTint*l, 1.0);
}`;
const SPIKE_FS = `
uniform float uLum; uniform vec3 uTint; varying float vHole; varying float vShade; varying vec3 vN; varying vec3 vV;
void main(){ float ndv = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uTint*uLum*vShade*mix(0.7, 1.0, ndv), 1.0); }`;

// A6 (Michael: "The object is made of plasma, some of it hides the light coming out of it"): object 11 only.
// Its skin glows like churning plasma; denser, cooler patches of it drift about and are darker; its inner shell is the bright light inside;
// and a dark, drifting veil of dense plasma between the inner shell and the skin hides part of that light where it would come out of the holes.
const PNOISE = `
float ph3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float pvn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(ph3(i), ph3(i+vec3(1,0,0)), f.x), mix(ph3(i+vec3(0,1,0)), ph3(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(ph3(i+vec3(0,0,1)), ph3(i+vec3(1,0,1)), f.x), mix(ph3(i+vec3(0,1,1)), ph3(i+vec3(1,1,1)), f.x), f.y), f.z); }
float pfb(vec3 p){ return 0.5*pvn(p) + 0.25*pvn(p*2.03+1.7) + 0.125*pvn(p*4.01+3.1) + 0.0625*pvn(p*8.1+5.3); }
// how dense (and so how dark) the plasma is at p: 0 = thin and glowing, 1 = dense; it drifts with time
float pDense(vec3 p, float t){ return smoothstep(0.47, 0.64, pfb(p*1.6 + vec3(t*0.09, -t*0.12, t*0.07) + 9.0)); }
// how hot (bright) the glowing plasma is: churning, warped noise
float pHot(vec3 p, float t){ vec3 q = p*2.2; vec3 w = vec3(pvn(q*1.3 - t*0.15), pvn(q*1.3 + 4.0 + t*0.12), pvn(q*1.3 + 8.0 - t*0.1));   // one octave for the warp (four cost 38 ms a frame)
  return pfb(q + 1.2*w + vec3(0.0, t*0.35, t*0.2)); }`;
const PLASMA_VS = `
attribute float aHole; attribute float aShade;
varying float vHole; varying float vShade; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){ vHole = aHole; vShade = aShade; vP = position; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalMatrix*normal; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`;
const PLASMA_FS = PNOISE + `
uniform float uLum; uniform float uBack; uniform float uRim; uniform float uDark; uniform float uHot; uniform float uT; uniform vec3 uTint; uniform float uAlpha;
varying float vHole; varying float vShade; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){
  if (vHole > 0.0) discard;
  float ndv = abs(dot(normalize(vN), normalize(vV)));
  float dense = pDense(vP, uT), hp = pHot(vP, uT), hot = mix(1.0, 0.04 + 2.6*hp*hp*hp, uHot);   // A9 (item 50): more range, starting darker (A6: 0.35 + 1.3*hp)
  float l = uLum*vShade*hot*mix(0.55, 1.0, pow(ndv, 0.6));
  l *= 1.0 - uDark*dense;                                          // dense plasma is darker: it hides the light
  l += uRim*smoothstep(-0.05, 0.0, vHole)*(1.0 - 0.8*dense);      // the lips of the holes glow, less where it is dense
  if (!gl_FrontFacing) l *= uBack;
  gl_FragColor = vec4(uTint*l, uAlpha);   // A11 (item 56): the outer skin a little see-through (uAlpha 0.85); the rest 1
}`;
const VEIL_FS = PNOISE + `
uniform float uT; uniform float uVeil; varying vec3 vP;
void main(){ float a = uVeil*smoothstep(0.42, 0.6, pfb(vP*1.9 + vec3(-uT*0.11, uT*0.08, uT*0.13) + 3.0)); if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.03), a); }`;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ------------------------------------------------------------------ the ten objects
// Each returns { r, hole, shade } for a unit direction d. hole > 0 is cut away; shade is the brightness (about 1).
// "inner" (optional) is a second, smaller shell inside; "spikes" lists the spikes; "lumps" are loose lumps (object 1's base).
const DEFS = [
  { name: 'Dome', from: 'Fig.-1_Brixner_Trinity_1945.jpg', note: 'A smooth glowing dome, flat underneath, sitting on a ring of lumpy debris; two soft bright patches inside and a few bright specks.',
    make(N, W) {
      const pn = N(11), sp = W(12);
      return { scale: [1.3, 1.0, 1.3], shift: -0.1, f(d) {
        let r = 1 + 0.015 * fbm(pn, d[0] * 3, d[1] * 3, d[2] * 3, 2);
        const y = d[1] * r; let flat = 0; if (y < -0.25) flat = 1;
        let shade = 0.78 + 0.12 * fbm(pn, d[0] * 1.6 + 5, d[1] * 1.6, d[2] * 1.6, 2);
        shade += 0.28 * Math.exp(-((d[0] + 0.25) ** 2 + (d[1] - 0.25) ** 2 + (d[2] - 0.9) ** 2) / 0.06) + 0.22 * Math.exp(-((d[0] - 0.35) ** 2 + (d[1] - 0.05) ** 2 + (d[2] - 0.9) ** 2) / 0.04);
        const c = sp(d[0] * 9, d[1] * 9, d[2] * 9); if (d[1] > -0.1 && c.id < 0.3) shade += 0.55 * (1 - sstep(0.04, 0.09, c.f1));
        if (d[1] < -0.12 && d[1] > -0.3) shade *= 0.82 + 0.12 * Math.abs(fbm(pn, d[0] * 6, 0, d[2] * 6, 2));   // the darker band near the base
        return { r, hole: -1, shade, flat };
      }, flatY: -0.25, lumps: { n: 70, y: -0.27, ring: 1.33, size: [0.07, 0.16], seed: 13 } };
    } },
  { name: 'Rope trick', from: '11.351-1.jpg', note: 'A lumpy, mottled ball of rounded cells with deep dents, two of them torn open; a fringe of bright spikes hanging from its underside.',
    make(N, W) {
      const pn = N(21), cl = W(22);
      return { scale: [1, 1.04, 1], f(d) {
        const w = 0.35 * fbm(pn, d[0] * 1.5 + 9, d[1] * 1.5, d[2] * 1.5, 2), c = cl(d[0] * 1.9 + w, d[1] * 1.9 - w, d[2] * 1.9 + w), e = c.f2 - c.f1;
        let r = 1 + 0.05 * fbm(pn, d[0] * 2.5, d[1] * 2.5, d[2] * 2.5, 3) + 0.035 * sstep(0, 0.35, e);
        let hole = -1, shade = 0.68 + 0.36 * sstep(0.0, 0.3, e) + 0.1 * fbm(pn, d[0] * 5, d[1] * 5, d[2] * 5, 2);
        if (c.id < 0.4) { const k = (1 - sstep(0.05, 0.5, c.f1)) * sstep(0.0, 0.15, e); r -= 0.16 * k; shade *= 1 - 0.3 * k; }   // dents fade out before the cell edge, so there is no cliff
        if (c.id < 0.12) hole = 0.2 - c.f1 + 0.03 * pn(d[0] * 12, d[1] * 12, d[2] * 12);
        return { r, hole, shade };
      }, spikes: { n: 11, band: [-0.82, -0.45], down: 0.75, len: [0.18, 0.42], rad: [0.03, 0.06], seed: 23 } };
    } },
  { name: 'Hollow eye', from: 'uniqueform.jpg', note: 'A ball of shallow sockets with one huge ragged opening; inside it, a second shell with its own holes. Bright spikes below.',
    make(N, W) {
      const pn = N(31), cl = W(32), cl2 = W(34), eye = norm([0.35, 0.12, 0.93]);
      return { f(d) {
        const c = cl(d[0] * 2.3, d[1] * 2.3, d[2] * 2.3);
        let r = 1 + 0.03 * fbm(pn, d[0] * 3, d[1] * 3, d[2] * 3, 2), shade = 0.82 + 0.12 * fbm(pn, d[0] * 4, d[1] * 4, d[2] * 4, 2);
        r -= 0.1 * (1 - sstep(0.05, 0.4, c.f1)); shade -= 0.25 * (1 - sstep(0.05, 0.4, c.f1));
        let hole = c.id < 0.35 ? 0.15 - c.f1 : -1;
        const big = dot(d, eye) - 0.8 + 0.05 * fbm(pn, d[0] * 6, d[1] * 6, d[2] * 6, 2);
        hole = Math.max(hole, big * 1.4); r -= 0.12 * sstep(-0.18, 0, big);
        return { r, hole, shade };
      }, inner: { r: 0.66, f(d) { const c = cl2(d[0] * 3, d[1] * 3, d[2] * 3); return { r: 1 - 0.08 * (1 - sstep(0.05, 0.35, c.f1)), hole: c.id < 0.45 ? 0.16 - c.f1 : -1, shade: 0.75 + 0.3 * sstep(0, 0.3, c.f2 - c.f1) }; } },
      spikes: { n: 9, band: [-0.85, -0.5], down: 0.6, len: [0.2, 0.4], rad: [0.035, 0.065], seed: 33 } };
    } },
  { name: 'Two lenses', from: 'OIP.webp', note: 'A speckled ball with two large shallow lens-shaped hollows; thick, blunt jets bulging from its lower side.',
    make(N, W) {
      const pn = N(41), sp = W(42), L1 = norm([-0.72, 0.08, 0.68]), L2 = norm([0.72, 0.08, 0.68]);
      return { scale: [1, 0.96, 1], f(d) {
        let r = 1 + 0.012 * fbm(pn, d[0] * 4, d[1] * 4, d[2] * 4, 2), shade = 0.82 + 0.12 * fbm(pn, d[0] * 3, d[1] * 3, d[2] * 3, 3);
        for (const L of [L1, L2]) { const a = dot(d, L), inL = sstep(0.86, 0.92, a); r -= 0.09 * inL; shade += -0.1 * inL + 0.22 * Math.exp(-((a - 0.86) ** 2) / 0.0012); }
        const c = sp(d[0] * 10, d[1] * 10, d[2] * 10); if (c.id < 0.45) shade += 0.7 * (1 - sstep(0.03, 0.08, c.f1));
        return { r, hole: -1, shade };
      }, jets: [[-0.85, -0.45, 0.25, 0.42, 0.11], [0.85, -0.42, 0.25, 0.4, 0.1], [0.15, -1, 0.15, 0.3, 0.06], [-0.2, -0.95, 0.35, 0.22, 0.05]] };
    } },
  { name: 'Pocked', from: '11.351-1.jpg and uniqueform.jpg', note: 'A ball covered all over in small round craters with raised, bright lips; no holes; three thin spikes below.',
    make(N, W) {
      const pn = N(51), cl = W(52);
      return { f(d) {
        const c = cl(d[0] * 4.6, d[1] * 4.6, d[2] * 4.6), k = 1 - sstep(0.04, 0.38, c.f1), lip = Math.exp(-((c.f1 - 0.36) ** 2) / 0.004);
        const r = 1 + 0.02 * fbm(pn, d[0] * 2, d[1] * 2, d[2] * 2, 2) - 0.06 * k + 0.012 * lip;
        return { r, hole: -1, shade: 0.78 - 0.32 * k + 0.3 * lip + 0.08 * fbm(pn, d[0] * 6, d[1] * 6, d[2] * 6, 2) };
      }, spikes: { n: 3, band: [-0.95, -0.8], down: 0.9, len: [0.35, 0.5], rad: [0.02, 0.03], seed: 53 } };
    } },
  { name: 'Cage', from: 'the holes in uniqueform.jpg, taken further', note: 'A shell eaten away to a web of thick ribs, with a bright, mottled core showing through.',
    make(N, W) {
      const pn = N(61), cl = W(62), pc = N(64);
      return { f(d) {
        const c = cl(d[0] * 2.0, d[1] * 2.0, d[2] * 2.0), e = c.f2 - c.f1;
        const r = 1 + 0.04 * fbm(pn, d[0] * 3, d[1] * 3, d[2] * 3, 2) + 0.05 * (1 - sstep(0, 0.2, e));
        return { r, hole: (e - 0.13 + 0.03 * fbm(pn, d[0] * 8, d[1] * 8, d[2] * 8, 2)) * 1.2, shade: 0.7 + 0.4 * (1 - sstep(0, 0.13, e)) };
      }, inner: { r: 0.48, lum: 1.25, f(d) { return { r: 1 + 0.06 * fbm(pc, d[0] * 3, d[1] * 3, d[2] * 3, 2), hole: -1, shade: 0.85 + 0.3 * fbm(pc, d[0] * 5, d[1] * 5, d[2] * 5, 3) }; } } };
    } },
  { name: 'Urchin', from: 'the spikes in 11.351-1.jpg, all over', note: 'A swollen, lumpy, mottled ball bristling all over with spikes along its surface normals.',
    make(N, W) {
      const pn = N(71);
      return { f(d) {
        const r = 1 + 0.09 * fbm(pn, d[0] * 2.2, d[1] * 2.2, d[2] * 2.2, 3);
        return { r, hole: -1, shade: 0.72 + 0.35 * (0.5 + fbm(pn, d[0] * 4 + 3, d[1] * 4, d[2] * 4, 3)) };
      }, spikes: { n: 48, band: [-1, 1], down: 0, len: [0.12, 0.34], rad: [0.018, 0.04], seed: 73 } };
    } },
  { name: 'Blistered', from: 'the bulges in OIP.webp and 11.351-1.jpg', note: 'A ball swollen with rounded blisters; some have burst, leaving round holes at their tops.',
    make(N, W) {
      const pn = N(81), cl = W(82);
      return { f(d) {
        const c = cl(d[0] * 2.6, d[1] * 2.6, d[2] * 2.6), q = Math.min(1, c.f1 / 0.46), b = c.id < 0.75 ? Math.sqrt(1 - q * q) * sstep(0, 0.1, c.f2 - c.f1 + 0.02) : 0;   // round-topped blisters
        const r = 1 + 0.015 * fbm(pn, d[0] * 4, d[1] * 4, d[2] * 4, 2) + 0.13 * b;
        return { r, hole: c.id < 0.35 ? 0.12 - c.f1 + 0.02 * pn(d[0] * 14, d[1] * 14, d[2] * 14) : -1, shade: 0.62 + 0.45 * b + 0.08 * fbm(pn, d[0] * 6, d[1] * 6, d[2] * 6, 2) };
      }, spikes: { n: 5, band: [-0.9, -0.6], down: 0.8, len: [0.15, 0.3], rad: [0.03, 0.05], seed: 83 } };
    } },
  { name: 'Torn', from: '11.351-1.jpg and uniqueform.jpg', note: 'A misshapen, bulging spheroid with ragged tears in it; four long, thin spikes hanging straight down.',
    make(N, W) {
      const pn = N(91), pt = N(92);
      return { scale: [1.15, 0.92, 1.0], f(d) {
        const r = 1 + 0.17 * fbm(pn, d[0] * 1.3, d[1] * 1.3, d[2] * 1.3, 3);
        const t = fbm(pt, d[0] * 2.6, d[1] * 2.6, d[2] * 2.6, 4);
        return { r: r - 0.08 * sstep(0.12, 0.3, t), hole: (t - 0.27) * 0.8, shade: 0.75 + 0.3 * (0.5 + fbm(pn, d[0] * 5, d[1] * 5, d[2] * 5, 2)) - 0.2 * sstep(0.1, 0.27, t) };
      }, spikes: { n: 4, band: [-0.95, -0.75], down: 0.95, len: [0.5, 0.75], rad: [0.02, 0.035], seed: 93 } };
    } },
  { name: 'Twin skin', from: 'uniqueform.jpg and 11.351-1.jpg', note: 'An outer skin with large ragged holes over a second, brighter skin with smaller holes; spikes below and to the sides.',
    make(N, W) {
      const pn = N(101), cl = W(102), cl2 = W(104);
      return { f(d) {
        const c = cl(d[0] * 1.7, d[1] * 1.7, d[2] * 1.7);
        const r = 1 + 0.035 * fbm(pn, d[0] * 3, d[1] * 3, d[2] * 3, 2) - 0.08 * (1 - sstep(0.1, 0.45, c.f1));
        return { r, hole: c.id < 0.85 ? 0.36 - c.f1 + 0.04 * fbm(pn, d[0] * 7, d[1] * 7, d[2] * 7, 2) : -1, shade: 0.72 + 0.25 * sstep(0.2, 0.5, c.f1) };
      }, inner: { r: 0.74, lum: 1.2, f(d) { const c = cl2(d[0] * 3.2, d[1] * 3.2, d[2] * 3.2); return { r: 1 + 0.03 * fbm(pn, d[0] * 4 + 7, d[1] * 4, d[2] * 4, 2), hole: c.id < 0.5 ? 0.14 - c.f1 : -1, shade: 0.8 + 0.25 * sstep(0, 0.25, c.f2 - c.f1) }; } },
      spikes: { n: 8, band: [-0.85, -0.2], down: 0.45, len: [0.2, 0.4], rad: [0.03, 0.055], seed: 103 } };
    } },
];

// ------------------------------------------------------------------ A6: object 11, a composite of objects 2–10, on a finer mesh
// The sphere is shared out into nine patches, one per object: six round the middle, one on top, two underneath. In each patch the surface
// (shape, holes, brightness) is that object's own, made with the same noise as in objects 2–10, so a patch looks like a piece of it.
// Where patches meet, the shapes, holes and brightness blend over a ragged border. Object 3's opening and one of object 4's lenses are turned
// to face the middle of their patches; so is object 10's side with the most holes (its side facing the back has almost none). Spikes and jets are kept where their own object's patch is. The inner shells of objects 3, 6 and 10 blend into one.
DEFS.push({ name: 'Composite', from: 'objects 2–10 together', hiRes: true,
  note: 'Objects 2–10 on one finer sphere (about six times as many points): nine patches, each a piece of one of them, blending into each other; their spikes, jets and inner shells where their patches are.',
  make(N, W) {
    const D = Math.PI / 180;
    // [index in DEFS, patch centre azimuth (degrees, from the front toward +x), elevation (degrees), azimuth that object's feature faces, or null]
    const P = [[2, 20.6, 7, 20.6], [5, 80.6, 7, null], [4, 140.6, 7, null], [9, 200.6, 7, 70], [7, 260.6, 7, null], [3, 320.6, 7, -46.6],
               [6, 0, 90, null], [1, 0, -48, null], [8, 180, -48, null]];
    const subs = P.map((p) => DEFS[p[0]].make(N, W));
    const C = P.map((p) => [Math.sin(p[1] * D) * Math.cos(p[2] * D), Math.sin(p[2] * D), Math.cos(p[1] * D) * Math.cos(p[2] * D)]);
    const TH = P.map((p) => (p[3] === null ? 0 : (p[3] - p[1]) * D));
    const rot = (d, t) => { const c = Math.cos(t), s = Math.sin(t); return [d[0] * c + d[2] * s, d[1], -d[0] * s + d[2] * c]; };   // turn about the vertical axis by t
    const pw = N(111), K = 16, n = P.length, e = new Float64Array(n), w = new Float64Array(n);
    function weights(d) {                                                     // how much of each patch is at d (sums to 1); ragged borders
      let mx = -1e9;
      for (let i = 0; i < n; i++) { e[i] = K * (dot(d, C[i]) + 0.07 * fbm(pw, d[0] * 2.2 + i * 7.3, d[1] * 2.2, d[2] * 2.2, 2)); if (e[i] > mx) mx = e[i]; }
      let s = 0; for (let i = 0; i < n; i++) { w[i] = Math.exp(e[i] - mx); s += w[i]; }
      for (let i = 0; i < n; i++) w[i] /= s; return w;
    }
    const radial = (sc, d) => (sc ? Math.hypot(sc[0] * d[0], sc[1] * d[1], sc[2] * d[2]) : 1);   // keeps the squash of objects 2, 4 and 9
    const INN = [0, 1, 3];                                                    // the patches with inner shells: objects 3, 6 and 10
    // spikes: each object's own, three times as many made, kept only where its patch is
    const spikeList = [], jets = [];
    P.forEach((p, i) => {
      const s = subs[i].spikes; if (!s) return;
      const R = rnd(s.seed), m = s.n * 3;
      for (let j = 0; j < m; j++) {
        let d;
        if (s.band[0] <= -1 && s.band[1] >= 1) { const y = 1 - 2 * (j + 0.5) / m, a = j * 2.39996 + R() * 0.3, q = Math.sqrt(1 - y * y); d = [Math.cos(a) * q, y, Math.sin(a) * q]; }
        else { const y = s.band[0] + (s.band[1] - s.band[0]) * R(), a = R() * Math.PI * 2, q = Math.sqrt(1 - y * y); d = [Math.cos(a) * q, y, Math.sin(a) * q]; }
        const len = s.len[0] + (s.len[1] - s.len[0]) * R(), rad = s.rad[0] + (s.rad[1] - s.rad[0]) * R();
        const dir = norm([d[0] * (1 - s.down), d[1] * (1 - s.down) - s.down, d[2] * (1 - s.down)]);
        const dc = rot(d, -TH[i]); if (weights(dc)[i] > 0.5) spikeList.push({ d: dc, dir: rot(dir, -TH[i]), len, rad });
      }
    });
    P.forEach((p, i) => { for (const j of subs[i].jets || []) { const dc = rot(norm(j.slice(0, 3)), -TH[i]); if (weights(dc)[i] > 0.3) jets.push([dc[0], dc[1], dc[2], j[3], j[4]]); } });
    return {
      f(d) {
        const wt = weights(d); let r = 0, hole = 0, shade = 0, s = 0;
        for (let i = 0; i < n; i++) {
          if (wt[i] < 0.002) continue;
          const dd = rot(d, TH[i]), o = subs[i].f(dd), k = wt[i];
          r += k * o.r * radial(subs[i].scale, dd); hole += k * o.hole; shade += k * o.shade; s += k;
        }
        return { r: r / s, hole: hole / s, shade: shade / s };
      },
      inner: { r: 1, f(d) {                                                   // the three inner shells, shared out among themselves the same way
        weights(d); let mx = -1e9; for (const i of INN) mx = Math.max(mx, e[i]);
        let r = 0, hole = 0, shade = 0, s = 0;
        for (const i of INN) {
          const k = Math.exp(e[i] - mx); if (k < 0.002) continue;
          const dd = rot(d, TH[i]), inn = subs[i].inner, o = inn.f(dd);
          r += k * o.r * inn.r; hole += k * o.hole; shade += k * o.shade * (inn.lum || 1); s += k;
        }
        return { r: r / s, hole: hole / s, shade: shade / s };
      } },
      spikeList, jets,
    };
  } });

// the finer sphere for object 11: welded with a number key (faster than A5's text key at this size)
function baseSphereFine(detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position.array;
  const map = new Map(), dirs = [], idx = new Uint32Array(p.length / 3);
  for (let i = 0; i < p.length / 3; i++) {
    const x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2];
    const key = (Math.round(x * 1e4) + 16384) * 1073741824 + (Math.round(y * 1e4) + 16384) * 32768 + (Math.round(z * 1e4) + 16384);
    let v = map.get(key); if (v === undefined) { v = dirs.length / 3; map.set(key, v); dirs.push(x, y, z); }
    idx[i] = v;
  }
  g.dispose();
  return { dirs: new Float32Array(dirs), index: idx };
}
const FINE_DETAIL = 200;                                                      // A5's objects use 80: about 64,000 points; this is about 400,000

// ------------------------------------------------------------------ build one object
function shellMesh(base, f, scale, radius, flatY, mats) {
  const n = base.dirs.length / 3, pos = new Float32Array(n * 3), hole = new Float32Array(n), shade = new Float32Array(n);
  const sc = scale || [1, 1, 1];
  for (let i = 0; i < n; i++) {
    const d = [base.dirs[3 * i], base.dirs[3 * i + 1], base.dirs[3 * i + 2]], o = f(d);
    let x = d[0] * o.r * radius * sc[0], y = d[1] * o.r * radius * sc[1], z = d[2] * o.r * radius * sc[2];
    if (flatY !== undefined && y < flatY) y = flatY + (y - flatY) * 0.04;       // object 1: the flat underside
    pos[3 * i] = x; pos[3 * i + 1] = y; pos[3 * i + 2] = z; hole[i] = o.hole; shade[i] = o.shade;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aHole', new THREE.BufferAttribute(hole, 1)); g.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  g.setIndex(new THREE.BufferAttribute(base.index, 1)); g.computeVertexNormals();
  return { mesh: new THREE.Mesh(g, mats), surf: (d) => { const o = f(d); return [d[0] * o.r * radius * sc[0], d[1] * o.r * radius * sc[1], d[2] * o.r * radius * sc[2]]; } };
}
function build(def, base, matSkin, matInner, matSpike, glowTex) {
  const W = (s) => worley(s), N = (s) => perlin(s), o = def.make(N, W), grp = new THREE.Group(), body = new THREE.Group();
  const SEG = def.hiRes ? 24 : 14;                                            // A6: object 11's spikes and jets are rounder too
  const sh = shellMesh(base, o.f, o.scale, 1, o.flatY, matSkin); body.add(sh.mesh);
  if (o.inner) { const m = matInner.clone(); m.uniforms.uLum.value = def.hiRes ? matInner.uniforms.uLum.value : 0.9 * (o.inner.lum || 1); /* A6: object 11's inner shell keeps its plasma brightness */ body.add(shellMesh(base, o.inner.f, o.scale, o.inner.r, undefined, m).mesh); }
  const R = rnd(o.spikes ? o.spikes.seed : 1);
  if (o.spikes) {
    const s = o.spikes;
    for (let i = 0; i < s.n; i++) {
      let d;
      if (s.band[0] <= -1 && s.band[1] >= 1) { const y = 1 - 2 * (i + 0.5) / s.n, a = i * 2.39996 + R() * 0.3, q = Math.sqrt(1 - y * y); d = [Math.cos(a) * q, y, Math.sin(a) * q]; }
      else { const y = s.band[0] + (s.band[1] - s.band[0]) * R(), a = R() * Math.PI * 2, q = Math.sqrt(1 - y * y); d = [Math.cos(a) * q, y, Math.sin(a) * q]; }
      const at = sh.surf(d), len = s.len[0] + (s.len[1] - s.len[0]) * R(), rad = s.rad[0] + (s.rad[1] - s.rad[0]) * R();
      const dir = norm([d[0] * (1 - s.down), d[1] * (1 - s.down) - s.down, d[2] * (1 - s.down)]);
      const cg = new THREE.ConeGeometry(rad, len, SEG, 1, true); cg.translate(0, len / 2, 0);
      const sp = new THREE.Mesh(cg, matSpike); sp.position.set(at[0] - d[0] * 0.03, at[1] - d[1] * 0.03, at[2] - d[2] * 0.03);
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir[0], dir[1], dir[2])); body.add(sp);
    }
  }
  if (o.spikeList) for (const s of o.spikeList) {                            // A6: object 11's spikes, already placed
    const at = sh.surf(s.d), cg = new THREE.ConeGeometry(s.rad, s.len, SEG, 1, true); cg.translate(0, s.len / 2, 0);
    const sp = new THREE.Mesh(cg, matSpike); sp.position.set(at[0] - s.d[0] * 0.03, at[1] - s.d[1] * 0.03, at[2] - s.d[2] * 0.03);
    sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(s.dir[0], s.dir[1], s.dir[2])); body.add(sp);
  }
  if (o.jets) for (const j of o.jets) {                                      // object 4: blunt, bulging jets
    const d = norm(j.slice(0, 3)), at = sh.surf(d), cg = new THREE.CapsuleGeometry(j[4], j[3], def.hiRes ? 12 : 8, def.hiRes ? 24 : 16);
    const p = cg.attributes.position; const pj = perlin(Math.round(j[3] * 1000));
    const half = j[3] / 2 + j[4];
    for (let i = 0; i < p.count; i++) { const taper = 1.25 - 0.55 * (p.getY(i) + half) / (2 * half), k = taper * (1 + 0.35 * pj(p.getX(i) * 7, p.getY(i) * 7, p.getZ(i) * 7)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    cg.computeVertexNormals(); cg.translate(0, j[3] / 2, 0);
    const m = new THREE.Mesh(cg, matSpike); m.position.set(at[0] - d[0] * 0.08, at[1] - d[1] * 0.08, at[2] - d[2] * 0.08);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0], d[1], d[2])); body.add(m);
  }
  if (o.lumps) {                                                             // object 1: the ring of debris under the dome
    const L = o.lumps, RL = rnd(L.seed), lg = new THREE.IcosahedronGeometry(1, 2), lp = lg.attributes.position, pl = perlin(L.seed);
    for (let i = 0; i < lp.count; i++) { const k = 1 + 0.3 * pl(lp.getX(i) * 2.5, lp.getY(i) * 2.5, lp.getZ(i) * 2.5); lp.setXYZ(i, lp.getX(i) * k, lp.getY(i) * k, lp.getZ(i) * k); }
    lg.computeVertexNormals();
    for (let i = 0; i < L.n; i++) {
      const a = RL() * Math.PI * 2, rr = L.ring * (0.9 + 0.2 * RL()), s = L.size[0] + (L.size[1] - L.size[0]) * RL();
      const m = new THREE.Mesh(lg, matSpike); m.scale.set(s * (1 + 0.4 * RL()), s * 0.8, s); m.rotation.set(RL() * 6, RL() * 6, RL() * 6);
      m.position.set(Math.cos(a) * rr, L.y + s * 0.5 - 0.02, Math.sin(a) * rr); body.add(m);
    }
  }
  if (o.shift) body.position.y = o.shift;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, opacity: 0.32 }));
  glow.scale.set(3.6, 3.6, 1); glow.renderOrder = -1; grp.add(glow);
  grp.add(body); grp.userData.body = body;
  return grp;
}

// ------------------------------------------------------------------ the evaluation view
function create(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
  const tint = new THREE.Color(0.95, 0.95, 0.93);
  const uni = (lum, back, rim) => ({ uLum: { value: lum }, uBack: { value: back }, uRim: { value: rim }, uTint: { value: tint } });
  const matSkin = new THREE.ShaderMaterial({ vertexShader: SKIN_VS, fragmentShader: SKIN_FS, uniforms: uni(1.15, 0.42, 0.35), side: THREE.DoubleSide });
  const matInner = new THREE.ShaderMaterial({ vertexShader: SKIN_VS, fragmentShader: SKIN_FS, uniforms: uni(0.9, 0.5, 0.3), side: THREE.DoubleSide });
  const SPIKE_VS = `varying float vHole; varying float vShade; varying vec3 vN; varying vec3 vV;
void main(){ vHole = -1.0; vShade = 1.0; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalMatrix*normal; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`;
  const matSpike = new THREE.ShaderMaterial({ vertexShader: SPIKE_VS, fragmentShader: SPIKE_FS, uniforms: { uLum: { value: 1.08 }, uTint: { value: tint } }, side: THREE.DoubleSide });
  const glowTex = glowTexture();
  const t0 = performance.now();   // A7 (items 37, 38): one object; objects 1–10 are not built as meshes any more (their recipes still make the composite)
  const placeholder = () => { const g = new THREE.Group(); g.userData.body = new THREE.Group(); g.userData.pending = true; return g; };
  const objs = DEFS.map(() => placeholder());
  const buildMs = performance.now() - t0;
  objs.forEach((o) => { o.visible = false; scene.add(o); });
  const fine = { ms: 0, points: 0 };
  // A6: the plasma materials (object 11 only). PL holds the settings; plasmaSet() puts them into every plasma material (the inner shell's is a copy).
  const PL = { t: 0, lum: 1.0, inner: 6.0, dark: 0, hot: 1.0, veil: 0, gain: 1 };   // A7 (item 35): no noise on the opacity (no dark dense patches, no veil); the light inside very bright (A6: 2)
  const plu = (lum, back, rim) => ({ uLum: { value: lum }, uBack: { value: back }, uRim: { value: rim }, uDark: { value: PL.dark }, uHot: { value: 1 }, uT: { value: 0 }, uTint: { value: tint }, uAlpha: { value: 1 } });
  const matPlasma = new THREE.ShaderMaterial({ vertexShader: PLASMA_VS, fragmentShader: PLASMA_FS, uniforms: plu(PL.lum, 0.42, 0.5), side: THREE.DoubleSide, transparent: true });
  matPlasma.uniforms.uAlpha.value = 0.85;   // A11 (item 56): "a little less opaque" (A10: 1, fully opaque); you see the bright inner shell faintly through it
  const matPlasmaIn = new THREE.ShaderMaterial({ vertexShader: PLASMA_VS, fragmentShader: PLASMA_FS, uniforms: plu(PL.inner, 0.7, 0.3), side: THREE.DoubleSide });
  const PSPIKE_VS = PLASMA_VS.replace('attribute float aHole; attribute float aShade;', '').replace('vHole = aHole; vShade = aShade;', 'vHole = -1.0; vShade = 1.0;');
  const matPlasmaSpike = new THREE.ShaderMaterial({ vertexShader: PSPIKE_VS, fragmentShader: PLASMA_FS, uniforms: plu(1.1, 0.6, 0.0), side: THREE.DoubleSide });   // spikes and jets: plasma too
  const VEIL_VS = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
  const matVeil = new THREE.ShaderMaterial({ vertexShader: VEIL_VS, fragmentShader: VEIL_FS, uniforms: { uT: { value: 0 }, uVeil: { value: PL.veil } }, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  let plasmaMats = [];
  function plasmaSet(t, gain) {
    PL.t = t; PL.gain = gain === undefined ? 1 : gain;
    for (const m of plasmaMats) {
      m.uniforms.uT.value = t;
      if (m.uniforms.uDark) { m.uniforms.uDark.value = PL.dark; m.uniforms.uHot.value = PL.hot; m.uniforms.uLum.value = m.userData.base * PL.gain; }
      else m.uniforms.uVeil.value = PL.veil;
    }
  }
  function ensure(i) {
    if (!objs[i].userData.pending || !DEFS[i].hiRes) return;
    const t = performance.now(), b = baseSphereFine(FINE_DETAIL), o = build(DEFS[i], b, matPlasma, matPlasmaIn, matPlasmaSpike, glowTex);
    // A6: the veil of dense plasma, a copy of the skin's shape shrunk to 0.9, between the skin and the inner shell
    const skin = o.userData.body.children[0], vg = new THREE.BufferGeometry(), vp = skin.geometry.attributes.position.array.slice();
    for (let k = 0; k < vp.length; k++) vp[k] *= 0.9;
    vg.setAttribute('position', new THREE.BufferAttribute(vp, 3)); vg.setIndex(skin.geometry.index);
    const veil = new THREE.Mesh(vg, matVeil); veil.renderOrder = 1; veil.visible = false;   /* A7 (item 35): the veil is off */ o.userData.body.add(veil); o.userData.veil = veil;
    plasmaMats = [];
    o.traverse((m) => { if (m.material && m.material.uniforms && m.material.uniforms.uT) { if (!plasmaMats.includes(m.material)) { if (m.material.uniforms.uLum) m.material.userData.base = m.material.uniforms.uLum.value; plasmaMats.push(m.material); } } });
    fine.ms = performance.now() - t; fine.points = b.dirs.length / 3;
    scene.remove(objs[i]); objs[i] = o; scene.add(o);
  }
  /** A6 ("Can I see this in context"): object 11 for the ride's room: built if need be; a copy of its body sharing its shapes and materials (no halo) */
  function compositeForRoom() {
    const i = DEFS.findIndex((d) => d.hiRes); ensure(i);
    const body = objs[i].userData.body.clone(); body.rotation.set(0, 0, 0); body.position.set(0, 0, 0);
    // its holes and radius by direction (256 x 128, laid out as the ride's direction map): r = radius (1 = the unit sphere), g = 1 in a hole
    const o = DEFS[i].make((s) => perlin(s), (s) => worley(s)), MW = 256, MH = 128, map = new Float32Array(MW * MH * 4);
    for (let j = 0; j < MH; j++) for (let k = 0; k < MW; k++) {
      const ph = ((k + 0.5) / MW - 0.5) * Math.PI * 2, th = (j + 0.5) / MH * Math.PI, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)], v = o.f(d), q = (j * MW + k) * 4;
      map[q] = v.r; map[q + 1] = Math.min(1, Math.max(0, v.hole * 25 + 0.5)); map[q + 3] = 1;
    }
    return { body, skin: body.children[0], inner: body.children[1], veil: body.userData.veil || body.children.find((m) => m.material === matVeil), map, MW, MH, plasmaSet, PL, PNOISE };
  }
  const S = { cur: DEFS.findIndex((d) => d.hiRes), all: false, spin: true, yaw: 0.0, pitch: 0.12, dist: 5.2, turn: 0 };
  const COLS = 6, GAP = 2.9;                                                  // A6: six across (A5: five), for eleven
  function layout() {
    S.all = false; S.cur = DEFS.findIndex((d) => d.hiRes); ensure(S.cur);   // A7 (item 37): only the composite is ever shown
    objs.forEach((o, i) => {
      o.visible = S.all || i === S.cur;
      if (S.all) o.position.set((i % COLS - (COLS - 1) / 2) * GAP, (i < COLS ? 1 : -1) * GAP * 0.55, 0); else o.position.set(0, 0, 0);
    });
  }
  layout();
  let W = 2, H = 2;
  function sizeExact(w, h) { W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  function resize(cssW, cssH, pr) { sizeExact(Math.max(2, Math.round(cssW * pr)), Math.max(2, Math.round(cssH * pr))); }
  function placeCamera() {
    const th = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    let dist = Math.max(1.45 / th, 1.45 / th / camera.aspect) * S.dist / 5.2;     // one object: about 2.9 units fit both ways
    if (S.all) { const need = ((COLS - 1) * GAP / 2 + 1.9) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.aspect, needV = (GAP * 1.1 + 1.6) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2); dist = Math.max(need, needV) * S.dist / 5.2; }
    const cp = Math.cos(S.pitch);
    camera.position.set(Math.sin(S.yaw) * cp * dist, Math.sin(S.pitch) * dist, Math.cos(S.yaw) * cp * dist); camera.lookAt(0, 0, 0);
  }
  let plasmaT = 0;
  function render(dt) {
    if (S.spin) S.turn += (dt || 0) * 0.25;                                   // turntable: one turn in about 25 s
    plasmaT += dt || 0; plasmaSet(plasmaT, 1);                               // A6: the plasma churns even when the turntable is stopped
    for (const o of objs) o.userData.body.rotation.y = S.turn;
    placeCamera(); renderer.render(scene, camera);
  }
  function labels() {                                                         // screen positions (0–1) of each visible object's name, under it
    const v = new THREE.Vector3();
    return objs.map((o, i) => { if (!o.visible) return null; v.set(o.position.x, o.position.y - 1.45, o.position.z).project(camera); return { i, x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }).filter(Boolean);
  }
  function pick(fx, fy) {                                                     // fx, fy 0–1 across the canvas: which object is nearest the point (overview only)
    if (!S.all) return -1; let best = -1, bd = 1e9; const v = new THREE.Vector3();
    objs.forEach((o, i) => { v.copy(o.position).project(camera); const d = Math.hypot((v.x + 1) / 2 - fx, ((1 - v.y) / 2 - fy) * H / W); if (d < bd) { bd = d; best = i; } });
    return bd < 0.12 ? best : -1;
  }
  return {
    S, DEFS, objs, renderer, buildMs, fine, render, PL, plasmaSet, compositeForRoom, resize, sizeExact, labels, pick,
    select(i) { S.cur = (i + DEFS.length) % DEFS.length; S.all = false; layout(); },
    setAll(on) { S.all = on; layout(); },
    orbit(dx, dy) { S.yaw -= dx * 0.006; S.pitch = Math.max(-1.3, Math.min(1.3, S.pitch + dy * 0.006)); },
    zoom(k) { S.dist = Math.max(2.2, Math.min(14, S.dist * k)); },
    resetView() { S.yaw = 0; S.pitch = 0.12; S.dist = 5.2; },
  };
}
return { create, DEFS };
})();
