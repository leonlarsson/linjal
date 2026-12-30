# AGENTS.md

Guide for AI agents (and humans) working in this repo.
It holds the rules. How each part works is in `docs/code/`, one page a topic: read the page before changing that part.

## What this is

**Linjal** is a 2D editor for line, spline and dot art, in the browser, with a pattern generator, a gradient generator and a pixel editor beside it.
You draw lines and curves between points; where lines close a loop, the **surface** between them can be filled.
Shapes glow, mirror and repeat, move by keyframes and by looping effects, and export as PNG, GIF, video, SVG, animated SVG, PDF or a sprite sheet.
It's a full editor, not a toy.

## Read first

Asked to **draw something** (a document, a template, an example) rather than change the editor? Read `docs/drawing-documents.md`, or `docs/pixel-art.md` for a pixel picture.

- `src/doc/schema/`: the document, the single source of truth. Everything drawn, exported or animated comes from it.
- `src/doc/geometry/topology/findSurfaces.ts`: how surfaces are found between lines, and how their fills survive edits.
- `src/doc/display/buildDisplayList.ts`: the one place a document becomes things to draw. The canvas and SVG both draw that list, so the editor and every export agree.
- `PERFORMANCE.md`: read it before changing the canvas, the display list or anything that runs per shape per frame.

## How each part works

| Changing | Read |
|---|---|
| What a document holds, groups, keeping and opening documents, importing, starters | `docs/code/document.md` |
| Tools, guides, artboard, gradients on the canvas, symmetry, text, stamps, repeats | `docs/code/editor.md` |
| Paints, light, corners, outlines, the canvas and the display list | `docs/code/drawing.md` |
| Keyframes, effects, the timeline, motion paths, ready-made motions | `docs/code/animation.md` |
| Any bar, panel, dialog, shortcut, label or page title; what happens when a page breaks | `docs/code/interface.md` |
| PNG, GIF, video, SVG, PDF, printing, copying as CSS | `docs/code/exports.md` |
| Short links and link previews | `docs/code/sharing.md` |
| The pixel editor | `docs/code/pixels.md`, `docs/pixel-blocks.md` |
| Patterns in general: settings, lines, handles, crop, repeats, moods, holds | `docs/code/patterns.md` |
| One kind of pattern | `docs/code/pattern-kinds.md` |
| A new kind of pattern | `.claude/skills/add-pattern/SKILL.md` |
| Finishes | `docs/code/finishes.md` |
| The patterns' pages: start page, generator, editor, kinds, examples. **Links are versioned** is here | `docs/code/pattern-pages.md` |
| Overprint, Explore, Slice | `docs/code/overprint-explore-slice.md` |
| Gradients: their shapes, the WebGL that draws them, their pages | `docs/code/gradients.md` |
| The app's start page | `docs/code/start-page.md` |
| The server | `docs/code/hosting.md` |
| Films for social media | `docs/making-films.md` |

What the app is known to lack is in `docs/code/known-gaps.md`.

## Commands (pnpm)

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server on http://localhost:3100 |
| `pnpm test` | Vitest unit tests (`src/**/*.test.ts`); a file that takes minutes is split into parts that run at once (`vitest.config.ts`, `src/testParts.ts`) |
| `pnpm e2e` | Playwright end-to-end tests (`e2e/*.spec.ts`) against the dev server |
| `pnpm bench` | The performance bench (`e2e/bench/`): what frames of panning, zooming, selecting, playing and editing cost, a slider dragged on the patterns page, and making every kind of pattern; see `PERFORMANCE.md` |
| `pnpm examples` | Checks the pattern examples and writes the list in `examples/patterns/README.md`; run it after adding one |
| `pnpm typecheck` | Generate routes + `tsc --noEmit` |
| `pnpm check` / `pnpm check:fix` | Biome lint + format + the house rules for spacing, comments and named files (`scripts/code-style.mjs`); `:fix` repairs what it can |
| `pnpm build` | Production build |
| `pnpm deploy` | Build, then `wrangler deploy` to Cloudflare |
| `pnpm doc:check <file.json>` | Says whether a document file opens, and what in it would be dropped or never drawn |
| `pnpm doc:build <builder.ts> <out.json>` | Runs a builder (a file exporting `build`, which returns a document) and writes its document |
| `pnpm doc:render <file.json> <out.png>` | Draws a document file to PNG as an export would (`--times 0,2,4`, `--scale 2`), or with an `<out.gif>` the whole loop as a GIF; needs the dev server |
| `pnpm film <film.ts> <out.mp4>` | Makes a film of patterns and finishes for social media (`docs/films/finish.ts` is one), or with an `<out.png>` a sheet of its frames; needs the dev server and ffmpeg. `docs/making-films.md` says how to make a new one and what makes a good one |

Before finishing a change, run `pnpm check && pnpm typecheck && pnpm test`, and add or update tests for what changed.
For a change that shows, look at it in a real browser too (see *Verifying visually*).

## Where things are

```
src/
  lib/        small helpers: the app's name, vectors, colors, words, links' heads (no React)
  doc/        the document (no React, no DOM)
    schema/       what a document is made of
    display/      a document made into things to draw
    geometry/     curves, outlines, corners, surfaces between lines
    look/         paints, light, grain
    animation/    keyframes, effects, motion paths
    finishes/     what lies over a whole picture
    patterns/     a folder for each kind, and what they share
    gradients/    gradients: their settings, shapes and colors
    pixels/       pixel pictures and blocks
    starters/     the templates
    svg/ motionSvg/ pdf/ print/   what's written to files
  editor/     what the app does: the store, commands, tools, saving, importing, asking and telling
  render/     what draws: the canvas, exports, playing, workers
  ui/         what's on screen: the kit (`ui/kit/`), then a folder for each part or page
  routes/     the addresses (TanStack Start file routes)
  server/     what the server answers
  styles.css  design tokens and base styles
e2e/          end-to-end tests (Playwright), one file a topic
scripts/      repo tooling
```

Dependencies point downward: `ui` → `render` → `editor` → `doc` → `lib`.
`doc/` stays free of React and the DOM, so it can be tested alone and run on a server.
Files that import each other in a ring are a lint error.

**Keep files small and named by what's in them.** One file is about one thing, and a folder gathers what belongs together. A file past about 600 lines is usually two; lists of data are the exception.

## Code

- **Reuse before you write (owner's rule).** Look for the part or function that already does it, and extend it. Needed in a second place, it becomes one shared thing then, never a copy: two copies drift apart, and the user sees it.
- **Biome is the only linter and formatter.** Tabs, double quotes, 100 wide. `pnpm check:fix` repairs what it can and orders imports. No `any`, no global `React.*`, no unused anything.
- **Names of types (lint-enforced):** aliases `TName`, interfaces `IName`, Zod schemas `…Schema` with `type TName = z.output<typeof …>`. Props are named after their component (`IColorFieldProps`).
- **Functions:** `const` arrow functions and named exports only. Route files are the exception: `export const Route` first, then a hoisted `function` component. Only what another file uses is exported.
- **Hooks** are called at the top level of a component or another hook, never after a `return` (lint-enforced).
- Imports use the `#/` alias for `src/`.
- **Blank lines (checked, `pnpm check:fix` adds them):** one above every `if` and `return` that isn't first in its block, and one between sibling JSX children. Bodies are always braced, on their own lines.
- **Comments (checked):** few, and only for what the code can't say: why, never what. One line where it can be, three at the most. Each line is a whole sentence of its own, never one cut in half. Plain words, no jargon.
- **Paths named in the docs are checked too,** so a file that moves takes its mentions along.

## Naming things

- **Say what it holds:** a single noun reads like an object, so never use one for a switch, a color or an amount.
- Switches state something about their owner (`loops`, `snapsToGrid`), or a state (`isLocked`); a feature's own switch is `enabled`. Never an imperative.
- Colors say whose color (`patternColor`), amounts what they measure (`dashLength`, `cornerCount`).
- Settings that only apply together share a group or a prefix. The same goes for labels in the interface.
- Ask "what exactly is this, and could a future feature want this name?"
- The app's name is `APP_NAME` (`src/lib/app.ts`), never written out in code that runs.

## State and data

- Every change to a document goes through the store's `commit()`, or a command built on it (`editor/commands/`). Continuous edits pass `{ coalesce: "<stable key>" }`, so a drag is one undo step.
- **An animated value is written through `changeAnimated()`** (`editor/animating/change.ts`), never straight into the document, or the edit vanishes on the next frame.
- What's selected, the view, the playhead and the tool are never kept in the document.
- **What there could be several of is a list from the start (owner's rule):** objects with an `id` each, even while the interface shows one.
- **Links are versioned,** since links to patterns are public: a change that makes the same settings draw something else raises the link version. `patternFingerprints.test.ts` fails when a drawing changes; never update it without knowing why.
- A new setting in the schema has a default. There are no conversions of old documents: a rename is made everywhere at once. JSON from outside goes through `repairDoc()`.
- **Never discard someone's work.** Whatever the app newly keeps in the browser is emptied by Delete everything too.
- Zustand selectors return what's in the store, never something built (`filter`, `map`): that loops forever.
- State in a module that components fill is made with `keepOnHotReload()` (`lib/hot.ts`).
- Nothing makes an id or a random number as a module is imported: the server refuses it.
- Everything drawn goes through the display list. Only the editor's own marks (handles, guides) are drawn straight to the canvas.

## The interface

- Build from the kit in `src/ui/kit/`. Don't import Base UI outside it, and don't style buttons or inputs by hand. After changing it, look at `/kit`.
- Styles are CSS Modules beside the component, with only the tokens of `src/styles.css`. The interface is flat: no glow, no shadow, few colors that each mean something.
- Shortcuts go through `@tanstack/react-hotkeys`, listed in `src/editor/asking/useShortcuts.ts`. No `keydown` listeners.
- Whatever the mouse can do, the keyboard can. Color is never the only sign of anything.
- **Nothing plays by itself (owner's rule):** whatever is opened is still until someone presses Play.
- What can't be used yet is shown greyed, with the reason in its tooltip, not hidden.
- Short standard words, sentence case, American spelling. One idea has one name everywhere it shows.

## Verifying visually

Unit tests don't cover drawing. UI changes are checked in a real browser with Playwright's headless Chromium (`pnpm e2e`). It uses the dev server on http://localhost:3100 if one answers, else starts one. The dev server keeps the store on `globalThis.__editorStore`, so tests set things up and check results through it rather than in pixels (`e2e/editor.ts`: `openEditor`, `act`, `read`).

**A quick look while working.** Write a temporary `e2e/debug.spec.ts` with the same helpers (`page.screenshot({ path })` into your scratchpad), run it with `pnpm e2e e2e/debug.spec.ts`, look at the picture, and delete the file afterwards (it's git-ignored).

On a bare WSL/Ubuntu machine Chromium may miss `libnspr4`, `libnss3` and `libasound2t64`: without sudo, `apt-get download` them, `dpkg -x` each into a scratch dir, and run with `LD_LIBRARY_PATH` pointing at its `usr/lib/x86_64-linux-gnu`.

## Commits and PRs

Never add AI attribution: no `Co-Authored-By: Claude …` (or any other AI) trailer, no "Generated with Claude Code" line in commit messages or PR descriptions. Commit as the configured git user only. Don't hard-wrap commit message bodies; use one line per bullet. A commit that changes what a pattern draws for the same settings says so, and raises the link version (see *Links are versioned* in `docs/code/pattern-pages.md`). Never commit or push without the owner's explicit go-ahead, every time. One commit per feature or fix, and never squash them, also when merging. Someone else's agent working from a fork follows `CONTRIBUTING.md` too: features are agreed in an issue first, pull requests are small fixes, and `.github/workflows/checks.yml` runs the checks and the unit tests on every pull request.
