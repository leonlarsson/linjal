---
name: add-pattern
description: Add a new kind of pattern to the pattern generator (or a new style, mark, color set or setting of an existing one). Use when asked for a new pattern, a new generator, "something like Heat map or Dither", or to extend one. Holds the order of work, every place a kind touches, the quality bar and the mistakes made before.
---

# Adding a kind of pattern

Read *Patterns*, *Nu Industrial* and *The patterns page* in `AGENTS.md` first, *Links are versioned* above all. This is what they don't say: how the work goes, and what went wrong the last times.

**Keep this file current.** What had to be changed in a kind after it was thought done goes in here with that change, so the next one starts out knowing it.

## The bar

The owner asks for a lot, on purpose:

- **Beautiful from the first look.** Not a demo of an algorithm: something a person would set as their wallpaper. If the default isn't lovely, nothing else matters.
- **Nearly endless combinations, and control of basically everything.** Heat map, Dither and Nu Industrial have 20 to 30 settings of their own each. Think what someone will want to turn, then build it.
- **Taste.** Few colors, one large thing, room to breathe. Always ask: can this be calm? A kind needs a setting that goes from nearly empty to full, and its calm end must look composed rather than broken. "Random stuff going on" is a complaint.
- **Motion that's part of it,** slow and seamless. Lots, but not too much.
- **Made by hand, on the picture.** Whatever has a place is put there, dragged and shaped on the picture itself, not by numbers alone (*Placing on the picture* below). It's what people like best in the kinds that have it.
- **Shared, simple, smart.** Extend what's there. Nothing a second kind could use is written for one.

Don't stop at the first version that works. Don't ask permission for every step either: build it, look, make it better, then show pictures.

## Inspiration

- Take a design language (hatching, registration marks, flat loud color), never someone's composition, glyphs or logo. Draw everything from recipes of our own.
- **Never name what inspired it** (a game, a studio, an artist, a reference picture) in code, comments, docs, commits, pull requests or the to-do. The kind gets a name of its own, that people would use for the look or what's drawn: Heat map, Dither, Nu Industrial. Settle it with the owner before links are out, since the id is in every one.

## Order of work

1. **Generator first, as a pure function** in `src/doc/pattern<Name>.ts`: options in, `{ shapes, groups }` out (or an `IMesh`). No interface yet.
2. **Judge it as pictures.** Write a throwaway probe outside the repo (a Vitest file in the scratchpad that calls `makePattern()`, `buildDisplayList()` and `displayListToSvg()`), rasterise with Playwright, and tile a contact sheet: every style, several seeds, several color sets. Then look at one full size. Repeat until it's good. This is most of the work.
3. **Colors it was made for,** if it has any: `colorSets` on its entry, the ground first. The panel offers them first, Reset starts from the first of them, and random throws favor them. Put them there rather than in `PATTERN_COLOR_SETS`, where they'd change what every other kind throws.
4. **Before you write the schema, go through every setting the kind will have, the shared ones too, and answer "could someone want two of these?"** in writing, one line each: a list, or single and why; and for each list, whether its things have a place on the picture. Ridgelines nearly shipped with its mountain's place in the shared `center` and its height in the shared `height`: both were there already, so nobody asked, and the first thing wanted after it was tried was a second mountain, of another height. A shared setting that says where the kind's one thing is, or how large, is a list that got through. Ask too whether an amount could go below 0: a height that can is a valley, and needs no second list. Do all of this again before the pull request.
5. **Settings:** a group under the kind's own name in `PatternSchema` (`schema.ts`), and one list in `patternOwnSettings.ts`. Fields, search, random throws, the count under All, and timeline names all come from that list.
6. **Wire it in** (the checklist below).
7. **Motion, as its own pass** (*A pass on motion* below). A quick look at Flow isn't one: that's how a kind once went out with colors that turned to mud and plates that blinked.
8. **Random throws:** a sheet of 24 or more of `randomPattern(seed, kind)`, and one of `randomPattern(seed)` among the other kinds. Tune the ranges until nearly every one is a keeper.
9. **The moods and the six variations:** each mood at both ends and the middle (every stop should be a good picture), and Variations on a few seeds. They work by the kind's entry, with no code of their own. The same goes for its color sets, each a small picture of the pattern (`render/patternPieces.ts`): look whether it can be told in them.
10. **The real page:** desktop, phone, a grid, the start page, playing, the kind's thumbnail, Open in editor.
11. **Tests, then fingerprints last,** once nothing about the drawing will change. Before you take them, `node scripts/nudge-math.mjs <kind> --times 20 --throws 40` has to name nothing: see *a last digit* below.
12. Examples, docs, `pnpm check && pnpm typecheck && pnpm test`, the pattern end-to-end tests. Then ask before committing.

## Placing on the picture

A heat map's hotspots, Ridgelines' peaks, valleys, suns and moons, the shapes in One line, Op art's warps and tunnels, and a guilloche's rosettes and ribbons are added by a click on the picture and dragged there. It turns a pattern someone was given into one they made. So for every new kind, and every new list in an old one, ask: **what in this picture would someone want to take hold of?** Anything with a place counts: a landmark, a light, a bulge, a patch, the middle that rays come from. A kind with nothing to take hold of should have a reason for it (an even tiling, say).

- **It's a list with places,** each item with an `x` and a `y` from 0 to 1 inside the margin. Put it in `placedListsOf()` and it has all of this from there: Place on picture beside its Add button, handles with the numbers its rows have, the bar over the picture that says what a click does, picking one here and there at once, Delete, Escape and Done. Extend that where it falls short. Never build a second one. What a seed deals becomes somebody's own, all of it, once one is moved, so everything a seed can deal has to be within what `schema.ts` allows (a hill that comes in from past the edge has an `x` below 0): a list the schema refuses takes the whole page down. A test in `patternOwnSettings.test.ts` takes hold of one in many throws of every kind and style.
- **What a click adds is what the bar says it adds.** Where it could be more than one thing (a peak or a valley), they're in `adds`, chosen in that bar. Each says it in the word someone would use.
- **Shape it there too.** Besides its place, an item has one thing people reach for first: how tall, how wide, how far it reaches. That's its second handle, the diamond (`withTip`). One is enough, the rest is under its row.
- **What's dragged stays under the pointer,** and the picture follows while it's dragged. A handle sits where the thing is seen to be (a peak's on its base line, a sun's in its middle), also when the picture is zoomed.
- **It looks right wherever it's dropped:** in a corner, half off the edge, on top of another, twenty of them. Try the worst places. If two together tear the picture, the way they're drawn is wrong, not the way they were placed.
- **The first one is good as it lands,** with no setting touched: its size and strength come from the kind's own look, not from a neutral default.
- **What someone placed is theirs.** Randomize may start over, but Remix, Shuffle and the six variations keep it (`withOwnListsOf()`), undo takes back one step at a time, a link carries it, and its place takes keyframes, so it can travel.
- **The handles are never in the picture:** no export, thumbnail or shared link shows them, and they're gone once it's Done.
- **What's added always shows.** One setting that works all of them together (Overall strength in Op art) can be at 0, and then someone adds one after another and nothing happens, with no word why. Adding one puts such a setting back in the same step of undo, and while it's at 0 each item's settings say so (their `whyOff` is given the whole pattern second).
- **Where it goes when nobody says is the first good place with room,** not the emptiest one: with one thing in the picture that's always a corner. Keep clear of the kind's other lists too.
- **What goes with it is a setting of it.** Op art's tunnels were first wound by a twirl laid over each from another list: moving a tunnel left its twirl behind, and a new one had none.
- **It works with a finger.** On a phone the bar's words and its choices each take a row, nothing is cut, and a handle can be grabbed without covering what it moves.

## A pass on motion

Do it once the stills are good, and again after any change to how things are laid out.

1. **Film every preset that isn't greyed, on every style,** with two or three color sets (a two-color one among them): 24 frames over a loop, twelve of them on one strip. Do the same for each large mark or composition, and with two presets on at once.
2. **Film keyframes too:** each number setting from low to high. A slider dragged is the same thing, so what jumps here jumps there.
3. **Measure, don't only look.** The share of pixels that change from one frame to the next, its median and its most. A median of 0 with a large most is a jump. Even numbers are smooth.
4. **Then small steps:** 24 frames over a tenth of a loop. Things that blink for one frame show only here. Zoom in on whatever changes color or goes.
5. **Work out the pace** in px a second on the page's usual 4 s loop, for the finest thing and the largest.
6. **Watch it play on the page,** switched on by its buttons, and compare frames a second with and without what you added.

## Everything a kind touches

- `src/doc/schema.ts`: the id in `PATTERN_KIND_IDS`, its settings' schema, the group in `PatternSchema` (`.prefault({})`).
- `src/doc/patterns.ts`: `PATTERN_KINDS` (name, family, `uses`, variants with `leavesOut`, `addedIn`, `randomSizes`, `picture`, `simpleAmount`, `simpleOwn`, `colorSets`, `turnsOwnColors`, and for the moods `ground`, `cellsPerSquare`, `moods`); `MESHES` or `OTHERS`; `linesOf()`; `DEFAULT_PATTERN` and `randomPattern()` (its group's defaults); `withOwnLook()` for a random look of its own.
- `src/doc/patternOwnSettings.ts`: the groups, `OWN_KEYS`, `OWN_GROUPS`, and `WHEN_EMPTY` for each list. A setting that makes it busier, wilder, louder or lighter says so in `moods`, which go as far as it's `thrown`: a kind thrown in whole looks gives its settings a `thrown` for that alone, and its look sets what a throw is.
- `src/doc/patternHolds.ts`: its own group in `withLayoutOf()`, and those of its settings that are about color in `OWN_COLOR_SETTINGS`. A list made by hand goes in `withOwnListsOf()` (`patterns.ts`), or a throw and the six variations lose it.
- `src/doc/patternMotion.ts`: which presets move it (`whyOff`, and the hints that name kinds, `hintOf`), and how long a loop each needs (`lengthFor`). A new preset also goes in `TMotionPresetId` and gets an icon in `MOTION_ICONS` (`ui/PatternSettings.tsx`); open Motion, All and Animate on the built page, since one without an icon took the whole page down for every kind and no unit test saw it.
- `src/doc/patternRepeats.ts`: whether it can be a tile that repeats. A tiling goes in `TILINGS`; one that asks the wrap itself where its things go, in `WRAPPED`; one that never can, in `NEVER_REPEATS` with a true reason. A kind in `NEVER_REPEATS`, or in none of the three, has no Repeats switch. `patternRepeats.test.ts` then checks its seams.
- `src/ui/PatternSettings.tsx`: `drawKindPicture()` puts its group back to the defaults for the thumbnail; anything that isn't a plain field.
- `src/editor/patternLink.ts`: `PATTERN_LINK_VERSION` and a step in `STEPS`. `src/lib/agentGuide.ts`: `EXAMPLE_PATTERN.v`.
- `src/editor/startPatterns.ts`: a striking kind can be among the start page's (`LARGE_PIECES`, `SHOWN_KINDS`), one entry and its pictures from `scripts/bake-start-page.mjs`. Those there don't change with a new kind or color set.
- `src/editor/patternFingerprints.test.ts`, `patternOwnSettings.test.ts`, a test file of its own, `e2e/panels.spec.ts`.
- `examples/patterns/`: a file for each example, `{ "name", "note", "v", "pattern", "width": 1920, "height": 1080, "motion" }`: what follows `/patterns#` in its link (`v` the version your kind came with, `motion` only for one that moves), with its name and a sentence on what makes it work in front. Its file name is its name in lower case. Then `pnpm examples`, which checks it and writes the README's list: nothing is added to that by hand, nor to `patternExamples.ts`, and it needs no fingerprint pin. The row under the kinds and the gallery find it by themselves. A new kind gets one to four, still and moving; what they have to be is in `AGENTS.md`, *Pattern examples*.
- `src/doc/patternPages.ts`: the page about the kind, `/patterns/<slug>`, which the types ask for. Its slug is public and never changes, so settle it with the name. The first of its `paragraphs` is a sentence or two that's true of this kind and no other, in the words someone would search for. The first of its `examples` is the page's large picture: the one that says at a glance what the kind is. If its loop starts near empty, `opensAt` starts it later; if its best part is off to a side, `focus` keeps that in view (look at the page 390 wide and 844 × 390). Its `throws` are seeds picked by eye that fill the page up to six under it where there are fewer examples, as far from each other and from the examples as the kind goes; where a throw alone is dull or too like the others, give it `settings` of its own (a mark's shape, a size, colors). `related` is two or three kinds someone who likes this one may like. Then `node scripts/bake-previews.mjs` with the dev server up, which makes the picture a link to it is previewed with (look at it, as small as in a chat too: the middle of the example is what shows, right of the name; where another example catches the eye better, `preview` lays that one across the whole card, by the place in its middle and a `scale` that keeps pixel art's pixels whole) and adds the page to `public/sitemap.xml`. `kindPages.test.ts` says what's missing.
- `docs/drawing-documents.md`, `AGENTS.md`, `README.md` (the number of kinds), `TODO.md`.

## Data that lasts

Links are public and other apps make them, so what's in the data now stays.

- **Could someone want two of it?** Then it's a list of objects with an `id` each from the start, drawn however many it holds, even if the panel shows one. Large marks, grids, grounds, specks, borders: all lists.
- **A count with settings beside it is a list in disguise.** A kind was once ready to merge with how many mends it had, their size and their frayed edges as three numbers, and its hem and its seam as one setting each. Someone will want a few large mends and many small ones, or two rows of stitches side by side. Before wiring anything in, go through the kind's settings and say of each what it is: an amount of the whole picture (relief, haze, wobble), which stays single, or a thing in the picture (a mend, a hem, a sun, a line beside the line), which goes in a list with everything that's said about it.
- **What the seed deals, someone will want to choose** (which motifs, which icons). Give it a list that's empty while the seed deals, and that's used as soon as it holds something, each item with how often it comes up.
- **How a list is laid out,** so that a second item is nothing special:
  - An item holds everything that's said about it, its place and its thread or color among that. Go by what someone would want the second one *for* (a fine border inside a wide hem needs an inset, a row spacing and a stitch length each), or the list is there and there's nothing to do with it.
  - It starts with one item that draws nothing or what the single value drew, with a fixed id whose throw is 0 (`h1`, `m1`). Each other id's throws are set well apart from it, so the picture with one item is the very one it was.
  - What everything else makes room for (a motif stops inside the hem) asks all of the items, not the first. So does every limit on how much is drawn: a full list is where a kind gets slow, so time one.
  - Keep a list that's thrown apart from one that's made by hand. The first sort has no Add in the panel: plain fields work its one item, through `heat.specks.*` paths, and more is for the data. The second sort is rows, a `PickRow` each from the first one on, starts empty, and Remix leaves it alone (`withOwnListsOf()`).
- **In the panel a list is rows from its first item, or it isn't a list there.** One line once showed the first shape as loose fields that were always there, with more shapes as rows under them. Nobody could tell which shape the fields were, the first couldn't be taken away, and it read as two features. So each item is a row that opens on its own fields and can be removed, the last one too, and there's no "None" to choose: an empty list is none.
- **A second one has to earn its Add.** Say what someone would add it for and look at the picture with one and with two. A second heart or a second line alongside is worth it; a second glow or a second swell left people asking what it was for. Where it isn't clear, keep the list in the data and give the panel one set of fields without an Add.
- **A list that takes over from other settings** greys them and says so (`whyNoStyle()`), and has a way in and a way back: start it from what's drawn now, and empty it again. An item that takes part by its share draws against the others for each place, so taking it away changes only the places it had.
- **What there's always exactly one of stays out of the list.** A weave's own structure lies under everything, so it's the kind's own settings, and the list holds what lies over it, empty to begin with. Both take the same settings, written once in the schema and once in the settings list. A list that needs a slower way of drawing takes it only once it holds something, so everything without one is the same drawing.
- All this is free until the kind is merged and never again after: from then on its links are out there, and another shape of the same data takes a new link version and a translation.
- A setting's name ends in `color` only when it holds a color. A link's are read as CSS colors by their names, so a choice called that would be read as one.
- A group of the kind's own is called something none of every kind's groups are: a Guilloche's own borders are Engraved borders, since the frame round any pattern has Borders.
- What's thrown for an item goes by its id (`throwOfId()`), never its place. What's thrown for a setting goes by its path. So adding one later changes no seed.
- Give each cell or mark a random source of its own from the seed and its place, and draw every number whether or not it's used. Otherwise one slider reshuffles the whole picture.
- **A new throw goes after every old one,** the ones made in the returned object and by settings' own paths included, or every seed from there on changes. Compare a few hundred throws before and after: only those that hold the new thing may differ.
- A list whose things have a place on the picture goes in `placedListsOf()` (`patternOwnSettings.ts`), and has the handles on the picture, the button and the keys from it. A kind can have several such lists: each is placed by itself, so give their handles another shape. If the kind also throws that list, an item says when someone put it there (`isPlaced`), so `withOwnListsOf()` can tell the two apart.
- **Two of one color, one in front of the other:** set the farther one's color off, never draw a gap or a line between them, which is read as a stroke nobody asked for.
- **What's placed for one picture is kept by what it is, not where it is, when a throw changes what's under it.** A moon put over a valley ends up inside a mountain on the next land. So a throw that makes something new under it finds it a new place, one that changes that only a little moves it only if it can't be seen any more, and a place that's typed, dragged or keyframed is never moved (`patternSky.ts`). Where nothing hides what's placed, as with hotspots, it stays put.
- When settings share something out (how often each sort is dealt), give it out by share, so turning one up is sure to bring it in and leaves the rest where they were.
- A new kind, style that's thrown, or color set raises the link version and takes `addedIn`. Older grids must still throw what they threw: pin a few of the last version's grids with fingerprints taken **before** your change. A grid that doesn't say `kindsAsOf` throws its own link version's kinds.
- Names: say what they hold (see *Names say what they hold* in `AGENTS.md`). Say them aloud next to the other settings; two fields called Large mark is one too many.

## What has gone wrong

**Drawing**
- **Nothing with an id, and nothing random, is made at the top of a module.** `newShape()` there works in the dev server and in the build, but the Workers runtime makes nothing random while code loads, so every page answers with a 500. Make it when it's first asked for (`plainShapeOf()` in `patternWeave.ts`). `src/doc/loadsOnServer.test.ts` loads the server's code that way.
- **Never sort by a random comparison.** Each browser gives another order (issue #8). Shuffle from the seed.
- **Every area edges enclose is a surface,** and takes the shape's fill: gaps between cells of one color fill in (issue #7). Set those surfaces to `null`.
- Loops in one shape must not cross, or the surfaces come out as something else. Loops that touch along a side are fine since `findTopology()` asks which side of the line each lies on. Before that, rounding decided whether a plate was a hole in the one beside it, in about 1 of 20 drawings of plates, and as tapes ran past the plates blinked. A fault like that belongs fixed in the shared code, with its cause, not nudged away in the kind.
- **What can lie on something of another color needs a level of its own** (field, plate, what's printed on it). Gathered by color alone, what's on top hangs on which color came first, and plates vanish under their own tape.
- An ink and an accent picked apart can come out the same color. Never tell parts of a drawing apart by comparing their colors: say which part it is. Half a fan went missing that way.
- Fields and bands that run off the edge take no corner style. Rounded, they show the ground in the picture's corners.
- Bands side by side at fractions of a px show a hairline of the ground between them. Put their edges on whole px.
- Things at the box's edge: strips left bare, marks cut in half, grid marks that stick out. Nothing clips a pattern in the editor unless you make a clipped group.
- A mark across two grounds vanishes on one of them. Ask what's under it before choosing its ink, or don't put it there.
- **What there can be several of is looked at overlapping,** in one color and in several, in every style, and with one wholly behind another. A moon in front of a planet of its own color vanishes, and lines or a ring show through whatever isn't filled: cut what's behind, with a hair of ground between them where they're alike.
- Two layers of the same color under one another hide the upper. Many thin lines side by side blend to a haze. Very fine lines can look broken in a thumbnail and be fine at full size: zoom in before you judge.
- **A picture with a place in it is composed, not strewn.** Things dealt each to a spot of its own make a full picture nobody looks at twice. What made the lakes good was a handful of views put together as a painter would (`doc/patternPixelViews.ts`): something near at one side, land in from the other, the far thing between them, and room left open. The seed picks the view and moves everything in it a little.
- **Get one picture right by hand before writing what throws them.** Two lakes settled with somebody looking on, detail by detail, taught more than forty throws did, and then the throws were built from the same parts. Hold such a picture by a fingerprint from that day on: every improvement since has tried to change it.
- **Pixel art is whole pixels and few colors, or it's a small photo.** Keep a step on a row of colors for each pixel, not a color, and turn steps into colors once at the end. Dither where a large tone turns into the next and nowhere else; draw what's small (a boat, a person) for the size it has in pixels, by a recipe, and look at it at 1:1 and at 6:1. A lone pixel is noise unless it's a star.
- **Near things need more than large ones.** A tree blown up is a silhouette. Close by it has bark, boughs with sky between them and moss, and each of those is a drawing of its own.
- `-0` from a mirrored coordinate reads back from a file as `0`, and "opens as it is" fails. Add `0`.
- **A mark a quarter turn leaves as it was, but a flip doesn't, can be read as a swastika.** Test for it. Numbers and words too: a generator will find 88 by itself.
- One shape per mark is slow. Gather by color into few shapes. Glow costs the most per frame.
- **Two colors that meet along a line leave a hairline between them,** and round ends laid over each other show as beads. Cut each stretch flat, square to the curve's true heading there (not to its last short piece, which leaves dark nicks), and lay the same line under it a little narrower with its joints elsewhere (`underRuns()` in `doc/patternOneLine.ts`).
- **A promise about the whole picture ("one line", "never touches", "no gaps") is tested as one:** walk what was drawn, in every style, at a dozen proportions (a sliver, a square, a banner), with each setting at its far end.
- Bend things by carrying every place along one smooth flow, not by adding an offset to each: offsets fold over themselves once they're strong, a flow can't.
- **Some faults are in the math, so look for that first.** A checkerboard that runs into two far ends has to part somewhere between them, however it's laid. Hiding that place never quite worked; a twist, which sweeps it into the look, did.
- A width given as a share of the room there is can't collide, whatever else is turned up. One in px can.
- **Tone made of lines is tone, so measure it as one.** Where lines crowd (a ball's edge, the far sea) they add up to black, and dropping every other one at a threshold shows as a step. Give each line a rank, let the lowest thin out first, and hand their ink to those that stay: then how dark it is and how many lines there are can be set apart (`widthAt()` in `doc/patternEngravingLines.ts`, with a test that no step shows).
- **What lines do at an edge is most of how good they look.** Cut them right at the edge, not at the last place walked; thin them just before whatever hides them; let them begin and end in a point; and look at every corner at 3 times the size.
- **Bend a line by hand after what hides it is worked out, never before.** Moved first, a line on a ball's steep side was a hair behind the ball, and bare patches came up along its edge.
- Flatten curves by how much they turn, not into a fixed number of pieces. One example went from 10 MB of path to 1.4 MB with no visible change.
- **Things that hide one another are cut, not painted over.** Painted back to front, every hidden wall and window is drawn too, and what lies over what depends on the order. Take them from the front to the back and keep the horizon of what's been seen (`doc/patternHorizon.ts`): each face is cut to what shows, thousands of faces gather into a few dozen shapes, and a reflection is the same horizon with the page turned over.
- **What stands up is kept whole by where it stands, not by where it was put.** Snapped to a block, a tower ended up further back than its place and lost its top to the edge. Work out the room over it from its final spot, and lower only what's tall: low things may run off the edge, a tall one cut off looks like a mistake.
- **The emptiest thing in the picture is where to look next.** Once everything round them was rich, the city's lakes were flat holes. What fills such a place should be calm and come from what's there already: the towers behind it, the light, the shore.
- **A curve with a formula is fitted, not sampled.** Put points at its crests and at even steps between, take the slope there for the handles, and count how few keep it within a tenth of a px. Guilloche went to a third of its points that way with nothing to see. Where a thing falls into like parts, trace one and turn it.
- **Compose for the picture's shape, never crop.** Look at every style at 16:9, 9:16 and 1:1. What's laid out for a wide picture can lie along a tall one's longer side, but then everything that asks where a part is (a handle, a click, how large it is) has to go through the same way there and back. Test that a part lands where it was clicked in all three.
- **Many fine lines are judged at three sizes:** a tile, the page and full size. Lines closer than about three of their own widths close up to a tint in a tile, which can be right behind and never in front.
- **Things that aren't geometry come from rules, not from copies.** A leaf drawn once and turned is clip art. In Botanical each is made again from its species' numbers and its own throws (its bend, the edge that folds over, which side the light is on), a rim of ground parts it from what it lies on, and the barest place left is what grows next, so no hole and no pile is left to chance.
- **A fill is even-odd:** two outlines that overlap in one shape cut a hole where they cross. Gather what can touch into sets apart, and while it moves, what could come to touch too.
- A formula that measures from a middle has no answer right in the middle (0 / 0). A flower grew there, in the center of a wreath that's meant to be empty: ask what it gives at that one place.
- Round what's worked out before it's kept (`14.000000000002` is another drawing to a fingerprint), and divide by the number that hasn't been rounded, or a share comes out just over 1.
- **Nothing may hang on a last digit.** `Math.sin`, `exp`, `pow`, `hypot` and `**` differ in it from browser to browser, and from one Node to the next, so a place that ties draws other points for someone else. Ties aren't rare chance: they come from things that are equal by design. An outline lies exactly on the edge of what it's round, steps of one length add up to another, a line runs along the page's edge or a ring's seam, a round angle gives a cosine that's nearly nothing. Decide by more than a hair (`HAIR` in `patternEngravingLines.ts`): `if (left <= HAIR)`, `Math.ceil(share - HAIR)`, `Math.round(value * 100 + HAIR)`. Where a choice is arbitrary (which way half a turn goes, which side of a seam), say which. Write `x * x`, not `x ** 2`.
- `scripts/nudge-math.mjs` finds them: it draws every pinned picture again with each such answer moved by one in its last place, and names what changes. Try settings of round numbers too (angles of 0, 45 and 90, things in the very middle, nothing in a list), since people write those and random throws never hit them. One still of each kind isn't enough to go by. A tie it finds is often a flaw in the drawing as well: Engraving's had beaded the outlines of small shells.

**Light and time of day**
- **Turn a color's hue round, never straight across.** Orange mixed with blue is gray halfway, and a whole city went gray at dusk. Let the hue go the short way round (by red and violet, or by turquoise), and lower its strength only a little.
- **A color without a hue has nowhere to go round from.** Gray and pale sets all came to one gray blue at night. Give them two hues by something the eye already reads, such as which way a wall faces.
- **Write the light down as a table of hours** (how much night, gold and blue, which way shadows lie, how many windows are lit) and blend between its rows. A formula for the sun gives a noon and a midnight and nothing worth stopping at; the good hours are the ones on either side of sunset, so give those rows of their own and let a day linger there.
- What has to turn round (shadows from one side to the other) does so while it can't be seen.
- Light is more than darker and lighter: lamps, lit windows, beacons and headlights each come on in their own time, and lamplight on a dark street needs more orange than looks right by itself, or it turns to gray.
- Look at every color set at four hours on one sheet. A light tuned on one set is wrong on the next.

**Settings**
- Every setting must change the picture or say why not (`whyOff`), in every style. While you build, try them all in every style and state with a probe: it finds a dozen mistakes the first time. What stays as a test is only the few looks that between them reach every reason there is, each style in one of them: every style in every state took five minutes of each run and found nothing more.
- An amount only adds as it goes up, and moving one thing moves nothing else. Take a place whether or not it's filled, and keep what a large mark covers apart from the grid the rest is laid out on. Test it: every point at 30% is still there at 60%.
- Deal from the whole list and go on to the next that fits (`dealtOf()`), rather than from a list of those that fit: when one stops fitting, only what had it changes.
- The word in the data and the word in the panel can differ: `orbs` holds for suns, moons and planets, but someone looking for a moon looks for that word. Say the plain one, and give the search the others (`keywords`).
- Labels cut short in a row of choices: look at the panel at its default width.
- **Settings thrown each by itself fight one another** when a kind has many looks: a pulse needs a dark ground, a shape a fine line. Throw a whole look and move about within it (`withOneLineLook()` in `doc/patternOneLineLooks.ts`), and check that what's drawn can be read on its ground.
- **An amount means the same with one in the list as with five.** Ridgelines' waves once shared out one height, so one alone was as high at 1% as at 100%, and its slider did nothing. Try each slider of an item with only that item there, from end to end, and at 0 with everything else at 0 too (nothing may be divided by a sum that can be 0: the picture goes empty).
- **What's somewhere can be put elsewhere.** If items of a list are all drawn round one middle, someone will want one at the side: give each an `x`, a `y` and how far it reaches from the start, and handles for them.
- A list the panel can add to is an entry in `ITEM_LISTS` (`doc/patternOwnSettings.ts`), and one with places in `placedListsOf()` too, which gives it handles on the picture. A new item should show at once beside what's there. A throw leaves alone what was added by hand (`withOwnListsOf()`).
- **One more is another one.** A rosette added by a click was first a small copy of the one there, and added nothing. Deal what's added its own design, colors and count from the seed and its id, never what's just beside it, and as large as there's room for. Add one of every sort in every style and look: a large part that lay over the rest hid each ribbon put into three styles. The bar's names say what a click does with the thing in hand (Bend), not what the list is called.
- **A greyed setting says what to do in words that are on the screen:** the label of the setting it waits for, as it's written there, and where that is when it isn't right beside it. "Turn up Broad pen first or set Runs to Place" sent someone looking for two things by names they had never seen. Better still, put a setting right under the one it needs; and in a kind with many, leave out what does nothing yet (`leavesOutUnused`, `isLeftOut`) and test that what's left out really does nothing.
- **A long panel hides its best settings.** Fold the groups a new pattern doesn't use (`isFoldedAtFirst`), with what's on in them in the header; put what only motion uses under Animate (`isForMotion`); and cut what hardly changes the picture.
- **What's left out goes by what's there, not by the style.** Once things can be put in, a desert can have a snowy peak in it, and a rule that says "no snow in deserts" hides the setting it needs. Ask the list. A probe that tries every setting both ways in some hundreds of states and prints where shown and working differ finds these in two minutes; keep seven looks of it as the test.
- Reuse the shared line settings where they mean the same. Where the kind's own setting takes the place of one, gray that one with a reason naming the other.
- Color is never the only signal: pair it with a word, an icon or a shape.

**Motion**
- The first frame of a loop is the still pattern. An animation with a special case at `flow === 0` jumps there. Write it so 0 falls out of the same formula.
- **What's chosen by a direction is chosen at rest:** which half of a leaf is in shade, which petals have an edge. Asked again on every frame, it changes over at once in the middle of a swing (Botanical's leaves turned inside out as they passed upright). To find these, take steps of a 250th of a loop and measure how far each point goes from one to the next.
- Each thing goes round a whole number of times. Check that 1 equals 0 to a thousandth of a px, for several seeds and every style.
- **Motion can be in steps.** Pixel art that glides looks wrong, and frames that are alike need making only once: `flowSteps` on the kind says how many a turn has, and a loop of 720 frames is then 192.
- No blinking, no lines that die and respawn, no colors that flicker. Let things grow from nothing and shrink to nothing.
- Flow on, and nothing moves, is a bug. Every style needs something that always moves.
- **Cycle colors blends each color into the next.** In a kind that has to be read (text, icons, plates), halfway through everything is one gray, the marks are gone and the inks flip. Say `turnsOwnColors` and turn them another way: Nu Industrial wipes the whole picture over in the next colors, the ground too, each ink picked again for its ground. Then every frame is a good still.
- A color picked by contrast flips when the colors move. Pick from colors that are the set's own, never from ones halfway.
- **A size that decides how many cells fit can't grow a little:** nothing, nothing, then all of it jumps. Gray Breathe with the reason, or draw it so it can grow.
- **Grow once, then move what grew.** Settings that decide what's there make it once and keep it (`gardenOf()` in `doc/patternPlants.ts`); motion only turns and shortens it. Frames take half the time, nothing changes places, and what hangs on something goes with it, so it can't come loose.
- **What grows starts somewhere someone can believe:** at an edge, a root, a joint. Look at the first tenth of it: a stem that began in the middle of the picture looked like a mistake, though the end was right.
- To see that leaving the still doesn't jump, draw it at the end of its range and a ten-millionth from there, and compare the pixels, not the outlines: they may be gathered in other shapes.
- **A drawing anchored to one of its movable parts whirls when that part moves.** Op art's tunnels looked neatest with the board laid out from midway between two ends, and then half the picture changed at each small step of a drag. Try each place someone can drag as motion, not only as stills, and measure how much of the picture changes from one frame to the next.
- A few pixels that change for one frame alone may only be corners sliding by. Take the same moment in steps five times as small: what's gone then was never a blink.
- **One thing moves, the rest holds still.** An engraving's light, cloth and objects once all moved a little at once, and it read as a wobble. The light alone going round is a picture people watch, as long as every line it falls on stays where it is.
- **Lines crawl when the points kept of them hang on something that changes.** Few points were kept of each line, picked by where its width turned; as the light moved others were picked, and a line that lay still shifted by up to 2 px. Hold the course first (within a fifth of a px), then the widths. The same goes for dashes: count them along the thing they lie on.
- **Find what pops by a scan, not by watching.** Draw two frames a 30th of a second apart, take the difference in squares of 6 px, and count the squares over a limit at 8 to 12 places round the loop. Then draw the worst place in eight frames in a row: a line that slides moves a little in each, one that pops is there in some and gone in others. That's how a line that lay right on a ring's seam was found, there or not by how it was rounded.
- A threshold on light is a jump once the light moves: let whatever it switches come in over a stretch (`smooth()`), a shadow's edge and an outline behind another thing too.
- Pace: a tape's whole length in 4 s was 660 px a second, and hatching that went one step a loop looked still. Give the preset a `lengthFor`, and let fine things take as many whole steps as match the pace of coarse ones.
- What runs along something long is paced by its length: a pulse goes to the next one's place each turn, so more pulses make a slower pace. About 700 px a second can be followed. Work `lengthFor` out from that, for the quickest thing there is.
- Something that moves at a speed of its own takes a whole number, kept out of keyframes (`LEFT_OUT` in `doc/animatable.ts`), or its loop has a jump.
- **Many things that drift apart and meet again make a loop worth watching.** Ridgelines' waves pass each line a whole number of times, a few more or fewer than the next line's, so they tangle, and once a loop they all stand in rows. Say when that is (`inStepAt`), and keep it off the first frame, which is also the still picture.
- **Look at travel as a picture of its own:** one line's heights across, moments downward. What slides shows as clean slanted stripes, what only shimmers as a checkerboard. Stills looked the same either way, and the first version shimmered. Then put five neighbors side by side: paces from smooth noise made whole groups move as one sheet, where each needed a pace unlike the next one's. And when a style moves, ask of everything else that can stand in it (a peak put on waves) whether it should move too, and by how much.
- **What frames a moving picture must hold still.** A slab's rim and front go by the picture's size and by where the land is flat, never by how high the land there happens to be this frame, or they flicker while it passes through.
- Colors in steps show as bands when looked at closely, a pulse's fading tail above all. Zoom in before settling how many steps there are.
- Whole turns are sums of fractions: `(1 / 3) * 3` can come out just under 1. Whatever is all but done counts as done.
- **Build once, color many times.** What a moving frame costs is mostly what's made again. Split a kind into what's built (kept, by a key of only the settings that build it: `builtBy()` in `doc/patternCityBuilt.ts`), what's only colored again, and what really moves, which is made each frame. A day over a whole city then costs no more than its cars. When a setting is added, say which of the three it is: one left in the key by mistake makes every frame build it all.
- **Gather by what a thing is, not by its color now.** Two things that share a color at noon and part at dusk would change shapes halfway. A part that has nothing to show at one moment keeps its empty shape, so that every frame has the same ones; test it at a few hours, with everything on.
- Measure speed on a quiet machine, and against another loop at the same moment: under load every number halves.
- **Parts that turn against each other are looked at a dozen moments through the loop, close up,** and at both ends of whatever else moves them. Rings that overlap neatly in the still open a gap where their petals pass each other, and a round thing made of like parts closes only by a whole one of what is truly alike, its strands counted too: at another size there may be no room for even ones.
- A light that passes over lines is read on a dark ground as a glow, and on paper only as the paper's own color laid thinly over them. Try both, it isn't one setting.
- Moving frames cost what they draw. Where a change draws two pictures over each other, draw the lower only while it shows.

**Finishes (what lies over any kind)**
- **Adding a look** is a preset and nothing more: an entry in `FINISH_LOOKS` (`src/doc/finishLooks.ts`) with a name, a sentence and a list of finishes. The panel, the search and the small pictures take it from there. It earns its place by looking like nothing the others do, on a pale pattern, a dark one and a fine one. No link version: a link holds the finishes themselves, never a look's name.
- **Adding a kind of finish:** its schema in `FinishSchema` (`src/doc/schema.ts`; what there could be several of, as lamps and creases, is a list with ids), its entry in `KINDS` (`src/doc/finishSettings.ts`), its drawing in `withFinishes()` (`src/doc/finishes.ts`; in `OVERLAYS` if it only lies over the picture), how coarse it's drawn small in `seenSmall()`, and a pin in `PINNED` (`src/render/finishes.test.ts`). Then say what it is and what it's good for in the guide (`docs/drawing-documents.md`, under Finishes), in what programs read (`src/lib/agentGuide.ts`, which lists the kinds) and in AGENTS.md.
- **A new kind is looked at under a few looks too** (Zine print, Night glow, Old poster): a finish works on what's drawn, so a kind that draws in a way none did before (a new paint, thousands of gradients, a ground made of many shapes) can come out wrong or slow there and nowhere else. A misprint finds the ground as the lowest shape that covers the picture in one color, and in a kind without one goes by what's seen between its marks. Look at it on a pale color set and on a dark one.
- A finish that goes by the picture (its paper, how much it glows) has to change with it little by little. Whatever changes over at once (which plate a color is on, which paper is under it) shows as cracks across a shaded hill, or as a jump in the middle of a loop.
- Try a look on a dozen random patterns and not only on examples: those that came out wrong were a yellow ground taken for paper, dots with no ground and a shaded relief, none of them in the examples.
- Grain made by drawing at random is mush when it's small and gravel when it's large. Each speck needs a size and an edge, and its size has to go by the picture, not by its pixels.
- What's worn or stippled in a repeated tile shows the tile. Strew by a cover that changes across the page and keep every large thing out of the tile itself.
- A finish laid over a moving pattern has to be made once, not once a frame: keep it by all it goes by.
- Specks and dots a whole look rests on vanish in a picture a finger wide. Draw a small picture's coarser, or all the looks look alike.

**Tests and checks**
- A test over all kinds, styles or settings goes past CI's 5 seconds. Split it with `it.each`, or give it a `timeout`.
- **A test earns its time.** Before adding one, ask what fault it alone would find. Draw a picture once and ask it several things, take the fewest throws that show the fault, and look at how long the file takes: the slowest file is how long everyone waits.
- Every setting that takes keyframes needs a `MOVING` recipe where it visibly moves. One whose style ignores it "doesn't move": choose the style for the setting.
- **Turning a single value into a list is a rewrite of what draws,** however small it looks. Draw everything with the code before it and with yours, number for number, with ids counted in the order they come (they're random): each style as it starts, all the settings on at once, moments of a loop, the examples. Then test the list itself: two of each are both drawn, one taken away leaves the others where they were, and a keyframe on the second moves only that.
- The settings a new pattern starts from have no style yet (`variant` is empty). Whatever reads the style itself, and not through `variantOf()`, needs an answer for that.
- A changed fingerprint of another kind means you broke public links. Only throws (grids, random seeds) may change with a new kind.
- **The last check before it's merged:** bring in the newest `main`, then draw everything there already is with `main`'s code and with yours, and compare. Every template at a few moments, a document and a link of every kind, every example, grids from older links, and what `randomPattern()` throws as of the version before. All of it comes out the same, or it isn't ready. The fingerprints hold some of this; shared code (surfaces, the display list, marks) reaches further than they do.
- For each fault found, a test that failed before the fix. "Looks right now" is how it comes back.
- Fingerprints of many moving links take a minute, longer on a busy machine. Run them beside the other tests, not after them.
- To change how settings are kept without changing the drawing (one made a list, say), take every fingerprint before, change the settings and the recipes together, take them again and compare the values under the old and new names. All alike is the proof.
- A recipe whose value happens to end where it began sees nothing. Give what it's tried on enough of the rest for each setting to show.
- What's thrown reaches further than the kind: the grid the patterns page starts with is made of throws, and an end-to-end test samples its pixels. Run all the pattern end-to-end tests after changing colors or ranges.
- When stills change, so do the pictures in the pull request, the thumbnails and the seeds picked by hand. Look at them all again.
- Judge pictures made by the code as it is now: a contact sheet from before the last edit has fooled us.
- **The scaling test draws every kind at two sizes and compares the outlines** (`artboard.test.ts`, through `doc/pictureTesting.ts`). In a group with a mask it looks only at what the mask lets show: a plant that runs over the picture's edge is cut off outside it at another place at another size, where nobody sees it, and the test called that a difference. It also looks for each spot from the piece the last one was by, or outlines of thousands of points take minutes.
- Screenshots of the page: wait for the canvas, open the link the page would, and take the phone's too.

## Done when

- The built site answers: `pnpm build`, then `pnpm exec vite preview`, and `/` and `/patterns` both give a 200.
- The default, the thumbnail and nearly every random throw are good, at the calm end and the full end.
- It loops in every style, something moves in each, and every preset is good on every style or greyed with a reason.
- Older links and grids draw exactly what they drew.
- Every setting it goes by, its own and the shared ones, is an amount of the whole picture or in a list, and it's been checked one by one.
- What has a place in it can be added, dragged and shaped on the picture, with a mouse and with a finger, and still looks good where it's dropped.
- The guide a program reads (`docs/drawing-documents.md`) says how to make a good one, with what you learned.
- Nothing names what inspired it, and no commit or pull request says an AI made it.
