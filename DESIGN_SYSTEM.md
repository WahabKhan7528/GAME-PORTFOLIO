# Design system

Tokens live in `src/styles/tokens.css`; motion tokens in `src/animations/motion.ts`. This file explains the choices.

## Colour

### Interface

Only the neutral ramp from the brief, for every page, control, focus state and the game.

| Token | Value | Use |
|---|---|---|
| `--c-black` | `#080808` | Footer, page base |
| `--c-ink` | `#111111` | Dark ground, text on light |
| `--c-charcoal` | `#191919` | Raised surface on dark |
| `--c-graphite` | `#292929` | Lines on dark |
| `--c-iron` | `#414141` | Secondary text on light |
| `--c-mid` | `#737373` | Large text and graphics only |
| `--c-ash` | `#A3A3A3` | Secondary text on dark |
| `--c-paper` | `#E5E5E5` | Light ground |
| `--c-soft` | `#F5F5F5` | Text on dark |
| `--c-white` | `#FFFFFF` | Highlight only |

Sections set `data-ground="dark | light | black"`, which maps the roles `--ground`, `--text`, `--text-2` and `--line`.
Components use roles, never raw colours. `--c-mid` is below 4.5:1 on both grounds, so it is never used for body text.

### The 3D model is the exception

Decided by the owner on 2026-12-29: the page stays black, grey and white, and the model carries the only colour on it.
That makes the model the one thing the eye goes to. Colours live in `C` in `blender/world_lib.py`.

| Role | Colour | Where |
|---|---|---|
| Accent, vivid | `#FF5A1F` signal orange | Crane, sign, band on the tower, the person's jacket |
| Second colour | `#1C4FCB` royal blue | Doors, awnings, painted walls, pipes, and the engine's jet in lighter and darker steps |
| Landmark | `#D9A03C` brass | The wheel and pendulum |
| Natural | skin, hair, denim, wood, copper, rust, leaves | Whatever the object is made of |
| Ground | warm concrete, cool asphalt, slate, storm grey | Most of the surface, so the accents stay rare |
| Light | warm lamps, cool fill, near-white sun, white-blue lightning | Mixed live by the shader |

Not allowed, by the owner's decision: teal or anything close to it. Do not bring any of these colours into the interface.

## Type

One family, **Archivo Variable** (SIL OFL, self-hosted), used at two widths. Contrast comes from width and scale rather than from a second typeface.

- **Display**: width 62%, weight 600 to 700, tight leading. Tall and structural, like building elevations.
- **Text**: width 100%, weight 400.
- **Labels**: width 112%, weight 500, sentence case. No letter-spaced capitals, no monospace.

The hero headline is the one exception to the 62%: its lines are stretched to one common width (88%, 65.6% and 62%), like a cut block.

Sizes are fluid `clamp()` steps from 320 px to 1920 px.

## Layout

12 columns on desktop, 4 on mobile, with a fluid page margin. Compositions are deliberately off-centre.
Corners are square; the navigation is the only part with radii, because it is a mechanical object and not a surface.
Lines are drawn only where a drawing would have them: ground lines, cut lines, dimension lines.

## Motion

| Token | Curve | Use |
|---|---|---|
| `dock` | fast travel, hard stop, no bounce | Parts locking into place |
| `slide` | symmetric in-out | Cut planes, sheets |
| `draft` | near-linear, soft ends | Lines being drawn |
| `release` | accelerate out | Exits, detaching |

Every section's title moves the way its picture does, and no other way:

| Section | Its drawing | The title is |
|---|---|---|
| Hero | the built world | raised into place |
| About | elevation | ruled, then lettered on the lines |
| Projects | section | cut along its middle; the halves slide together |
| Skills | exploded view | docked from the side, block by block |
| Play | floor plans | lying flat, and tipped up with the floors |
| Contact | night view | switched on, word by word |

A long way through the page is a ride in its lift: the doors shut, and open on the new floor. Buttons and links answer with a cut that slides across from the left.

Principles:

1. Things move on axes, as machinery does. No drifting, no fade-up.
2. Each section has one signature move (see `PROJECT_PLAN.md`) and does not borrow another section's.
3. At most two pinned sequences on desktop, none on small screens.
4. Under reduced motion every section appears in its finished state. Nothing is hidden waiting for an animation.
5. Per-frame work touches only `transform`, `opacity`, `clip-path` and stroke offset.

## The section drawing (Projects)

- White ink on `--c-ink`: the drawing of About turned negative. The building stays where it is while the edge between the two sections passes over it.
- Material that has been cut is hatched and has the heaviest outline. What lies behind the cut is drawn at 62% strength, and at 15% behind a room.
- Machinery is not cut, as in real section drawings: the wheel stays whole in its opening.
- The rooms are part of the model, so they may have colour. Everything the page draws around them stays black, grey and white.
- Titles are cut in two along the middle and the halves slide together. Previews, facts and the case study open with straight edges (`slide`).
- The mark before a status is the one from Skills: outline while being built, half filled for a prototype, filled when released.

## The floor plan (Play)

- The game is a drawing: white ink on `--c-ink`, cut walls hatched as in Projects, the lift as the square with a cross that floor plans use.
- **While recording, the drawing is its own negative**, black on white. It spreads from the player and draws back into them. Nothing else may use this effect.
- The player is solid white, an echo only an outline with its number, a guard angular and grey. They differ in shape, never only in brightness.
- Things that depend on time have a dial: what is left of a held door, and the hand of a clock gate. The strip below the plan shows all recordings side by side.
- Signature move of the section: the building tips over. It arrives nearly edge-on, settles as a standing model, and tips all the way to a plan when the game starts.
- Greys on the canvas are in `tone` in `src/games/echo-protocol/render/paint.ts` and must match `tokens.css`.

## Night (footer)

- Ground is `--c-black`. The only light belongs to the 3D model: warm windows, moonlight on the edges, the two echoes.
- Light is never lost, it moves: what goes dark in the building lights up in the words, and the other way round.
- Signature move: switching. Lights go on and off in a fifth of a second, once each. Nothing flickers more than once, for people who are sensitive to flashing light.
- A word waiting for its light has 13% strength. That is decoration: with reduced motion, and at the end of the page, every word is fully lit.

## Voice

Plain and specific. State what is known, say "in development" where it is, and never pad.
No invented numbers, no skill percentages, no fictional system messages.
