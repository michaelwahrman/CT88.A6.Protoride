/* CT85.A11.Edgerton — main: the two modes (A5 items 29–30: evaluation, the default, and ride), the frame loop, the right-hand controls, keys, pointer and the movie recorder (CT82.A7's, from CT71/CT61; A11: with the track sound).
 * Adapted from CT82.A7.Laboratory_main.js (no MIDI and no apparatus switches here: nothing asked for them).
 * (c) 2026 Michael Wahrman. All rights reserved.
 */
'use strict';
(function () {
const LABEL = 'CT85.A11.Edgerton', DEV_PORT = '8861';
const qs = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const canvas = $('gl'), stage = $('stage');
let G;
try { G = CT85GL.create(canvas); }
catch (e) { $('toast').textContent = 'WebGL could not start here: ' + (e && e.message || e); $('toast').classList.add('on'); throw e; }
// A5 (items 29–30): evaluation mode, the default, shows the candidate objects (CT85.A11.Edgerton_eval.js) on its own canvas; ride mode is A4.
let EV;
try { EV = CT85Eval.create($('ev')); }
catch (e) { $('toast').textContent = 'The evaluation view could not start: ' + (e && e.message || e); $('toast').classList.add('on'); throw e; }
const S = { recording: false, mode: qs.get('mode') === 'eval' ? 'eval' : 'ride', sound: qs.get('sound') !== '0' };   // A8 (item 42): ride is the default
const SR = 48000;
// A11 (item 55): the track sound shared with CT65, CT72, CT75, CT77 and CT82: CT65.B3's synthesizer (_sound.js, copied unchanged)
// and CT82.A10's way of driving it: the wheels' rumble follows the ride speed, a rail-joint knock every 1.5 m. Nothing else is played.
const synth = new CT61Sound.Synth(), speaker = new CT61Sound.Speaker(synth);
synth.muted = !S.sound; synth.master = 0.8;
synth.setScene = ((f) => function (v, lift, room, bees, loc, env) { f.call(this, v, lift, room, bees, loc, env); this.drone.target = 0; })(synth.setScene);   // track only: no drone (as CT82)
let gestured = false;
function soundGate() { $('soundGate').classList.toggle('on', S.sound && (!gestured || !speaker.running)); }
function kickSound() { if (S.sound) { try { speaker.start(); } catch (e) { /* waits for a gesture */ } } setTimeout(soundGate, 200); }
function gesture() { gestured = true; kickSound(); }
addEventListener('pointerdown', gesture, true); addEventListener('keydown', gesture, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!S.recording) speaker.suspend(); } else kickSound(); });
addEventListener('pagehide', () => speaker.stop());
let jointN = -1;
function soundFrame() {
  const v = S.mode === 'ride' && G.ride.on && !G.S.halt ? (G.ride.v || 0) : 0;
  synth.setScene(v, false, 0, 0, 0, null);
  const j = Math.floor(G.ride.s / 1.5); if (j !== jointN) { if (jointN >= 0 && v > 0.05) synth.joint(v); jointN = j; }   // a rail joint every 1.5 m (CT65)
}
const DEF = Object.assign({}, G.P);
const NAMES = { ride: 'Ride speed', exposure: 'Exposure', glare: 'Glare', smoke: 'Smoke amount', olight: 'Object light' };   // A9 (item 51): Object light knob; the Window light slider is gone (A8 removed the window light)   // A3 (item 16): smoke amount, 0 = off

let PW = 0, PH = 0;
function fit() {
  if (S.recording) return;
  const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight), pr = qs.get('pr') ? Math.max(0.25, Math.min(2, +qs.get('pr'))) : Math.min(window.devicePixelRatio || 1, 2);
  G.resize(w, h, pr); EV.resize(w, h, pr); PW = canvas.width; PH = canvas.height;
  prepareRecorder();
}
new ResizeObserver(() => fit()).observe(stage);

let toastT = 0;
function toast(msg, ms = 3500) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

// ------------------------------------------------------------------ recording (CT82.A7's, picture only)
let FPS = qs.get('fps') === '60' ? 60 : qs.get('fps') === '30' ? 30 : 24;
let take = null, recBusy = false, recReady = '', lastMovie = null;
function recSize() { const s = Math.min(1, 3840 / PW, 2160 / PH); return [Math.max(320, Math.floor(PW * s / 2) * 2), Math.max(180, Math.floor(PH * s / 2) * 2)]; }
let prepT = 0;
function prepareRecorder() {
  clearTimeout(prepT);
  prepT = setTimeout(async () => {
    if (!CT61Rec.supported()) { recReady = 'this browser cannot make movies (use Chrome or Edge)'; syncUI(); return; }
    recReady = 'preparing…'; syncUI();
    const [w, h] = recSize(), f = FPS;
    const pk = await CT61Rec.prepare(w, h, f, SR);
    if (w === recSize()[0] && h === recSize()[1] && f === FPS) recReady = pk ? `${pk.name}${CT61Rec.audioPick ? " + sound" : " (no sound)"}` : 'no video encoder works at this size';
    syncUI();
  }, 600);
}
async function startRecording() {
  if (recBusy || S.recording) return;
  if (!CT61Rec.supported()) { toast('This browser cannot make movies — use Chrome or Edge. Everything else works.'); return; }
  recBusy = true; toast('Starting the recorder…');
  const [w, h] = recSize();
  let pk = CT61Rec.cached(w, h, FPS);
  if (pk === undefined) pk = await CT61Rec.prepare(w, h, FPS, SR);
  recBusy = false;
  if (!pk) { toast('No video encoder works at ' + w + '×' + h + ' here. (' + CT61Rec.tried.slice(-3).join('; ') + ')', 8000); return; }
  if (w !== canvas.width || h !== canvas.height) G.sizeExact(w, h);
  try { take = CT61Rec.Take(canvas, w, h, FPS, SR, pk, CT61Rec.audioPick); }   // A11: with sound
  catch (e) { toast('The recorder could not start: ' + (e && e.message || e)); fit(); return; }
  S.recording = true; speaker.setMode('film'); document.body.classList.add('recording');
  toast(`● Recording ${w}×${h}, ${FPS} fps, ${pk.name}${CT61Rec.audioPick ? ', with sound' : ', no sound'}. Press Record again to stop; the MP4 downloads.`, 5000);
  syncUI();
}
async function stopRecording() {
  if (!S.recording || !take) return;
  const t = take; take = null; S.recording = false; speaker.setMode('live'); document.body.classList.remove('recording'); syncUI();
  if (t.frames === 0) { t.abort(); toast('Nothing was recorded.'); fit(); return; }
  toast(`Finishing the movie (${t.frames} frames)…`, 60000);
  let blob;
  try { blob = await t.finish(); } catch (e) { toast('The movie failed in the browser encoder: ' + (e && e.message || e), 12000); fit(); return; }
  const name = `${LABEL}_movie_${stamp()}.mp4`, url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  lastMovie = { name, bytes: blob.size, frames: t.frames, seconds: t.seconds, w: t.w, h: t.h, fps: t.fps, codec: t.codec };
  $('toast').innerHTML = `Movie downloaded: <b>${name}</b> — ${t.seconds.toFixed(1)} s, ${t.w}×${t.h}, ${t.fps} fps, ${(blob.size / 1048576).toFixed(1)} MB (in your Downloads folder)`;
  $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 12000);
  fit();
}
function stamp() { const d = new Date(), p2 = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`; }
/** a still, drawn and read in the same task. With tools/serve_dev.js it is saved into images/. */
async function savePicture(name) {
  let url;
  if (S.mode === 'eval') { EV.render(0); url = $('ev').toDataURL('image/jpeg', 0.92); }
  else { G.render(0); url = canvas.toDataURL('image/jpeg', 0.92); }
  name = name || `${LABEL}_${stamp()}.jpg`;
  if (location.protocol.startsWith('http') && location.port === DEV_PORT) {
    try { const r = await fetch('/save/' + name, { method: 'POST', body: url }); toast(await r.text()); return; } catch { /* fall through */ }
  }
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('Picture saved: ' + name);
}

// ------------------------------------------------------------------ actions
const ACT = {
  restart: () => { Object.assign(G.P, DEF, { olight: G.P.olight }); /* A9: keeps the Object light knob */ G.ride.s = 0; G.ride.on = true; G.S.halt = false; G.setView('ride'); toast('Reset: the ride starts again at the far end of the hallway.'); },
  record: () => (S.recording ? stopRecording() : startRecording()),
  info: () => document.body.classList.toggle('info'),
  halt: () => { G.S.halt = !G.S.halt; },
  ride: () => { G.ride.on = !G.ride.on; },
  smoke: () => { G.look.smoke = !G.look.smoke; },
  shadows: () => { G.look.shadows = !G.look.shadows; },
  sound: () => { S.sound = !S.sound; synth.muted = !S.sound; kickSound(); },   // A11 (item 55)
  picture: () => savePicture(),
  bar: () => document.body.classList.toggle('nobar'),
  roomObj: () => {                                                        // A6 ("Can I see this in context"): the composite in the room in place of A4's object
    if (!G.comp.group) { const t = performance.now(); G.useComposite(EV.compositeForRoom()); toast(`The composite is in the room (made in ${((performance.now() - t) / 1000).toFixed(1)} s).`); }
    G.comp.on = !G.comp.on;
  },
  modeEval: () => setMode('eval'), modeRide: () => setMode('ride'),
  evPrev: () => EV.select(EV.S.cur - 1), evNext: () => EV.select(EV.S.cur + 1),
  evAll: () => EV.setAll(!EV.S.all), evTurn: () => { EV.S.spin = !EV.S.spin; }, evReset: () => EV.resetView(),
};
function setMode(m) {
  if (S.recording) { toast('Stop the recording first.'); return; }
  S.mode = m; document.body.classList.toggle('eval', m === 'eval'); lastTick = 0;
}
$('evList').innerHTML = '';   // A7 (item 37): there is one object: no list
$('evList').querySelectorAll('[data-ev]').forEach(b => b.addEventListener('click', () => { EV.select(+b.dataset.ev); syncUI(); }));
let evShown = '';
function evOverlay() {                                                      // the name under each object, and the caption for the one shown alone
  const key = EV.S.all + ':' + EV.S.cur + ':' + $('ev').clientWidth + 'x' + $('ev').clientHeight + ':' + EV.S.yaw.toFixed(2) + EV.S.pitch.toFixed(2) + EV.S.dist.toFixed(2);
  if (key === evShown) return; evShown = key;
  if (EV.S.all) {
    $('evLabels').innerHTML = EV.labels().map(l => `<div style="left:${(l.x * 100).toFixed(2)}%;top:${(l.y * 100).toFixed(2)}%">${l.i + 1}. ${EV.DEFS[l.i].name}</div>`).join('');
    $('evCap').innerHTML = `All ${EV.DEFS.length} · click one to look at it alone`;
  } else {
    const d = EV.DEFS[EV.S.cur]; $('evLabels').innerHTML = '';
    $('evCap').innerHTML = `<b>The object</b> (the composite of objects 2–10)`;   // A7 (item 37)
  }
}
document.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => { ACT[b.dataset.a](); syncUI(); }));
$('barBtn').onclick = () => ACT.bar();

const SLIDERS = ['ride', 'exposure', 'olight', 'glare', 'smoke'];
$('sliders').innerHTML = SLIDERS.map(k => `<label class="sl">${NAMES[k]} <output id="o_${k}"></output><input type="range" id="s_${k}" min="0" max="1" step="0.001"></label>`).join('');
for (const k of SLIDERS) $('s_' + k).oninput = (e) => { G.P[k] = +e.target.value; syncUI(); };
$('tone').innerHTML = Object.keys(G.TONES).map(h => `<option value="${h}">${h[0].toUpperCase() + h.slice(1)}</option>`).join('');
$('view').innerHTML = G.VIEW_NAMES.map(v => `<option value="${v}">${v[0].toUpperCase() + v.slice(1)}</option>`).join('') + '<option value="">(free)</option>';
$('tone').onchange = (e) => { G.look.tone = e.target.value; };
$('view').onchange = (e) => { if (e.target.value) G.setView(e.target.value); };
$('fps').value = String(FPS); $('fps').onchange = (e) => { FPS = +e.target.value; prepareRecorder(); };
let lastSync = 0;
function syncUI() {
  lastSync = performance.now();
  $('b_eval').classList.toggle('on', S.mode === 'eval'); $('b_rideMode').classList.toggle('on', S.mode === 'ride');
  $('b_all').classList.toggle('on', EV.S.all); $('b_turn').classList.toggle('on', EV.S.spin); $('b_turn').textContent = EV.S.spin ? 'Turntable: on' : 'Turntable: off';
  $('evList').querySelectorAll('[data-ev]').forEach(b => b.classList.toggle('on', !EV.S.all && +b.dataset.ev === EV.S.cur));
  for (const k of SLIDERS) { const s = $('s_' + k); if (document.activeElement !== s) s.value = G.P[k]; $('o_' + k).textContent = k === 'olight' ? Math.pow(2, (G.P[k] - 0.5) * 4).toFixed(2) + ' ×' : Math.round(G.P[k] * 100) + ' %'; }
  $('b_ride').classList.toggle('on', G.ride.on); $('b_ride').textContent = G.ride.on ? 'Ride: going' : 'Ride: stopped';
  $('b_halt').classList.toggle('on', G.S.halt); $('b_halt').textContent = G.S.halt ? 'Paused' : 'Pause';
  $('b_smoke').classList.toggle('on', G.look.smoke); $('b_smoke').textContent = G.look.smoke ? 'Smoke: on' : 'Smoke: off';
  $('b_shadows').classList.toggle('on', G.look.shadows); $('b_shadows').textContent = G.look.shadows ? 'Shadows: on' : 'Shadows: off';
  $('b_sound').classList.toggle('on', S.sound); $('b_sound').textContent = S.sound ? 'Sound: on' : 'Sound: off'; $('vol').value = synth.master; $('volO').textContent = Math.round(synth.master * 100) + ' %'; soundGate();
  $('tone').value = G.look.tone; $('view').value = G.viewName;
  $('b_record').classList.toggle('on', S.recording); $('b_record').textContent = S.recording ? 'Stop rec' : 'Record';
  $('recSt').textContent = S.recording && take ? `● ${take.w}×${take.h} @ ${take.fps} · ${take.codec}` : `Movie: ${recSize().join('×')} @ ${FPS} fps · ${recReady}`;
}

// ------------------------------------------------------------------ pointer: look around
const pointers = new Map(); let drag = null, pinch = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; drag = null; return; }
  drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, pan: e.button === 2 || e.shiftKey }; G.setDrag(true);
});
canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); (S.mode === 'eval' ? EV : G).zoom(pinch.d / d); pinch.d = d; return; }
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
  if (drag.moved) { const mx = e.clientX - drag.lx, my = e.clientY - drag.ly; if (S.mode === 'eval') EV.orbit(mx, my); else if (drag.pan) G.pan(mx, my); else G.orbit(mx, my); canvas.style.cursor = 'grabbing'; }
  drag.lx = e.clientX; drag.ly = e.clientY;
});
function endPointer(e) {
  if (S.mode === 'eval' && drag && !drag.moved && e.type === 'pointerup' && EV.S.all) {        // a click in the overview picks that object
    const r = canvas.getBoundingClientRect(), i = EV.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (i >= 0) { EV.select(i); syncUI(); }
  }
  pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; if (drag && drag.moved) syncUI(); drag = null; G.setDrag(false); canvas.style.cursor = 'grab'; }
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); (S.mode === 'eval' ? EV : G).zoom(Math.exp(e.deltaY * 0.0012)); syncUI(); }, { passive: false });
canvas.addEventListener('dblclick', () => { if (S.mode === 'eval') EV.resetView(); else G.setView('ride'); syncUI(); });

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'm') { setMode(S.mode === 'eval' ? 'ride' : 'eval'); syncUI(); return; }
  if (S.mode === 'eval') {
    if (k === 'p') ACT.evTurn();
    else if (k === 'h') ACT.bar(); else if (k === 'i' || k === '?') ACT.info();
    else if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
    else return;
    syncUI(); return;
  }
  if (k === 'g') ACT.ride(); else if (k === 'p') ACT.halt(); else if (k === 's') ACT.smoke();
  else if (k === 'r') ACT.restart(); else if (k === 'v') ACT.record();
  else if (k === 'h') ACT.bar(); else if (k === 'i' || k === '?') ACT.info();
  else if (k >= '1' && k <= String(G.VIEW_NAMES.length)) G.setView(G.VIEW_NAMES[+k - 1]);
  else if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
  else return;
  syncUI();
});

// ------------------------------------------------------------------ the frame loop
const perf = { fps: 0, acc: 0, n: 0 };
let lastTick = 0, lastState = '', due = 0;
function frame(dt) {
  if (S.mode === 'eval') { EV.render(dt); evOverlay(); }
  else G.render(dt);
  soundFrame();
  const st = S.mode + G.viewName + G.ride.on + G.S.halt;
  if (st !== lastState || performance.now() - lastSync > 400) { lastState = st; syncUI(); }
}
function tick(now) {
  requestAnimationFrame(tick);
  if (S.recording && take) {
    if (now - lastTick < 1000 / FPS - 2) return;
    if (take.busy()) return;
    lastTick = now; frame(1 / FPS); { const audio = CT61Rec.audioPick ? synth.render(take.samplesForNextFrame()) : null; take.add(audio); if (audio) speaker.feed(audio); }
    $('recTime').textContent = `${Math.floor(take.seconds / 60)}:${String(Math.floor(take.seconds) % 60).padStart(2, '0')}`;
  } else {
    if (now < due - 2) return;
    due = now - due > 1000 / FPS ? now + 1000 / FPS : due + 1000 / FPS;
    const rt = window.PR ? PR.rate : 1, dt = lastTick ? Math.min(0.1 * Math.max(1, rt), Math.max(0.001, (now - lastTick) / 1000) * rt) : 1 / FPS;     // (CT88.A4 item 21: the menu's speed)
    lastTick = now; frame(dt);
  }
  perf.acc += 1; if (now - perf.n > 500) { perf.fps = perf.acc * 1000 / (now - perf.n || 1); perf.acc = 0; perf.n = now;
    $('fpsSt').textContent = `Achieved: ${perf.fps.toFixed(1)} fps (target ${FPS})`;
    $('fpsOn').textContent = `${perf.fps.toFixed(1)} fps`;
    if (document.body.classList.contains('info') && S.mode === 'eval') $('hud').textContent = `${LABEL} · evaluation\n${perf.fps.toFixed(0)} fps · ${canvas.width}×${canvas.height} px · object ${EV.S.all ? 'all' : EV.S.cur + 1} · ${EV.renderer.info.render.triangles} triangles · built in ${EV.buildMs.toFixed(0)} ms${EV.fine.ms ? ` · composite ${EV.fine.points} points, built in ${EV.fine.ms.toFixed(0)} ms` : ''}`;
    else if (document.body.classList.contains('info')) $('hud').textContent = `${LABEL}\n${perf.fps.toFixed(0)} fps · ${canvas.width}×${canvas.height} px · ride ${G.ride.s.toFixed(0)}/${G.trackLen.toFixed(0)} m · beat ${G.S.beat.toFixed(2)} · ${G.renderer.info.render.calls} draws`; }
}

// ------------------------------------------------------------------ start
if (innerWidth < 760 || qs.get('bar') === '0') document.body.classList.add('nobar');
if (qs.get('info') === '1') document.body.classList.add('info');
if (qs.get('s')) G.ride.s = +qs.get('s');                         // start the ride this many metres along the track (for testing and stills)
if (qs.get('view')) G.setView(qs.get('view'), true);
{ // A10 (item 54): the ride waits until the object is built and its shaders compiled, then starts from the beginning
  G.ride.on = false; const t = performance.now(); G.useComposite(EV.compositeForRoom());
  G.comp.group.visible = true; G.renderer.compile(G.scene, G.camera); G.comp.group.visible = false;
  G.ride.s = qs.get('s') ? +qs.get('s') : 0; G.S.t = 0; G.ride.on = true; console.log(`object built and compiled in ${(performance.now() - t).toFixed(0)} ms; ride started`); }   // A7 (item 37): the composite is the one object, in both modes
setMode(S.mode);
$('vol').oninput = (e) => { synth.master = +e.target.value; syncUI(); };   // A11
$('soundGate').onclick = () => kickSound();
fit(); syncUI(); kickSound();
if (window.PR && G) PR.attach({ pos: () => G.ride.s / G.trackLen, seek: (f) => { G.ride.s = f * G.trackLen; G.ride.on = true; } });     // (CT88.A4 item 21: the menu's slider)
requestAnimationFrame(tick);
window.CT85 = { G, EV, setMode, S, synth, speaker, act: ACT, syncUI, savePicture, frame, get take() { return take; }, get lastMovie() { return lastMovie; } };
})();
