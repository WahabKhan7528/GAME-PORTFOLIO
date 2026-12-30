# Abdul Wahab Khan Arib, game developer portfolio

React, TypeScript, Vite, GSAP and React Three Fiber. Fully static, no backend.
In development: see `PROGRESS.md` for what exists today.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Development server on http://localhost:5173 |
| `npm run build` | Type check, production build into `dist/`, and the finished page written into its `index.html` |
| `npm run preview` | Serve the build on http://localhost:4173 |
| `npm test` | Builds the site and the sample version, then runs the Playwright tests (`npx playwright install` once before) |
| `npm run sample` | The site with four made-up projects and a second, made-up game on http://localhost:4174, to see how the lists grow. Never deploy it |
| `node scripts/shots.mjs <folder> 1440x900@0,1 390x844` | Screenshots of the running preview at given sizes and scroll positions |
| `node scripts/measure.mjs` | Frame rates and loading times of the running preview in a visible Chrome window. `node scripts/measure.mjs 1536 864 1.25 1 play` measures only the Play section and the game |
| `node scripts/dev/bundle.mjs` | What the download is made of, file by file |
| `HEADLESS=1 node scripts/measure.mjs` | The same measurements without a window, for when the screen is off or locked |
| `node scripts/dev/scroll.mjs <folder> 1440 900 n 0 end` | Films the site while it scrolls at reading speed; `python scripts/dev/sheet.py` puts the pictures side by side |
| `node scripts/dev/play.mjs <folder> 1440 900 n 3` | Plays a floor of Echo Protocol with real keys and photographs it. `reduce` instead of `n` plays with reduced motion |
| `node scripts/pictures.mjs <folder>` | New fallback, social, night and loader pictures after the hero changes; `python blender/drafts.py <folder>` converts the loader's |
| `/model.html` on the development server | Model viewer |

## Editing content

| File | Contents |
|---|---|
| `src/config/site.ts` | Name, headline (one entry per line), the five storeys of the About story, the closing sentence (five words, one for each storey), menu labels, email and links |
| `src/config/projects.ts` | Projects: games made or in the making |
| `src/config/drawings.ts` | The drawing title in the corner of each section |
| `src/config/play.ts` | Play: games that run on this site. Their code is listed in `src/games/index.ts` |
| `src/games/echo-protocol/levels.ts` | The floors of Echo Protocol, drawn as text |
| `src/games/echo-protocol/hints.ts` | What the game says to the player |
| `src/config/skills.ts` | Skills and their level, in three groups that belong to the three parts of the drawing |

## Adding a project

Add an object to the top of the array in `src/config/projects.ts`. That is all: the section makes room for it, gives it a room in the
building, and adds a list of games as soon as there are two. `npm run sample` shows the section with four made-up games.

`id`, `title`, `kind`, `status` and `summary` are required. Everything else is optional, and should be left out rather than filled with a
placeholder; whatever is missing is simply not shown. TypeScript reports any missing or misspelled field.

| Field | What it does |
|---|---|
| `genre`, `engine`, `technologies`, `team`, `platforms`, `releaseDate` | Lines in the list of facts, in this order |
| `cover`, `screenshots` | Pictures in the room. The cover also hangs on the wall while the whole building is shown |
| `video` | Silent loop, shown first. Plays only while it can be seen, and needs a `poster` picture |
| `waiting` | One line shown in the empty room of a game without pictures |
| `links` | `demo`, `playStore`, `github` |
| `caseStudy` | Adds the button "Read the case study", with `overview` and optional `features`, `challenges`, `optimization` |

Media goes into `public/projects/<id>/` and is written as `/projects/<id>/cover.avif`. Good sizes:

- Pictures: 1600 x 900, AVIF or WebP, under 200 kB each. Other shapes work and are shown whole, with black beside them. `alt` says what can be seen.
- Video: MP4 (H.264), 1280 x 720, 10 to 20 seconds, no sound, under 4 MB. For example
  `ffmpeg -i recording.mp4 -t 15 -an -vf scale=1280:-2 -c:v libx264 -crf 27 -pix_fmt yuv420p -movflags +faststart loop.mp4`

```ts
cover: { src: '/projects/mossbound/cover.avif', alt: 'What the picture shows', width: 1600, height: 900 },
```

## Echo Protocol

A stealth puzzle in the Play section. The player records a few seconds of walking; time goes back, and an echo does the same again while the player does something else.

| Keys | Touch or mouse | What it does |
|---|---|---|
| Arrow keys, WASD | Drag anywhere on the plan | Walk |
| Space | Record, Stop | Start and end a recording |
| R | Again | Back to the last recording |
| Z | Undo | Take the last recording away |
| Esc, P | Pause | Pause menu: other floors, full screen, leave |
| M | Sound | Sound on or off |

### Changing or adding a floor

Floors are text in `src/games/echo-protocol/levels.ts`. `#` is a wall, `.` floor, `S` the start, `E` the lift, `W` machinery, `o` a rail that blocks the way but not the
view. Small letters are plates, capital letters doors. `doors` says which plates open a door, how many seconds it stays open (`hold`), or that it follows the clock (`clock`).
`guards` walk from one place to the next. The lift of a floor has to be exactly under the start of the next one.

Every floor needs a solution in `tests/echo/solutions.ts`: a list of places to walk to, seconds to wait and buttons to press. The tests play it, and also check that the floor
cannot be finished alone. `npx playwright test tests/echo-rules.spec.ts --project=chromium` takes a few seconds and needs no build.

### Adding another game

1. Add it to `src/config/play.ts`. With `ready: false` it is announced without a play button. From two games on, visitors get a list to choose from.
2. Make a folder in `src/games/` whose `index.tsx` exports one component, and add it to `src/games/index.ts`. It is then a download of its own, loaded when visitors come near.
3. The component puts its menu and its picture into the section and opens the game over the page. While it is played, `useApp.gameActive` has to be true: the 3D stops and the menu
   becomes "Leave game". `src/games/echo-protocol/Screen.tsx` shows how.

## Deploying

Any static host works. On Vercel: import the repository, framework preset **Vite**, build command `npm run build`,
output directory `dist`. No environment variables are needed. Nothing has been deployed yet.
Once the domain is known, add the canonical URL and make the `og:image` address in `index.html` absolute.
