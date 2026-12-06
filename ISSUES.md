# CT88.A6.Protoride — open issues and questions

Label: **F** (fantasy; assumed from the five source projects, all F). © 2026 Michael Wahrman. All rights reserved.

## Questions for Michael
- **Q1 (item 3, sound):** the Darkride segment now plays only the track sound (roll + rail joints, CT65.B4's synthesizer). B6's drone, rain, drips, car creaks, the chain and the bee buzz are switched off. Is that what you meant, or should the bees' buzz stay?
- **Q2 (item 3, closed by measurement):** the segment ends 4 m before the room of locusts (after the hall of windows, crates, jails, bees and the room of eyes); that is 55.4 % of B6's ride, so "first 55 %" and "just before the locusts" agree.
- **Q3 (item 3, speed):** every stretch now runs at least 0.9 m/s (B6: crates 0.55, jails 0.4, bees 0.5, eyes 0.45), and the whole ride runs at 1.15× B6's pace. The downhill runs are as fast as before (still capped at 5 m/s). Fast enough, or too fast in the rooms?
- **Q4 (item 11):** "Mine car: H / D" is a button in the menu's right-hand column. Only the Darkride and Locusts segments have a mine car; with D, Darkride shows all its cars (yours and the ones ahead), Locusts shows its car. The other three have no car model.
- **Q5 (item 10):** with MIDI off in the menu, every segment's own MIDI button reports that MIDI is off. With MIDI on, Darkride asks for MIDI as soon as it opens (as B6 did); the others ask when their MIDI button is pressed.
- **Q7 (item 17):** A1's ◀ Menu button worked with a real click in all five sequences when I tried it (Claude's built-in browser, served from localhost), so I could not see what failed for you. Which browser, and how was it opened (Render, the local server, or by double-clicking index.html)? A2 changes the button anyway (see the context file) and adds the Q key.
- **Q8 (item 20, closed in A5):** H now hides and shows the control panel in all five, Darkride included (its info text is on I). The paragraph is kept as you wrote it, including "that was supposed" and "their is".
- **Q9 (item 21, speed):** 1.0× is each sequence's normal speed as it is in Protoride, so Darkride's 1.0× is still item 3's faster pace (1.15× B6). The speed choice goes back to 1.0× each time a sequence opens.
- **Q10 (item 21, slider):** the slider shows how far along the track you are (%), not minutes and seconds as on YouTube; next to it is the sequence's approximate total length. Darkride's slider reads 0 % while you are boarding (before dispatch).
- **Q11 (item 21, sound):** sound follows the ride, so the track sound speeds up and slows down with it, but recorded sounds (the dolls' song, the laboratory's sound files) play at their normal speed; at other speeds the dolls' singing no longer matches the ride's stop in front of them in time.
- **Q12 (items 22–23):** both paragraphs are word for word as given (item 22 had no closing quotation mark, so I took the text up to the end). Item 23 says "this blog"; this page is the Render site, not a blog. Your email address is shown on the page as plain text (no link).
- **Q13 (item 24):** Darkride's control panel is a row of buttons along the bottom, not a panel on the right (that is how B6 was built); it now starts showing. The Laboratory and Edgerton still start with it hidden in a window narrower than 760 px (phones), as before.
- **Q14 (item 25):** how do you open Protoride: by double-clicking index.html in the folder, from a local server, or from Render? The slider worked when served (my tests), so I think you opened it as files, where the browser kept the menu from reaching the sequence. A6 works both ways.
- **Q15 (item 27):** your text gives the address as "micchael.wahrman@gmail.com" (two c's); the page shows michael.wahrman@gmail.com, as in A4–A5. Everything else is word for word. The new text no longer says that you click to get sound or that H brings up the controls; the red sound notice on the right and the note in each sequence still do.
- **Q6 (titles):** the menu's short titles for the five sequences were written by Claude; say if you want other wording.

## Known issues
- **I1:** running lengths in the menu were measured once each by running the sequence in fast time with 0.1 s steps (not watched in real time); they are approximate.
- **I2:** after a segment ends, the menu comes back after 1.5 s. Dolls (CT87) and the laboratory (CT82) used to loop; inside Protoride they play once. Opened on their own (outside the menu) they still loop.
- **I3:** the fps readouts in Darkride and Locusts sit just above their ride gauge (bottom left), so the gauge stays visible.
- **I5 (A2, closed in A4):** inside the menu the top-left button is gone (the bar under the picture has it), so it no longer covers the sequences' own text.
- **I6 (A4):** Darkride and Locusts still have their own small ride gauge and slider (bottom left) as well as the bar's; both work and agree.
- **I4:** not checked: sound by ear, a phone, MIDI hardware, the Render site (not set up yet).
