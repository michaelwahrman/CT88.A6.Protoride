/* CT85.A11.Edgerton — the picture: CT82's hallway (brick, low ceiling, bulbs, pipes, the track), a corner, the high-windowed room
 * with its smoke and sun shafts, the black ever-changing object with the pulsing light inside it, the tunnel that drops into the pit,
 * and CT82's film look (monochrome, flicker, weave, bloom, vignette).
 * Textures, brick wall builder, light-shaft shader and film passes are taken from CT82.A7.Laboratory_gl.js.
 * three.js r186 (bundled in lib/). Nothing is loaded from outside.
 * A2 (items 10-14): the car speeds up downhill and shakes much more; the windows are a quarter as wide; the object spins fast, is
 * mostly a quarter of A1's size and jumps in size now and then; a product of 5 signed Perlin noises lets its light through in shades;
 * radiation warning signs on the room's walls.
 * A3 (items 15-21): 4D Perlin turbulence in the smoke and a smoke amount knob; the object's light in colour by the way it leaves;
 * half the light; wilder size jumps; spinning very fast (motion-blurred); a new route after the room: half the drop, a corner,
 * a very dark open space, a curve, another drop, a curve, then a steep, slow chain lift with jerks.
 * (c) 2026 Michael Wahrman. All rights reserved.
 */
'use strict';
(function (global) {
const V3 = THREE.Vector3;

// ------------------------------------------------------------------ layout (metres; y up)
const ROOM = { x0: -16, x1: 16, z0: -16, z1: 16, h: 32 };     // the room: 32 m square, 32 m high
const OBJ = { x: 0, y: 6.5, z: 0, R: 3.0 };                    // the object
const CH = 5.5;                                                // corridor height (CT82's)
const TUN = { z0: 4, z1: 8, h: 4.6, xFlat: -28, slope: 0.625, xEnd: -38 };   // tunnel: flat to x -28, then 32° down to x -38 (A3: 6.25 m, half of A1/A2's 12.5 m in the tunnel)
const PIT = { x: -42, z: -45, r: 40, top: 62, bottom: -200 };  // A4: roof raised from 30 to 62 m for the taller lift (item 28)  // A3: the very dark open space, a round shaft 80 m across; the tunnel comes out of its wall at z -5
const Y1 = -TUN.slope * (TUN.xFlat - TUN.xEnd);                   // A3: floor level after the first drop (-6.25 m)
const HEART = { period: 2.6 };                                 // seconds per beat (a resting heart is about 0.8–1 s)

// ------------------------------------------------------------------ CT82 procedural textures (canvas)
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
  for (let r = 0; r < rows; r++) for (let c = -1; c < 7; c++) { const v = Math.round(R(70, 120)); g.fillStyle = `rgb(${v},${v - 2},${v - 5})`; g.fillRect(c * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 4, bh - 4); }
  grime(g, w, h, 300, 0.12);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${R(0.05, 0.2)})`; g.fillRect(R(0, w), 0, R(2, 14), h); }
});
const texFloor = () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#4a4844'; g.fillRect(0, 0, w, h);
  const n = 16, pw = w / n;
  for (let i = 0; i < n; i++) for (let y = 0; y < h;) { const l = R(150, 600), v = Math.round(R(55, 95)); g.fillStyle = `rgb(${v},${v - 3},${v - 7})`; g.fillRect(i * pw + 1, y + 1, pw - 2, l - 2); y += l; }
  grime(g, w, h, 500, 0.18);
});
const texWind = () => canvasTex(128, 512, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const cols = 6, rows = 14, pw = w / cols, ph = h / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const broken = Math.random() < 0.06, v = broken ? 255 : Math.round(R(150, 235)); g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(c * pw + 2, r * ph + 2, pw - 4, ph - 4);
    if (!broken && Math.random() < 0.3) { g.fillStyle = `rgba(0,0,0,${R(0.2, 0.6)})`; g.fillRect(c * pw + 2, r * ph + 2, pw - 4, ph - 4); }
  }
}, null);

/** A2 (item 14): the radiation warning sign: a black trefoil on yellow, drawn from its usual geometry
 *  (centre disc radius R; three 60° blades from 1.5 R to 5 R, 120° apart, one pointing down). No words. */
const texTrefoil = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f1c40f'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#111'; g.lineWidth = 10; g.strokeRect(9, 9, w - 18, h - 18);
  const cx = w / 2, cy = h / 2 + 4, Rr = 18;
  g.fillStyle = '#111'; g.beginPath(); g.arc(cx, cy, Rr, 0, 7); g.fill();
  for (const c of [90, 210, 330]) {            // blade centres, degrees, screen y down: 90 = straight down
    const a0 = (c - 30) * Math.PI / 180, a1 = (c + 30) * Math.PI / 180;
    g.beginPath(); g.arc(cx, cy, 5 * Rr, a0, a1); g.arc(cx, cy, 1.5 * Rr, a1, a0, true); g.closePath(); g.fill();
  }
  grime(g, w, h, 60, 0.08);
}, null);

const TONES = { silver: [0.97, 0.99, 1.03], sepia: [1.08, 0.96, 0.80], neutral: [1, 1, 1], cyan: [0.86, 1.0, 1.08] };

// ------------------------------------------------------------------ shaders
const NOISE = `
float hash3(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash3(i+vec3(0,0,0)),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return 0.55*vnoise(p)+0.3*vnoise(p*2.03+3.1)+0.15*vnoise(p*4.1+7.7); }`;
// The object's shape, shared by its surface, its shadow and the light in the smoke, so the beams leave exactly through the holes.
// d = a unit direction from the centre; t = time. shellR: the surface's distance from the centre; holeF > uThr: a hole.
const SHAPE = `
uniform float uT, uR, uThr, uTr, uTsp, uBlur; uniform vec3 uAx;
// A2 (item 13): classic 3D gradient ("Perlin") noise, signed, about -0.9..0.9
vec3 ghash(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return -1.0 + 2.0*fract(sin(p)*43758.5453123); }
float pnoise(vec3 x){ vec3 i = floor(x), f = fract(x), u = f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(mix(dot(ghash(i),f), dot(ghash(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x), mix(dot(ghash(i+vec3(0,1,0)),f-vec3(0,1,0)), dot(ghash(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
             mix(mix(dot(ghash(i+vec3(0,0,1)),f-vec3(0,0,1)), dot(ghash(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x), mix(dot(ghash(i+vec3(0,1,1)),f-vec3(0,1,1)), dot(ghash(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z); }
// A2 (item 13): 5 octaves of signed Perlin noise MULTIPLIED together, each moving fast in time; the product swings wildly.
// Its size (absolute value) is how much of the inner light gets through the skin at that point: 0 = opaque black, 1 = clear.
float transF(vec3 d){ float m = 1.0, fr = 1.7;
  for (int i = 0; i < 5; i++) { float k = float(i); m *= 3.0 * pnoise(d*fr + vec3(uT*uTsp*(1.0+0.45*k), -uT*uTsp*(0.7+0.35*k), uT*uTsp*0.5) + k*17.3); fr *= 2.0; }
  return m; }
float transmit(vec3 d){ return clamp(abs(transF(d))*uTr, 0.0, 1.0); }
float shellR(vec3 d){ return uR * (0.62 + 0.95*fbm(d*1.15 + vec3(0.0, uT*0.11, uT*0.07)) + 0.18*vnoise(d*3.1 - vec3(uT*0.16, 0.0, uT*0.09))); }
float holeF(vec3 d){ return vnoise(d*4.2 + vec3(uT*0.055, -uT*0.045, uT*0.065)); }
// A3 (item 20): it spins so fast that one film frame (a 1/48 s shutter) sees it turn through uBlur radians.
// Everything about it is averaged over KB positions across that turn (motion blur): rotB(d, k) = d turned back by part of uBlur about the spin axis.
const int KB = 6;
vec3 rotB(vec3 d, int k){ float a = -uBlur*(float(k)/float(KB-1) - 0.5); float c = cos(a), s = sin(a); return d*c + cross(uAx, d)*s + uAx*dot(uAx, d)*(1.0-c); }
float shellRB(vec3 d){ float r = 0.0; for (int k = 0; k < KB; k++) r += shellR(rotB(d,k)); return r/float(KB); }
// how much light leaves along d, averaged over the shutter: by a hole (1) or through the skin (transmit^2, as A2's beams)
float seeB(vec3 d){ float s = 0.0; for (int k = 0; k < KB; k++) { vec3 e = rotB(d,k); float h = smoothstep(uThr, uThr + 0.035, holeF(e)); s += h >= 1.0 ? 1.0 : max(h, pow(transmit(e), 2.0)); } return s/float(KB); }
float holeB(vec3 d){ float s = 0.0; for (int k = 0; k < KB; k++) s += step(uThr, holeF(rotB(d,k))); return s/float(KB); }
// A3 (item 17): the colour of the light, by the direction it leaves in (in the room, not on the spinning object), changing wildly and fast
vec3 hsv(float h){ return clamp(abs(fract(h + vec3(0.0, 2.0/3.0, 1.0/3.0))*6.0 - 3.0) - 1.0, 0.0, 1.0); }
uniform float uCsp;
vec3 lightCol(vec3 dw){ float h = 1.6*pnoise(dw*1.9 + vec3(uT*uCsp, -uT*uCsp*0.8, uT*uCsp*0.6)) + 0.9*pnoise(dw*4.3 - vec3(uT*uCsp*1.7)) + uT*0.45;
  float sat = smoothstep(0.22, 0.34, pnoise(dw*2.3 + vec3(-uT*uCsp*0.9, uT*uCsp*0.7, uT*uCsp*1.1)));   // A4 (item 22): mostly white; a few patches of intense, fully saturated colour
  return mix(vec3(1.0), hsv(h)*1.5, sat); }`;

// A3 (item 15): 4D Perlin (gradient) noise, x y z and time, signed; turbulence = sum of its absolute value over octaves
const NOISE4 = `
vec4 ghash4(vec4 p){ return -1.0 + 2.0*fract(sin(vec4(dot(p,vec4(127.1,311.7,74.7,51.3)), dot(p,vec4(269.5,183.3,246.1,97.1)), dot(p,vec4(113.5,271.9,124.6,13.7)), dot(p,vec4(41.9,89.3,197.2,231.1))))*43758.5453); }
float pn4c(vec4 i, vec4 f, vec4 o){ return dot(ghash4(i+o), f-o); }
float pnoise4(vec4 x){ vec4 i = floor(x), f = fract(x), u = f*f*f*(f*(f*6.0-15.0)+10.0);
  float r[2];
  for (int w = 0; w < 2; w++) { float fw = float(w);
    float a = mix(pn4c(i,f,vec4(0,0,0,fw)), pn4c(i,f,vec4(1,0,0,fw)), u.x), b = mix(pn4c(i,f,vec4(0,1,0,fw)), pn4c(i,f,vec4(1,1,0,fw)), u.x);
    float c = mix(pn4c(i,f,vec4(0,0,1,fw)), pn4c(i,f,vec4(1,0,1,fw)), u.x), e = mix(pn4c(i,f,vec4(0,1,1,fw)), pn4c(i,f,vec4(1,1,1,fw)), u.x);
    r[w] = mix(mix(a,b,u.y), mix(c,e,u.y), u.z); }
  return mix(r[0], r[1], u.w); }
float turb4(vec4 p, int oct){ float s = 0.0, a = 1.0, n = 0.0; for (int i = 0; i < 3; i++) { if (i >= oct) break; s += a*abs(pnoise4(p)); n += a; a *= 0.5; p = p*2.03 + 1.7; } return s/n; }`;

const OBJ_VS = NOISE + SHAPE + `
varying vec3 vDir;
void main(){ vec3 d = normalize(position); vDir = d; gl_Position = projectionMatrix*modelViewMatrix*vec4(d*shellRB(d), 1.0); }`;
const OBJ_FS = NOISE + SHAPE + `
varying vec3 vDir;
uniform float uGlow; uniform mat3 uRotT;
void main(){ vec3 d = normalize(vDir); if (holeB(d) > 0.99) discard; float g = seeB(d); gl_FragColor = vec4(lightCol(d*uRotT)*g*uGlow, 1.0 - step(0.02, g)); }`;   // A4 (item 22): the light through the skin in the light's colour; alpha 0 marks pixels whose colour the film keeps   // A3: black where opaque through the whole shutter; else the light shows through, blurred by the spin

// A4 (item 22): the object's centre (the core seen through the holes), in the light's colour: mostly white, a few saturated patches; alpha 0 = keep colour
const CORE_VS = `varying vec3 vN; void main(){ vN = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }`;
const CORE_FS = NOISE + SHAPE + `
varying vec3 vN; uniform float uCore;
void main(){ gl_FragColor = vec4(lightCol(normalize(vN))*uCore, 0.0); }`;
const SHAFT_VS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const SHAFT_FS = NOISE + NOISE4 + `
uniform float uI, uT, uTsm; varying vec2 vUv; varying vec3 vW;
void main(){
  float across = pow(max(0.0, sin(3.14159*vUv.x)), 1.6);
  float along = smoothstep(0.0, 0.06, vUv.y) * pow(max(0.0, 1.0 - vUv.y), 1.4);   // max(): CT82 had pow() of a small negative here, NaN, which bloom spread into black blocks
  float n = turb4(vec4(vW*0.16, uT*uTsm), 2);                                    // A3 (item 15): 4D Perlin turbulence
  float a = across * along * (0.1 + 3.2*n*n) * uI;
  gl_FragColor = vec4(vec3(a), 1.0);
}`;

// A6: the composite's direction map for the light in the smoke: its radius (in metres) and the light leaving each way: 1 in a hole,
// less where its veil of dense plasma (the same noise as in evaluation mode, at 0.9 of its radius) hides it
const COMPDIR_FS = (PNOISE) => PNOISE + `
uniform sampler2D uHole; uniform float uCS, uT, uVeil; varying vec2 vUv;
void main(){ vec4 h = texture2D(uHole, vUv); float ph = (vUv.x - 0.5)*6.2831853, th = vUv.y*3.1415927; vec3 d = vec3(sin(th)*cos(ph), cos(th), sin(th)*sin(ph));
  float veil = uVeil*smoothstep(0.42, 0.6, pfb(d*h.r*0.9*1.9 + vec3(-uT*0.11, uT*0.08, uT*0.13) + 3.0));
  gl_FragColor = vec4(h.r*uCS, h.g*(1.0 - veil), 0.0, 1.0); }`;
const POST_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
// A2 (for speed): the object's shape and how much light leaves each way depend only on direction, so they are worked out once a frame
// into a 512 x 256 direction map (r = surface distance, g = light leaving); the smoke pass looks them up. A3: blurred by the spin.
const DIR_FS = NOISE + SHAPE + `
varying vec2 vUv;
void main(){ float ph = (vUv.x - 0.5)*6.2831853, th = vUv.y*3.1415927; vec3 d = vec3(sin(th)*cos(ph), cos(th), sin(th)*sin(ph));
  gl_FragColor = vec4(shellRB(d), seeB(d), 0.0, 1.0); }`;
// A3 (item 17): a second map of the light's colour by direction in the room
const COL_FS = NOISE + SHAPE + `
varying vec2 vUv;
void main(){ float ph = (vUv.x - 0.5)*6.2831853, th = vUv.y*3.1415927; vec3 d = vec3(sin(th)*cos(ph), cos(th), sin(th)*sin(ph));
  gl_FragColor = vec4(lightCol(d), 1.0); }`;
const VOL_FS = NOISE + NOISE4 + SHAPE + `
uniform sampler2D uDir, uCol;
vec2 dirUV(vec3 d){ return vec2(atan(d.z, d.x)/6.2831853 + 0.5, acos(clamp(d.y, -1.0, 1.0))/3.1415927); }
uniform sampler2D uDepth; uniform mat4 uProjInv, uCamWorld; uniform mat3 uRotT; uniform vec3 uCam, uC, uBmin, uBmax; uniform float uI, uSeed, uDen, uTsm, uSat;
varying vec2 vUv;
void main(){
  float z = texture2D(uDepth, vUv).x;
  vec4 v = uProjInv * vec4(vUv*2.0-1.0, z*2.0-1.0, 1.0); v /= v.w;
  vec3 wp = (uCamWorld * vec4(v.xyz, 1.0)).xyz, rd = wp - uCam; float tmax = max(length(rd), 1e-4); rd /= tmax;
  vec3 inv = 1.0/(sign(rd)*max(abs(rd), vec3(1e-5)) + vec3(step(abs(rd), vec3(0.0))*1e-5)), ta = (uBmin-uCam)*inv, tb = (uBmax-uCam)*inv, tn = min(ta,tb), tf = max(ta,tb);
  float t0 = max(max(max(tn.x,tn.y),tn.z), 0.0), t1 = min(min(min(tf.x,tf.y),tf.z), tmax);
  if (t1 <= t0 || uDen <= 0.0) { gl_FragColor = vec4(0.0,0.0,0.0,1.0); return; }
  const int N = 40; float dt = (t1-t0)/float(N);
  float j = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898,78.233)))*43758.5453);
  vec3 acc = vec3(0.0);
  // A3 (item 15): 4D Perlin turbulence, worked out every 4th step and blended between (its features are larger than 4 steps)
  float sA = 0.0, sB = turb4(vec4((uCam + rd*(t0 + j*dt))*0.3, uT*uTsm), 2);
  for (int i = 0; i < N; i++) {
    vec3 p = uCam + rd*(t0 + (float(i)+j)*dt), q = p - uC;
    float k = mod(float(i), 4.0);
    if (k < 0.5) { sA = sB; sB = turb4(vec4((uCam + rd*(t0 + (float(i)+4.0+j)*dt))*0.3, uT*uTsm), 2); } float r = length(q); vec3 dw = q/max(r,1e-4), d = uRotT * dw;   // A2: in the spinning object's own frame
    vec4 o = texture2D(uDir, dirUV(d));
    float lit = r < o.r ? 1.0 : o.g;                                                // inside the object; else what leaves that way
    if (lit < 0.002) continue;
    float smoke = 4.5*mix(sA, sB, k*0.25);                                                            // about A2's average density, but now from 0 (clear) to thick
    vec3 col = mix(vec3(1.0), texture2D(uCol, dirUV(dw)).rgb, uSat);   // A4: mostly white now, so no 1.8 lift          // A3 (item 17)
    acc += col * lit * smoke / (1.0 + r*r*0.06) * dt;
  }
  acc *= uI*uDen; if (any(isnan(acc)) || any(isinf(acc))) acc = vec3(0.0);
  gl_FragColor = vec4(min(acc, vec3(50.0)), 1.0);
}`;
const BRIGHT_FS = `uniform sampler2D uSrc; uniform float uTh; varying vec2 vUv;
void main(){ vec3 c = texture2D(uSrc, vUv).rgb; float l = dot(c, vec3(0.2126,0.7152,0.0722)); gl_FragColor = vec4(c * smoothstep(uTh, uTh*2.5+0.5, l), 1.0); }`;
const BLUR_FS = `uniform sampler2D uSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){ vec3 c = texture2D(uSrc, vUv).rgb*0.227;
  c += (texture2D(uSrc, vUv+uDir*1.385).rgb + texture2D(uSrc, vUv-uDir*1.385).rgb)*0.316;
  c += (texture2D(uSrc, vUv+uDir*3.231).rgb + texture2D(uSrc, vUv-uDir*3.231).rgb)*0.070;
  gl_FragColor = vec4(c, 1.0); }`;
// A3 (item 17): the film stays monochrome except the object's light in the smoke, which keeps its colour in proportion to its share of the pixel
const FINAL_FS = `
uniform sampler2D uSrc, uB1, uB2, uVol; uniform float uT, uExp, uFlick, uWeave, uSeed, uVeil; uniform vec3 uTone; uniform vec2 uRes;
varying vec2 vUv;
void main(){
  vec2 uv = vUv + vec2(sin(uT*1.3)*0.0006, sin(uT*2.1+1.0)*0.0009) * uWeave;
  vec3 vol = texture2D(uVol, uv).rgb; vec4 sc = texture2D(uSrc, uv);
  vec3 kc = vol + sc.rgb*clamp(1.0 - sc.a, 0.0, 1.0);    // A4 (item 22): the coloured part: beams, plus the object's core and skin (alpha 0)
  vec3 c = sc.rgb + texture2D(uB1, uv).rgb*0.9 + texture2D(uB2, uv).rgb*1.1 + vol;
  c += vec3(uVeil);                                      // glare: looking straight at the object washes the whole picture
  float lv = dot(kc, vec3(0.2126,0.7152,0.0722)), lc = max(dot(c, vec3(0.2126,0.7152,0.0722)), 1e-5);
  vec3 chroma = kc / max(max(kc.r, max(kc.g, kc.b)), 1e-5);   // the colour of the object's light, brightest channel = 1
  float w = clamp(lv / lc, 0.0, 1.0);
  c *= uExp * uFlick;
  c = 1.0 - exp(-c);
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  float m = smoothstep(-0.02, 1.02, l);
  m = m*m*(3.0-2.0*m)*0.35 + m*0.65;
  vec3 col = m * mix(uTone, chroma * 1.25, w);
  vec2 q = vUv - 0.5; col *= 1.0 - dot(q*vec2(1.2,1.0), q*vec2(1.2,1.0)) * 1.25;
  float sx = fract(uSeed*0.137); if (uSeed > 0.0 && fract(uSeed*3.7) < 0.08) col *= 1.0 - 0.35*exp(-pow((vUv.x - sx)*uRes.x/1.5, 2.0));
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0/2.2));
  gl_FragColor = vec4(col, 1.0);
}`;

/** the heartbeat: a strong beat and a weaker second one ("lub-dub"), each rising fast and dying slowly; 0.25 .. ~1 */
function heart(t) {
  const ph = (t / HEART.period) % 1, k = (x) => x <= 0 ? 0 : (1 - Math.exp(-x / 0.02)) * Math.exp(-x / 0.11);
  return 0.25 + 1.25 * (k(ph - 0.02) + 0.6 * k(ph - 0.24));
}

// ------------------------------------------------------------------ create
function create(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020202);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  const P = { ride: 0.45, exposure: 0.5, shafts: 0.7, glare: 0.5, smoke: 0.5, olight: 0.5 + Math.log2(1.25) / 4 };   // A10 (item 53): Object light starts at 1.25x (A9: 1x)   // A9 (item 51): olight = the object's light knob; x = 2^((olight-0.5)*4), 0.25x to 4x
  const oMul = () => Math.pow(2, (P.olight - 0.5) * 4);   // A3 (item 16): smoke amount, 0 = off; 0.5 = A2's level (amplitude = 2 x this)
  const look = { smoke: false, shadows: true, tone: 'silver' };   // A10 (item 52): smoke off, shadows on, by default
  const TUNE = { gone: 5, core: 10, light: 433, vol: 0.0583, veil: 1.2, tr: 0.3, tsp: 1.6, glow: 0.35, spin: 10, fall: 1.0, shake: 1.0, csp: 2.0, sat: 1.0, tsm: 0.35, lift: 0.9, chain: 0.7 };   // A3 (item 18): core, light and beams halved; spin 10 turns a second; csp = colour speed, tsm = smoke turbulence speed, lift = chain-lift speed (m/s), chain = seconds between jerks   // A4 (item 23): core, light and beams cut by two thirds (to a third of A3); gone = the object vanishes 1 film frame in this many (0 = never)   // A2: tr = gain on the noise product, tsp = its speed, spin = turns a second          // brightness constants (looked at in the pane, not measured)

  const M = (color, rough = 0.8, metal = 0, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra || {}));
  const add = (geo, mat, x, y, z, parent = scene, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };
  function worldUV(mesh, tile) {
    const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, o = mesh.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + o.x, y = p.getY(i) + o.y, z = p.getZ(i) + o.z, ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ax >= ay && ax >= az) uv.setXY(i, z / tile, y / tile); else if (ay >= az) uv.setXY(i, x / tile, z / tile); else uv.setXY(i, x / tile, y / tile);
    }
    uv.needsUpdate = true; return mesh;
  }

  // ---------------- the room (CT82's brick wall builder; very high windows)
  const brick = texBrick(), brickMat = M(0x9a968e, 0.95, 0, { map: brick });
  const floorTex = texFloor(), floorMat = M(0x8a8680, 0.55, 0, { map: floorTex });
  worldUV(add(new THREE.BoxGeometry(ROOM.x1 - ROOM.x0, 0.4, ROOM.z1 - ROOM.z0), floorMat, 0, -0.2, 0, scene, false), 8);
  add(new THREE.BoxGeometry(ROOM.x1 - ROOM.x0 + 2, 0.6, ROOM.z1 - ROOM.z0 + 2), M(0x1a1a1a, 1), 0, ROOM.h + 0.3, 0).receiveShadow = false;
  const glassTex = texWind(), windows = [];
  function wall(axis, fixed, u0, u1, holes, H) {
    const T = 0.8;
    const cuts = [u0, u1]; holes.forEach(h => cuts.push(h[0], h[1])); cuts.sort((a, b) => a - b);
    const box = (ua, ub, va, vb) => {
      if (ub - ua < 0.01 || vb - va < 0.01) return;
      const cu = (ua + ub) / 2, cv = (va + vb) / 2, geo = axis === 'x' ? new THREE.BoxGeometry(T, vb - va, ub - ua) : new THREE.BoxGeometry(ub - ua, vb - va, T);
      worldUV(axis === 'x' ? add(geo, brickMat, fixed, cv, cu) : add(geo, brickMat, cu, cv, fixed), 4.5);
    };
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], h = holes.find(q => q[0] <= a + 1e-6 && q[1] >= b - 1e-6);
      if (!h) box(a, b, 0, H); else { box(a, b, 0, h[2]); box(a, b, h[3], H); }
    }
    for (const h of holes) {
      if (h[4] === 'door') continue;
      const w = h[1] - h[0], ht = h[3] - h[2], cu = (h[0] + h[1]) / 2, cv = (h[2] + h[3]) / 2;
      const gm = new THREE.MeshBasicMaterial({ map: glassTex, color: 0xffffff });
      const g = new THREE.Mesh(new THREE.PlaneGeometry(w, ht), gm);
      if (axis === 'x') { g.position.set(fixed + Math.sign(fixed) * 0.3, cv, cu); g.rotation.y = fixed > 0 ? -Math.PI / 2 : Math.PI / 2; }
      else { g.position.set(cu, cv, fixed + Math.sign(fixed) * 0.3); }
      scene.add(g); windows.push({ mesh: g, mat: gm });
      const bar = M(0x161616, 0.7, 0.3);
      const vb = 0.1 * Math.min(1, w / 5);   // A2: the vertical bars thinned with the window, so it is A1's window squeezed
      for (let k = 1; k < 6; k++) { const u = h[0] + w * k / 6; axis === 'x' ? add(new THREE.BoxGeometry(0.12, ht, vb), bar, fixed, cv, u) : add(new THREE.BoxGeometry(vb, ht, 0.12), bar, u, cv, fixed); }
      for (let k = 1; k < 14; k++) { const v = h[2] + ht * k / 14; axis === 'x' ? add(new THREE.BoxGeometry(0.12, 0.09, w), bar, fixed, v, cu) : add(new THREE.BoxGeometry(w, 0.09, 0.12), bar, cu, v, fixed); }
    }
  }
  const WIN_Y = [19, 30];                                                   // the windows start 19 m up
  const WIN_HW = 2.5 / 4;                                                  // A2 (item 11): a quarter of A1's 5 m width
  const rightHoles = [-9, 0, 9].map(z => [z - WIN_HW, z + WIN_HW, WIN_Y[0], WIN_Y[1]]);
  const backHoles = [-7, 7].map(x => [x - WIN_HW, x + WIN_HW, WIN_Y[0], WIN_Y[1]]);
  wall('x', ROOM.x1 + 0.4, ROOM.z0, ROOM.z1, rightHoles, ROOM.h);
  wall('x', ROOM.x0 - 0.4, ROOM.z0, ROOM.z1, [[TUN.z0, TUN.z1, 0, TUN.h, 'door']], ROOM.h);   // the tunnel's mouth
  wall('z', ROOM.z0 - 0.4, ROOM.x0 - 0.8, ROOM.x1 + 0.8, backHoles, ROOM.h);
  wall('z', ROOM.z1 + 0.4, ROOM.x0 - 0.8, ROOM.x1 + 0.8, [[-2.5, 2.5, 0, CH, 'door']], ROOM.h);   // the door from the hallway
  const iron = M(0x2a2a2a, 0.6, 0.5);
  for (const z of [-10.7, 0, 10.7]) worldUV(add(new THREE.BoxGeometry(1.2, ROOM.h, 1.4), brickMat, ROOM.x0 + 0.4, ROOM.h / 2, z === 0 ? -4 : z), 4.5);   // CT82's piers
  for (const x of [-11.5, 0.0, 11.5]) worldUV(add(new THREE.BoxGeometry(1.4, ROOM.h, 1.2), brickMat, x === 0 ? 0 : x, ROOM.h / 2, ROOM.z0 + 0.4), 4.5);
  // A2 (item 14): radiation warning signs. A4 (item 25): more and larger in the room: 16 at 1.4 m (twice A2's) about 2.8 m up, between the piers,
  // clear of the door and the tunnel mouth, and 4 big ones (4 m) high on the walls, one a wall. A4 (item 27): signs in the approach (hallway) and escape tunnel.
  const q = 0.03;   // A7 (item 36): no sign material: the signs are gone
  const sign = () => null;   // A7 (item 36): all radiation warning signs removed (the calls below are kept, and do nothing)
  {
    const F = Math.PI, L = Math.PI / 2, Rt = -Math.PI / 2, B = 0, SZ = 1.4, Y = 2.8;
    for (const x of [-11, -6, 6, 11]) sign(SZ, x, Y, ROOM.z1 - q, F);              // front wall, either side of the door
    for (const z of [12.8, 1.2, -7.3, -13.6]) sign(SZ, ROOM.x0 + q, Y, z, L);       // left wall, between the piers and the tunnel mouth
    for (const z of [-11, -4, 4, 11]) sign(SZ, ROOM.x1 - q, Y, z, Rt);              // right wall
    for (const x of [-14.2, -5.8, 5.8, 14.2]) sign(SZ, x, Y, ROOM.z0 + q, B);        // back wall, between the piers
    const BIG = 4, YB = 11;
    sign(BIG, 0, YB, ROOM.z1 - q, F); sign(BIG, ROOM.x0 + q, YB, -7.35, L); sign(BIG, ROOM.x1 - q, YB, 0, Rt); sign(BIG, 5.75, YB, ROOM.z0 + q, B);
  }
  for (let z = -12; z <= 12; z += 8) {                                      // CT82's roof trusses
    add(new THREE.BoxGeometry(32, 0.45, 0.35), iron, 0, ROOM.h - 3, z);
    for (let k = -3; k <= 3; k++) { const m = add(new THREE.BoxGeometry(0.18, 3.3, 0.2), iron, k * 4.4, ROOM.h - 1.4, z); m.rotation.z = k % 2 ? 0.6 : -0.6; }
  }

  // ---------------- the hallway (CT82's corridor A: old brick, low ceiling, pipes, bulbs), in from +x, turning the corner to the door
  const cBrick = M(0x7a7670, 0.95, 0, { map: brick }), cFloor = M(0x6a6660, 0.7, 0, { map: floorTex }), pipeM = M(0x3a3a3a, 0.5, 0.6);
  const cbox = (x0, x1, y0, y1, z0, z1, mat) => worldUV(add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat === cFloor ? 8 : 4.5);
  for (const [x0, x1, z0, z1] of [[2.5, 41, 19, 24], [-2.5, 2.5, 15.9, 24]]) { cbox(x0, x1, -0.4, 0, z0, z1, cFloor); cbox(x0, x1, CH, CH + 0.5, z0, z1, cBrick); }
  for (const [x0, x1, z0, z1] of [[-3, 41.5, 24, 24.5], [2.5, 41.5, 18.5, 19], [-3, -2.5, 16.4, 24.5], [2.5, 3, 16.4, 19], [41, 41.5, 18.5, 24.5]]) cbox(x0, x1, 0, CH, z0, z1, cBrick);
  for (const y of [4.6, 4.9]) { const pm = add(new THREE.CylinderGeometry(0.09, 0.09, 40, 8), pipeM, 21, y, 23.7); pm.rotation.z = Math.PI / 2; }

  // A4 (item 27): signs in the approach (the hallway) and the escape tunnel, 0.9 m, about 2.3 m up
  sign(0.9, 12, 2.3, 24 - q, Math.PI); sign(0.9, 26, 2.3, 19 + q, 0); sign(0.9, -2.5 + q, 2.3, 21.5, Math.PI / 2);   // hallway; the last faces you at the corner
  sign(0.9, -21, 2.3, TUN.z1 - q, Math.PI); sign(0.9, -25.5, 2.3, TUN.z0 + q, 0);                                    // the flat part of the escape tunnel
  sign(0.9, -44 + q, Y1 + 2.3, 6, Math.PI / 2);                                                                      // facing you at the corner after the drop
  // ---------------- the tunnel: flat from the room's wall, then abruptly down at 32°; its walls end where it comes out into the pit
  const slopeA = Math.atan(TUN.slope);
  for (const [x0, x1] of [[TUN.xFlat - 0.6, ROOM.x0 - 0.8]]) {
    cbox(x0, ROOM.x0 + 0.1, -0.4, 0, TUN.z0, TUN.z1, cFloor); cbox(x0, x1, TUN.h, TUN.h + 0.5, TUN.z0 - 0.5, TUN.z1 + 0.5, cBrick);
    cbox(x0, x1, 0, TUN.h, TUN.z0 - 0.5, TUN.z0, cBrick); cbox(x0, x1, 0, TUN.h, TUN.z1, TUN.z1 + 0.5, cBrick);
  }
  {
    const g = new THREE.Group(); g.position.set(TUN.xFlat, 0, 0); g.rotation.z = slopeA; scene.add(g);
    const L = (TUN.xFlat - TUN.xEnd) / Math.cos(slopeA);
    const sb = (x0, x1, y0, y1, z0, z1, mat) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, g);
    sb(-L - 0.3, 0.6, -0.4, 0, TUN.z0, TUN.z1, cFloor);
    sb(-L, 0.2, TUN.h, TUN.h + 0.5, TUN.z0 - 0.5, TUN.z1 + 0.5, cBrick);
    sb(-L, 0.6, -0.4, TUN.h, TUN.z0 - 0.5, TUN.z0, cBrick); sb(-L, 0.6, -0.4, TUN.h, TUN.z1, TUN.z1 + 0.5, cBrick);
    g.children.forEach(m => { const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, uv = m.geometry.attributes.uv, o = m.position, t = m.material === cFloor ? 8 : 4.5;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + o.x, y = p.getY(i) + o.y, z = p.getZ(i) + o.z, ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
        if (ax >= ay && ax >= Math.abs(n.getZ(i))) uv.setXY(i, z / t, y / t); else if (ay >= Math.abs(n.getZ(i))) uv.setXY(i, x / t, z / t); else uv.setXY(i, x / t, y / t); }
      uv.needsUpdate = true; });
  }
  // A3 (item 21): at the bottom of the drop the tunnel runs level a little, turns the corner to the right (to -z) and opens into the dark space
  {
    const y0 = Y1, yc = Y1 + TUN.h;
    cbox(-44, -37.5, y0 - 0.4, y0, 4, 8, cFloor); cbox(-44, -40, y0 - 0.4, y0, -5.6, 4, cFloor);
    cbox(-44.5, -37.5, yc, yc + 0.5, 3.5, 8.5, cBrick); cbox(-44.5, -39.5, yc, yc + 0.5, -5.6, 3.5, cBrick);
    cbox(-44.5, -37.5, y0, yc, 8, 8.5, cBrick); cbox(-44.5, -44, y0, yc, -5.6, 8.5, cBrick);
    cbox(-40, -37.5, y0, yc, 3.5, 4, cBrick); cbox(-40, -39.5, y0, yc, -5.6, 4, cBrick);
  }
  // the very dark open space: a round brick shaft 80 m across, lit by nothing; its wall is drawn self-lit and very dim, fading out downwards
  {
    const pitTex = brick.clone(); pitTex.repeat.set(50, 1); pitTex.needsUpdate = true;
    const pitMat = new THREE.MeshBasicMaterial({ map: pitTex, side: THREE.BackSide, vertexColors: true });
    const yMouth0 = Y1 - 1.5, yMouth1 = Y1 + TUN.h + 1.5, gap = 3.2 / PIT.r;
    const shade = (y) => Math.max(0, 0.06 * (1 - Math.max(0, yMouth0 - y) / 60));
    const cyl = (y0, y1, th0, thL) => {
      const geo = new THREE.CylinderGeometry(PIT.r, PIT.r, y1 - y0, 96, Math.max(1, Math.round((y1 - y0) / 6)), true, th0, thL), p = geo.attributes.position, col = [], uv = geo.attributes.uv, yc = (y0 + y1) / 2;
      for (let i = 0; i < p.count; i++) { const c = shade(p.getY(i) + yc); col.push(c, c, c); uv.setY(i, (p.getY(i) + yc) / 4.5 / 1); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const m = new THREE.Mesh(geo, pitMat); m.position.set(PIT.x, yc, PIT.z); scene.add(m); };
    cyl(PIT.bottom, yMouth0, 0, Math.PI * 2); cyl(yMouth1, PIT.top, 0, Math.PI * 2); cyl(yMouth0, yMouth1, gap, Math.PI * 2 - 2 * gap);   // gap faces +z, at the tunnel
    add(new THREE.CylinderGeometry(PIT.r + 1, PIT.r + 1, 0.6, 64), M(0x111111, 1), PIT.x, PIT.top, PIT.z);
  }

  // ---------------- lights
  const sunDir = new V3(-1, -0.95, 0.32).normalize();
  const sun = new THREE.DirectionalLight(0xffffff, 3.0);
  sun.position.copy(new V3(0, 10, 0).addScaledVector(sunDir, -90)); sun.target.position.set(0, 10, 0); scene.add(sun.target);
  sun.castShadow = true;
  const big = renderer.capabilities.maxTextureSize >= 8192 && !/Mobi|Android/i.test(navigator.userAgent);
  sun.shadow.mapSize.set(big ? 4096 : 2048, big ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 260 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xb0b0b0, 0x303030, 0.6); scene.add(hemi);
  // hanging bulbs (CT82's corridor lamps): two in the hallway, one in the flat tunnel, one where it drops
  const hangers = [];
  for (const [x, y, z, ch] of [[30, 0, 21.5, CH], [12, 0, 21.5, CH], [-22, 0, 6, TUN.h], [-33, -3.125, 6, TUN.h / Math.cos(slopeA)], [-42, Y1, 1, TUN.h]]) {   // A3: one more, in the corner
    const top = y + ch, by = top - 0.9;
    add(new THREE.CylinderGeometry(0.015, 0.015, top - by, 4), iron, x, (top + by) / 2, z, scene, false);
    add(new THREE.ConeGeometry(0.35, 0.25, 20, 1, true), M(0x3a3a3a, 0.5, 0.6, { side: THREE.DoubleSide }), x, by - 0.05, z);
    const bulb = add(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), x, by - 0.25, z, scene, false);
    const l = new THREE.PointLight(0xffffff, 60, 0, 2); l.position.set(x, by - 0.45, z); scene.add(l);
    bulb.material.color.setScalar(3);
    hangers.push({ bulb, l });
  }

  // ---------------- the object: a black, ever-changing shell with holes, a blinding light inside, beating slowly
  const objU = { uT: { value: 0 }, uR: { value: OBJ.R }, uThr: { value: 0.66 }, uTr: { value: TUNE.tr }, uTsp: { value: TUNE.tsp }, uGlow: { value: 0 }, uRotT: { value: new THREE.Matrix3() }, uBlur: { value: 0 }, uAx: { value: new V3() }, uCsp: { value: TUNE.csp } };
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 48), new THREE.ShaderMaterial({ vertexShader: OBJ_VS, fragmentShader: OBJ_FS, uniforms: objU, side: THREE.DoubleSide }));
  shell.position.set(OBJ.x, OBJ.y, OBJ.z); shell.frustumCulled = false; shell.castShadow = true; scene.add(shell);
  // its shadow from the light inside: three's point-shadow material, bent into the same shape with the same holes
  const dist = new THREE.MeshDistanceMaterial({ side: THREE.DoubleSide });
  dist.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, objU);
    sh.vertexShader = NOISE + SHAPE + 'varying vec3 vDir;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = normalize(position) * shellR(normalize(position)); vDir = normalize(position);');
    sh.fragmentShader = NOISE + SHAPE + 'varying vec3 vDir;\n' + sh.fragmentShader.replace('void main() {', 'void main() { if (holeF(normalize(vDir)) > uThr) discard;');   // A2: holes only (the see-through shades are not in the shadow: too slow); A3: not blurred either (too slow): the shadow is the shape at this instant
  };
  shell.customDistanceMaterial = dist;
  const coreMat = new THREE.ShaderMaterial({ vertexShader: CORE_VS, fragmentShader: CORE_FS, uniforms: Object.assign({ uCore: { value: 1 } }, objU) });   // A4 (item 22)
  const core = new THREE.Mesh(new THREE.SphereGeometry(OBJ.R * 0.5, 32, 16), coreMat); core.position.copy(shell.position); scene.add(core);
  const objLight = new THREE.PointLight(0xffffff, 0, 0, 2); objLight.position.copy(shell.position);
  objLight.castShadow = true; objLight.shadow.mapSize.set(1024, 1024); objLight.shadow.camera.near = 0.3; objLight.shadow.camera.far = 80; objLight.shadow.bias = -0.002;
  scene.add(objLight);
  // A8 (item 44): on the approach, flashes of light from round the corner (spill from the room), before you turn into it
  const flash = new THREE.PointLight(0xffffff, 0, 0, 2); flash.position.set(0.6, 2.2, 18.6); scene.add(flash);
  const fh = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function flashAt(T) { const n = Math.floor(T * 9), ph = T * 9 - n; return fh(n) < 0.35 ? Math.exp(-ph * 5) * (0.5 + fh(n + 0.5)) : 0; }   // about a third of 9 slots a second flash, each decaying fast
  // A6 (Michael: "Can I see this in context"): the composite (evaluation mode's object 11) can stand in the room in place of A4's object.
  // It stands still in size, turns slowly, does not vanish; its light beats as A4's does; the light leaves through its holes into the smoke,
  // partly hidden by its veil of dense plasma, and its holes are cut into the light's shadows.
  const comp = { on: true, scale: 3.0,   // A8 (item 40): twice the size (A6/A7: 1.5 m radius)
                  // A7 (item 37): there is one object: the composite is always the object in the room
                group: null, turn: 0.25, gain: 1.0,   // A9 (item 50): gain 1 (A6: 1.5); turn 0.25 rad/s, one turn in 25 s
                info: null, dirM: null, wild: false, wSpin: 10,   // A9 (item 48): it turns slowly (wild = A6-A8's 10 turns a second)
                wGain: 2.5, wGlare: 1.5 };   // A8 (item 41): not so bright: glow and glare halved (A6/A7: 5 and 3)   // A6 (Michael: "...so bright with so much glare and rotation that the eye can not really settle on what the geometry is"): wild = spin as fast as A4's object, glow 5 times, glare 3 times
  const compRot = new THREE.Matrix4();
  function useComposite(info) {
    if (comp.group) return;
    comp.info = info;
    const g = new THREE.Group(); g.position.copy(shell.position); g.scale.setScalar(comp.scale); g.add(info.body); g.visible = false; scene.add(g); comp.group = g;
    info.body.traverse((m) => { if (m.isMesh) { m.castShadow = m !== info.inner && m !== info.veil; m.frustumCulled = false; } });
    const dm = new THREE.MeshDistanceMaterial({ side: THREE.DoubleSide });   // the skin's shadow, with its holes cut
    dm.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aHole; varying float vHoleD;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHoleD = aHole;');
      sh.fragmentShader = 'varying float vHoleD;\n' + sh.fragmentShader.replace('void main() {', 'void main() { if (vHoleD > 0.0) discard;');
    };
    info.skin.customDistanceMaterial = dm;
    const half = new Uint16Array(info.map.length); for (let k = 0; k < half.length; k++) half[k] = THREE.DataUtils.toHalfFloat(info.map[k]);
    const tex = new THREE.DataTexture(half, info.MW, info.MH, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.needsUpdate = true;
    comp.dirM = mk(COMPDIR_FS(info.PNOISE), { uHole: { value: tex }, uCS: { value: comp.scale }, uT: { value: 0 }, uVeil: { value: info.PL.veil } });
  }

  // ---------------- the track (CT82's rails on sleepers): down the hallway, round the corner, into the room, at the object, away, down the tunnel
  const TRACK = [[40, 0, 21.5], [30, 0, 21.5], [18, 0, 21.5], [7, 0, 21.5], [3.2, 0, 21.2], [1.0, 0, 20.0], [0.1, 0, 18.0], [0, 0, 15.5], [0, 0, 12.5], [0, 0, 10.4],
    [-0.5, 0, 8.6], [-2.4, 0, 7.0], [-5.5, 0, 6.15], [-10, 0, 6], [-16, 0, 6], [-22, 0, 6], [-27, 0, 6], [-28.6, -0.375, 6], [-32, -2.5, 6], [-36, -5.0, 6],
    // A3 (item 21): bottom of the (halved) drop, level, the corner, out into the dark space, a curve, a second drop, a curve, the chain lift
    [-38.2, -6.25, 6], [-39.8, -6.25, 6], [-41.3, -6.25, 5.2], [-42, -6.25, 3.6], [-42, -6.25, 0], [-42, -6.25, -5], [-42, -6.25, -9],
    [-42.6, -6.25, -13], [-45, -6.4, -16.5], [-49, -7, -18.5], [-54, -9.5, -19.5], [-60, -13, -20.5], [-64, -15, -21.5],
    // A8 (item 45): after the escape, two good curves down round the dark space, then fade to black (A4's lift is gone)
    [-68, -16.5, -25], [-70, -18.5, -31], [-68, -21, -38], [-62, -24, -42], [-55, -27, -43], [-50, -30, -40], [-48, -33, -35],
    [-50, -36, -30], [-56, -39, -29], [-61, -42, -32], [-63, -45, -38]];
  const track = new THREE.CatmullRomCurve3(TRACK.map(([x, y, z]) => new V3(x, y, z)), false, 'centripetal');
  const trackLen = track.getLength();
  {
    const N = Math.ceil(trackLen / 0.25), steel = M(0x8a8a88, 0.35, 0.85), sleeperM = M(0x2e2a26, 0.9);
    for (const off of [-0.5, 0.5]) {
      const pts = [];
      for (let i = 0; i <= N; i++) { const u = i / N, p = track.getPointAt(u), t = track.getTangentAt(u), h = Math.hypot(t.x, t.z); pts.push(new V3(p.x - t.z / h * off, p.y + 0.09, p.z + t.x / h * off)); }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, 0.05, 5), steel, 0, 0, 0, scene, false);
    }
    const ns = Math.floor(trackLen / 0.62), sl = new THREE.InstancedMesh(new THREE.BoxGeometry(1.55, 0.09, 0.24), sleeperM, ns), mt = new THREE.Matrix4(), q = new THREE.Quaternion();
    const UP = new V3(0, 1, 0), O = new V3(), rm = new THREE.Matrix4();
    const orient = (t) => { rm.lookAt(O, t, UP); return q.setFromRotationMatrix(rm); };   // A3: no roll on any heading (A1's way flipped some sleepers heading -z)
    for (let i = 0; i < ns; i++) { const u = (i + 0.5) / ns, p = track.getPointAt(u), t = track.getTangentAt(u); mt.compose(new V3(p.x, p.y + 0.04, p.z), orient(t), new V3(1, 1, 1)); sl.setMatrixAt(i, mt); }
    sl.receiveShadow = true; scene.add(sl);
    // A3: in the open space the track runs on a plain bed (a dark slab), so it has something under it
    let s0 = 0; for (let u = 0; u < 1; u += 0.0005) if (track.getPointAt(u).z < -5.5) { s0 = u * trackLen; break; }
    const nb = Math.floor((trackLen - s0) / 0.5), bed = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.35, 0.56), M(0x8a8680, 0.9), nb);
    for (let i = 0; i < nb; i++) { const u = (s0 + (i + 0.5) * 0.5) / trackLen, p = track.getPointAt(u), t = track.getTangentAt(u); mt.compose(new V3(p.x, p.y - 0.17, p.z), orient(t), new V3(1, 1, 1)); bed.setMatrixAt(i, mt); }
    bed.receiveShadow = true; scene.add(bed);
  }
  const sAt = (pred) => { for (let u = 0; u < 1; u += 0.0005) if (pred(track.getPointAt(u))) return u * trackLen; return trackLen; };
  const MARK = { door: sAt(p => p.z < 16), turn: sAt(p => p.x < -1), tunnel: sAt(p => p.x < ROOM.x0), drop: sAt(p => p.x < TUN.xFlat), space: sAt(p => p.z < -5), drop2: sAt(p => p.x < -50), lift: Infinity };   // A8 (item 45): no lift

  // ---------------- light shafts through the windows (CT82's), the room's smoke
  const shaftMeshes = [];
  const shaftMat = new THREE.ShaderMaterial({ vertexShader: SHAFT_VS, fragmentShader: SHAFT_FS, uniforms: { uI: { value: 0.1 }, uT: { value: 0 }, uTsm: { value: TUNE.tsm } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  function shaft(corners, len) {
    const pos = [], uv = [];
    for (let e = 0; e < 4; e++) {
      const a = corners[e], b = corners[(e + 1) % 4], a2 = a.clone().addScaledVector(sunDir, len), b2 = b.clone().addScaledVector(sunDir, len);
      pos.push(...a.toArray(), ...b.toArray(), ...b2.toArray(), ...a.toArray(), ...b2.toArray(), ...a2.toArray());
      uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, shaftMat); m.renderOrder = 3; m.frustumCulled = false; scene.add(m); shaftMeshes.push(m);
  }
  for (const h of rightHoles) { const x = ROOM.x1; shaft([new V3(x, h[2], h[0]), new V3(x, h[2], h[1]), new V3(x, h[3], h[1]), new V3(x, h[3], h[0])], 34); }
  for (const h of backHoles) { const z = ROOM.z0; shaft([new V3(h[0], h[2], z), new V3(h[1], h[2], z), new V3(h[1], h[3], z), new V3(h[0], h[3], z)], 34); }

  // ---------------- merge the static, opaque parts by material (CT82's)
  {
    scene.updateMatrixWorld(true);
    const groups = new Map(), drop = [];
    scene.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.material.type !== 'MeshStandardMaterial' || o.material.transparent || o.material.side === THREE.BackSide) return;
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

  // ---------------- post: scene (+ depth) -> light in the smoke (half size) -> bloom (two sizes) -> film
  const rtOpt = { type: THREE.HalfFloatType, depthBuffer: false };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  rtScene.depthTexture = new THREE.DepthTexture(4, 4);
  const rtV = new THREE.WebGLRenderTarget(4, 4, rtOpt), rtDir = new THREE.WebGLRenderTarget(256, 128, rtOpt);   // A3: half A2's size (the spin blur softens it anyway; 6 times the work per texel)
  const rtCol = new THREE.WebGLRenderTarget(256, 128, rtOpt);
  rtDir.texture.wrapS = rtCol.texture.wrapS = THREE.RepeatWrapping;
  const rtA = new THREE.WebGLRenderTarget(4, 4, rtOpt), rtB = new THREE.WebGLRenderTarget(4, 4, rtOpt), rtC = new THREE.WebGLRenderTarget(4, 4, rtOpt), rtD = new THREE.WebGLRenderTarget(4, 4, rtOpt);
  [rtDir, rtCol, rtV, rtA, rtB, rtC, rtD].forEach(r => { r.texture.minFilter = r.texture.magFilter = THREE.LinearFilter; });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), postScene = new THREE.Scene(); postScene.add(quad); quad.frustumCulled = false;
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: POST_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const dirM = mk(DIR_FS, objU), colM = mk(COL_FS, objU);
  const volM = mk(VOL_FS, Object.assign({ uDir: { value: rtDir.texture }, uCol: { value: rtCol.texture }, uTsm: { value: TUNE.tsm }, uSat: { value: TUNE.sat }, uDepth: { value: rtScene.depthTexture }, uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCam: { value: new V3() },
    uC: { value: shell.position.clone() }, uBmin: { value: new V3(ROOM.x0, 0, ROOM.z0) }, uBmax: { value: new V3(ROOM.x1, ROOM.h, ROOM.z1) }, uI: { value: 0 }, uSeed: { value: 0 }, uDen: { value: 1 } }, objU));
  const brightM = mk(BRIGHT_FS, { uSrc: { value: null }, uTh: { value: 0.6 } });
  const blurM = mk(BLUR_FS, { uSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  const copyM = mk(BLUR_FS, { uSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  const finalM = mk(FINAL_FS, { uSrc: { value: rtScene.texture }, uB1: { value: rtA.texture }, uB2: { value: rtC.texture }, uVol: { value: rtV.texture }, uT: { value: 0 }, uExp: { value: 1 },
    uFlick: { value: 1 }, uWeave: { value: 1 }, uSeed: { value: 0 }, uVeil: { value: 0 }, uTone: { value: new V3(1, 1, 1) }, uRes: { value: new THREE.Vector2(1, 1) } });
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(postScene, quadCam); }

  // ---------------- camera rig
  const VIEWS = {
    ride: null,
    room: { pos: [13, 2.2, 14], tgt: [0, 6, 0] },
    high: { pos: [-13, 22, 13], tgt: [0, 5, 0] },
    tunnel: { pos: [-20, 2.2, 6.6], tgt: [-40, -8, 6] },
    space: { pos: [-44, -3, -8], tgt: [-62, -12, -28] },
    lift: { pos: [-42, 2, -48], tgt: [-70, 16, -52] },
  };
  const VIEW_NAMES = Object.keys(VIEWS);
  const rig = { tgt: new V3(), az: 0, el: 0, dist: 10 }, goal = { tgt: new V3(), az: 0, el: 0, dist: 10 };
  let viewName = 'ride';
  const ride = { s: 0, v: 0, on: true, look: new V3(0, 2, 0), yaw: 0, pitch: 0, fade: 1 };
  function setView(n, snap) {
    if (n === 'ride') { viewName = 'ride'; return; }
    const v = VIEWS[n]; if (!v) return; viewName = n;
    const p = new V3(...v.pos), t = new V3(...v.tgt), d = p.clone().sub(t);
    goal.tgt.copy(t); goal.dist = d.length(); goal.az = Math.atan2(d.x, d.z); goal.el = Math.asin(d.y / goal.dist);
    if (snap || true) { rig.tgt.copy(goal.tgt); rig.az = goal.az; rig.el = goal.el; rig.dist = goal.dist; }
  }
  const orbit = (dx, dy) => { if (viewName === 'ride') { ride.yaw -= dx * 0.004; ride.pitch = Math.max(-1, Math.min(1, ride.pitch + dy * 0.004)); return; } goal.az -= dx * 0.005; goal.el = Math.max(-1.4, Math.min(1.4, goal.el + dy * 0.005)); viewName = ''; };
  const zoom = (f) => { if (viewName === 'ride') { camera.fov = Math.max(25, Math.min(75, camera.fov * f)); camera.updateProjectionMatrix(); return; } goal.dist = Math.max(1.5, Math.min(90, goal.dist * f)); viewName = ''; };
  const pan = (dx, dy) => { if (viewName === 'ride') return; const s = goal.dist * 0.0016, r = new V3().setFromMatrixColumn(camera.matrixWorld, 0), u = new V3().setFromMatrixColumn(camera.matrixWorld, 1); goal.tgt.addScaledVector(r, -dx * s).addScaledVector(u, dy * s); viewName = ''; };
  /** A2 (item 10): the car's speed. Level track: the Ride speed setting. Downhill: it falls freely (no friction), so
   *  v = sqrt(v0^2 + 2 g h), h = how far it has dropped. At the bottom of the ramp (28.75 m down) that is about 24 m/s. */
  function fallSpeed(s) { const v0 = 0.4 + P.ride * 3.1, y = track.getPointAt(Math.min(1, s / trackLen)).y; return Math.sqrt(v0 * v0 + 2 * 9.81 * Math.max(0, -y) * TUNE.fall); }
  /** A3 (item 21): the chain lift. The car is braked over the 10 m before it to the lift's speed; on the lift the chain pulls it up slowly,
   *  and every TUNE.chain seconds it slips back almost to a stop and is caught again (the jerks of a roller coaster's lift). */
  function chain(T) { const p = (T / TUNE.chain) % 1; return 0.12 + 0.88 * sm(0.07, 0.16, p); }
  function speedAt(s, T = S.t) {
    if (s < MARK.lift - 10) return fallSpeed(s);
    if (s < MARK.lift) { const k = sm(MARK.lift - 10, MARK.lift, s); return fallSpeed(s) * (1 - k) + TUNE.lift * k; }
    return TUNE.lift * chain(T);
  }
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** the ride: along the track looking ahead; in the room it stares straight at the object, then turns away to the tunnel */
  function placeRide(dt) {
    const v0 = 0.4 + P.ride * 3.1;
    if (ride.on && !S.halt) ride.s += speedAt(ride.s) * dt;
    if (ride.s >= trackLen && window.PR && PR.inMenu) PR.end();     // (CT88.A1: back to the menu)
    if (ride.s >= trackLen) { ride.s = trackLen; ride.on = false; }   // A9 (item 47): it stops at the end, in black, until Reset
    const u = ride.s / trackLen, p = track.getPointAt(u), ahead = track.getPointAt(Math.min(1, u + 6 / trackLen));
    ride.v = speedAt(ride.s);
    camera.position.set(p.x, p.y + 1.75 + Math.sin(ride.s * 2.3) * 0.012, p.z);
    const cam = camera.position, dA = new V3(ahead.x, ahead.y + 1.6, ahead.z).sub(cam);
    if (u + 6 / trackLen > 1) dA.copy(track.getTangentAt(1));
    dA.normalize();
    const w = sm(MARK.door - 3, MARK.door + 2, ride.s) * (1 - sm(MARK.turn - 1.5, MARK.turn + 2.5, ride.s));   // straight at it, then away
    const dir = dA.multiplyScalar(1 - w).addScaledVector(shell.position.clone().sub(cam).normalize(), w).normalize();
    const tgt = cam.clone().addScaledVector(dir, 10);
    const k = dt <= 0 ? 1 : 1 - Math.exp(-dt * 3.0);
    if (ride.look.distanceTo(cam) > 14 || dt <= 0) ride.look.copy(tgt); else ride.look.lerp(tgt, k);
    if (!drag) { ride.yaw *= Math.exp(-dt * 0.5); ride.pitch *= Math.exp(-dt * 0.5); }
    camera.lookAt(ride.look); camera.rotateY(ride.yaw); camera.rotateX(ride.pitch);
    // A2 (item 10): shaking, much stronger as the car picks up speed downhill (sines at unrelated fast rates, so it looks random)
    const sh = (ride.v - v0) * TUNE.shake, T2 = S.t, jit = (a, b, c) => Math.sin(T2 * a) * 0.5 + Math.sin(T2 * b + 1.3) * 0.3 + Math.sin(T2 * c + 2.1) * 0.2;
    if (sh > 0) { camera.translateX(sh * 0.05 * jit(41, 67, 97)); camera.translateY(sh * 0.07 * jit(53, 79, 113)); camera.rotateZ(sh * 0.012 * jit(37, 59, 89)); camera.rotateX(sh * 0.008 * jit(47, 71, 103)); }
    // A3 (item 21): on the lift, a jolt each time the chain catches the car again
    if (ride.s >= MARK.lift) { const ph = (S.t / TUNE.chain) % 1, j = ph < 0.1 ? 0 : Math.exp(-(ph - 0.1) / 0.05); camera.rotateX(-0.02 * j); camera.translateY(-0.05 * j); camera.translateZ(0.06 * j); }
    ride.fade = Math.min(1, ride.s / 4) * Math.min(1, (trackLen - ride.s) / 30);   // A8 (item 45): fades to black over the last 30 m (A4: 3 m)
  }
  let drag = false;
  function placeCamera(dt) {
    if (viewName === 'ride') { placeRide(dt); return; }
    ride.fade = 1;
    if (ride.on && !S.halt) { ride.s += speedAt(ride.s) * dt; if (ride.s >= trackLen) { ride.s = trackLen; ride.on = false; } }
    const k = 1 - Math.exp(-Math.max(0, dt) * 5);
    rig.tgt.lerp(goal.tgt, k); rig.dist += (goal.dist - rig.dist) * k; rig.el += (goal.el - rig.el) * k;
    let da = goal.az - rig.az; da = Math.atan2(Math.sin(da), Math.cos(da)); rig.az += da * k;
    const ce = Math.cos(rig.el);
    camera.position.set(rig.tgt.x + Math.sin(rig.az) * ce * rig.dist, rig.tgt.y + Math.sin(rig.el) * rig.dist, rig.tgt.z + Math.cos(rig.az) * ce * rig.dist);
    camera.lookAt(rig.tgt);
  }

  // ---------------- sizing
  let W = 1, H = 1;
  function sizeExact(w, h) {
    W = w; H = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    rtScene.setSize(w, h); rtV.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    const q = Math.max(1, w >> 2), qh = Math.max(1, h >> 2), s = Math.max(1, w >> 4), sh = Math.max(1, h >> 4);
    rtA.setSize(q, qh); rtB.setSize(q, qh); rtC.setSize(s, sh); rtD.setSize(s, sh);
    finalM.uniforms.uRes.value.set(w, h);
  }
  function resize(cssW, cssH, pr) { sizeExact(Math.max(2, Math.round(cssW * pr)), Math.max(2, Math.round(cssH * pr))); }

  // ---------------- per frame
  const S = { halt: false, t: 0, beat: 0, glare: 0, size: 0.25 };
  const SPIN_AXIS = new V3(0.35, 1, 0.2).normalize();
  // A3 (item 19): the size, as steps, much wilder than A2: each held only 0.05-0.7 s; a third of the steps a quarter of A1's size,
  // the rest anywhere from 0.08 to 0.75 of it. A fixed seeded list (10 minutes long, then it repeats), so a given moment always has the same size.
  const SIZES = (() => { let a = 85, t = 0; const rnd = () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    const out = []; while (t < 600) { const d = 0.05 + rnd() * 0.65, r = rnd(); out.push([t, r < 0.33 ? 0.25 : 0.08 + rnd() * 0.67]); t += d; } return out; })();
  function sizeAt(T) { T = ((T % 600) + 600) % 600; let lo = 0, hi = SIZES.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (SIZES[m][0] <= T) lo = m; else hi = m - 1; } return SIZES[lo][1]; }
  const tmp = new V3(), fwd = new V3();
  // A11 (item 56): the object is there about 99 % of the time (A9/A10: away about a third of the time, in spells of 2-5 s).
  // It still flickers: time is cut into spells of 4-8 s, and each spell opens with a flicker: its first film frame is gone and,
  // in about half the spells, its third too. That is about 1 film frame in 100 gone (measured: see CT85.A11.Edgerton.md).
  const ph = (n) => { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
  const SPELL = []; { let t = 0; for (let i = 0; i < 400; i++) { const len = 4 + 4 * ph(i * 3.1); SPELL.push([t, t + len, ph(i * 7.7 + 0.3) < 0.5]); t += len; } }
  function present(T) {
    const tt = T % SPELL[SPELL.length - 1][1]; let k = 0; while (SPELL[k][1] <= tt) k++;
    const [a, , two] = SPELL[k], f = Math.floor((tt - a) * 24 + 1e-6);   // film frames since the spell began
    return !(f === 0 || (two && f === 2));
  }
  function render(dt) {
    if (!S.halt) S.t += dt;
    const T = S.t;
    placeCamera(dt);
    // the object: its shape drifts all the time; its light beats
    const b = heart(T); S.beat = b;
    objU.uT.value = T;
    // A2 (item 12): spins fast; mostly a quarter of A1's size, jumping without warning to other sizes (half, now and then)
    const sc = sizeAt(T); S.size = sc;
    objU.uR.value = OBJ.R * sc; core.scale.setScalar(sc);
    shell.quaternion.setFromAxisAngle(SPIN_AXIS, T * TUNE.spin * Math.PI * 2); shell.updateMatrixWorld();
    objU.uRotT.value.setFromMatrix4(shell.matrixWorld).transpose();
    objU.uTr.value = TUNE.tr; objU.uTsp.value = TUNE.tsp; objU.uGlow.value = TUNE.core * b * TUNE.glow; objU.uCsp.value = TUNE.csp;
    objU.uBlur.value = TUNE.spin * Math.PI * 2 / 48; objU.uAx.value.copy(SPIN_AXIS);   // A3 (item 20): motion blur over a 1/48 s shutter (180° at 24 fps)
    // A4 (item 24): the object simply disappears for 1 film frame (1/24 s) in every 5: shell, core, its light, its beams and its glare
    const useC = comp.on && comp.group;
    const gone = useC ? !present(T) : TUNE.gone > 0 && Math.floor(T * 24 + 1e-6) % TUNE.gone === TUNE.gone - 1; S.gone = gone;   // A11 (item 56): there ~99 % of the time, flickering (A9: absent a third of the time)
    shell.visible = core.visible = !gone && !useC;
    if (comp.group) comp.group.visible = !!useC && !gone;
    if (useC) {
      if (comp.wild) comp.group.quaternion.setFromAxisAngle(SPIN_AXIS, T * comp.wSpin * Math.PI * 2); else comp.group.rotation.set(0, T * comp.turn, 0);
      comp.group.updateMatrixWorld();
      compRot.makeRotationFromQuaternion(comp.group.quaternion); objU.uRotT.value.setFromMatrix4(compRot).transpose();
      comp.info.plasmaSet(T, (comp.wild ? comp.wGain : comp.gain) * b * oMul()); comp.dirM.uniforms.uT.value = T; comp.dirM.uniforms.uVeil.value = comp.info.PL.veil;
    }
    coreMat.uniforms.uCore.value = TUNE.core * b;
    objLight.intensity = gone ? 0 : TUNE.light * b * (useC ? oMul() : 1);
    objLight.castShadow = look.shadows;
    flash.intensity = (camera.position.z > 17 && camera.position.x > -1 && camera.position.y > -1) ? TUNE.light * 0.6 * flashAt(T) : 0;   // A8 (item 44): only while on the approach
    const amp = 2 * P.smoke;                                                // A3 (item 16)
    volM.uniforms.uI.value = gone ? 0 : TUNE.vol * b * (look.smoke ? 1 : 0) * (useC ? oMul() : 1); volM.uniforms.uDen.value = amp; volM.uniforms.uTsm.value = TUNE.tsm; volM.uniforms.uSat.value = TUNE.sat;
    // glare: how straight we look at it, and how close we are
    camera.getWorldDirection(fwd); tmp.copy(shell.position).sub(camera.position); const dist = tmp.length(); tmp.divideScalar(dist);
    const facing = Math.max(0, fwd.dot(tmp)), inRoom = Math.abs(camera.position.x) < ROOM.x1 + 0.5 && camera.position.z < ROOM.z1 + 3 && camera.position.y > -1 ? 1 : 0;
    S.glare = (gone ? 0 : 1) * inRoom * Math.pow(facing, 10) * Math.min(1.6, 9 / dist) * b * P.glare * TUNE.veil * (useC ? (comp.wild ? comp.wGlare : 0.5) * oMul() : 1);   // A9 (item 50): glare half of A4's, so it does not glare out so quickly
    // windows and shafts (CT82's)
    const sunI = 0.25 + P.shafts * 1.5;
    const outside = camera.position.x < ROOM.x0 - 1.5;                     // A3: the sun only matters in the room and hallway; off once we are in the tunnel, so it cannot light the dark space
    sun.intensity = 0; sun.castShadow = false;                            // A8 (item 43): no light outside the windows: no sun, dark glass, no shafts
    for (const w of windows) w.mat.color.setScalar(0.02);
    shaftMat.uniforms.uI.value = 0.07 * sunI * 1.06 * amp; shaftMat.uniforms.uT.value = T; shaftMat.uniforms.uTsm.value = TUNE.tsm;
    for (const m of shaftMeshes) m.visible = false;
    // render
    renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
    if (look.smoke) {
      camera.updateMatrixWorld(); const vu = volM.uniforms;
      vu.uProjInv.value.copy(camera.projectionMatrixInverse); vu.uCamWorld.value.copy(camera.matrixWorld); vu.uCam.value.copy(camera.position); vu.uSeed.value = Math.random() * 100;
      pass(useC ? comp.dirM : dirM, rtDir); pass(colM, rtCol); pass(volM, rtV);
    } else { renderer.setRenderTarget(rtV); renderer.clear(); }
    brightM.uniforms.uSrc.value = rtScene.texture; pass(brightM, rtA);
    blurM.uniforms.uSrc.value = rtA.texture; blurM.uniforms.uDir.value.set(1 / rtA.width, 0); pass(blurM, rtB);
    blurM.uniforms.uSrc.value = rtB.texture; blurM.uniforms.uDir.value.set(0, 1 / rtA.height); pass(blurM, rtA);
    copyM.uniforms.uSrc.value = rtA.texture; copyM.uniforms.uDir.value.set(0, 0); pass(copyM, rtC);
    blurM.uniforms.uSrc.value = rtC.texture; blurM.uniforms.uDir.value.set(1 / rtC.width, 0); pass(blurM, rtD);
    blurM.uniforms.uSrc.value = rtD.texture; blurM.uniforms.uDir.value.set(0, 1 / rtC.height); pass(blurM, rtC);
    const tone = TONES[look.tone] || TONES.silver, fu = finalM.uniforms;
    fu.uT.value = T; fu.uExp.value = Math.pow(2, (P.exposure - 0.5) * 4) * 1.6 * ride.fade * ride.fade;
    fu.uVeil.value = S.glare;
    fu.uFlick.value = 1 + (Math.random() - 0.5) * 0.025; fu.uWeave.value = 0.75; fu.uSeed.value = Math.random() * 100; fu.uTone.value.set(...tone);
    pass(finalM, null);
  }

  return { comp, useComposite, TUNE, sizeAt, speedAt, chain, look, P, S, renderer, scene, camera, render, resize, sizeExact, setView, orbit, zoom, pan, VIEWS, VIEW_NAMES, TONES, ride, trackLen, track, MARK, heart, HEART,
    setDrag(v) { drag = v; },
    get viewName() { return viewName; } };
}
global.CT85GL = { create, ROOM, OBJ, TUN, PIT, HEART };
})(window);
