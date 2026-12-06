/* CT82.A12.Laboratory (item 48): sources are heard muffled through the walls before and after the hall (main.js).
 * CT82.A11.Laboratory (item 46): only the track (roll + joints), the ladders' buzz and a synthesized zap for each bolt are heard.
 * The zap follows the bolt's brightness as drawn, frame by frame (see zap voices below); the BBC laser and hum are no longer played.
 * CT82.A10.Laboratory -- sound: CT65.B3.Locusts_sound.js (from CT61.B6), reused as is (item 36: the car on the track = roll + joint),
 * CT82.A9 (items 39-41): A8's synthesized lightning crack and ladder hum are removed. Three BBC recordings take their place,
 * played by this same synthesizer (so movies still carry them): 'buzz' (the ladders), 'hum' (the machines' power) and
 * 'laser' (each bolt). Their data is in sounds/*.js (made by tools/wav2js.py; BBC RemArc licence, non-commercial, see LICENSES.md).
 * The bees, locusts, rain, drips, creaks, chain and drone are left in the code but never turned on here.
 *
 * Original header (CT61.B6.Darkride -- sound (B2: on from the start; the browser lets it play from your first click or key)).
 *
 * As in CT55 / CT58: ONE software synthesizer makes every sample, for the speakers and for the movie, so a recording's
 * sound is exactly what you hear and is locked to the picture.
 *   * Not recording: a ScriptProcessor pulls Synth.render() in real time (48 kHz).
 *   * Recording: each movie frame renders exactly 48000/fps samples in the frame loop; they go to the movie's audio
 *     encoder and to a small queue the speakers play from.
 *
 * Voices:  roll  - the car's wheels on the track: low band-passed rumble whose loudness and pitch follow your speed
 *          joint - a soft double knock each time a wheel pair crosses a rail joint (every 1.5 m of track)
 *          chain - the lift's chain dog: a fast ratchet clack while you climb
 *          drone - a dark organ-ish pad (two detuned low tones and a fifth), louder in the rooms, quieter in the corridors
 *          buzz  - A4: the bee room's swarm, as CT54's cloud: a chorus of detuned buzzing tones over the wingbeat range
 *                  (196-256 Hz, each wavering slowly) and band-passed noise round 250 Hz (the rush of the wings); it swells as
 *                  you come into the room and fades as you leave
 *          locust - A9: the plains' swarm: a roar of massed wingbeats under a dry crackling rustle.  A10: it follows where the locusts
 *                  are round you (plains.listen): as loud as the swarm is thick round your head, panned to the side it is thicker on,
 *                  and a whirring rattle for each of the (up to six) locusts going past within 2.5 m, panned and swelling as it passes
 *          rain   - B2: rain outside the windows of the first corridor: a hiss (noise between ~400 Hz and 5 kHz) and a patter of
 *                  drops, as loud as you are near the windows
 *          drip   - B2: water dripping in the mine (most in the crate store): a falling 'plink' and its echo off the rock
 *          creak  - B2: the old car complaining: now and then a stick-slip creak (a burst of clicks through a resonance) while it moves
 * Nothing is loaded from the internet.
 */
(function (global) {
  'use strict';
  const SR = 48000;

  // CT82.A9: the recordings: 16-bit mono PCM in base64 -> Float32; step = how far to move per output sample at rate 1
  function decodeSmp(o) {
    const bin = atob(o.b64), n = bin.length >> 1, f = new Float32Array(n + 1);
    for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; f[i] = v / 32768; }
    f[n] = o.loop ? f[0] : 0;
    return { f, n, step: o.sr / SR, loop: o.loop };
  }
  function readSmp(d, p) { const i = p | 0, t = p - i; return d.f[i] * (1 - t) + d.f[i + 1] * t; }
  function lpK(cut) { return 1 - Math.exp(-2 * Math.PI * Math.max(20, cut) / SR); }
  function newLoop() { return { pos: 0, level: 0, levelT: 0, pan: 0, panT: 0, rate: 1, rateT: 1, cut: 8000, cutT: 8000, lp: 0 }; }

  class Synth {
    constructor() {
      this.seed = 0x61d4;
      this.roll = { level: 0, target: 0, fc: 120, fcT: 120, lp: 0, bp: 0, lp2: 0, bp2: 0 };
      this.knocks = [];                 // pending knocks: {t (s from now), amp}
      this.chain = { on: 0, onT: 0, ph: 0, rate: 9 };
      this.drone = { level: 0, target: 0.25, ph: [0, 0, 0, 0] };
      this.buzz = { level: 0, target: 0, ph: new Float64Array(8), lfo: new Float64Array(8), lp: new Float64Array(8), bp: 0, bpl: 0, t: 0 };
      this.locust = { level: 0, target: 0, lp: 0, bp: 0, lp2: 0, bp2: 0, crk: 0, wph: 0,   // A9: the swarm of locusts
        bal: 0, balT: 0, lpR: 0, bpR: 0, w2: 0, w3: 0 };                                    // A10: which side, the right channel, more flutter
      this.flies = Array.from({ length: 6 }, () => ({ id: -1, amp: 0, ampT: 0, pan: 0, panT: 0, f: 19, fc: 800, ph: 0, lp: 0, bp: 0 }));   // A10: locusts going by
      this.env = { rain: 0, rainT: 0, drip: 0, creak: 0 };                                // B2
      this.rn = { a: 0, b: 0, c: 0, d: 0, tick: 0, tickR: 0 }; this.plinks = []; this.creaks = [];
      this.master = 0.8; this.muted = true;
      // CT82.A9 (items 40-41): the recordings. A loop: level/pan/rate/cut follow targets; cut is a low-pass (Hz): far = muffled
      const S0 = global.CT82SND || {};
      this.smp = {}; for (const k of ['buzz', 'hum', 'laser']) if (S0[k]) this.smp[k] = decodeSmp(S0[k]);
      this.loops = { buzz: newLoop(), hum: newLoop() };
      this.shots = [];
      // CT82.A10 (item 44): one voice per Jacob's ladder, driven by its arc as drawn (see ladder() below)
      // CT82.A11 (item 46): one zap voice per bolt on screen (up to 12), keyed by the bolt; driven by its brightness each frame
      this.zaps = Array.from({ length: 12 }, () => ({ b: null, env: 0, envT: 0, pan: 0, a: 0, cut: 4000, f: 1500, ck: 0, lp: 0, bp: 0, l1: 0, l2: 0, sp: 0 }));
      this.lads = [0, 1].map(() => ({ env: 0, envT: 0, h: 0, hT: 0, pan: 0, panT: 0, cut: 4000, cutT: 4000, rate: 1, ph: 0, lp1: 0, lp2: 0, pop: 0, ck: 0, sn: 0, snPh: 0 }));
    }
    /** CT82.A10 (item 44): a ladder's arc this frame: I = its brightness as drawn (0 in the gap), h = how far up it has climbed 0..1,
     *  pan, near 0..1, cut Hz (distance), over = OVERLOAD.  The buzz follows I with no smoothing to speak of (4 ms), so every flicker
     *  of the drawn arc is heard; it gets louder, brighter and more crackly as the arc climbs and stretches. */
    ladder(i, I, h, pan, near, cut, over) {
      const v = this.lads[i]; if (!v) return;
      v.envT = Math.max(0, Math.min(1.5, I)) * near; v.hT = h; v.panT = Math.max(-1, Math.min(1, pan)); v.cutT = cut; v.rate = over ? 1.04 : 1;
    }
    /** CT82.A10: the arc striking at the bottom ('ignite': a sharp crack) or breaking off at the top ('break': a snap with a thump) */
    ladderEvent(i, kind, amp) { const v = this.lads[i]; if (!v) return; if (kind === 'ignite') v.ck = Math.max(v.ck, amp); else { v.sn = Math.max(v.sn, amp); v.snPh = 0; } }
    /** CT82.A11 (item 46): the bolts drawn this frame: [{ b (the bolt), I (brightness as drawn), pan, near 0..1, cut Hz, kind }].
     *  A new bolt starts with a crack; its zap then follows I with no smoothing to speak of (2 ms) and stops when the bolt is gone. */
    setZaps(list) {
      const Z = this.zaps;
      for (const v of Z) if (v.b && !list.some((x) => x.b === v.b)) { v.envT = 0; v.b = null; }
      for (const x of list) {
        let v = Z.find((y) => y.b === x.b);
        if (!v) { v = Z.find((y) => !y.b && y.env < 1e-3) || null; if (!v) { let q = Z[0]; for (const y of Z) if (y.envT < q.envT) q = y; if (q.envT >= x.I * x.near) continue; v = q; }
          v.b = x.b; v.ck = Math.min(1.2, x.I * x.near * (x.kind === 'air' ? 0.5 : 1)); v.f = x.kind === 'air' ? 4200 : x.kind === 'cross' ? 2400 : 1500; v.a = x.kind === 'air' ? 0.35 : x.kind === 'cross' ? 0.7 : 1; }
        v.envT = Math.max(0, Math.min(1.5, x.I)) * x.near; v.pan = Math.max(-1, Math.min(1, x.pan)); v.cut = x.cut;
      }
    }
    rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
    clear() { this.roll.level = 0; this.knocks.length = 0; }
    /** speed m/s of your car, lift true while the chain pulls you, room 0..1 (how big the space is), bees 0..1 (how near the swarm) */
    setScene(speed, lift, room, bees = 0, locusts = 0, env = null) {
      if (env) { this.env.rainT = env.rain || 0; this.env.drip = env.drip || 0; this.env.creak = speed > 0.05 ? 1 : 0; }   // (B2)
      this.buzz.target = bees;
      if (typeof locusts === 'number') { this.locust.target = locusts; this.setFlies([]); }
      else { this.locust.target = locusts.level; this.locust.balT = locusts.bal; this.setFlies(locusts.flies); }
      this.roll.target = Math.min(1, 0.05 + speed * 0.55);
      this.roll.fcT = 70 + speed * 90;
      this.chain.onT = lift && speed > 0.05 ? 1 : 0; this.chain.rate = 6 + speed * 10;
      this.drone.target = this.noDrone ? 0 : 0.12 + 0.22 * room;   // CT82.A8: noDrone (no drone was asked for)
    }
    /** A10: the locusts going by: each keeps its voice while it is among the nearest */
    setFlies(list) {
      const F = this.flies;
      for (const v of F) if (!list.some((x) => x.id === v.id)) { v.ampT = 0; if (v.amp < 1e-3) v.id = -1; }
      for (const x of list) {
        let v = F.find((y) => y.id === x.id) || F.find((y) => y.id < 0) || null;
        if (!v) continue;
        if (v.id !== x.id) { v.id = x.id; v.amp = 0; v.pan = x.pan; v.ph = Math.random(); }
        v.ampT = Math.min(1, x.amp); v.panT = x.pan; v.f = x.f; v.fc = 800 * x.dop * (0.85 + 0.3 * ((x.id * 0.618) % 1));
      }
    }
    /** CT82.A9: set a loop ('buzz' or 'hum'): level 0..1, pan -1..1, rate (1 = as recorded; pitch and speed together), cut Hz */
    loop(name, level, pan, rate, cut) {
      const v = this.loops[name]; if (!v) return;
      v.levelT = Math.max(0, Math.min(1.5, level)); v.panT = Math.max(-1, Math.min(1, pan)); v.rateT = rate; v.cutT = cut;
    }
    /** CT82.A9: one bolt: the laser recording from its start, for dur s (then a fade), amp 0..1.5, pan, rate, cut Hz.
     *  At most 10 at once: a new one replaces the quietest if it is louder. */
    shot(amp, pan, rate, dur, cut) {
      if (!this.smp.laser) return;
      const z = { pos: 0, a: Math.min(1.5, amp), pan: Math.max(-1, Math.min(1, pan)), rate, dur, age: 0, k: lpK(cut), lp: 0 };
      if (this.shots.length < 10) { this.shots.push(z); return; }
      let q = 0; for (let i = 1; i < this.shots.length; i++) if (this.shots[i].a < this.shots[q].a) q = i;
      if (this.shots[q].a < z.a) this.shots[q] = z;
    }
    /** a rail joint under the front (and 1.2 m later the back) wheels */
    joint(speed) {
      if (speed < 0.05) return;
      const a = Math.min(1, 0.25 + speed * 0.4);
      this.knocks.push({ t: 0, amp: a, ph: 0 }, { t: 1.2 / Math.max(0.1, speed), amp: a * 0.8, ph: 0 });
    }
    /** A5: the lap bar locking: one heavy knock */
    clunk(amp) { this.knocks.push({ t: 0, amp, ph: 0 }); }
    /** n stereo samples, planar [L0..Ln-1, R0..Rn-1] */
    render(n) {
      const out = new Float32Array(2 * n), dt = 1 / SR, R = this.roll, C = this.chain, D = this.drone;
      const k = 1 - Math.exp(-dt / 0.25), kd = 1 - Math.exp(-dt / 2.5);
      const kl4 = 1 - Math.exp(-dt / 0.004), kl30 = 1 - Math.exp(-dt / 0.03), popK = Math.exp(-dt / 0.002), ckK = Math.exp(-dt / 0.012), snK = Math.exp(-dt / 0.05), kz2 = 1 - Math.exp(-dt / 0.002);   // CT82.A10 (kz2: A11)
      const freqs = [55, 55.4, 82.4, 110.3];
      // the buzz: each tone's pitch wavers slowly (set once per block)
      const B = this.buzz, kb = 1 - Math.exp(-dt / 0.6), bf = new Float64Array(8), kf = 1 - Math.exp(-dt / 0.05);
      B.t += n * dt;
      for (let i = 0; i < 8; i++) bf[i] = (196 + 60 * (i + 0.5) / 8) * (1 + 0.03 * Math.sin(B.t * (0.31 + 0.11 * i) * 2 * Math.PI + i * 1.7));
      const Fb = 2 * Math.sin(Math.PI * 250 / SR), Fl = 1 - Math.exp(-2 * Math.PI * 1100 / SR);
      for (let s = 0; s < n; s++) {
        R.level += (R.target - R.level) * k; R.fc += (R.fcT - R.fc) * k;
        C.on += (C.onT - C.on) * k; D.level += (D.target - D.level) * kd;
        // rumble: two band-passes on noise (a low hum and a higher hiss of the wheels)
        const nz = this.rnd() * 2 - 1;
        const F = 2 * Math.sin(Math.PI * R.fc / SR), F2 = 2 * Math.sin(Math.PI * Math.min(3000, R.fc * 9) / SR);
        R.lp += F * R.bp; const hp = nz - R.lp - 0.7 * R.bp; R.bp += F * hp;
        R.lp2 += F2 * R.bp2; const hp2 = nz - R.lp2 - 1.2 * R.bp2; R.bp2 += F2 * hp2;
        let L = R.bp * R.level * 0.5 + R.bp2 * R.level * 0.04, Rr = L;
        // knocks: a damped low thud
        for (const kn of this.knocks) {
          if (kn.t > 0) { kn.t -= dt; continue; }
          kn.ph += dt;
          const e = Math.exp(-kn.ph * 38) * kn.amp;
          const v = (Math.sin(2 * Math.PI * 95 * kn.ph) + (this.rnd() - 0.5) * 0.6) * e * 0.45;
          L += v; Rr += v * 0.9;
        }
        // chain dog: a quick metallic tick at the chain rate
        if (C.on > 0.01) {
          C.ph += C.rate * dt; if (C.ph >= 1) C.ph -= 1;
          const e = Math.exp(-C.ph * 60);
          const v = (Math.sin(2 * Math.PI * 1900 * C.ph / C.rate) * 0.5 + (this.rnd() - 0.5)) * e * 0.22 * C.on;
          L += v; Rr += v;
        }
        // drone
        let dr = 0;
        for (let i = 0; i < 4; i++) { D.ph[i] += freqs[i] * dt; if (D.ph[i] >= 1) D.ph[i] -= 1; const p = D.ph[i]; dr += (Math.sin(2 * Math.PI * p) + 0.3 * Math.sin(4 * Math.PI * p) + 0.12 * Math.sin(6 * Math.PI * p)) * (i === 3 ? 0.35 : 1); }
        dr *= D.level * 0.09;
        // buzz: eight soft saws (low-passed) and the wings' rushing noise
        B.level += (B.target - B.level) * kb;
        if (B.level > 1e-4) {
          let bl = 0, br = 0;
          for (let i = 0; i < 8; i++) { B.ph[i] += bf[i] * dt; if (B.ph[i] >= 1) B.ph[i] -= 1; B.lp[i] += (2 * B.ph[i] - 1 - B.lp[i]) * Fl; if (i & 1) bl += B.lp[i]; else br += B.lp[i]; }
          B.bpl += Fb * B.bp; const hpb = (this.rnd() * 2 - 1) - B.bpl - 0.5 * B.bp; B.bp += Fb * hpb;
          const g = B.level * B.level * 0.06;
          L += (bl * 0.8 + br * 0.3 + B.bp * 2.2) * g; Rr += (br * 0.8 + bl * 0.3 + B.bp * 2.2) * g;
        }
        // A9: the locusts: a roar of massed wingbeats (low noise fluttering at ~18 Hz) under a dry crackling rustle (band-passed noise
        // struck by thousands of tiny clicks)
        const LO = this.locust;
        LO.level += (LO.target - LO.level) * kb;
        if (LO.level > 1e-4) {
          LO.wph += 18 * dt; if (LO.wph >= 1) LO.wph -= 1;
          const nz2 = this.rnd() * 2 - 1;
          const Fr = 2 * Math.sin(Math.PI * 320 / SR); LO.lp += Fr * LO.bp; const hpr = nz2 - LO.lp - 1.1 * LO.bp; LO.bp += Fr * hpr;
          if (this.rnd() < 900 / SR) LO.crk = 0.6 + this.rnd() * 0.8;
          LO.crk *= 0.995;
          const Fc = 2 * Math.sin(Math.PI * 3200 / SR); LO.lp2 += Fc * LO.bp2; const hpc = (this.rnd() * 2 - 1) - LO.lp2 - 0.9 * LO.bp2; LO.bp2 += Fc * hpc;
          LO.lpR += Fr * LO.bpR; const hrr = (this.rnd() * 2 - 1) - LO.lpR - 1.1 * LO.bpR; LO.bpR += Fr * hrr;   // (A10: the right ear's own)
          LO.w2 += 19.1 * dt; if (LO.w2 >= 1) LO.w2 -= 1; LO.w3 += 21.4 * dt; if (LO.w3 >= 1) LO.w3 -= 1;
          LO.bal += (LO.balT - LO.bal) * kb;
          const g = LO.level * LO.level, fl = 0.7 + 0.1 * (Math.sin(2 * Math.PI * LO.wph) + Math.sin(2 * Math.PI * LO.w2 + 1) + Math.sin(2 * Math.PI * LO.w3 + 2));
          const gl = Math.sqrt(1 - 0.7 * LO.bal), gr = Math.sqrt(1 + 0.7 * LO.bal);
          const crack = LO.bp2 * (0.25 + LO.crk) * 0.09 * g;
          L += (LO.bp * fl * 0.5 * g + crack * (0.6 + this.rnd() * 0.8)) * gl; Rr += (LO.bpR * fl * 0.5 * g + crack * (0.6 + this.rnd() * 0.8)) * gr;
        }
        // A10: the locusts going past your head: a whirring rattle (noise band-passed round 800 Hz, struck once a wingbeat), panned
        for (const v of this.flies) {
          if (v.id < 0 && v.amp < 1e-4) continue;
          v.amp += (v.ampT - v.amp) * kf; v.pan += (v.panT - v.pan) * kf;
          if (v.amp < 1e-4) continue;
          v.ph += v.f * dt; if (v.ph >= 1) v.ph -= 1;
          const Fv = 2 * Math.sin(Math.PI * v.fc / SR); v.lp += Fv * v.bp; const hv = (this.rnd() * 2 - 1) - v.lp - 0.7 * v.bp; v.bp += Fv * hv;
          const x = (v.bp * Math.exp(-v.ph * 6) * 0.9 + Math.sin(4 * Math.PI * v.ph) * 0.12) * v.amp * 0.55;
          const a = (v.pan + 1) * Math.PI / 4;
          L += x * Math.cos(a) * 1.41; Rr += x * Math.sin(a) * 1.41;
        }
        // B2: rain beyond the windows: a band of noise and a patter of drops (each ear its own)
        const E = this.env, RN = this.rn;
        E.rain += (E.rainT - E.rain) * kb;
        if (E.rain > 1e-4) {
          const n1 = this.rnd() * 2 - 1, n2 = this.rnd() * 2 - 1;
          RN.a += (n1 - RN.a) * 0.48; RN.b += (n1 - RN.b) * 0.05; RN.c += (n2 - RN.c) * 0.48; RN.d += (n2 - RN.d) * 0.05;
          if (this.rnd() < 160 / SR) { RN.tick = 0.4 + this.rnd() * 0.6; RN.tickR = this.rnd(); }
          RN.tick *= 0.985;
          const pat = RN.tick * (this.rnd() - 0.5);
          L += ((RN.a - RN.b) * 0.22 + pat * (1 - RN.tickR) * 0.5) * E.rain; Rr += ((RN.c - RN.d) * 0.22 + pat * RN.tickR * 0.5) * E.rain;
        }
        // B2: drips: a plink falling in pitch, and its echo
        if (E.drip > 0 && this.rnd() < E.drip * 0.7 / SR) {
          const f = 900 + this.rnd() * 1300, a = 0.05 + this.rnd() * 0.08, pan = this.rnd();
          this.plinks.push({ age: 0, f, a, pan, ph: 0 }, { age: -0.07 - this.rnd() * 0.06, f, a: a * 0.3, pan: 1 - pan, ph: 0 });
        }
        for (const q of this.plinks) {
          q.age += dt; if (q.age < 0) continue;
          q.ph += q.f * (1 + 0.6 * Math.exp(-q.age * 60)) * dt;
          const v = Math.sin(2 * Math.PI * q.ph) * Math.exp(-q.age * 32) * q.a;
          L += v * (1 - q.pan) * 1.4; Rr += v * q.pan * 1.4;
        }
        // B2: the car creaking: stick-slip clicks (30-70 a second) through a resonance, for half a second or so
        if (E.creak > 0 && this.rnd() < 0.22 / SR) this.creaks.push({ age: 0, dur: 0.25 + this.rnd() * 0.5, rate: 30 + this.rnd() * 40, F: 2 * Math.sin(Math.PI * (380 + this.rnd() * 600) / SR), a: 0.25 + this.rnd() * 0.3, ph: 0, lp: 0, bp: 0 });
        for (const c of this.creaks) {
          c.age += dt; if (c.age > c.dur + 0.1) continue;
          const env = Math.sin(Math.PI * Math.min(1, c.age / c.dur)), rate = c.rate * (1 + 0.4 * Math.sin(c.age * 9));
          c.ph += rate * dt; let x = 0; if (c.ph >= 1) { c.ph -= 1; x = (0.6 + this.rnd() * 0.4) * env; }
          c.lp += c.F * c.bp; const hp = x - c.lp - 0.08 * c.bp; c.bp += c.F * hp;
          const v = c.bp * c.a * 0.5; L += v; Rr += v * 0.85;
        }
        // CT82.A9 (items 40-41): the two loops (ladders' buzz, machines' hum), each low-passed by its cut and panned
        for (const name in this.loops) {
          const v = this.loops[name], d = this.smp[name]; if (!d) continue;
          v.level += (v.levelT - v.level) * k; v.pan += (v.panT - v.pan) * k; v.rate += (v.rateT - v.rate) * k; v.cut += (v.cutT - v.cut) * k;
          if (v.level < 1e-4) continue;
          const x = readSmp(d, v.pos); v.pos += v.rate * d.step; if (v.pos >= d.n) v.pos -= d.n;
          v.lp += (x - v.lp) * lpK(v.cut);
          const g = v.lp * v.level, a = (v.pan + 1) * Math.PI / 4; L += g * Math.cos(a) * 1.41; Rr += g * Math.sin(a) * 1.41;
        }
        // CT82.A10 (item 44): the ladders: a harsh 120 Hz buzz (mains, twice per cycle) with crackle on each half cycle and random
        // sputters, low-passed (brighter as the arc climbs, muffled with distance); plus the strike crack and the break snap
        for (const v of this.lads) {
          v.env += (v.envT - v.env) * kl4; v.h += (v.hT - v.h) * kl30; v.pan += (v.panT - v.pan) * kl30; v.cut += (v.cutT - v.cut) * kl30;
          if (v.env < 1e-4 && v.ck < 1e-4 && v.sn < 1e-4) continue;
          v.ph += 60 * v.rate * dt; if (v.ph >= 1) v.ph -= 1;
          const s1 = Math.sin(2 * Math.PI * v.ph), s2 = Math.sin(4 * Math.PI * v.ph), rect = Math.abs(s1), nz = this.rnd() * 2 - 1;
          if (v.env > 0.01 && this.rnd() < (15 + 70 * v.h) * dt) v.pop = 0.6 + 0.6 * this.rnd();
          v.pop *= popK;
          let x = Math.tanh(4 * s2) * (0.45 - 0.15 * v.h) + nz * rect ** 6 * (0.5 + 0.9 * v.h) + nz * v.pop;
          x *= v.env * (0.35 + 0.65 * v.h);
          x += nz * v.ck; v.ck *= ckK;
          if (v.sn > 1e-4) { v.snPh += 75 * dt; x += (nz * 0.8 + Math.sin(2 * Math.PI * v.snPh) * 1.2) * v.sn; v.sn *= snK; }
          const kc = lpK(Math.min(v.cut, 1800 + 7000 * v.h + 6000 * (v.ck + v.sn)));
          v.lp1 += (x - v.lp1) * kc; v.lp2 += (v.lp1 - v.lp2) * kc;
          const g = v.lp2 * 0.55, a = (v.pan + 1) * Math.PI / 4; L += g * Math.cos(a) * 1.41; Rr += g * Math.sin(a) * 1.41;
        }
        // CT82.A11 (item 46): the bolts' zaps: a tearing rasp (noise band-passed round the bolt's pitch, chopped by sputters
        // a few hundred times a second) that follows the bolt's brightness, with a crack (bright noise burst) as it appears
        for (const v of this.zaps) {
          v.env += (v.envT - v.env) * kz2;
          if (v.env < 1e-4 && v.ck < 1e-4) continue;
          const nz = this.rnd() * 2 - 1;
          if (this.rnd() < 320 * dt) v.sp = 0.5 + 0.7 * this.rnd();
          v.sp *= popK;
          const fz = Math.min(v.f, 0.8 * v.cut), Fz = 2 * Math.sin(Math.PI * fz / SR); v.lp += Fz * v.bp; const hz = nz - v.lp - 0.9 * v.bp; v.bp += Fz * hz;   // A12: behind a wall (low cut) the rasp drops in pitch, so it is still heard, muffled
          let x = (v.bp * (0.35 + v.sp) * 0.8 * Math.sqrt(v.f / fz)) * v.env * v.a + nz * v.ck * 0.8; v.ck *= ckK;
          const kc = lpK(v.cut); v.l1 += (x - v.l1) * kc; v.l2 += (v.l1 - v.l2) * kc;
          const g = v.l2 * 0.6, an = (v.pan + 1) * Math.PI / 4; L += g * Math.cos(an) * 1.41; Rr += g * Math.sin(an) * 1.41;
        }
        // CT82.A9 (items 40-41): bolts: the laser recording, cut short with a fade over the last third of its time
        for (const z of this.shots) {
          const d = this.smp.laser; z.age += dt; if (z.age > z.dur || z.pos >= d.n - 1) continue;
          const x = readSmp(d, z.pos); z.pos += z.rate * d.step; z.lp += (x - z.lp) * z.k;
          const f = Math.min(1, (z.dur - z.age) / (z.dur / 3)), g = z.lp * z.a * f, a = (z.pan + 1) * Math.PI / 4;
          L += g * Math.cos(a) * 1.41; Rr += g * Math.sin(a) * 1.41;
        }
        out[s] = L + dr * 1.05; out[n + s] = Rr + dr * 0.95;
      }
      this.knocks = this.knocks.filter(kn => kn.t > 0 || kn.ph < 0.15);
      if (this.plinks.length) this.plinks = this.plinks.filter(q => q.age < 0.25);
      if (this.creaks.length) this.creaks = this.creaks.filter(c => c.age < c.dur + 0.1);
      if (this.shots.length) this.shots = this.shots.filter(z => z.age <= z.dur && z.pos < this.smp.laser.n - 1);
      const m = this.muted ? 0 : this.master;
      for (let i = 0; i < 2 * n; i++) out[i] = Math.tanh(out[i] * m * 1.4);
      return out;
    }
  }

  /** speakers: real-time pull when live; a queue fed by the movie frames while recording (from CT55.A7) */
  class Speaker {
    constructor(synth) { this.synth = synth; this.ctx = null; this.mode = 'live'; this.q = []; this.qLen = 0; this.qOff = 0; }
    get running() { return !!this.ctx && this.ctx.state === 'running'; }
    start() {
      if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
      const AC = global.AudioContext || global.webkitAudioContext; if (!AC) return;
      try { this.ctx = new AC({ sampleRate: SR }); } catch { this.ctx = new AC(); }
      const node = this.ctx.createScriptProcessor(1024, 0, 2);
      node.onaudioprocess = (e) => {
        const L = e.outputBuffer.getChannelData(0), R = e.outputBuffer.getChannelData(1), n = L.length;
        if (this.mode === 'live') { const b = this.synth.render(n); L.set(b.subarray(0, n)); R.set(b.subarray(n)); return; }
        let w = 0;
        while (w < n && this.q.length) {
          const b = this.q[0], bn = b.length / 2, take = Math.min(n - w, bn - this.qOff);
          L.set(b.subarray(this.qOff, this.qOff + take), w); R.set(b.subarray(bn + this.qOff, bn + this.qOff + take), w);
          w += take; this.qOff += take; this.qLen -= take;
          if (this.qOff >= bn) { this.q.shift(); this.qOff = 0; }
        }
        for (; w < n; w++) { L[w] = 0; R[w] = 0; }
      };
      node.connect(this.ctx.destination);
      this.node = node;
      if (this.ctx.state !== 'running') this.ctx.resume();
    }
    /** B5: silence: suspend (the page is hidden) or close for good (the page is going away) */
    suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
    stop() { if (!this.ctx) return; try { if (this.node) { this.node.onaudioprocess = null; this.node.disconnect(); } this.ctx.close(); } catch (e) { /* already closed */ } this.ctx = null; this.node = null; }
    setMode(m) { this.mode = m; this.q.length = 0; this.qLen = 0; this.qOff = 0; }
    feed(buf) {
      if (this.mode !== 'film' || !this.running) return;
      this.q.push(buf); this.qLen += buf.length / 2;
      while (this.qLen > SR * 0.35 && this.q.length > 1) { const b = this.q.shift(); this.qLen -= b.length / 2 - this.qOff; this.qOff = 0; }
    }
  }

  global.CT61Sound = { SR, Synth, Speaker };
})(window);
