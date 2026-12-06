# CT65.B4 · Locusts

CT65.B3 with one change, as asked: **the locusts are 55% smaller** (1.0 times life size, was 2.2). This applies to the flying locusts, the far cloud and the locusts on the ground. Their number, motion, places and everything else are as in B3. The Locusts panel's size buttons still work (0.5–10×); `?locustsize=` now defaults to 1.

## The request (CT65.B4)

41. Please review CT65.B3.Locusts.
42. Keep everything the same other than the size of the locusts, which should be 50–60% smaller. Number, motion, location, etc., should be the same.

## Review of B3

- B3 asked the browser for MIDI as soon as the page loaded. **Fixed in B4:** MIDI is asked for only when the Connect MIDI button is pressed (Harness 10.1).
- B3 has no `ISSUES.md` or `LICENSES.md` (Harness 9 and the 2026-11-23 rule).
- The images in `images/` were taken from B3 and show the B3 locust size.

---

## CT65.B3 · Locusts (as it was)

The room of locusts from **CT61.B6 Dark Ride**, at night, ridden along the track with no mine car (three.js / WebGL, MIDI, buttons, keys, movie recorder). It is CT65.B2 changed as asked below.

- The ride begins at once: there is no start picture any more. The sound plays from your first click or key, because a browser lets a page play sound only after one.
- You start in the doorway of the locust room, in the dark, and the picture fades up as you glide in.
- The **room of locusts**:
  - a vast dark cavern grown over with plants, all dead in a drought: dry grass, shrivelled shrubs and dead ferns;
  - warm lanterns on timber posts along the track;
  - one cold shaft of moonlight down from a hole in the roof;
  - thousands of locusts resting on the ground among the dead plants;
  - the locusts, as they were in the Dark Ride but flying at half speed, streaming past you.
- The track runs west, round a hairpin, and back east out of a second portal, into a dark hallway, where the picture fades to black and you stop.
- **MIDI plays the swarm**, as in B2: every key or pad you strike, on any device, sends a **surge** of locusts past you. **W** does the same without MIDI.

**Restart** (Backspace) takes you back to the start. Drag the picture to look round at any time (wheel = zoom, double-click = look ahead). The controls are on the right; **H** hides and shows them. **R** records a movie. `?` shows the help.

Open `index.html` in Chrome or Edge (or serve the folder: `python -m http.server`).

![into the cave](images/CT65.B4.Locusts_cave.jpg)
![a lantern](images/CT65.B4.Locusts_lantern.jpg)
![looking aside: the locusts fly past](images/CT65.B4.Locusts_past.jpg)
![locusts on the ground](images/CT65.B4.Locusts_ground.jpg)
![a surge](images/CT65.B4.Locusts_surge.jpg)

## The request (CT65.B3)

1. Remove the mine cart.
2. Add the lights as if we were in a cave.
3. Add the vegetation; it is night; the locusts fly past us.
4. Return the locusts as if it were in the darkride, that was the best we had.
5. Start with dust off and shadows on.
6. The vegetation should be desiccated, as in a drought.
7. The locusts should be slower.
8. There should be locusts on the ground.
9. Remove the opening graphic.

## What changed from CT65.B2

1. **No mine car.**
   - You still move along the track at B2's speed, from the same seat height, but nothing of the car shows.
   - The car is only used to carry the camera.
   - The **Behind** view (V) now shows the track with nothing on it.
2. **The lights of a cave.**
   - Lanterns hang from timber posts beside the track, about every 7 m, on alternate sides, from the gate to the far door. There are 7 of them.
   - Each is a smooth glass globe (48 × 32 segments, so it is not faceted) under an iron cap.
   - Each lantern has a warm glow, and the three nearest you also cast real light, with shadows, and flicker a little.
   - To make room for them there are now four shadowed light slots, up from three: the moonlight plus the three nearest lanterns.
3. **Night and vegetation.**
   - The shaft from the hole in the roof is **moonlight** now: cold blue, and dimmer than B2's daylight (2,000, was 3,200). The locusts in it are lit blue-white.
   - **Plants** cover the uneven floor of the cavern, kept clear of the track, all **dead in a drought** (item 6):
     - 14,000 tufts of dry grass, straw, tan and grey-brown, some stalks broken off, some tips folded over, a few dead seed heads;
     - 2,600 shrivelled shrubs: bare brittle twigs with a few curled dead leaves;
     - 1,300 dead ferns: brown fronds hanging over, many leaflets gone.
   - They are lit by the lanterns and the moon, and are dark elsewhere.
   - `?veg=` sets how many: 0 = none, 1 = as above, 2 = twice as many.
4. **The locusts as in the Dark Ride.** The settings go back to CT61.B6's:

   | | B2 | B3 (= CT61.B6) |
   |---|---|---|
   | locusts near you | 16,000 | 24,000 |
   | motion blur | off (1) | 3 |
   | far cloud | half | all of it |
   | dust in the air | 30% | 100% (but off at start, below) |

   The Locusts and Locust look panels still change all of these.
5. **Dust off and shadows on at start.**
   - **Dust** (U) is off when the ride starts. Turned on, it is at 100%, as in the Dark Ride. `?dusty=1` starts with it on.
   - **Shadows** (the locusts' shadows in the moonlight, on the Locusts panel) are on at start (B2 had them on too). `?shadows=0` starts with them off.
7. **Slower locusts.** They fly at half the Dark Ride's speed.
   - **Flight** on the Locusts panel starts at 0.5, was 1. `?flight=` sets it at start.
   - A surge still speeds them up for a few seconds, from this slower pace.
8. **Locusts on the ground.** 9,000 locusts rest on the floor of the cavern, still, among the dead plants. `?ground=` sets how many (0 = none).
   - Each is the flyers' body, the same size and colours, with all six legs and its wings folded along its back.
   - Seven in ten are within 7 m of the track, where you see them. None are on the rails or sleepers.
   - About one in eight lies dead on its side.
9. **No opening picture.**
   - The ride starts as soon as it is built, fading up from black as before.
   - The sound starts at your first click or key: the browser does not allow it sooner.
   - `?splash=1` brings the picture back.

Everything else is B2's: the surge, Swarm − / +, the MIDI map, the panels, the recorder, the fade in and out, and Restart. Learned MIDI controls are kept separately from B2's.

## Frame rate

The Dark Ride's locusts cost more than B2's lighter settings. These numbers were measured on this machine (AMD Radeon integrated graphics) at 1600 × 900, in the middle of the room, with the browser pane hidden. They are rough; use them only to compare.

| | ms per frame |
|---|---|
| B3 as it starts (dust off, shadows on) | about 140 |
| the same with the locusts' shadows off | about 20 less |
| the same with dust on as well | a few more |
| B3 with B2's locust settings | about 85 |
| B3 without the plants | about 17 less |
| B3 without the locusts on the ground | about 11 less |
| B3 at the height of a full surge | about 150, for a few seconds |

So B3 runs at about 7 frames a second here (the Dark Ride's locusts are most of the cost; their shadows about 20 ms); B2 ran at about 17 on the same machine. Your own GPU will very likely be faster. If it is too slow:
- turn **Res** down;
- lower **motion blur** or **how many** on the Locust panels;
- or start with `?veg=0.5`.

## Not done / to check

- **The speed on your machine** (above) is the main thing to check.
- **Real MIDI hardware** was not tried here. MIDI is B2's, unchanged.
- **The movie recorder** was not tested to the end: the test browser pane was hidden, so it hardly drew frames. Please make a short movie on your machine.
- **The sound** is B2's, unchanged, and was not listened to.
- **Reading of the request:**
  - "Remove the mine cart": the car is hidden, but you still ride the track.
  - "Lights as if we were in a cave": lanterns on posts along the track.

  If you meant standing still in the cave, or a different kind of light, say so.

## Files

| File | What it is |
|---|---|
| `index.html` | the page: the panel, the help, the start picture (off unless `?splash=1`) |
| `CT65.B4.Locusts_main.js` | the state, the (hidden) car, the camera, the actions, buttons, keys, MIDI values, the recorder, the frame loop |
| `CT65.B4.Locusts_plains.js` | the locusts (B2's), the locusts on the ground, the moonlight colour, the plants |
| `rooms/locusts.js` | the room: the cavern, the moonlight shaft, the lanterns |
| `CT65.B4.Locusts_ride.js`, `_core.js`, `_cars.js` | the ride: the track, the tunnels, the mine car (as B2) |
| `CT65.B4.Locusts_assets*.js` | the ride's textures and models (as B2) |
| `CT65.B4.Locusts_sound.js` | the synth (as B2) |
| `CT65.B4.Locusts_midi.js`, `CT65.B4.Locusts_midimap.js` | MIDI: the CT45 layer's glue and the default map (as B2) |
| `CT65.B4.Locusts_rec.js` | the movie recorder (as B2) |
| `CT65.B4.Locusts_lib/` | three.js r186, mp4-muxer, the CT45 MIDI layer (all local) |
| `images/` | the start picture and pictures from the simulation |

Earlier versions: `CT65.B2.Locusts` (inside, on the track, MIDI surges), `CT65.B1.Locusts` (out of doors), `CT65.A5.Locusts`. The ride, the swarm and the sound go back to CT61.B6.Darkride.

© 2026 Michael Wahrman. All rights reserved.
