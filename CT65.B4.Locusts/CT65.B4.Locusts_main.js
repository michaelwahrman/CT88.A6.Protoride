/* CT61.B6.Darkride (2026-10-31; A1 2026-10-30) -- a classic dark ride, ridden from the seat of one of its cars (MIDI, buttons, keys, movie recorder
 * in the style of CT58 LANight / CT55).
 *
 * You start in the station, third in line; the car just dispatched is rolling into the corner.  The cars ahead are empty; one at a
 * time they are dispatched, roll out and turn the corner into the dark and are gone.  After two more it is your turn: round the corner and down the window hall, where
 * sunlight falls through six stained-glass windows in shafts, across the floor, the track and the cars ahead of you, which
 * stop and go (two stops in the hall).  Then round the next corner after them, up the lift, through the eye room, down the
 * long drop deep down into the bee room, a honeycomb hall full of a swarm of honeybees just buzzing around (CT54.A7's milling
 * flight, CT61.B6.Darkride_bees.js), up the climb to the ground and out into the station to queue again.  It runs forever.
 * A3: a ride gauge at the bottom left shows how far round the ride you are (% and feet, from the dispatch point).
 * A4: the grave is gone; the bee room is where it was.
 * A5: the cars are turning pods: the ride turns each pod to face where the piece says (R.faceAt), and its lap bar comes down by itself
 *     when the car is dispatched and goes up again as it comes back into the station.  The gauge has a slider that moves the whole
 *     train along the track (to get to a room quickly).  A movie is made at most 1920 x 1080 (the window's shape; ?recw= ?rech=).
 * A7: the bees in slow motion (?beespeed=0.35) and the queen; after the bee room the water tank and the bubble room (ride.js).
 * A8: the water tank and the queen are switched off (ride.js WATER, QUEEN).
 * A9: the movie is made at the picture's own size again (as before A5; ?recw= ?rech= still cap it); the cars are further apart (12 cars, was 20;
 *     dispatched every 16 s); the locust plains (?locusts= ?locustcloud= ?locustsize=); a light spec can be on over a stretch (from, to).
 * A10: the locusts motion-blurred (?locustblur= samples, 1 = none) and casting shadows (a light spec can ask for a bigger shadow map,
 *     shadowSize; the sun over the plains has 4096, ?sunshadow=); the swarm's sound follows where the locusts are round you.
 *
 * B1: an old abandoned mine (ride.js): rock tunnels, timber, mine rail, mine cars.  The cars do not turn and have no lap bar; where a
 *     piece wants you to look (its face) your head turns that way instead (at most 60 deg; a backward face is ignored), unless Turn look is off.
 *
 *  * The cars: 20 of them on a closed loop of about 121 m (CT61.B6.Darkride_ride.js).  Each car follows the one ahead (it keeps
 *    a gap), slows for the stops and waits there; at the station it waits to be dispatched (every 16 s by default (A9; it was 9)).
 *  * The light: the ride has a few dozen light positions (each window, the lamps, the room lights); a pool of 6 shadowed
 *    spot lights is given to the ones nearest you along the track (fading in and out), so the windows' light falls with
 *    their pattern (each spot's map is the window as the light sees it) and every car casts its shadow in it.
 *    The shafts are slices of the window drawn additively, the dust in them is coloured by the glass it fell through.
 *  * Camera: your seat (drag to look round, it looks into the turns by itself) or behind your car (V).
 */
/* CT65.B2.Locusts (2026-11-15): inside again, on the track (CT65.A5's ride), and MIDI played as in CT65.B1: every key or pad struck
 * (on any device, mapped or not) sends a SURGE of locusts past you, as strong as you strike it (the swarm thickens and speeds up, then
 * settles over a few seconds; W does the same).  SWARM (J / K, a knob, the fader) sets how thick the swarm is.  The locusts are
 * CT65.B1's plains.js, whose surge thickens the swarm smoothly in the shader (uDensAdd), so nothing pops in.
 */
/* CT65.B3.Locusts (2026-11-15), from CT65.B2 (5, 6: dust off and the locusts' shadows on at start; the plants dead in a drought, plains.js;
 *  7-9: the locusts fly at half speed; 9,000 locusts on the ground (plains.js); no opening picture):
 *   1. No mine car: you ride the track as before, but nothing of the car shows (it is still there to carry the camera).
 *   2. The lights of a cave: warm lanterns on posts along the track through the room (rooms/locusts.js); four light slots, was three.
 *   3. Night, and vegetation: the shaft from the hole in the roof is moonlight now; grass and plants on the cavern floor (plains.js).
 *   4. The locusts as they were in CT61.B6.Darkride: 24,000 near (was 16,000), motion blur 3 (was off), the whole far cloud (was half),
 *      the dust at full (was 30%).  Everything else of B2 (the surge, MIDI, the panels) is kept.
 */
(function () {
  'use strict';
  const LABEL = 'CT65.B4.Locusts';
  const $ = (id) => document.getElementById(id);
  const qs = new URLSearchParams(location.search);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const D2R = Math.PI / 180;

  // ------------------------------------------------------------------ renderer, scene, camera
  const stage = $('stage'), canvas = $('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = parseFloat(qs.get('exposure') || '1.35');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.04, 200);
  scene.fog = new THREE.FogExp2(0x000000, 0.05);
  const house = new THREE.HemisphereLight(0x8a7a66, 0x1c140c, 0.3);   // the work lights (B1: a faint dusty warm fill, the mine's)
  scene.add(house);

  // ------------------------------------------------------------------ state
  const LADDERS = {
    thick: [-0.3, -0.15, 0, 0.1, 0.2, 0.3, 0.45, 0.6],     // (CT65.B2: how thick the swarm is)
    speed: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3],
    sun: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2],
    beams: [0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3],
    house: [0, 0.05, 0.1, 0.2, 0.3, 0.5, 0.75, 1],
    look: [90, 60, 30, 0, -30, -60, -90, 180],
    dispatch: [10, 16, 25, 40, 60, 90, 120, 180],
    flight: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3],     // (CT65.B2: how fast the locusts fly)     // (B4: longer: few cars on a long ride)
  };
  const S = {
    playing: true, recording: false, time: 0, speed: parseFloat(qs.get('speed') || '1.5'), sun: 1, beams: 1, dust: qs.get('dusty') === '1',     // (CT65.B3: dust off at start (?dusty=1 on); U or Dust turns it on)
    house: 0.25, bulbs: 1,   // (CT65.A4: speed 1.5 times CT61.B6's pace)
    locusts: clamp(parseInt(qs.get('locusts') || '24000', 10), 0, 100000),     // (CT65.A5: 16k at start, was 24k; CT65.B3: 24k again, as CT61.B6)
    cloud: clamp(parseFloat(qs.get('cloud') || '1'), 0, 1), locustSize: clamp(parseFloat(qs.get('locustsize') || '1'), 0.5, 10), flight: clamp(parseFloat(qs.get('flight') || '0.5'), 0, 3), shadows: qs.get('shadows') !== '0',     // (CT65.B3: the locusts fly at half speed)
          // (CT65.B3: the locusts' shadows on at start; ?shadows=0 off)
      // (CT65.A4: the Locusts panel)
    blur: clamp(parseInt(qs.get('locustblur') || '3', 10), 1, 6), gain: 1, wings: 1, close: qs.get('close') !== '0', dustAmt: clamp(parseFloat(qs.get('dust') || '1'), 0, 1),     // (CT65.B3: as CT61.B6: blur 3, dust full)   // (CT65.A5: the Locust look panel)
    res: [540, 720, 1080, 1440, 2160].includes(+qs.get('res')) ? +qs.get('res') : 1080, resAuto: !qs.has('res') && !qs.has('w'),   // (CT65.A5: the picture's resolution, at most 1920x1080 by default; A4 drew up to 4K)
    fog: 0.05, dispatchEvery: 90, showStops: false,     // (B4: hardly ever stop; the Stops button (S) brings the show stops back)
    hold: false, view: 'seat', turnLook: true, eyes: true, sound: qs.get('sound') !== '0', hud: false, bar: true,   // (CT65: the buttons on the right, on at start; H hides them)   // (Harness 6: info and buttons off at start)
    thick: clamp(parseFloat(qs.get('thick') || '0'), -0.4, 0.8), surge: 0, surgeK: 0,     // (CT65.B2: how thick the swarm is; the surge (decays by itself))
    lookYaw: 0, lookPitch: 0, fov: 62, glass: 0, dispatchNow: false, gauge: qs.get('gauge') !== '0',   // (A3: the ride gauge is on at start)
  };
  const look = { yaw: 0, pitch: 0, fov: 62 };

  let R = null, path = null, L = 1, cars = [], ours = null, stops = [], lastDispatch = 0, slots = [];
  const NSLOT = clamp(parseInt(qs.get('lights') || '4', 10), 2, 8);     // (CT65.B3: 4: the moonlight and the three lanterns nearest you)     // (CT65.A5: 3, was 6: this ride has only three lights (two lanterns and the shaft), and every unused slot still cost each pixel a shadow map)
  const NCARS = clamp(parseInt(qs.get('cars') || '5', 10), 3, 40);     // (B4: 5 cars, was 12: not so many ahead of you)
  const MINGAP = 1.3, ACC = 0.55, DEC = 1.6, STOPDEC = 0.55;

  // ------------------------------------------------------------------ sound
  const synth = new CT61Sound.Synth(), speaker = new CT61Sound.Speaker(synth);
  // B2: the sound is on from the start.  A browser only lets a page play sound once you have clicked or pressed a key on it, so it starts at
  // once if it may, and otherwise on your first click, key or touch.
  synth.muted = !S.sound;
  const kickSound = () => { if (S.sound) speaker.start(); };
  if (S.sound) try { speaker.start(); } catch (e) { /* (waits for a gesture) */ }
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, kickSound, { capture: true, passive: true });
  // B5: the sound must never outlive the page: closed when the page goes away, silent while it is hidden (another tab, minimised)
  window.addEventListener('pagehide', () => speaker.stop());
  window.addEventListener('beforeunload', () => speaker.stop());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!S.recording) speaker.suspend(); } else if (S.sound) speaker.start(); });

  // ------------------------------------------------------------------ CT65.A5: the start picture
  // The ride builds behind a picture of the locusts; a click (or any key) on it starts the ride, from the fade up, with its sound (a browser
  // only lets a page play sound after a click or a key).  ?splash=0 skips it.
  const splash = { el: $('splash'), built: false, clicked: qs.get('splash') !== '1' || qs.has('t'), running: false };     // (CT65.B3: no opening picture; ?splash=1 brings it back)
  function splashGo() {
    if (splash.running) return;
    if (!splash.built) { if (splash.clicked) $('splashCap').textContent = 'Building the room of locusts…'; else $('splashCap').textContent = 'Click to begin'; return; }
    if (!splash.clicked) { $('splashCap').textContent = 'Click to begin'; splash.el.classList.add('ready'); return; }
    splash.running = true; splash.el.classList.add('gone'); setTimeout(() => { splash.el.style.display = 'none'; }, 700);
    if (S.sound) try { speaker.start(); } catch (e) { /* */ }
    lastTick = 0; requestAnimationFrame(tick);
  }
  const splashClick = (e) => { if (splash.clicked) return; if (e) { e.preventDefault(); e.stopPropagation(); } splash.clicked = true; splashGo(); };
  splash.el.addEventListener('pointerdown', splashClick);
  addEventListener('keydown', (e) => { if (!splash.clicked && !e.ctrlKey && !e.altKey && !e.metaKey) { splashClick(); e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true });
  if (splash.clicked) splash.el.style.display = 'none';

  // ------------------------------------------------------------------ building (async: the pictures load first)
  const pixelScale = () => canvas.height / (2 * Math.tan(camera.fov * D2R / 2));
  const LOCUST_MAX = clamp(Math.max(48000, 2 * S.locusts), 0, 200000);     // (CT65.A5: still up to 48k, as in A4, though it starts at 16k)
  CT61Ride.build(scene, { pixelScale, beeCount: clamp(parseInt(qs.get('bees') || '2500', 10), 0, 20000), beeSize: clamp(parseFloat(qs.get('beesize') || '2.5'), 1, 10), beeTime: clamp(parseFloat(qs.get('beespeed') || '0.35'), 0.05, 1),
    locustCount: LOCUST_MAX,     // (CT65.A4: twice as many built as fly at first, so the Locusts panel can add more)
    locustCloud: clamp(parseInt(qs.get('locustcloud') || '1200000', 10), 0, 5000000),
    locustSize: clamp(parseFloat(qs.get('locustsize') || '1'), 1, 10), locustBlur: clamp(parseInt(qs.get('locustblur') || '3', 10), 1, 6),     // (CT65.A5: 1 = one copy of each locust; A4 drew 3)     // (CT65.B4: the locusts 55% smaller: 1.0 times life size, was 2.2)
    sunShadow: clamp(parseInt(qs.get('sunshadow') || '4096', 10), 512, 8192), veg: clamp(parseFloat(qs.get('veg') || '1'), 0, 2), groundLocusts: clamp(parseInt(qs.get('ground') || '9000', 10), 0, 50000),     // (CT65.B3: locusts on the ground)     // (CT65.B3: how many plants, 1 = 17,900)
    floorEyes: clamp(parseInt(qs.get('flooreyes') || '600', 10), 0, 3000), carolers: qs.get('carolers') !== '0' }).then((ride) => {     // (B6: the room of eyes, the lift hill's dolls)
    R = ride; path = R.path; L = R.L;
    stops = R.stopsFor().sort((a, b) => a.s - b.s);
    const factory = R.makeCars();
    // light pool
    const white = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const SM = parseInt(qs.get('shadow') || '1024', 10);
    for (let i = 0; i < NSLOT; i++) {
      const l = new THREE.SpotLight(0xffffff, 0, 12, 0.5, 0.3, 2);
      l.castShadow = true; l.shadow.mapSize.set(SM, SM); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.025; l.shadow.camera.near = 0.3;
      l.map = white;
      scene.add(l, l.target);
      slots.push({ light: l, spec: null, level: 0, sm: SM });
    }
    for (const sp of R.specs) if (!sp.map) sp.map = white;
    R.pool.push(...slots.map(sl => sl.light));                        // (B2: the dust in the air is lit by them)
    R.specs.forEach((sp, i) => { if (sp.seed == null) sp.seed = i * 1.618 + 0.3; });
    S.glassNames = R.setGlass(S.glass);
    // CT65: one car, yours, on an open track: it starts in the tunnel before the room of eyes and stops at the buffer past the locusts
    cars = [{ u: R.startS, v: 0, wait: 0, stopIdx: -1, mesh: null, num: 1, ours: true, i: 0, yaw: 0, yawV: 0, bar: 1, barDown: true }];
    for (const c of cars) { c.mesh = factory.make(c.num, c.num); c.mesh.visible = !!(window.PR && PR.car); scene.add(c.mesh);     /* (CT88.A1 item 11: shown only when the menu says D) */ initStop(c); }     // (CT65.B3: no mine car to be seen: it only carries the camera)
    ours = cars.find(c => c.ours);
    settlePods();
    startMoving();
    S.startU = ours.u;
    if (window.PR) PR.attach({ pos: () => (ours.u - R.startS) / rideLen(), seek: (f) => seekTo(f) });     // (CT88.A4 item 21: the menu's slider)
    joint = Math.floor(ours.u / 1.5);
    placeCars(); updateCamera(1 / 60, true);
    $('loading').style.display = 'none';
    notify();
    if (qs.get('t')) { const sec = parseFloat(qs.get('t')); for (let t = 0; t < sec; t += 1 / 30) step(1 / 30); placeCars(); updateCamera(1, true); }
    splash.built = true; splashGo();     // (CT65.A5: the ride runs once you have clicked the start picture)
  }).catch((e) => { console.error(e); $('loading').textContent = 'Could not build the ride: ' + (e && e.message || e); });

  // ------------------------------------------------------------------ the cars
  /** CT65: the next show stop ahead of the car (-1: none left) */
  function initStop(c) { c.stopIdx = stops.findIndex(st => st.s > c.u + 0.02); c.wait = 0; }
  function advanceStop(c) { c.stopIdx = c.stopIdx >= 0 && c.stopIdx + 1 < stops.length ? c.stopIdx + 1 : -1; c.wait = 0; }
  const START_DELAY = 0.5;     // (CT65.A4: the car rolls into the locust room while the picture fades up; A1-A3: 2 s)
                                          // (CT65: the car sets off this long after the start / Restart)
  let joint = 0, lastU = 0;
  const jolt = { a: 0, v: 0 };                                     // (B5: the lurch when you hit debris: a roll, sprung)
  function step(dt) {
    S.time += dt;
    S.surge *= Math.exp(-dt / 2.2);                                 // (CT65.B2: the surge settles over a few seconds)
    S.surgeK += (S.surge - S.surgeK) * (1 - Math.exp(-dt / 0.35));   // (and comes on over a third of a second, not at once)
    if (!S.started && S.time >= START_DELAY) S.started = true;
    {
      const c = ours, piece = path.pieceAt(c.u);
      let vt = S.started ? piece.speed * S.speed : 0;
      c.acc = ACC;
      // the show stops (Stops on): slow to a halt there, wait, go on
      let st = stops[c.stopIdx];
      if (st && !S.showStops && c.u >= st.s - 0.03) { advanceStop(c); st = stops[c.stopIdx]; }
      if (st && S.showStops) {
        const dist = st.s - c.u;
        if (dist < 0.03) { c.wait += dt; if (c.wait >= st.hold) advanceStop(c); else { vt = 0; c.v = 0; } }
        else vt = Math.min(vt, Math.sqrt(2 * STOPDEC * dist));
      }
      // the end of the ride: the car runs gently up to the buffer and stops there, for good (Restart to ride again)
      const dEnd = R.endS - c.u;
      vt = Math.min(vt, Math.sqrt(2 * STOPDEC * Math.max(0, dEnd)));
      if (dEnd < 0.03 && !S.ended) { S.ended = true; c.v = 0; c.u = R.endS; synth.joint(1.2); toast('The ride is over. Restart (Backspace) to ride again.', 8000); notify(); if (window.PR) PR.end(); }     // (CT88.A1: back to the menu)
      if (S.hold || S.ended) vt = 0;
      c.v += vt > c.v ? Math.min(c.acc * dt, vt - c.v) : Math.max(-DEC * dt, vt - c.v);
      c.v = Math.max(0, c.v);
      c.u = Math.min(R.endS, c.u + c.v * dt);
      podStep(c, dt);
    }
    // the sound of your car
    const j = Math.floor(ours.u / 1.5);
    if (j !== joint) { joint = j; synth.joint(ours.v); bump.v -= 0.006 * Math.min(1.5, ours.v); }     // (B5: half B4's bounce)
    // B5: debris lying on the track: going over a big piece jerks the car (a kick up, a lurch to one side, a clunk)
    if (R.debrisS && ours.v > 0.05) for (const d of R.debrisS) {
      const a = d.s - lastU, b = ours.u - lastU;
      if (a > 0 && a <= b && b < 5) { bump.v += 0.55 * Math.min(2.5, 0.5 + ours.v) * d.k; jolt.v += (d.side || 1) * 0.9 * Math.min(2, 0.4 + ours.v) * d.k; synth.joint(Math.min(4, 1.5 + ours.v * 1.5)); }
    }
    lastU = ours.u;
    const piece = path.pieceAt(ours.u);
    const room = { station: 0.6, hall: 0.8, crates: 1, dolls: 0.8, eyes: 0.9, lifthill: 1, descent: 0.3, shaft: 1, upshaft: 1, prison: 0.8, bees: 0.7, dive: 0.6, water: 1, surface: 0.8, plains: 0.9, exit: 0.6, corner: 0.15, lift: 0.3, drop: 0.3 }[piece.zone] || 0.3;
    let wd = 1e9; for (const w of R.hallWins) wd = Math.min(wd, w.C.distanceTo(camera.position));
    const env = { rain: clamp(1.25 - wd / 7, 0, 1), drip: { crates: 1.6, dolls: 0.5, prison: 0.7, eyes: 0.4, lifthill: 0.7, descent: 0.3, shaft: 0.6, upshaft: 0.6, corner: 0.25, lift: 0.3 }[piece.zone] || 0.08 };   // (B2: rain at the windows, drips in the mine)
    synth.setScene(ours.v, !!piece.lift, room, R.swarm ? R.swarm.nearness(camera.position) : 0,   // (A4: the buzz of the bees)
      R.plains ? R.plains.listen(camera, S.time) : 0, env);                                        // (A9: the roar of the locusts; A10: where they are)
  }
  // A5: the pod turns toward the piece's face (a spring, at most 40 deg/s); the lap bar comes down at dispatch, up in the unload
  // stretch ('return'), taking 1.4 s each way, with a clunk in your car when it locks
  const POD_RATE = 40, POD_K = 3.0, BAR_T = 1.4;
  function podStep(c, dt) {
    const want = R.faceAt(c.u);
    c.yawV += (POD_K * (want - c.yaw) - 2 * Math.sqrt(POD_K) * c.yawV) * dt;
    c.yawV = clamp(c.yawV, -POD_RATE, POD_RATE);
    c.yaw += c.yawV * dt;
    if (c.barDown && path.pieceAt(c.u).id === 'return') c.barDown = false;
    c.bar = clamp(c.bar + (c.barDown ? 1 : -1) * dt / BAR_T, 0, 1);      // (B1: no lap bar any more; the state is kept, nothing shows it)
  }
  /** pods straight to their face, bars down for every car out on the ride (Reset, start, the slider) */
  function settlePods() {
    for (const c of cars) { c.yaw = R.faceAt(c.u); c.yawV = 0; c.barDown = true; c.bar = 1; }
  }
  const _a = {}, _b = {}, _fw = new THREE.Vector3(), _up = new THREE.Vector3(), _rt = new THREE.Vector3(), _m = new THREE.Matrix4();
  /** the pose of a car at u: midpoint of its two axles (1.3 m apart), pointing from the back one to the front one */
  function carPose(u, obj) {
    path.at(u + 0.65, _a); path.at(u - 0.65, _b);
    obj.position.set((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2);
    _fw.set(_a.x - _b.x, _a.y - _b.y, _a.z - _b.z).normalize();
    _rt.crossVectors(_fw, THREE.Object3D.DEFAULT_UP).normalize();
    _up.crossVectors(_rt, _fw);
    _m.makeBasis(_fw, _up, _rt);
    obj.quaternion.setFromRotationMatrix(_m);
  }
  const ease = (x) => x * x * (3 - 2 * x);
  /** B2: the old car rocks and pitches a little on its worn wheels and the uneven rail (by where it is, so it is still when the car is) */
  function wobble(c) {
    c.mesh.rotateX(0.005 * Math.sin(c.u * 4.3 + c.num * 1.7) + 0.002 * Math.sin(c.u * 11.9 + c.num));     // (B5: about a third of B4's rocking)
    c.mesh.rotateZ(0.002 * Math.sin(c.u * 6.1 + c.num * 2.3));
    if (c === ours) c.mesh.rotateX(jolt.a);
  }
  function placeCars() {
    for (const c of cars) {
      carPose(c.u, c.mesh); wobble(c);
      const ud = c.mesh.userData;                                  // (B1: the mine car does not turn; its wheels roll)
      if (ud.wheels) for (const w of ud.wheels) w.rotation.z = -c.u / ud.wheelR;
    }
  }

  // ------------------------------------------------------------------ the camera
  const bump = { y: 0, v: 0 };
  const camPos = new THREE.Vector3(), camQ = new THREE.Quaternion();
  const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
  let headYaw = 0;
  const headTurn = (y) => Math.abs(y) > 100 ? 0 : clamp(y * 0.35, -22, 22);     // (B5: a little of that goes a long way: about a third, at most 22 deg)
  const BASEQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);   // camera -z -> car +x
  function updateCamera(dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 4);
    carPose(ours.u, ours.mesh); wobble(ours);
    // look: your own look, plus a look into the turns (the heading 2.5 m ahead)
    let into = 0;
    if (S.turnLook) { const h0 = path.at(ours.u).th, h1 = path.at(ours.u + 2.6).th; into = -Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) * 0.25; }     // (B5: 0.25, was 0.55)   // (the heading jumps 2 pi where the loop closes)
    headYaw = S.turnLook && S.view === 'seat' ? headTurn(ours.yaw) * D2R : 0;     // (B1: the piece's face turns your head, not the car)
    look.yaw += (S.lookYaw * D2R + into + headYaw - look.yaw) * (snap ? 1 : 1 - Math.exp(-dt * 1.2));     // (B5: slower, 1.2, was 2.5)
    // a piece's gaze tilts your look up, eased in and out over its first and last 3 m (A3's grave; A4: no piece has one)
    const gp = path.pieceAt(ours.u), gs = path.wrap(ours.u) - gp.s0;
    const gaze = gp.gaze && S.turnLook ? gp.gaze * D2R * Math.min(clamp(gs / 3, 0, 1), clamp((gp.length - gs) / 3, 0, 1)) : 0;
    look.pitch += (S.lookPitch * D2R + gaze - look.pitch) * (snap ? 1 : 1 - Math.exp(-dt * 1.5));
    look.fov += (S.fov - look.fov) * k;
    // a little bounce from the rail joints
    // (B1: a big dt (the slider, Reset: 1 s) made this stiff spring blow up and threw the camera away: it is settled then, and otherwise
    // stepped in pieces of at most 1/120 s)
    if (snap || dt > 0.1) { bump.y = 0; bump.v = 0; jolt.a = 0; jolt.v = 0; }
    else for (let k = 0, nb = Math.ceil(dt * 120), db = dt / nb; k < nb; k++) { bump.v += (-bump.y * 140 - bump.v * 9) * db; bump.y += bump.v * db; jolt.v += (-jolt.a * 160 - jolt.v * 10) * db; jolt.a += jolt.v * db; }
    if (S.view === 'seat') {
      const m = ours.mesh, sp = R.POD.seat;                     // (A5: you sit in the pod, which turns on the chassis)
      const podQ = _q3.copy(m.quaternion);
      camPos.set(sp[0], sp[1] + bump.y, sp[2]).applyQuaternion(podQ).add(m.position);
      _e.set(look.pitch, 0, 0, 'XYZ');
      camQ.copy(_q1.setFromAxisAngle(_v.set(0, 1, 0), look.yaw)).multiply(podQ).multiply(BASEQ).multiply(_q2.setFromEuler(_e));   // (B3: the head turns about the vertical, so on the shafts' slopes the horizon stays level)
      camera.position.copy(camPos); camera.quaternion.copy(camQ);
    } else {
      const f = path.at(ours.u - 4.4);
      _v.set(f.x, f.y + 2.35, f.z);
      const tgt = _w.copy(ours.mesh.position).add(new THREE.Vector3(0, 0.8, 0));
      const ah = path.at(ours.u + 2.5); tgt.lerp(new THREE.Vector3(ah.x, ah.y + 0.8, ah.z), 0.45);
      if (snap) camera.position.copy(_v); else camera.position.lerp(_v, 1 - Math.exp(-dt * 3));
      camera.lookAt(tgt);
      camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), look.yaw - into);
      camera.rotateX(look.pitch);
    }
    if (Math.abs(camera.fov - look.fov) > 0.01) { camera.fov = look.fov; camera.updateProjectionMatrix(); }
  }

  // ------------------------------------------------------------------ the light pool
  const lightNames = new Set();
  let shadowFrame = 0;
  function updateLights(dt) {
    const s = path.wrap(ours.u);
    const scored = R.specs.map(sp => { const a = sp.s - s; if (sp.to != null && s >= sp.from && s <= sp.to) return [0, sp]; return [a < 0 ? -a * 3 : a, sp]; }).sort((x, y) => x[0] - y[0]);
    const want = new Set(scored.slice(0, NSLOT).map(x => x[1]));
    for (const sl of slots) {
      const keep = sl.spec && want.has(sl.spec);
      sl.level = clamp(sl.level + (keep ? 1 : -1) * dt * 2.2, 0, 1);
      if (!keep && sl.level === 0) sl.spec = null;
    }
    for (const sp of want) {
      if (slots.some(sl => sl.spec === sp)) continue;
      const sl = slots.find(x => !x.spec); if (!sl) continue;
      sl.spec = sp; sl.level = 0;
      const l = sl.light;
      l.position.copy(sp.pos); l.target.position.copy(sp.target); l.target.updateMatrixWorld();
      l.color.copy(sp.color); l.angle = sp.angle; l.penumbra = sp.penumbra; l.distance = sp.distance; l.map = sp.map;
      l.shadow.camera.near = sp.near || 0.3; l.shadow.camera.updateProjectionMatrix();
      const sm = sp.shadowSize || sl.sm;                              // (A10: the sun over the plains has a bigger shadow map)
      if (l.shadow.mapSize.x !== sm) { l.shadow.mapSize.set(sm, sm); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } }
      sl.fresh = true;
    }
    // CT65.A5: a lantern's shadow map is drawn again only when it has just been given a light, when your car is near it (the car is all that
    // moves in its light), or every 30th frame; the shaft of daylight's, with the locusts' shadows in it, every frame
    shadowFrame++;
    const carP = ours.mesh ? ours.mesh.position : null;
    for (const sl of slots) {
      const l = sl.light, sun = sl.spec && sl.spec.kind === 'sun';
      l.shadow.autoUpdate = sun;
      if (!sun && (sl.fresh || !l.shadow.map || shadowFrame % 30 === 0 || (carP && l.position.distanceToSquared(carP) < 14 * 14))) l.shadow.needsUpdate = true;     // (only ever raised here: three.js clears it once drawn)
      sl.fresh = false;
    }
    lightNames.clear();
    for (const sl of slots) {
      const sp = sl.spec;
      if (!sp) { sl.light.intensity = 0; continue; }
      lightNames.add(sp.name);
      if (sl.light.map !== sp.map) sl.light.map = sp.map;            // the glass changed
      if (sp.kind === 'sun') { sl.light.position.copy(sp.pos); sl.light.target.position.copy(sp.target); sl.light.target.updateMatrixWorld(); sl.light.angle = sp.angle; sl.light.shadow.camera.near = sp.near; }
      sl.light.intensity = sp.intensity * sl.level * (sp.kind === 'sun' ? S.sun : sp.kind === 'moon' ? S.sun * 1.7 : 1.7)
        * R.flicker(sp.seed, S.time, sp.flick != null ? sp.flick : sp.kind === 'candle' ? 0.4 : sp.kind === 'sun' ? 0.03 : 0.08);   // (B3: a light may say how much it flickers)     // (B2: every light flickers a little, the candles a lot)
    }
  }

  function draw() {
    if (!R) return;
    placeCars(); updateLights(lastDt);
    // B2: the work light is off in the bee cavern and the locust chamber and low in the crate store and the doll room (eased as you go)
    const hz = { lead: 0.03, dark: 0, corner: 0.12, bees: 0.12, plains: 0.12, crates: 0.6, dolls: 0.6, prison: 0.7, lift: 0.45, descent: 0.45, hall: 0.6, exit: 0.6, eyes: 0.3, lifthill: 0.7 }[path.pieceAt(ours.u).zone];     // (B5: dark between the rooms, never black)
    houseK += (Math.max(0.02, hz != null ? hz : 1) - houseK)     // (CT65.A4: the tunnels before and after the room much darker)
           // (B4: never quite black)
       * (1 - Math.exp(-Math.min(lastDt, 1) * 1.2));
    S.houseNow = S.house * houseK;
    house.intensity = S.house * 1.6 * houseK * R.flicker(7.7, S.time, 0.05);
    scene.fog.density = S.fog;
    R.update(S.time, lastDt, camera, S, lightNames, cars);
    // CT65.A4: out of the locust room, in the dark hallway, the picture fades to black (drawn in the picture, so the movie has it too)
    let fk = R.fadeS != null ? clamp((ours.u - R.fadeS) / (R.endS - R.fadeS), 0, 1) : 0;
    fk = Math.max(fk, 1 - clamp(S.time / FADE_IN, 0, 1));     // (CT65.A4: and it begins the same way in reverse: up from black)
    applyLocusts(); applySwarm();
    fadeMat.opacity = fk * fk * (3 - 2 * fk); fadeQuad.visible = fk > 0;
    renderer.render(scene, camera);
  }
  let lastDt = 1 / 60, houseK = 0.12;     // (CT65.A4: starts as dark as the room)
  const FADE_IN = parseFloat(qs.get('fadein') || '4');     // CT65.A4: the picture fades up from black over the first FADE_IN s (the car sets off at 2 s)
  // CT65.A4: the Locusts panel: how many fly, the far cloud, their size, how fast they fly, their shadows (applied when they change)
  let locustKey = '';
  function applyLocusts() {
    const P = R && R.plains; if (!P || !P.setSwarm) return;
    const key = [S.locusts, S.cloud, S.locustSize, S.flight, S.shadows, S.blur, S.gain, S.wings, S.close].join();
    if (key === locustKey) return; locustKey = key;
    P.setSwarm(LOCUST_MAX ? S.locusts / LOCUST_MAX : 0); P.setCloud(S.cloud); P.setSize(S.locustSize); P.setFlight(S.flight); P.setShadows(S.shadows);
    P.setBlur(S.blur); P.setGain(S.gain); P.setWings(S.wings); P.setClose(S.close);
  }
  // CT65.B2: every frame: the swarm's thickness and the surge (they come faster, and more of them)
  function applySwarm() {
    const P = R && R.plains; if (!P || !P.setDens) return;
    const k = S.surgeK;
    P.setFlight(S.flight * (1 + 0.6 * k)); P.setDens(S.thick + 0.5 * k);
    if (P.setMore) P.setMore(1.2 * k);                              // (and more of them: up to 2.2 times as many, of those built)
  }
  const fadeMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  const fadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), fadeMat);
  fadeQuad.position.set(0, 0, -0.1); fadeQuad.renderOrder = 1e6; fadeQuad.frustumCulled = false; fadeQuad.visible = false;
  camera.add(fadeQuad); scene.add(camera);

  // ------------------------------------------------------------------ mouse: drag = look round, wheel = zoom, double-click = look ahead
  {
    let drag = null;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      const k = look.fov / Math.max(200, canvas.clientHeight);
      S.lookYaw = clamp(S.lookYaw + dx * k, -180, 180); S.lookPitch = clamp(S.lookPitch + dy * k, -70, 70);
      notify();
    });
    const up = (e) => { drag = null; canvas.classList.remove('drag'); try { canvas.releasePointerCapture(e.pointerId); } catch { /* */ } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); S.fov = clamp(S.fov * Math.exp(e.deltaY * 0.0008), 25, 110); notify(); }, { passive: false });
    canvas.addEventListener('dblclick', () => act('lookAhead'));
  }

  // ------------------------------------------------------------------ picture size
  let PW = 0, PH = 0, resizeT = 0;
  function pictureSize() {
    if (qs.has('w') && qs.has('h')) return [Math.max(320, parseInt(qs.get('w'), 10) & ~1), Math.max(180, parseInt(qs.get('h'), 10) & ~1)];
    const dpr = window.devicePixelRatio || 1;
    let w = Math.max(320, stage.clientWidth * dpr), h = Math.max(180, stage.clientHeight * dpr);
    const s = Math.min(1, Math.sqrt(S.res * S.res * 16 / 9 / (w * h)), 4096 / w, 2304 / h);     // (CT65.A5: at most S.res lines' worth of pixels, 1080 by default)
    return [Math.max(320, Math.floor(w * s / 2) * 2), Math.max(180, Math.floor(h * s / 2) * 2)];
  }
  function fit() {
    if (S.recording) return;
    const [w, h] = pictureSize();
    if (w === PW && h === PH) return;
    PW = w; PH = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    clearTimeout(resizeT); resizeT = setTimeout(prepareRecorder, 900);
  }
  addEventListener('resize', fit);

  /** A5: the movie's size: the picture's shape, at most REC_W x REC_H (A9: the picture's own size again unless ?recw= ?rech=) */
  const REC_W = parseInt(qs.get('recw') || '99999', 10), REC_H = parseInt(qs.get('rech') || '99999', 10);
  function recSize() {
    const s = Math.min(1, REC_W / PW, REC_H / PH);
    return [Math.max(320, Math.floor(PW * s / 2) * 2), Math.max(180, Math.floor(PH * s / 2) * 2)];
  }
  // ------------------------------------------------------------------ recording (the CT55.A7 / CT58 recorder: WebCodecs H.264 + AAC, constant frame rate)
  const FPS_KEY = 'CT61.fps';
  let FPS = parseInt(qs.get('fps') || (() => { try { return localStorage.getItem(FPS_KEY); } catch { return null; } })() || '60', 10) === 30 ? 30 : 60;
  let take = null, recBusy = false, recReady = '', lastMovie = null;
  async function prepareRecorder() {
    if (!CT61Rec.supported()) { recReady = 'this browser cannot make movies (use Chrome or Edge)'; return; }
    recReady = 'preparing…';
    const [w, h] = recSize(), f = FPS;
    const pk = await CT61Rec.prepare(w, h, f, CT61Sound.SR);
    if (w === recSize()[0] && h === recSize()[1] && f === FPS) recReady = pk ? `${pk.name}${CT61Rec.audioPick ? ' + ' + (CT61Rec.audioPick.mux === 'aac' ? 'AAC' : 'Opus') + ' sound' : ' (no sound encoder)'}` : 'no video encoder works at this size';
  }
  async function startRecording() {
    if (recBusy || S.recording) return;
    if (!CT61Rec.supported()) { toast('This browser cannot make movies — use Chrome or Edge. Everything else works.'); return; }
    recBusy = true; fit();
    toast('Starting the recorder…');
    const [w, h] = recSize();
    let pk = CT61Rec.cached(w, h, FPS);
    if (pk === undefined) pk = await CT61Rec.prepare(w, h, FPS, CT61Sound.SR);
    recBusy = false;
    if (!pk) { toast('No video encoder works at ' + w + '×' + h + ' here. (' + CT61Rec.tried.slice(-3).join('; ') + ')'); return; }
    // the picture is drawn at the movie's size while recording (CSS scales it to the window); fit() puts it back afterwards
    if (w !== PW || h !== PH) { PW = w; PH = h; renderer.setSize(w, h, false); }
    try { take = CT61Rec.Take(canvas, w, h, FPS, CT61Sound.SR, pk, CT61Rec.audioPick); }
    catch (e) { toast('The recorder could not start: ' + (e && e.message || e)); fit(); return; }
    S.recording = true; speaker.setMode('film'); document.body.classList.add('recording');
    toast(`● Recording ${w}×${h}, ${FPS} fps, ${pk.name}, sound ${take.audio}${S.sound ? '' : ' (Sound is off: silent track)'}. Press Record again to stop and download the MP4.`, 5000);
    notify();
  }
  async function stopRecording() {
    if (!S.recording || !take) return;
    const t = take; take = null; S.recording = false; speaker.setMode('live'); document.body.classList.remove('recording'); notify();
    if (t.frames === 0) { t.abort(); toast('Nothing was recorded.'); fit(); return; }
    toast(`Finishing the movie (${t.frames} frames)…`, 60000);
    let blob;
    try { blob = await t.finish(); } catch (e) { toast('The movie failed in the browser encoder: ' + (e && e.message || e), 12000); fit(); return; }
    const d = new Date(), p2 = (x) => String(x).padStart(2, '0');
    const name = `${LABEL}_movie_${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.mp4`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    lastMovie = { name, bytes: blob.size, frames: t.frames, seconds: t.seconds, w: t.w, h: t.h, fps: t.fps, codec: t.codec, audio: t.audio, mbps: t.mbps };
    $('toast').innerHTML = `Movie downloaded: <b>${name}</b> — ${t.seconds.toFixed(1)} s, ${t.w}×${t.h}, ${t.fps} fps, ${(blob.size / 1048576).toFixed(1)} MB (in your Downloads folder) · <a href="${url}" download="${name}">save another copy</a>`;
    $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 12000);
    fit();
  }

  // ------------------------------------------------------------------ actions (buttons, keys and MIDI all come here)
  const listeners = [];
  function notify() { refreshUI(); for (const f of listeners) try { f(); } catch { /* */ } }
  /** CT65: Restart: back to the start of the track, at rest; the car sets off again after START_DELAY */
  function reset() {
    if (!R) return;
    S.time = 0; S.started = false; S.ended = false; S.hold = false; S.surge = 0; S.surgeK = 0;
    for (const c of cars) { c.u = R.startS; c.v = 0; initStop(c); }
    settlePods();
    S.startU = ours.u; joint = Math.floor(ours.u / 1.5); lastU = ours.u;
    S.lookYaw = 0; S.lookPitch = 0; S.playing = true;
    placeCars(); updateCamera(1, true);
    toast('Restart: back at the start of the track');
  }
  function startMoving() { for (const c of cars) c.v = 0; }
  const ladderAct = {};
  for (const [k, vals] of Object.entries(LADDERS)) vals.forEach((v, i) => {
    ladderAct[k + 'At' + i] = () => {
      if (k === 'look') { S.lookYaw = v; S.lookPitch = 0; } else if (k === 'dispatch') S.dispatchEvery = v; else S[k] = v;
    };
  });
  const ACT = Object.assign({
    reset,
    forward() { S.playing = true; },
    pause() { S.playing = false; },
    playPause() { S.playing = !S.playing; },
    record() { if (S.recording) stopRecording(); else startRecording(); },
    stopAll() { S.hold = !S.hold; toast(S.hold ? 'The car stops where it is' : 'The car goes on'); },
    dispatchNow() { if (!S.started) { S.started = true; toast('Go'); } },
    showStops() { S.showStops = !S.showStops; toast(S.showStops ? 'The car stops at the scenes' : 'No stops at the scenes'); },
    faster() { S.speed = clamp(Math.round((S.speed + 0.1) * 20) / 20, 0, 3); },
    slower() { S.speed = clamp(Math.round((S.speed - 0.1) * 20) / 20, 0, 3); },
    sooner() { S.dispatchEvery = clamp(S.dispatchEvery - 1, 2, 30); },
    later() { S.dispatchEvery = clamp(S.dispatchEvery + 1, 2, 30); },
    view() { S.view = S.view === 'seat' ? 'behind' : 'seat'; updateCamera(1, true); toast(S.view === 'seat' ? 'From your seat' : 'From behind your car'); },
    lookAhead() { S.lookYaw = 0; S.lookPitch = 0; },
    lookLeft() { S.lookYaw = clamp(S.lookYaw + 30, -180, 180); },
    lookRight() { S.lookYaw = clamp(S.lookYaw - 30, -180, 180); },
    lookUp() { S.lookPitch = clamp(S.lookPitch + 12, -70, 70); },
    lookDown() { S.lookPitch = clamp(S.lookPitch - 12, -70, 70); },
    turnLook() { S.turnLook = !S.turnLook; toast(S.turnLook ? 'You look into the turns' : 'You look straight ahead in the turns'); },
    sunUp() { S.sun = clamp(Math.round((S.sun + 0.1) * 20) / 20, 0, 3); },
    sunDown() { S.sun = clamp(Math.round((S.sun - 0.1) * 20) / 20, 0, 3); },
    beamsUp() { S.beams = clamp(Math.round((S.beams + 0.1) * 20) / 20, 0, 4); },
    beamsDown() { S.beams = clamp(Math.round((S.beams - 0.1) * 20) / 20, 0, 4); },
    houseUp() { S.house = clamp(Math.round((S.house + 0.05) * 100) / 100, 0, 1.5); },
    houseDown() { S.house = clamp(Math.round((S.house - 0.05) * 100) / 100, 0, 1.5); },
    dust() { S.dust = !S.dust; },
    glass() { S.glass++; S.glassNames = R.setGlass(S.glass); toast('Other windows: ' + S.glassNames.join(', ')); },
    eyes() { S.eyes = !S.eyes; toast(S.eyes ? 'The eyes follow you' : 'The eyes look away'); },
    sound() { S.sound = !S.sound; synth.muted = !S.sound; if (S.sound) speaker.start(); },
    display() { S.bar = !S.bar; document.body.classList.toggle('nobar', !S.bar); setTimeout(fit, 30); },
    panels() { const on = !(S.bar || S.hud); S.bar = S.hud = on; document.body.classList.toggle('nobar', !on); document.body.classList.toggle('nohud', !on); setTimeout(fit, 30); },
    hud() { S.hud = !S.hud; document.body.classList.toggle('nohud', !S.hud); },
    gauge() { S.gauge = !S.gauge; document.body.classList.toggle('nogauge', !S.gauge); },
    locustsUp() { S.locusts = clamp(S.locusts + LOCUST_STEP, 0, LOCUST_MAX); },
    locustsDown() { S.locusts = clamp(S.locusts - LOCUST_STEP, 0, LOCUST_MAX); },
    cloudUp() { S.cloud = clamp(Math.round((S.cloud + 0.1) * 10) / 10, 0, 1); },
    cloudDown() { S.cloud = clamp(Math.round((S.cloud - 0.1) * 10) / 10, 0, 1); },
    sizeUp() { S.locustSize = clamp(Math.round((S.locustSize + 0.2) * 10) / 10, 0.5, 10); },
    sizeDown() { S.locustSize = clamp(Math.round((S.locustSize - 0.2) * 10) / 10, 0.5, 10); },
    surge(v) { S.surge = Math.min(1.4, S.surge + 0.35 + 0.45 * (v != null ? v : 0.8)); },     // (CT65.B2: as strong as the key or pad is struck)
    thickUp() { S.thick = clamp(Math.round((S.thick + 0.05) * 20) / 20, -0.4, 0.8); },
    thickDown() { S.thick = clamp(Math.round((S.thick - 0.05) * 20) / 20, -0.4, 0.8); },
    flightUp() { S.flight = clamp(Math.round((S.flight + 0.1) * 10) / 10, 0, 3); },
    flightDown() { S.flight = clamp(Math.round((S.flight - 0.1) * 10) / 10, 0, 3); },
    shadows() { S.shadows = !S.shadows; toast(S.shadows ? 'The locusts cast shadows' : 'No locust shadows'); },
    // CT65.A5: the Locust look panel
    blurUp() { S.blur = clamp(S.blur + 1, 1, 6); },
    blurDown() { S.blur = clamp(S.blur - 1, 1, 6); },
    gainUp() { S.gain = clamp(Math.round((S.gain + 0.1) * 10) / 10, 0, 3); },
    gainDown() { S.gain = clamp(Math.round((S.gain - 0.1) * 10) / 10, 0, 3); },
    wingsUp() { S.wings = clamp(Math.round((S.wings + 0.1) * 10) / 10, 0, 2); },
    wingsDown() { S.wings = clamp(Math.round((S.wings - 0.1) * 10) / 10, 0, 2); },
    closeUp() { S.close = !S.close; toast(S.close ? 'Detailed locusts close to you' : 'No detailed locusts close to you'); },
    dustUp() { S.dustAmt = clamp(Math.round((S.dustAmt + 0.1) * 10) / 10, 0, 1); S.dust = true; },
    dustDown() { S.dustAmt = clamp(Math.round((S.dustAmt - 0.1) * 10) / 10, 0, 1); },
    resUp() { S.resAuto = false; setRes(1); },
    resDown() { S.resAuto = false; setRes(-1); },
    resAuto() { S.resAuto = !S.resAuto; autoRes.since = performance.now(); toast(S.resAuto ? 'The resolution follows the frame rate (at most 1080p)' : `The resolution stays at ${S.res}p`); },
  }, ladderAct);
  const LOCUST_STEP = 2000;
  const RES = [540, 720, 1080, 1440, 2160];
  function setRes(d, quiet = false) {
    if (S.recording) { if (!quiet) toast('Stop recording first'); return; }
    S.res = RES[clamp(RES.indexOf(S.res) + d, 0, RES.length - 1)]; fit();
    if (!quiet) toast(`Picture ${PW}×${PH}` + (S.res >= 2160 ? ' (as large as the window allows)' : ''));
  }
  // CT65.A5: Auto (on at start): the picture's resolution follows the frame rate, between 540p and 1080p: down a step when it stays under 26 fps
  // for 2 s, up a step when it stays over 55 fps for 5 s; never while recording, nor while the page is hidden
  const autoRes = { since: 0, low: 0, high: 0 };
  function autoResStep(now, fps) {
    if (!S.resAuto || S.recording || document.hidden || !R || !S.playing) { autoRes.low = autoRes.high = 0; return; }
    if (now - autoRes.since < 3000) return;                    // (let it settle after a change)
    autoRes.low = fps < 26 ? autoRes.low + 1 : 0; autoRes.high = fps > 55 ? autoRes.high + 1 : 0;
    if (autoRes.low >= 4 && S.res > 540) { setRes(-1, true); autoRes.since = now; autoRes.low = 0; }
    else if (autoRes.high >= 10 && S.res < 1080) { setRes(1, true); autoRes.since = now; autoRes.high = 0; }
  }
  function act(name, phase = 'press', arg) {
    const f = ACT[name]; if (!f || phase === 'release') return;
    if (!R && name !== 'sound' && name !== 'display' && name !== 'hud' && name !== 'panels') return;
    f(arg); flash(name); notify();
  }
  const VALUES = {     // knob value 0..1 -> setting; encoder detent -> step
    speed: ['speed', (v) => v * 3, 0.05, 0, 3],
    sun: ['sun', (v) => v * 2, 0.05, 0, 3],
    beams: ['beams', (v) => v * 3, 0.05, 0, 4],
    house: ['house', (v) => v * v, 0.02, 0, 1.5],
    dispatch: ['dispatchEvery', (v) => 2 + v * 18, 0.5, 2, 30],
    lookYaw: ['lookYaw', (v) => (0.5 - v) * 360, 3, -180, 180],
    lookPitch: ['lookPitch', (v) => (v - 0.5) * 120, 2, -70, 70],
    fov: ['fov', (v) => 25 + v * 85, 1, 25, 110],
    fog: ['fog', (v) => v * 0.15, 0.004, 0, 0.3],
    locusts: ['locusts', (v) => v * LOCUST_MAX, 500, 0, LOCUST_MAX],     // (CT65.A4: the Locusts panel's knobs)
    cloud: ['cloud', (v) => v, 0.02, 0, 1],
    locustSize: ['locustSize', (v) => 0.5 + v * 5.5, 0.1, 0.5, 10],
    flight: ['flight', (v) => v * 3, 0.05, 0, 3],
    thick: ['thick', (v) => -0.4 + v * 1.2, 0.03, -0.4, 0.8],     // (CT65.B2)
    blur: ['blur', (v) => 1 + Math.round(v * 5), 1, 1, 6],     // (CT65.A5: the Locust look panel's knobs)
    gain: ['gain', (v) => v * 3, 0.05, 0, 3],
    wings: ['wings', (v) => v * 2, 0.05, 0, 2],
    dustAmt: ['dustAmt', (v) => v, 0.05, 0, 1],
  };
  function setValue(name, how) {
    const d = VALUES[name]; if (!d) return;
    const [key, fromKnob, stepv, lo, hi] = d;
    if (how.value !== undefined) S[key] = clamp(fromKnob(clamp(how.value, 0, 1)), lo, hi);
    else S[key] = clamp(S[key] + Math.sign(how.delta) * Math.max(1, Math.round(Math.abs(how.delta))) * stepv * (name === 'lookYaw' ? -1 : 1), lo, hi);
    notify();
  }
  const isOn = (name) => {
    let m;
    if ((m = /^(\w+)At(\d)$/.exec(name)) && LADDERS[m[1]]) {
      const v = LADDERS[m[1]][+m[2]];
      if (m[1] === 'look') return Math.abs(S.lookYaw - v) < 1 && Math.abs(S.lookPitch) < 1;
      if (m[1] === 'dispatch') return S.dispatchEvery <= v;
      return S[m[1]] >= v - 1e-6;
    }
    return ({ forward: S.playing, pause: !S.playing, record: S.recording, stopAll: S.hold, showStops: S.showStops, view: S.view === 'behind', turnLook: S.turnLook,
      dust: S.dust, surge: S.surge > 0.15, shadows: S.shadows, closeUp: S.close, resAuto: S.resAuto, eyes: S.eyes, sound: S.sound, display: S.bar, hud: S.hud, gauge: S.gauge, lookAhead: Math.abs(S.lookYaw) < 1 && Math.abs(S.lookPitch) < 1 })[name];
  };

  // ------------------------------------------------------------------ on-screen buttons and keys
  const btns = [...document.querySelectorAll('#bar button[data-action]')];
  let learnHook = null;
  for (const b of btns) {
    const name = b.dataset.action;
    b.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; act(name, 'press'); });
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); if (learnHook) learnHook(name, b); });
    b.addEventListener('click', (e) => e.preventDefault());
  }
  function flash(name) { const b = btns.find(x => x.dataset.action === name); if (b) { b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 120); } }
  const KEYS = { Backspace: 'reset', Enter: 'forward', p: 'pause', ' ': 'playPause', r: 'record', w: 'surge', j: 'thickDown', k: 'thickUp', x: 'stopAll', n: 'dispatchNow', s: 'showStops',
    '-': 'slower', '_': 'slower', '=': 'faster', '+': 'faster', '[': 'sooner', ']': 'later', v: 'view', Home: 'lookAhead', '0': 'lookAhead',
    ArrowLeft: 'lookLeft', ArrowRight: 'lookRight', ArrowUp: 'lookUp', ArrowDown: 'lookDown', t: 'turnLook',
    '1': 'sunDown', '2': 'sunUp', '3': 'beamsDown', '4': 'beamsUp', '5': 'houseDown', '6': 'houseUp', u: 'dust', g: 'glass', e: 'eyes', m: 'sound', i: 'hud', h: 'display', d: 'display', f: 'gauge' };
  const REPEATS = new Set(['surge', 'thickUp', 'thickDown', 'blurUp', 'blurDown', 'gainUp', 'gainDown', 'wingsUp', 'wingsDown', 'dustUp', 'dustDown', 'locustsUp', 'locustsDown', 'cloudUp', 'cloudDown', 'sizeUp', 'sizeDown', 'flightUp', 'flightDown', 'faster', 'slower', 'sooner', 'later', 'lookLeft', 'lookRight', 'lookUp', 'lookDown', 'sunUp', 'sunDown', 'beamsUp', 'beamsDown', 'houseUp', 'houseDown']);
  addEventListener('keydown', (e) => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { for (const p of document.querySelectorAll('.panel.on')) p.classList.remove('on'); return; }
    if (e.key === '?' || e.key === '/') { $('helpPanel').classList.toggle('on'); return; }
    const name = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!name || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (e.repeat && !REPEATS.has(name)) return;
    act(name, 'press');
  });
  $('b_help').onclick = () => $('helpPanel').classList.toggle('on');
  $('b_panels').addEventListener('click', (e) => { e.preventDefault(); act('panels'); });
  for (const x of document.querySelectorAll('[data-close]')) x.onclick = () => x.closest('.panel').classList.remove('on');
  $('fpsSel').value = String(FPS);
  $('fpsSel').onchange = () => { if (S.recording) { $('fpsSel').value = String(FPS); toast('Stop recording first'); return; } FPS = parseInt($('fpsSel').value, 10); try { localStorage.setItem(FPS_KEY, String(FPS)); } catch { /* */ } prepareRecorder(); };

  const fmtTime = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`; };
  function refreshUI() {
    for (const b of btns) { const on = isOn(b.dataset.action); if (on !== undefined) b.classList.toggle('on', !!on); }
    $('v_speed').textContent = S.speed.toFixed(2) + '×';
    $('v_sun').textContent = Math.round(S.sun * 100) + '%';
    $('v_beams').textContent = Math.round(S.beams * 100) + '%';
    $('v_house').textContent = Math.round(S.house * 100) + '%';
    $('v_locusts').textContent = S.locusts >= 1000 ? (S.locusts / 1000).toFixed(S.locusts < 10000 ? 1 : 0) + 'k' : String(Math.round(S.locusts));
    $('v_cloud').textContent = Math.round(S.cloud * 100) + '%';
    $('v_lsize').textContent = S.locustSize.toFixed(1) + '×';
    $('v_flight').textContent = Math.round(S.flight * 100) + '%';
    $('v_thick').textContent = (S.thick >= 0 ? '+' : '−') + Math.round(Math.abs(S.thick) * 100);
    $('v_blur').textContent = S.blur === 1 ? 'off' : S.blur + '×';
    $('v_gain').textContent = Math.round(S.gain * 100) + '%';
    $('v_wings').textContent = Math.round(S.wings * 100) + '%';
    $('v_dust').textContent = S.dust ? Math.round(S.dustAmt * 100) + '%' : 'off';
    $('v_res').textContent = S.res >= 2160 ? 'full' : S.res + 'p';
    $('t_view').textContent = S.view === 'seat' ? 'View: seat' : 'View: behind';
  }
  let toastT = 0;
  function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

  // ------------------------------------------------------------------ HUD text
  const perf = { n: 0, t0: 0, fps: 0, gap: 0, last: 0 };
  let midiLine = '';
  function status() {
    if (S.ended) return 'the ride is over (Restart to ride again)';
    if (S.hold) return 'held (Stop)';
    if (!S.started) return `setting off in ${Math.max(0, START_DELAY - S.time).toFixed(1)} s`;
    const st = stops[ours.stopIdx];
    if (st && S.showStops && st.s - ours.u < 0.05) return `stopped in ${st.name} (${(st.hold - ours.wait).toFixed(1)} s)`;
    return ours.v < 0.02 ? 'stopped' : 'moving';
  }
  /** CT65: the length of the ride: from the start of the track to the buffer */
  const rideLen = () => R.endS - R.startS;
  const FT = 3.28084;
  function rideGauge() {
    if (!R || !S.gauge) return;
    const RL = rideLen(), d = clamp(ours.u - R.startS, 0, RL), f = d / RL;
    $('g_pct').textContent = (f * 100).toFixed(0) + '%';
    $('g_ft').textContent = `${Math.round(d * FT)} ft of ${Math.round(RL * FT)} ft`;
    $('g_where').textContent = R.ZONE_NAME[path.pieceAt(ours.u).zone] || '';
    $('g_fill').style.width = (f * 100).toFixed(2) + '%';
    if (!seeking) $('g_seek').value = Math.round(f * 1000);
  }
  /** the slider puts your car that far along the ride, moving */
  let seeking = false;
  function seekTo(f) {
    if (!R) return;
    ours.u = R.startS + clamp(f, 0, 0.999) * rideLen(); initStop(ours);
    S.started = true; S.ended = false;
    settlePods();
    ours.v = path.pieceAt(ours.u).speed * S.speed;
    joint = Math.floor(ours.u / 1.5); lastU = ours.u;
    placeCars(); updateCamera(1, true); rideGauge();
  }
  {
    const el = $('g_seek');
    el.addEventListener('pointerdown', () => { seeking = true; });
    el.addEventListener('input', () => { seeking = true; seekTo(el.value / 1000); });
    el.addEventListener('change', () => { seeking = false; el.blur(); });
    el.addEventListener('pointerup', () => { seeking = false; el.blur(); });
    el.addEventListener('keydown', (e) => e.stopPropagation());
  }
  let uiT = 0;
  function hud(now) {
    if (S.surge > 0.01 && now - uiT > 250) { uiT = now; refreshUI(); }     // (CT65.B2: the Surge button lights while the surge lasts)
    if (perf.last) perf.gap = Math.max(perf.gap || 0, now - perf.last); perf.last = now;     // (CT65.A5: a long gap (hidden page) is not a slow frame)
    perf.n++; if (now - perf.t0 > 500) { perf.fps = perf.n * 1000 / (now - perf.t0); perf.n = 0; perf.t0 = now; $('v_fps').textContent = perf.fps.toFixed(0) + ' fps'; $('fpsOn').textContent = perf.fps.toFixed(1) + ' fps';     /* (CT88.A1 item 8) */ if (perf.gap < 250) autoResStep(now, perf.fps); perf.gap = 0; }     // (CT65.A5: the frame rate under Res)
    $('v_timer').textContent = fmtTime(S.time);
    rideGauge();
    if (S.recording && take) $('recTime').textContent = `${Math.floor(take.seconds / 60)}:${String(Math.floor(take.seconds) % 60).padStart(2, '0')}`;
    if (!S.hud || perf.n % 6 || !R) return;
    const piece = path.pieceAt(ours.u);
    const lines = [];
    lines.push(`<b>${LABEL}</b>  ${S.playing ? '▶' : '❚❚ paused'}  ${fmtTime(S.time)}`);
    lines.push(`in ${R.ZONE_NAME[piece.zone] || piece.zone} · ${ours.v.toFixed(2)} m/s · ${status()}`);
    lines.push(`ride ${((ours.u - R.startS) / rideLen() * 100).toFixed(0)}% of ${rideLen().toFixed(0)} m`);
    lines.push(`swarm ${S.thick >= 0 ? '+' : ''}${Math.round(S.thick * 100)}${S.surge > 0.02 ? ' · SURGE ' + Math.round(S.surge * 100) : ''} · ${S.locusts} near`);
    lines.push(`lights: ${[...lightNames].join(', ') || '—'} · sun ${Math.round(S.sun * 100)}% · shafts ${Math.round(S.beams * 100)}%${S.dust ? ' · dust' : ''}`);
    lines.push(S.recording && take ? `<b>● REC</b> ${take.seconds.toFixed(1)} s · ${take.frames} frames · ${take.w}×${take.h} @ ${take.fps} · ${take.codec} · ${take.mbps.toFixed(0)} Mbit/s${take.failed ? ' · ERROR ' + take.failed : ''}`
      : `movie: ${recSize().join('×')} @ ${FPS} fps · ${recReady}`);
    lines.push(`${perf.fps.toFixed(0)} fps · ${renderer.info.render.calls} draws · ${midiLine}`);
    $('hud').innerHTML = lines.join('\n');
  }

  // ------------------------------------------------------------------ the frame loop
  let lastTick = 0, frozen = false;
  function tick(now) {
    requestAnimationFrame(tick);
    if (frozen) { lastTick = 0; return; }
    const filming = S.recording && take;
    if (filming) {
      if (now - lastTick < 1000 / FPS - 2) return;
      if (take.busy()) return;
      lastTick = now;
      const dt = 1 / FPS; lastDt = dt;
      if (S.playing) step(dt);
      updateCamera(dt); draw();
      if (!take) return;
      const audio = synth.render(take.samplesForNextFrame());
      take.add(audio); speaker.feed(audio);
    } else {
      const rt = window.PR ? PR.rate : 1, dt = lastTick ? Math.min(0.1 * Math.max(1, rt), Math.max(0.001, (now - lastTick) / 1000) * rt) : 1 / 60;     // (CT88.A4 item 21: the menu's speed)
      lastTick = now; lastDt = dt;
      if (S.playing) step(dt);
      updateCamera(dt); draw();
    }
    hud(now);
  }

  window.CT61 = {
    LABEL, S, LADDERS, LOCUST_MAX, act, setValue, isOn, onChange: (f) => listeners.push(f), toast, synth, speaker, notify,
    setMidiLine(t) { midiLine = t; }, setLearnHook(f) { learnHook = f; }, buttons: btns,
    get ride() { return R; }, get cars() { return cars; }, get ours() { return ours; }, get slots() { return slots; }, get picture() { return [PW, PH]; }, get fps() { return FPS; },
    get take() { return take; }, get lastMovie() { return lastMovie; }, get recReady() { return recReady; },
    renderer, scene, camera, step, updateCamera, draw, freeze(v) { frozen = !!v; }, status: () => status(),
    stepTo(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) { step(dt); lastDt = dt; updateCamera(dt); updateLights(dt); } draw(); },
  };

  if (!S.gauge) document.body.classList.add('nogauge');
  fit();
  setTimeout(prepareRecorder, 1500);
  notify();
})();
