# Game developer portfolio: read this first

Single-page portfolio for **Abdul Wahab Khan Arib**, game developer (intern at Void Games), aiming for Awwwards quality.
React 19, strict TypeScript, Vite, GSAP, Three.js through React Three Fiber. Static, no backend. Not a git repository.

This file is the handover from the first chat, which filled its context on 2026-12-29. It loads by itself in every new chat.

## Where things stand

Phases 01 to 07 of 13 are done and working: foundation, 3D model, hero, menu and loader, About, Skills, Projects.
**Next: Phase 08, the game Echo Protocol in the Play section** (started on 2026-12-30 in a chat of its own; `PROGRESS.md` says how far it is). Then the footer (Phase 09), still a plain layout.
Mossbound is listed without pictures; the owner said on 2026-12-30 that they will come later (README, "Adding a project").

| Read | For |
|---|---|
| `PROGRESS.md` | What each phase built, what later phases must know, open points |
| `docs/OWNER_MESSAGES.md` | Everything the owner asked for, word for word. Short; read it |
| `docs/MASTER_BRIEF.md` | The original brief with all 13 phases. Long; read the sections for the phase at hand |
| `DESIGN_SYSTEM.md`, `PROJECT_PLAN.md` | Rules for colour, type, motion and voice; the concept and budgets |
| `PERFORMANCE_REPORT.md`, `ASSET_MANIFEST.md` | Measurements and files |
| `README.md`, `blender/README.md` | Commands, adding content, rebuilding the 3D model |

## The idea that holds it together

**One building, drawn several ways.** The hero is the built island in a storm. About is its ink drawing, assembled storey by storey.
Projects turns that drawing white on black and cuts it open, with one room for each game. Skills takes it apart.
Planned: Play is its floor plan (Echo Protocol takes place inside), the footer is the building at night.

One fixed canvas serves all of this. Sections are see-through windows onto it while `html[data-stage=live]`; `director.scene` picks the picture, and
`director.edge` says where one window ends and the next begins. While two are on screen both are drawn, so keep the overlap cheap.

## Decisions by the owner

- **Projects and Play are different sections.** Projects lists the games the owner has made or is making (`src/config/projects.ts`, now Mossbound).
  Play is where visitors play games in the browser (`src/config/play.ts`, first Echo Protocol, more may follow). A game appears in one of them, never both.
- **The interface is black, grey and white only.** Colour exists only in the 3D model.
- In the model: orange crane, orange tower band and grey concrete are approved, royal blue is the second colour. **Never teal or anything like it.**
- No checkered or loose tiles around the island. The wheel is an engine: air in at the front, blue thrust out at the back. Five thunder clouds with lightning and rain.
- Before new 3D modelling in Blender: show real reference pictures (not a render of your own), wait for approval, and let the owner change the effort setting.
- Everything must be optimized. No invented facts, numbers, awards or skill percentages.

## Working with the owner

- Always answer in English, in simple words, even if the message is in Hindi or Urdu. The owner may be new to technical terms.
- They approve step by step: finish one phase, show it running, say what is and is not tested, then ask what is next.
- The brief says not to ask for approval between phases, but in practice they choose each next step.
- They often watch the site in the app's browser pane at `http://localhost:4173` (built version).

## Working on the code

- `npm run build`, then `npm run preview` (port 4173). The preview may already be running. `npm run dev` is on 5173, `/model.html` there is the model viewer.
- Tests run against two builds, so build both first: `npm run build` and `npm run build:sample` (the site with made-up projects, port 4174; never deploy it).
  Then `npx playwright test --project=chromium --workers=3`, then `webkit` and `firefox` with 2 workers. All passed after Phase 07; three tests are skipped in WebKit
  on purpose. Do not rebuild while tests run.
- Look at the result, do not trust the code alone: `node scripts/dev/walk.mjs <outDir> 1440 900 n '#projects:0'`, and the same at 390 x 844, 844 x 390 and with `reduce` and `off`.
- `node scripts/measure.mjs` gives frame rates in a visible Chrome window. This laptop is the brief's reference machine (i5-10310U, Intel UHD).
  Numbers are only valid when nothing else uses the graphics chip: check for videos in other browsers, and park the app's browser pane on `/favicon.svg`.
- One clock: everything animates on `gsap.ticker`. Values that change every frame go into `director` or refs, never React state.
- Never read layout (`clientHeight`, `offsetWidth`, `getBoundingClientRect`) while drawing a frame. It cost 10 fps once.
- Every section needs a version for reduced motion, for no 3D (`html[data-stage=off]`) and for phones.
- Entry JS is close to its limit: 129.4 kB gzip against 130. New sections, and the game above all, belong in chunks of their own: a small shell in the entry
  and the content loaded with `lazy`, as in `src/sections/projects/Projects.tsx`.
- `ScrollTrigger.refresh()` belongs in a plain `useEffect`, never inside `useGSAP`: its scope keeps other sections from finding their triggers.

## 3D model

Generated by Python in `blender/`; Blender is at `D:\blender.exe` and also reachable over MCP. `blender/work/` holds the baked light (about 260 MB, ignored by git).
Keep it: without it, every colour change needs a new bake of over 30 minutes. `blender/export.sh metal` or `colour` rebuilds the site's files from it.

## Open points

1. The owner has not yet checked the wording of the About story (`src/config/site.ts`) and the guessed skill levels (`src/config/skills.ts`).
2. Mossbound: another developer has a Steam game of that name (app 4289170). From the owner about their own game: a platform game like Super Mario
   with a slime as its hero, solo, Unity, platform not decided, pictures later. Nothing else is known, so add nothing to it.
3. The old site links two LinkedIn profiles; `/in/abdul-wahab-khan-arib/` is used.
4. No real phone has been tested. The domain is unknown, so the social preview address is still relative.
