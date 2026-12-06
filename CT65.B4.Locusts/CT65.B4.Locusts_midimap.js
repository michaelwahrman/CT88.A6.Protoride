/* CT65.B3.Locusts -- default MIDI map (from CT61.B6.Darkride / CT65.A5 / CT65.B1).
 *
 * Which control on which device does what.  Keys are CT45 profile ids and CT45 control ids (see CT45.A1.USB.md).
 * Values are CT65.B2 actions:
 *   buttons / pads / keys :  reset forward pause playPause record surge stopAll dispatchNow showStops faster slower thickUp thickDown view
 *                            lookAhead lookLeft lookRight lookUp lookDown turnLook sunUp sunDown beamsUp beamsDown houseUp houseDown
 *                            shadows closeUp dust sound display hud
 *                            ladders: speedAtN thickAtN sunAtN beamsAtN houseAtN lookAtN dispatchAtN   (N = 0..7, the steps in main.js LADDERS)
 *   encoders / knobs / faders (value controls) :  speed thick flight locusts sun beams house lookYaw lookPitch fov fog
 *
 * B2 (as B1): MIDI PLAYS THE SWARM.  Every key or pad struck (on any device, mapped or not: a note nothing else claims) sends a surge of
 * locusts past you, as strong as you strike it.  The knobs set the ride's speed, how thick the swarm is, how fast it flies, the light, where you look.
 *
 * You can also re-assign any control from the page: RIGHT-CLICK an on-screen button, then press the MIDI control you
 * want for it.  Those choices are kept in the browser (and override this file); "Forget learned MIDI" removes them.
 */
window.CT61_MIDIMAP = (() => {
  const xt = {
    "_layout": "Knob 1 = speed, 2 = how thick the swarm is, 3 = how fast they fly, 4 = sun, 5 = shafts, 6 = look left / right, 7 = look up / down, 8 = zoom (pushes: Stop, Surge, -, Dust, -, Ahead, Ahead, -); fader = how thick the swarm is; top row = Restart, Forward, Pause, Record, Surge, Stop, Shadows, Ahead; bottom row = Surge, Surge, Surge, Surge, Close-ups, Dust, Sound, Info",
    btna1: "reset", btna2: "forward", btna3: "pause", btna4: "record", btna5: "surge", btna6: "stopAll", btna7: "shadows", btna8: "lookAhead",
    btnb1: "surge", btnb2: "surge", btnb3: "surge", btnb4: "surge", btnb5: "closeUp", btnb6: "dust", btnb7: "sound", btnb8: "hud",
    enc1: "speed", "enc1.push": "stopAll", enc2: "thick", "enc2.push": "surge", enc3: "flight", enc4: "sun", "enc4.push": "dust", enc5: "beams",
    enc6: "lookYaw", "enc6.push": "lookAhead", enc7: "lookPitch", "enc7.push": "lookAhead", enc8: "fov",
    fader: "thick", layerA: "view", layerB: "hud",
  };
  const lp = () => {
    const m = { "_layout": "Rows 1-2 = the 16 buttons (as the X-TOUCH rows); rows 3-8 = ladders, column = step: row 3 speed (0.25x .. 3x), row 4 how thick the swarm is, row 5 sun (0 .. 200%), row 6 shafts (0 .. 300%), row 7 look (left 90 .. right 90, back), row 8 how fast they fly. Top buttons look round; side = Sun -, Sun +, Shafts -, Shafts +, Slower, Faster, Surge, Surge" };
    const rows = [["reset", "forward", "pause", "record", "surge", "stopAll", "shadows", "lookAhead"], ["surge", "surge", "surge", "surge", "closeUp", "dust", "sound", "hud"]];
    rows.forEach((r, i) => r.forEach((a, j) => { m[`pad.${i}.${j}`] = a; }));
    ["speed", "thick", "sun", "beams", "look", "flight"].forEach((k, i) => { for (let j = 0; j < 8; j++) m[`pad.${i + 2}.${j}`] = `${k}At${j}`; });
    Object.assign(m, { top1: "lookLeft", top2: "lookRight", top3: "lookUp", top4: "lookDown", top5: "lookAhead", top6: "view", top7: "turnLook", top8: "hud",
      side1: "sunDown", side2: "sunUp", side3: "beamsDown", side4: "beamsUp", side5: "slower", side6: "faster", side7: "surge", side8: "surge" });
    return m;
  };
  const nk = { "_layout": "Every key sends a surge of locusts past you, as strong as you strike it. Pitch bend = look left / right; mod wheel = how thick the swarm is.", pitch: "lookYaw", mod: "thick" };
  for (let k = 0; k <= 24; k++) nk['key' + k] = "surge";
  return { "behringer-xtouch-mini": xt, "novation-launchpad-mini-mk3": lp(), "novation-launchpad-mini": lp(), "korg-nanokey2": nk };
})();
