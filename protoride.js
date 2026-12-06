/* CT88.A6.Protoride — shared helper loaded first by every ride segment (each segment page runs inside the menu's frame).
 * © 2026 Michael Wahrman. All rights reserved.
 *  - PR.car / PR.midi: the menu's settings (mine car H/D, MIDI on/off), read from the menu page; defaults when opened alone: car hidden, MIDI off.
 *  - Item 10: while MIDI is off in the menu, navigator.requestMIDIAccess refuses at once, so no segment can ask the browser for MIDI.
 *  - PR.end(): the segment is over; back to the menu after a moment.
 *  - Items 17–18 (A2): the same way back to the menu in every sequence: the "◀ Menu (Q)" button, top left, or the Q key.
 *    Both are caught on the window before the sequence's own handlers see them, and the menu is reached by a direct call or, failing that, a message.
 *  - Item 21 (A4): the menu's bar under the picture (back to the index, a position slider, a speed choice) works the same in all five:
 *    PR.rate is the chosen speed (each sequence multiplies its frame time by it); a sequence calls PR.attach({ pos, seek }) so the slider
 *    can show and set where the ride is (0 = start, 1 = end).  Inside the menu the ◀ Menu button moves into that bar.
 *  - Item 24 (A5): every sequence starts with its control panel (right) showing; a note says H hides it (H again brings it back).
 *  - Item 25 (A6): the menu and the sequence talk by messages (postMessage) and the frame's address (?pr=1&car=&midi=), not by reaching into
 *    each other's page, so the slider, the speed and the settings also work where the browser keeps the two pages apart (e.g. opened as files).
 *  - Item 13: a click-for-sound notice, unless the segment shows its own (#soundGate).
 */
(function () {
  'use strict';
  const qs = new URLSearchParams(location.search);
  let host = null;
  try { if (window.parent !== window && window.parent.PROTORIDE) host = window.parent.PROTORIDE; } catch (e) { host = null; }
  const framed = window.parent !== window && qs.get('pr') === '1';     // A6: opened by the menu (it says so in the address)
  let rate = 1;
  const PR = window.PR = { car: host ? !!host.car : qs.get('car') === '1', midi: host ? !!host.midi : qs.get('midi') === '1', inMenu: !!host || framed, ended: false,
    get rate() { return rate; } };
  const post = (m) => { if (window.parent !== window) try { window.parent.postMessage(m, '*'); } catch (e) { /* ignore */ } };
  let endTimer = 0;
  /** A4 item 21: a sequence hands over how to read and set its position along the ride (0..1); A6: it is sent to the menu five times a second */
  PR.attach = (o) => {
    PR.pos = () => { try { return Math.max(0, Math.min(1, o.pos())); } catch (e) { return 0; } };
    PR.seek = (f) => { clearTimeout(endTimer); PR.ended = false; o.seek(Math.max(0, Math.min(0.995, f))); };
    if (PR.inMenu) setInterval(() => post({ pr: 'pos', v: PR.pos() }), 200);
  };
  // A6 item 25: the menu's slider and speed arrive as messages
  window.addEventListener('message', (e) => {
    const d = e.data; if (!d || typeof d !== 'object' || !d.pr) return;
    if (d.pr === 'rate') rate = d.v > 0 && d.v <= 4 ? +d.v : 1;
    else if (d.pr === 'seek' && PR.seek && isFinite(d.f)) PR.seek(+d.f);
  });
  if (!PR.midi && navigator.requestMIDIAccess) {
    const refuse = () => Promise.reject(new Error('MIDI is off: turn it on in the Protoride menu'));
    try { Object.defineProperty(navigator, 'requestMIDIAccess', { value: refuse, configurable: true }); } catch (e) { /* ignore */ }
  }
  // ?prmeasure=1 (for measuring a segment's running length only): time runs in fixed 0.1 s frames (every app caps a frame at 0.1 s) as fast as the machine allows
  if (new URLSearchParams(location.search).get('prmeasure') === '1') {
    let fakeT = 1000; const q = []; const ch = new MessageChannel();
    ch.port1.onmessage = () => { fakeT += 100; const cbs = q.splice(0); for (const cb of cbs) cb(fakeT); };
    performance.now = () => fakeT;
    window.requestAnimationFrame = (cb) => { q.push(cb); if (q.length === 1) ch.port2.postMessage(0); return q.length; };
    PR.measureT = () => (fakeT - 1000) / 1000; PR.inMenu = true;
  }
  PR.menu = () => {
    if (window.parent !== window) { post('protoride:menu'); return; }
    location.href = '../index.html';
  };
  // Q, in any sequence: back to the menu (Q is not used by any of the five)
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'q' || e.key === 'Q') && !e.ctrlKey && !e.altKey && !e.metaKey && !(e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) {
      e.preventDefault(); e.stopImmediatePropagation(); PR.menu();
    }
  }, true);
  PR.end = () => { if (PR.ended) return; PR.ended = true; if (PR.measureT) { PR.endAt = PR.measureT(); console.log('PR end at', PR.endAt); return; } endTimer = setTimeout(PR.menu, 1500); };
  function ui() {
    if (!PR.inMenu) {     // opened on its own: the button here (inside the menu it is in the menu's bar, A4 item 21)
    const b = document.createElement('button');
    b.id = 'prMenu'; b.textContent = '◀ Menu (Q)'; b.title = 'Back to the Protoride menu (or press Q)';
    b.style.cssText = 'position:fixed;left:10px;top:10px;z-index:2147483647;font:600 15px system-ui,sans-serif;color:#fff;background:rgba(60,45,20,0.9);border:1px solid #c9a96b;border-radius:5px;padding:8px 14px;cursor:pointer;touch-action:manipulation';
    // caught on the window at pointerdown, before the sequence's own handlers (protoride.js is loaded first)
    const go = (e) => { if (e.target === b || b.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); PR.menu(); } };
    window.addEventListener('pointerdown', go, true);
    b.addEventListener('click', (e) => { e.stopPropagation(); PR.menu(); });
    document.body.appendChild(b);
    }
    {     // A5 item 24: how to make the control panel go away (the same key, H, in all five); goes once H is pressed or the note is clicked
      const n = document.createElement('div');
      n.textContent = 'Control panel: press H to hide it, H again to bring it back';
      n.style.cssText = 'position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:99998;font:600 14px system-ui,sans-serif;color:#1a1408;margin-top:12px;background:rgba(201,169,107,0.92);padding:6px 12px;border-radius:5px;cursor:pointer;white-space:nowrap';
      document.body.appendChild(n);
      const off = () => { n.remove(); window.removeEventListener('keydown', onKey, true); };
      const onKey = (e) => { if (e.key === 'h' || e.key === 'H') off(); };
      window.addEventListener('keydown', onKey, true); n.addEventListener('click', off);
    }
    if (!document.getElementById('soundGate')) {
      const g = document.createElement('div');
      g.textContent = '🔊 This has sound: click anywhere in this window (or press a key) to turn it on';
      g.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99998;font:600 15px system-ui,sans-serif;color:#fff;background:rgba(120,20,20,0.85);padding:8px 14px;border-radius:5px;pointer-events:none';
      document.body.appendChild(g);
      const off = () => { g.remove(); for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.removeEventListener(ev, off, true); };
      for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, off, true);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
})();
