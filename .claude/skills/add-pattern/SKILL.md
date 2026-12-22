---
name: add-pattern
description: Add a new kind of pattern to the pattern generator (or a new style, mark, color set or setting of an existing one). Use when asked for a new pattern, a new generator, "something like Heat map or Dither", or to extend one. Holds the order of work, every place a kind touches, the quality bar and the mistakes made before.
---

# Adding a kind of pattern

Read *Patterns*, *Nu Industrial* and *The patterns page* in `AGENTS.md` first, *Links are versioned* above all. This is what they don't say: how the work goes, and what went wrong the last times.

## The bar

The owner asks for a lot, on purpose:

- **Beautiful from the first look.** Not a demo of an algorithm: something a person would set as their wallpaper. If the default isn't lovely, nothing else matters.
- **Nearly endless combinations, and control of basically everything.** Heat map, Dither and Nu Industrial have 20 to 30 settings of their own each. Think what someone will want to turn, then build it.
- **Taste.** Few colors, one large thing, room to breathe. Always ask: can this be calm? A kind needs a setting that goes from nearly empty to full, and its calm end must look composed rather than broken. "Random stuff going on" is a complaint.
- **Motion that's part of it,** slow and seamless. Lots, but not too much.
- **Shared, simple, smart.** Extend what's there. Nothing a second kind could use is written for one.

Don't stop at the first version that works. Don't ask permission for every step either: build it, look, make it better, then show pictures.

## Inspiration

- Take a design language (hatching, registration marks, flat loud color), never someone's composition, glyphs or logo. Draw everything from recipes of our own.
- **Never name what inspired it** (a game, a studio, an artist, a reference picture) in code, comments, docs, commits, pull requests or the to-do. The kind gets a name of its own, that people would use for the look or what's drawn: Heat map, Dither, Nu Industrial. Settle it with the owner before links are out, since the id is in every one.

## Order of work

1. **Generator first, as a pure function** in `src/doc/pattern<Name>.ts`: options in, `{ shapes, groups }` out (or an `IMesh`). No interface yet.
2. **Judge it as pictures.** Write a throwaway probe outside the repo (a Vitest file in the scratchpad that calls `makePattern()`, `buildDisplayList()` and `displayListToSvg()`), rasterise with Playwright, and tile a contact sheet: every style, several seeds, several color sets. Then look at one full size. Repeat until it's good. This is most of the work.
3. **Settings:** a group under the kind's own name in `PatternSchema` (`schema.ts`), and one list in `patternOwnSettings.ts`. Fields, search, random throws, the count under All, and timeline names all come from that list.
4. **Wire it in** (the checklist below).
5. **Motion:** frames at 0, 0.13, 0.5 and 0.999 of a loop side by side.
6. **Random throws:** a sheet of 24 or more of `randomPattern(seed, kind)`, and one of `randomPattern(seed)` among the other kinds. Tune the ranges until nearly every one is a keeper.
7. **The real page:** desktop, phone, a grid, the start page, playing, the kind's thumbnail, Open in editor.
8. **Tests, then fingerprints last,** once nothing about the drawing will change.
9. Examples, docs, `pnpm check && pnpm typecheck && pnpm test`, the pattern end-to-end tests. Then ask before committing.

## Everything a kind touches

- `src/doc/schema.ts`: the id in `PATTERN_KIND_IDS`, its settings' schema, the group in `PatternSchema` (`.prefault({})`).
- `src/doc/patterns.ts`: `PATTERN_KINDS` (name, family, `uses`, variants with `leavesOut`, `addedIn`, `randomSizes`, `picture`, `simpleAmount`, `simpleOwn`); `MESHES` or `OTHERS`; `linesOf()`; `DEFAULT_PATTERN` and `randomPattern()` (its group's defaults); `withOwnLook()` for a random look of its own.
- `src/doc/patternOwnSettings.ts`: the groups, `OWN_KEYS`, `OWN_GROUPS`, and `WHEN_EMPTY` for each list.
- `src/doc/patternMotion.ts`: which presets move it (`whyOff`, and the hints that name kinds).
- `src/ui/PatternSettings.tsx`: `drawKindPicture()` puts its group back to the defaults for the thumbnail; anything that isn't a plain field.
- `src/editor/patternLink.ts`: `PATTERN_LINK_VERSION` and a step in `STEPS`. `src/lib/agentGuide.ts`: `EXAMPLE_PATTERN.v`.
- `src/ui/PatternsFeature.tsx`: `FIRST_SEEDS` throw other patterns after a new kind or color set. Look, and pick new ones.
- `src/editor/patternFingerprints.test.ts`, `patternOwnSettings.test.ts`, a test file of its own, `e2e/panels.spec.ts`.
- `examples/patterns/` (file, README with link, `patternExamples.ts`).
- `docs/drawing-documents.md`, `AGENTS.md`, `README.md` (the number of kinds), `TODO.md`.

## Data that lasts

Links are public and other apps make them, so what's in the data now stays.

- **Could someone want two of it?** Then it's a list of objects with an `id` each from the start, drawn however many it holds, even if the panel shows one. Large marks, grids, grounds, specks, borders: all lists.
- What's thrown for an item goes by its id (`throwOfId()`), never its place. What's thrown for a setting goes by its path. So adding one later changes no seed.
- Give each cell or mark a random source of its own from the seed and its place, and draw every number whether or not it's used. Otherwise one slider reshuffles the whole picture.
- When settings share something out (how often each sort is dealt), give it out by share, so turning one up is sure to bring it in and leaves the rest where they were.
- A new kind, style that's thrown, or color set raises the link version and takes `addedIn`. Older grids must still throw what they threw: pin a few of the last version's grids with fingerprints taken **before** your change. A grid that doesn't say `kindsAsOf` throws its own link version's kinds.
- Names: say what they hold (see *Names say what they hold* in `AGENTS.md`). Say them aloud next to the other settings; two fields called Large mark is one too many.

## What has gone wrong

**Drawing**
- **Never sort by a random comparison.** Each browser gives another order (issue #8). Shuffle from the seed.
- **Every area edges enclose is a surface,** and takes the shape's fill: gaps between cells of one color fill in (issue #7). Set those surfaces to `null`.
- Loops in one shape must not cross or touch, or the surfaces come out as something else.
- Things at the box's edge: strips left bare, marks cut in half, grid marks that stick out. Nothing clips a pattern in the editor unless you make a clipped group.
- A mark across two grounds vanishes on one of them. Ask what's under it before choosing its ink, or don't put it there.
- Two layers of the same color under one another hide the upper. Many thin lines side by side blend to a haze. Very fine lines can look broken in a thumbnail and be fine at full size: zoom in before you judge.
- `-0` from a mirrored coordinate reads back from a file as `0`, and "opens as it is" fails. Add `0`.
- **A mark a quarter turn leaves as it was, but a flip doesn't, can be read as a swastika.** Test for it. Numbers and words too: a generator will find 88 by itself.
- One shape per mark is slow. Gather by color into few shapes. Glow costs the most per frame.

**Settings**
- Every setting must change the picture or say why not (`whyOff`), in every style. Test both ways, for every style: it finds a dozen mistakes the first time.
- Labels cut short in a row of choices: look at the panel at its default width.
- Color is never the only signal: pair it with a word, an icon or a shape.

**Motion**
- The first frame of a loop is the still pattern. An animation with a special case at `flow === 0` jumps there. Write it so 0 falls out of the same formula.
- Each thing goes round a whole number of times. Check that 1 equals 0 to a thousandth of a px, for several seeds and every style.
- No blinking, no lines that die and respawn, no colors that flicker. Let things grow from nothing and shrink to nothing.
- Flow on, and nothing moves, is a bug. Every style needs something that always moves.

**Tests and checks**
- A test over all kinds, styles or settings goes past CI's 5 seconds. Split it with `it.each`, or give it a `timeout`.
- Every setting that takes keyframes needs a `MOVING` recipe where it visibly moves. One whose style ignores it "doesn't move": choose the style for the setting.
- A changed fingerprint of another kind means you broke public links. Only throws (grids, random seeds) may change with a new kind.
- Judge pictures made by the code as it is now: a contact sheet from before the last edit has fooled us.
- Screenshots of the page: wait for the canvas, open the link the page would, and take the phone's too.

## Done when

- The default, the thumbnail and nearly every random throw are good, at the calm end and the full end.
- It loops in every style, and something moves in each.
- Older links and grids draw exactly what they drew.
- The guide a program reads (`docs/drawing-documents.md`) says how to make a good one, with what you learned.
- Nothing names what inspired it, and no commit or pull request says an AI made it.
