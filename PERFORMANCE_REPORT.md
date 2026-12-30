# Performance report

Measured values only. Machine: i5-10310U, Intel UHD Graphics, Windows 11 (same class as the EliteBook 840 G7 in the brief).

## Phase 02 production build, 2026-12-29

| Item | Raw | Gzip | Budget |
|---|---|---|---|
| Entry JS | 375.0 kB | 126.6 kB | < 130 kB |
| CSS | 7.1 kB | 2.3 kB | |
| HTML | 1.7 kB | 0.8 kB | |
| Font (woff2) | 46.9 kB | | |

No Lighthouse run has been made yet.

## Phase 03 model viewer, 2026-12-29

Built-in Chromium browser on the Intel UHD laptop above, development server, nothing else running. The viewer held 60 fps (the display's limit) in a
1000 x 1055 window for both versions, with storm, jet and all moving parts on.

Median time for one frame with a forced GPU read-back. The read-back itself is about 5 ms of each figure, so real frames cost less.

| Version and size | Whole frame |
|---|---|
| Desktop, 1440 x 900 | 12.4 ms |
| Desktop, 1920 x 1080 | 13.5 ms |
| Desktop, 390 x 844 at 2x | 17.5 ms |
| Mobile version, 390 x 844 at 2x | 16.3 ms |

Read-back timing varies by one or two milliseconds between runs, which is more than the storm or the jet cost in most of them. The most either
one measured was 3.6 ms for the storm at 1250 x 1318, taken while a bake was still using the processor.

| Scene content | Desktop | Mobile |
|---|---|---|
| Triangles, everything | 70,211 | 42,307 |
| Draw calls, everything | 37 | 37 |
| Storm: clouds, rain, lightning | 3 draw calls | 3 draw calls |
| Jet and intake air | 5 draw calls | 5 draw calls |
| Texture memory, uncompressed with mipmaps, calculated | about 94 MB | about 27 MB |

What keeps it cheap: light is baked, clouds are flat cards of precomputed volumes, and rain, jet and wind move entirely in shaders.
No phone has been tested. The mobile draw calls are two over the 35 target.

## Watch list

- **The start is almost at its limit:** 128.3 kB gzip of 130. 92% of the first file is React and 95% of the second GSAP. The next thing to move out would be ScrollTrigger (about 18 kB), which
  nothing needs before the first scroll.
- Three.js and the game must stay in chunks of their own.

## Phase 12, reaction time and memory, 2026-12-30

From press to the next picture, one measurement each, installed Chrome without a window.

| | Before | After | Target |
|---|---|---|---|
| Play, this laptop | 776 ms | 16 ms | 200 ms |
| Play, simulated phone (processor slowed 4x) | 504 ms | 88 ms | 200 ms |
| Menu, simulated phone | 536 ms | 280 ms | 200 ms |

The work of opening the game is still there, right after the button has answered. Memory after each of six rounds through page and game: 10.0 to 10.8 MB, with the same number of elements,
listeners and graphics objects every time. Lighthouse on the final build: phone 81 and 76, desktop 100.

## Phase 11, performance, 2026-12-30

Before is the build at the end of Phase 10, after the one at the end of Phase 11, both on the same small server on this laptop, taking turns.
Unity and an editor were open. Runs made while the laptop was busy gave far worse numbers for both and are left out where it says so.

| Download, gzip | Before | After |
|---|---|---|
| HTML | 0.9 kB, empty | 6.5 kB, with the whole page in it |
| JavaScript at the start | 127.5 kB in 1 file | 128.3 kB in 13 files |
| 3D code | 282 kB | 210 kB |
| Game | 19 kB | 19 kB |

| Lighthouse 13.9, two runs each | Before | After |
|---|---|---|
| Phone: performance | 59, 69 | 76, 84 |
| Phone: largest picture or text (LCP) | 3.1 s, 2.5 s | 2.0 s, 2.0 s |
| Phone: total blocking time | 6.8 s, 1.9 s | 1.1 s, 0.6 s |
| Desktop: performance | 70, 89 | 100, 95 |
| Desktop: total blocking time | 1.0 s, 0.3 s | 0.02 s, 0 s |
| Desktop: accessibility, best practices, SEO | 96, 100, 100 | 96, 100, 100 |

The 4 points missing in accessibility are a false alarm in both: grey text over the light drawing is judged against the dark colour of the page behind the canvas.

| Simulated phone, 390 x 844, processor slowed 4x, 9 Mbit/s, middle of three quiet runs | Before | After |
|---|---|---|
| First text | 1.8 s | 1.4 s |
| Largest picture or text | 1.9 s | 1.4 s |
| Page blocked while loading | 2.7 s | 1.9 s |
| 3D world on screen | 6.4 s | 6.5 s |
| Layout shift | 0.0003 | 0 |

Frame rates while scrolling, `HEADLESS=1 node scripts/measure.mjs`, final build, one run each on a quiet laptop. The Phase 10 table was made while other programs used half of the
processor, so the difference between the two is **not** all due to Phase 11.

| | This laptop, 1536 x 864 at 1.25x | Simulated phone, 390 x 844 at 3x, processor slowed 4x |
|---|---|---|
| Entrance, hero at rest | 60 fps, 60 fps | 60 fps, 59 fps |
| Hand-over to About, About story | 60 fps, 60 fps | 45 fps, 60 fps |
| Projects, Skills | 60 fps, 59 fps (worst 50 ms) | 60 fps, 59 fps (worst 33 ms) |
| Footer coming up, at rest | 60 fps, 60 fps | 60 fps, 60 fps |

- **Not better:** the moment the 3D world appears, and scrolling through Skills in a direct comparison on the simulated phone while the laptop was busy. The same version gave between 15 and 27 frames a second there from one run to the
  next, and more than half of the time was the browser's own painting. The longest single stop went from 0.35 to 0.16 s.
- With the font delayed by 1.5 s, nothing moves at twelve screen sizes from 320 to 1920 wide. Before the stand-in font was matched, the shift was 0.118 at 360 x 740.
- **No real phone has been measured.**

## Phase 10, motion, 2026-12-30

`HEADLESS=1 node scripts/measure.mjs`: installed Chrome with the graphics chip but without a window, because the screen was off. Other programs used about half of the processor.
Not comparable to the tables below to the last frame.

| | This laptop, 1536 x 864 at 1.25x | Simulated phone, 390 x 844 at 3x, processor slowed 4x |
|---|---|---|
| Headline painted (LCP), layout shift | 0.9 s, 0.0001 | 1.9 s, 0.0007 |
| Entrance, hero at rest | 52 fps, 59 fps | 56 fps, 57 fps |
| Hand-over to About, About story | 56 fps, 59 fps | 37 fps, 42 fps |
| Projects | 52 fps, worst 58 ms | 28 fps, worst 117 ms |
| Skills | 47 fps, worst 149 ms | 19 fps, worst 183 ms |
| Footer coming up, at rest | 59 fps, 59 fps | 28 fps, 57 fps |

- **First job for Phase 11: Skills on a slow phone.** The new title motion is not the reason (21 fps with and without it). The game is: it is loaded while Skills is on screen, and
  getting it ready takes about 0.4 s there. Without it the same stretch runs at 31 fps. Ideas: prepare one floor at a time while the page is idle, or later.
- Entry JS 129.2 kB gzip. About is now a chunk of 1.2 kB, the lift doors 0.4 kB, the drawing titles 0.6 kB.

## Phase 09, footer, 2026-12-30

`node scripts/measure.mjs`, 1536 x 864 at 1.25x, installed Chrome. The laptop was about 80% busy with a Blender job of another project, so a quiet machine can only be better.

| | Frames per second | Worst frame |
|---|---|---|
| Headline painted (LCP) 1.2 s, layout shift 0.0001, island on screen 3.3 s | | |
| Hero at rest, now with a light switch for each storey in its shader | 60 | 17 ms |
| Hand-over to About, About story | 59, 60 | 50 ms, 19 ms |
| Projects | 59 | 50 ms |
| Skills | 50 | 200 ms, see below |
| **Footer coming up, lights going out** | 58 | 33 ms |
| **Footer at rest** | 60 | 18 ms |

- The 200 ms in Skills came from the game: its picture was drawn in full detail while still off screen. It is now drawn shortly before it is seen, and in detail only once it stands
  still. The longest stop left in that part is 138 ms, once, when the graphics chip draws the first floor plan. Worth another look in Phase 11 on a quiet machine.
- Entry JS 129.3 kB gzip (budget 130). The footer is a chunk of 2.2 kB and 1.2 kB of CSS.

## Phase 08, Play and Echo Protocol, 2026-12-30

Installed Chrome in a visible window. **The laptop was at 100% load** from Unity, a Blender bake and other programs, none of them part of this project, so these are not clean
numbers: a quiet machine can only be better. Repeat with `node scripts/measure.mjs 1536 864 1.25 1 play`.

| | This laptop, 1536 x 864 at 1.25x | Simulated phone, 390 x 844 at 3x, processor slowed 4x |
|---|---|---|
| Play section scrolling in, building tips over | 50 fps (26 at first) | 42 fps (29 at first) |
| Section at rest, demonstration running | 60 fps | 60 fps |
| The way into the game, 1.5 s | 37 fps (21 at first) | 42 fps (22 at first) |
| Floor 3, two guards | 60 fps | 59 fps |
| The same while recording | 60 fps | 60 fps |

- What made the camera moves faster: walls joined into long faces instead of one shape for every metre, and hatching only once the walls have become a plan.
- In the game, floor and walls are drawn once and reused. Only people, light, doors and signs are drawn for each frame. While paused nothing is drawn.

| File | Gzip |
|---|---|
| Entry JS | 129.2 kB (budget 130) |
| Echo Protocol | 19 kB and 2.3 kB of CSS, a chunk of its own (budget 60) |
| Play section without the game | 1.0 kB, a chunk of its own |

## Phase 07, Projects, 2026-12-30

Production build, installed Chrome, laptop cool and no video running (checked first).

| | This laptop, 1536 x 864 at 1.25x | Simulated phone, 390 x 844 at 3x, processor slowed 4x |
|---|---|---|
| Headline painted (LCP) | 1.3 s | 2.5 s |
| Layout shift | 0 | 0.0006 |
| Island on screen | 3.5 s | 6.9 s |
| Entrance, hero at rest | 60 fps, 60 fps | 55 fps, 59 fps |
| Hand-over to About | 58 fps, worst frame 49 ms | 33 fps, worst 100 ms |
| About story | 60 fps, worst 17 ms | 44 fps, worst 50 ms |
| **Projects** | 58 fps, worst 67 ms | 38 fps, worst 67 ms |
| Skills | 53 fps, worst 34 ms | 47 fps, worst 67 ms |

- Loading was slower than in Phase 06 (LCP 0.8 s then). Yesterday's version, rebuilt and measured minutes apart from the new one, was just as slow (1.26 s both), so that is
  today's laptop, not the new code. In that comparison the hand-over to About rose from 48 to 57 fps, and Skills fell from 57 to 52: while it comes up, the room above it is drawn too.
- Working out which points lie inside solid material first took 5 to 7 ms of graphics time per frame. With the cutting plane already in the depth buffer and both sides counted
  in one pass it takes 1 to 2 ms, for the same picture.
- Five shaders were compiled while scrolling, one stop of 200 ms. They were prepared for the screen but used on an off-screen picture, which Three.js treats as a different shader.
- The slowest frame left is the one in which the room is reached and title, facts and caption start to move.

| File | Gzip |
|---|---|
| Entry JS | 129.4 kB (budget 130; it was 130.4) |
| Projects | 4.6 kB, a chunk of its own |
| Skills | 1.9 kB, now a chunk of its own |
| 3D chunk | about 282 kB (it was 277) |

## Phase 06, all sections so far, 2026-12-29

Production build, installed Chrome, laptop otherwise idle and cool (checked first). This also settles the measurements left open in Phase 05.

| | This laptop, 1536 x 864 at 1.25x | Simulated phone, 390 x 844 at 3x, processor slowed 4x |
|---|---|---|
| Headline painted (LCP) | 0.8 s | 2.6 s |
| Layout shift | 0 | 0.0004 |
| Island on screen | 2.4 s | 6.0 s |
| Entrance | 60 fps | 57 fps |
| Hero at rest | 60 fps | 60 fps |
| Hand-over to About | 58 fps, worst frame 83 ms | 40 fps, worst 67 ms |
| About story | 60 fps, worst 17 ms | 45 fps, worst 50 ms |
| Skills | 60 fps, worst 17 ms | 45 fps, worst 83 ms |

- The hand-over ran at 49 fps until one line was found that asked for the window height while drawing, which forced a page layout every frame.
- Entry JS is 130.4 kB gzip, 0.4 kB over budget. About and Skills are in it; moving them to a chunk of their own is an option for Phase 11.

## Phase 05 menu and loader, 2026-12-29

Frame rates were not comparable by the end of this phase: a video was playing in another browser on the same laptop, using about 30% of the
graphics chip, and the processor had slowed down from heat. The unchanged hero, which held 60 fps before, then measured 53. So the changes are
judged by work per frame, which does not depend on what else is running.

| | Before | After |
|---|---|---|
| Draw calls per frame, hero, everything | 37 | 23 |
| Draw calls per frame, during the hand-over to About | about 74 (two passes) | 40 |
| Tiles repainted while scrolling 2.5 s | 490 | 68 |
| Entry JS, gzip | 131.3 kB | 129.0 kB (budget 130) |

- The fixed parts of the building are merged into four meshes. Each vertex knows its part, and the shader moves parts during the entrance.
- The gear in the menu turns as a finished picture; turning the shapes inside it repainted the menu on every scrolled frame.
- Lenis is its own 6.9 kB file, loaded only where there is a mouse.
- The loader first caused a layout shift of 0.23 to 0.60 because it was placed after the first paint. It is now 0, and a test guards it.

Last undisturbed measurement on this laptop at 1536 x 864, 1.25x, taken before the merge: entrance and hero 60 fps, hand-over 51 fps, LCP 0.9 s, island at 2.5 s.
Repeated on a quiet machine in Phase 06, above.

## Phase 04 hero on the real page, 2026-12-29

`node scripts/measure.mjs`, production build served locally, installed Chrome in a visible window on the Intel UHD laptop. Local serving means download time is close to zero.

| | This laptop, 1536 x 864 at 1.25x | Simulated phone, 390 x 844 at 3x, processor slowed 4x |
|---|---|---|
| Headline painted (LCP) | 0.5 s | 2.9 s |
| Layout shift | 0 | 0.0002 |
| Island on screen | 2.1 s | 8.3 s |
| Entrance | 60 fps, worst frame 17 ms | 59 fps, worst 33 ms |
| Hero at rest | 60 fps, worst 17 ms | 59 fps, worst 33 ms |
| Scroll into the drawing | 60 fps, worst 33 ms | 35 fps, worst 83 ms |

The simulated phone still uses this laptop's graphics chip. It says something about processor load, nothing about a phone's graphics. No real phone was tested.

What changed the numbers: the first version had a 350 ms stop on the first scroll (shaders compiling) and 46 and 12 fps on the simulated phone.
Compiling the drawing's shaders beforehand, not reading shader logs in production, uploading one texture per frame and unpacking geometry in workers fixed that.

| File | Gzip |
|---|---|
| Entry JS | 131.3 kB (budget 130, so 1.3 kB over) |
| 3D chunk, loaded after the first paint | 275.3 kB |

Still to do in Phase 11: entry JS is slightly over its limit; the simulated phone has long tasks of 0.7 to 1.4 s while loading; LCP there is over the 2.5 s target.
