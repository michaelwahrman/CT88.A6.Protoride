# CT85.A11.Edgerton — open issues and questions

© 2026 Michael Wahrman. All rights reserved. Updated 2026-12-05.

While any of these are open, `index.html` shows a notice linking here.

## Questions waiting for Michael

New in A11:

| # | Question | What was done meanwhile |
|---|---|---|
| Q43 | **Faster smoke (item 57):** yes, it can be made faster, at some cost to its look: fewer steps along each ray, or the smoke drawn at a quarter of the screen size instead of half (blurrier beams). Want that? | Smoke stays off by default; unchanged. |
| Q44 | **The frame-rate readout (item 58)** has been in the lower left since A1 (CT82's code, just above the copyright). Did you not see it, or is it too small? I can make it bigger. | Unchanged. |
| Q45 | **The flicker (item 56):** one film frame gone every 4–8 s, sometimes two (98.9 % present). More flicker, or a different kind (brightness flicker instead of dropouts)? | As described. |
| Q46 | **"A little less opaque":** the outer skin is now 85 % opaque. More see-through? | 85 %. |

New in A7:

| # | Question | What was done meanwhile |
|---|---|---|
| Q40 | **Answered in A9 (item 48): it rotates slowly.** Was: **"Rotate at high speed or even randomly":** it still spins 10 times a second about one slanted axis, jumping about 150° a frame. Should it tumble randomly instead, for example to a new random orientation every film frame or a randomly changing axis? | High-speed spin, as A6. |
| Q41 | **Noise on the skin's brightness:** the veil and dark patches (noise on the opacity) are off, but the skin's glow still churns with plasma noise. Keep it, or make the skin plain? | Kept. |
| Q42 | **Answered:** item 38 meant Claude's own slow working process in the session, not the program. | Noted; future versions to be done with fewer, faster steps. |

New in A6 (the composite, object 11):

| # | Question | What was done meanwhile |
|---|---|---|
| Q33 | **"Composite":** I made it as nine patches on one sphere, one per object, blending at their borders, so each can still be told apart. Did you mean that, or the objects' features laid over each other everywhere, or something else? | Nine patches (CT85.A6.Edgerton.md). |
| Q34 | **Answered in A7 (item 37):** one object; it is the only one in both modes. Was: **Where it goes:** you did not say. Should it replace the ten in evaluation mode, or go into the ride (see Q30)? | Added as object 11 in evaluation mode; the ten are kept, the Dome included. The ride is unchanged. |
| Q35 | **How much higher a resolution:** about 404,000 points, 6.3 times the others' 64,000. It takes about 2.9 s to build and 4.3 ms a frame here. More, or less? | About 6 times. |
| Q37 | **Answered in A7 (item 35):** no noise on the opacity: veil and dark patches off; inner light very bright (6 times the skin). Was: **Plasma:** I read "some of it hides the light coming out of it" as dark, denser patches drifting over the glowing skin, a bright inner light, and a dark drifting veil between them that hides part of the light seen through the holes and leaving into the room. Is that it? How dark, how much veil, and should it move faster or slower? | Up to 85 % darker; a veil up to 90 % opaque; inner light twice as bright; slow drift. |
| Q38 | **Partly answered in A7 (item 35): no change of scale.** Was: **In the room, should the composite also jump in size, vanish 1 frame in 5, or have colour patches on its surface, as A4's object does?** Michael's later "so bright with so much glare and rotation that the eye can not really settle on what the geometry is" is done: it spins 10 times a second, glows 5 times as bright, and its glare is 3 times A4's. Are those amounts right? It has no motion blur, so it jumps about 150° a frame. | Spin, brightness and glare as described; no size jumps, no vanishing, monochrome. |
| Q39 | **Its size in the room:** 1.5 m in radius (A4's object jumps between about 0.25 and 2.3 m). | 1.5 m. |
| Q36 | **Lost spikes:** the spikes of objects 3, 5, 8 and 10, and three of object 4's four jets, fall outside their own patches and are not in the composite. Should they be put back somewhere? | Left out; 37 spikes and one jet remain. |

From A5:

| # | Question | What was done meanwhile |
|---|---|---|
| Q28 | **The ten objects** are first drafts for your review. Which ones (or which parts of them) should go forward? | **Answered 2026-12-04.** Michael, verbatim (typos his): "All but objrvt 1 ix usable". Read as: every object except object 1 (Dome, the domed cap on its ring of debris) is usable. Nothing changed in A5; all ten are still in evaluation mode. A6's composite (object 11) is made from objects 2–10. |
| Q29 | **"Evolving":** item 30 calls the object "evolving". In evaluation mode each object holds its shape and only turns. Should they change over time here too (holes opening, spikes growing, one shape turning into another)? | Still shapes on a slow turntable. |
| Q30 | **Answered in A7 (item 37, "There is one object"):** the composite is the room's object. Was: **The ride's object:** should the one you choose replace A4's object in the room? | Still open. A6: the composite can be put in the room with the Object switch (O) in ride mode, for a look; A4's object is still the default. |
| Q31 | **The look:** grey-white and self-lit, like the photographs, on black with a soft halo. Should they be lit like the room, have the ride's film look, or be bluish like the painting? | Grey-white, self-lit. |
| Q32 | **How many:** "10 or so". Ten made. More, fewer? | Ten. |

Carried over from A1–A4 (about the ride):

| # | Question | What was done meanwhile |
|---|---|---|
| Q1 | **Project label:** is this **F** (fantasy / art)? | Assumed F. |
| Q2 | **Items 7 and 8 are missing:** the A1 list goes 1–6, then 9. Were there items 7 and 8? | Nothing was added for them. |
| Q3 | (the walls falling away into the pit) | Replaced in A3 by the new route. If the pit should come back somewhere, say where. |
| Q4 | **Heartbeat speed and shape:** one "lub-dub" every 2.6 s. Right? | 2.6 s. |
| Q6 | **MIDI / controls from CT82:** wanted here too? | Not included. |
| Q7 | **Glare:** the light is a third of A3's, but the wash-out from looking at the object is not reduced. Should it drop with the light? | Unchanged (Glare slider, default 50 %). |
| Q9 | **Spin speed:** 10 turns a second, motion-blurred. Right? | Unchanged. |
| Q10 | **Item 13 against A1 item 5:** is the skin meant to be see-through? | See-through in shades. |
| Q11 | **Colour:** in the object's core, skin and beams only. Anywhere else? | The rest is monochrome. |
| Q12 | **Closed in A7 (item 36): all signs removed.** Was: **Radiation signs:** no words, square. Words or the triangular style? | No words, square. |
| Q14 | **Sizes:** held 0.05–0.7 s each, from 0.08 to 0.75. Right? | Unchanged. |
| Q16 | **"Downhill about ½ as much"** (A3): half of A2's in-tunnel drop (6.25 m). Right? | Unchanged. |
| Q17 | **After the lift:** the track reaches 64 m up and the ride fades out. What happens at the top? | It fades out over 3 m. |
| Q18 | **The dark space:** very dim; nothing in it. Right? | Unchanged. |
| Q19 | **The lift's jerks:** 0.9 m/s with a slip and a snatch every 0.7 s. Right feel? | Unchanged. |
| Q20 | **"Usually 4D turbulence":** I made it always. | Always. |
| Q21 | **Item 26 is missing** from the A4 list (25, then 27). | Nothing was added for it. |
| Q22 | **"Return to the main illuminant in the room"** (A4): read as "back to the object: mostly white with a few intense colours". | As read. |
| Q23 | **"Reduce … by ⅔"** (A4): taken as "to a third". | A third. |
| Q24 | **"Disappear for 1 frame out of 5, perhaps"** (A4): regular or random? Light too? | Regular; the light goes too. |
| Q25 | **The room plays at about 14 fps** (70 ms a frame at 1280×720) because of A3's smoke. Make it faster at some cost to the smoke's look? | Left as A3. |
| Q26 | **The colour patches** (A4) are small specks from the ride. More, bigger? | As A4. |
| Q27 | **Closed in A8: the lift is gone (item 45).** Was: **The lift** (A4): 70° and 64 m high, 89 s. Steep and long enough? | As A4. |

## Known issues

| # | Issue |
|---|---|
| I1 | Closed: launch entry `ct85a11` (port 8861) added; A11 checked in the browser pane (CT85.A11.Edgerton.md). |
| I22 | A11: the object's shadows and beams still come from its holes as if the skin were fully opaque; only the skin as seen is 85 % opaque. |
| I21 | A8: the Lift camera still points at where the lift was; A9 replaced the Window light slider with Object light. |
| I2 | **Ride mode is too slow in the room:** 70 ms a frame at 1280×720 on this machine (24 fps needs 41.7 ms). As A3 and A4. |
| I3 | CT82.A7 (and earlier CT82 versions) have the window-shaft `pow()` that can give NaN; fixed in CT85, **not** fixed in CT82. |
| I4 | The light-in-the-smoke pass is drawn at half size with a random offset per pixel, so the beams have a fine grain. |
| I5 | **Not watched in real time:** evaluation mode's turntable and the ride. The pane stopped drawing frames in the background; I drove frames by hand and checked stills. Also not tested: phones and touch, Firefox, Safari, other graphics cards, a movie recording. |
| I6 | The ride object's shadow comes from its holes only, and is not motion-blurred. |
| I7 | The ride's beams are looked up in 256 × 128 direction maps, so they are softer at the edges than the holes they come from. |
| I8 | **Closed in A7: the trefoil is no longer shown.** Was: **The radiation trefoil's legal status was not checked** against a source (LICENSES.md). |
| I9 | **A thin dark vertical line** crosses some room pictures in front of the object. I take it to be a lamp cable; not checked. |
| I10 | The smoke noise is sampled every 4th step along each ray and blended between, for speed. |
| I11 | On the 70° lift the ride view shows almost nothing: the camera looks up the dark shaft. |
| I12 | **Movie recording is ride mode only.** In evaluation mode there is no Record button (Save picture works). |
| I13 | **The source pictures were not looked up.** The objects are named after the file names in `images\edgerton`. I did not check who made the pictures or their rights. Nothing from them is copied into this project; they were only looked at (LICENSES.md). `uniqueform.jpg` is a painting, not a photograph. |
| I14 | **Holes are cut from a value blended across triangles** of a 64,000-point sphere. Very close up, their edges are made of short straight pieces. The composite (A6) uses 404,000 points, so its edges are about 2.5 times finer. |
| I15 | The "About · Issues · Licences" links at the foot of the controls sit on separate lines (as in A4). |
| I16 | **The composite is built once at page load**, which holds the page up while it is built (A7; not timed separately). |
| I17 | **Object 4 shows only one of its two lenses** in the composite; the other falls outside its patch. |
| I18 | **The room is slower with the composite:** about 74 ms a frame against 64 ms with A4's object (see I2). |
| I19 | **The composite's spikes glow almost evenly:** the plasma's noise is taken in each spike's own small coordinates, so it hardly varies along a spike. |
| I20 | (A6 only; A7's `images/` does not have them.) **Test pictures left in A6's `images/`:** `test_nosmoke.jpg`, `test_nosmoke_peak.jpg` and `test_nosmoke_peak_A4.jpg` (the shadow check, smoke off). Not deleted: Michael's rule is to ask first. |
