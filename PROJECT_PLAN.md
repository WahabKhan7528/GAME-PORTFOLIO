# Project plan

Single-page game developer portfolio for Abdul Wahab Khan Arib. Static frontend, no backend.

## Creative strategy

### The idea: one building, drawn six ways

A level designer describes one space in many forms: a blockout, a section, a plan. The whole site is
**one building** (the hero diorama), and every section shows that same building through a different kind of drawing.

| Section | Representation | Ground | Motion identity |
|---|---|---|---|
| Hero | **Model**: the built, lit world | Dark | Construction: parts dock into place, camera settles |
| About | **Elevation**: the model flattened to line on paper | Light | Drafting: lines are drawn, text follows the pen |
| Projects | **Section**: the building cut open, one chamber per game | Dark | Cutting: straight clip planes slide and reveal |
| Skills | **Exploded axonometric**: the building as separable modules | Light | Assembly: modules separate and dock on fixed axes |
| Playground | **Plan**: the floor plan, which is also the game map | Dark | Descent: axonometric tilts to plan, then becomes playable |
| Footer | **Night**: the building in silhouette | Black | Shutdown: lights go out in order, one remains |

This gives a reason for every transition, and Echo Protocol takes place inside the building the visitor has been looking at.

### Landmark

A concrete tower pierced by a circular opening that holds a slow **escapement wheel** (the part of a clock that
releases time in steps). It reads as a silhouette at any size, and it points at Echo Protocol's mechanic, recorded time.
The same circle-in-a-slab shape is the source for the monogram, favicon, navigation core and loader.

### What must be different from wahabkhan.me

The existing site is also black and grey. It uses a square sci-fi typeface, HUD corner brackets, fake boot logs,
`MODULE_TAG` labels and smoke. None of those appear here. This site is architectural rather than "operating system",
uses a grotesque family, puts half its sections on light ground, and has no fictional telemetry.

## Research

Looked at directly in a browser on 2026-12-29: wahabkhan.me (all four pages), dogstudio.co, activetheory.net
(entry screen only), resn.co.nz (loader only), and the Steam listing for "Mossbound". The other sites named in the
brief were not opened. Articles below were read as search summaries, not in full.

| Source | Principle taken |
|---|---|
| Codrops, "More Than a Portfolio" (Apr 2026) | Baked Blender world, KTX2 and ScrollTrigger is a proven combination for a scroll-driven scene |
| Bruno Simon case study | A portfolio is remembered for one idea carried all the way through |
| Dogstudio | One object persists behind the content and changes meaning by section |
| Resn, Active Theory | Entry screens of a single mark. But 8 s after opening, both still showed only the loader: ours must show the headline at once |
| Recruiter guidance (several articles) | First pass takes 30 to 60 seconds; one scrollable page; say exactly what the person did |
| Colorlib roundup of game dev portfolios | The best ones let you play the work |
| NN/g, "Scrolljacking 101" | Keep native scroll speed; pin only where the pin discloses something, and keep it short |
| R3F docs, "Scaling performance" | `frameloop="demand"` with `invalidate()` |
| Lenis discussion 431 | Drive Lenis from `gsap.ticker`: one clock |

## Verified facts used as content

From wahabkhan.me: front-end intern at Enigmatix (Dec 2024 to Apr 2025); freelance developer (from Apr 2025);
React, Node.js, Express, MongoDB, GSAP, REST APIs, Git; Bahawalpur, Pakistan; email, GitHub and LinkedIn links.
From the brief: Computer Science graduate, game development intern at Void Games, learning Unity and C#, Mossbound in development.

### Open questions for the owner

1. **Mossbound name clash.** An unrelated developer has a game called *Mossbound* listed on Steam (app 4289170, "coming soon").
   Facts from the owner (2026-12-30): a platform game in the manner of Super Mario with a slime as its hero, made alone in Unity, platform
   not decided, pictures later. The name clash itself is still open.
2. **Two LinkedIn URLs** are on the existing site: `/in/abdul-wahab-khan-arib/` and `/in/wahab-khan-3a21a521a/`. The first is used.
3. Start date at Void Games and graduation year are unknown and are left out.

## Technical architecture

| Concern | Decision | Reason |
|---|---|---|
| App | React 19, Vite 8, TypeScript strict | Required stack |
| 3D | React Three Fiber on Three.js, WebGL2, one canvas | One context for the whole site |
| drei | Not installed | Only a GLTF loader is needed, and Three ships one. Revisit if a real need appears |
| Clock | `gsap.ticker` is the only clock. It drives Lenis; R3F runs `frameloop="demand"` and is invalidated | No competing loops, idle page costs nothing |
| Smooth scroll | Lenis on fine pointers only; native scroll on touch and under reduced motion | Touch scrolling is already good |
| State | Zustand for discrete state; refs and GSAP for per-frame values | No React render per frame |
| Styling | CSS Modules plus global tokens | Scoped, no runtime |
| Game | Own fixed-step simulation (60 Hz, pure TypeScript) with a Canvas 2D renderer. No Phaser | Determinism is the mechanic, so the sim must be ours. Phaser would add a large download for features not used |
| Drawings | SVG projected from the real Blender model | Elevation and plan match the 3D |

```
src/
  animations/  clock, GSAP registration, motion tokens
  components/  navigation, loading, typography, shared
  config/      site, projects, skills (all content)
  games/       index.ts (list), echo-protocol (sim, render, levels, menus)
  hooks/ stores/ styles/ types/ utils/
  sections/    hero, about, projects, technologies, playground, footer
  three/       scenes, materials, optimization
blender/       .blend source and export script
public/        models, textures, images
```

## Budgets

| Item | Mobile | Desktop |
|---|---|---|
| Hero visible triangles | 30k to 60k | 80k to 150k |
| Hero draw calls | < 35 | < 70 |
| Hero asset transfer | < 1.5 MB | < 3 MB |
| Entry JS before 3D (gzip) | < 130 kB | < 130 kB |
| Game chunk (gzip) | < 60 kB | < 60 kB |
| LCP / CLS / INP | 2.5 s / 0.1 / 200 ms | same |

The development machine is an i5-10310U with Intel UHD graphics, the same class as the EliteBook 840 G7
named in the brief, so desktop frame rates measured here are on the reference hardware.

## Phases

1. Research and strategy
2. Application foundation
3. Blender asset production (**owner switches effort setting before this starts**)
4. Hero
5. Navigation and loading
6. About and skills
7. Game archive
8. Echo Protocol
9. Footer
10. Motion refinement
11. Performance engineering
12. Testing
13. Final audit

Status is tracked in `PROGRESS.md`.
