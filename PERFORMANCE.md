# Performance

What makes the editor and the patterns page slow, what was done about it, and the rules that keep them fast.

**The one rule:** a frame should cost what changed, never what's in the document. Moving the view changes nothing in the artwork, so it should cost almost nothing; editing one shape should cost that shape; anything that runs once per shape per frame, or searches every shape for every shape, will show on a big document.

## Measuring

`pnpm bench` (`e2e/bench/`, its own Playwright config, never part of `pnpm e2e`) drives the editor's store once an animation frame and reads what each frame cost from the browser (Chrome DevTools Protocol's `Performance.getMetrics`): main-thread busy time (script, style, layout, paint and waits on the GPU), script time and frames per second.

```sh
pnpm bench                                                            # the starters, headless
BENCH_TEMPLATES=neon-street BENCH_DOCS=/tmp/stress.json pnpm bench -g editor
BENCH_PROFILE=1 BENCH_TEMPLATES=mona-lisa pnpm bench -g editor        # with a CPU profile of each run
BENCH_KINDS=hexagons,scales pnpm bench -g patterns
```

- **Runs (editor):** `pan` (the view moved 4 px a frame), `zoom` (1% a frame, in and out), `select` (another shape selected each frame), `play` (playback) and `edit` (the first shape moved 1 px a frame through `commit()`, as a drag does), 120 frames each, on starters (`BENCH_TEMPLATES`) and document files (`BENCH_DOCS`).
- **Runs (patterns page):** Size dragged quickly over a fine pattern: 20 steps 16 ms apart, at size 10 on a 1920 × 1080 picture. It says how long the steps took to go through (320 ms at best), when the last one was drawn, and the longest frame meanwhile.
- **Every kind (`-g kinds`):** each kind of pattern made and laid out on a 1920 × 1080 picture, as it starts and in four random throws, slowest first. Run it before and after a change to the patterns' shared code, and after adding a kind.
- **Colors (`-g colors`):** six color sets picked in a row in each family, and how long the page was held, by its long tasks.
- **A big document:** `pnpm doc:build e2e/bench/stressDoc.ts /tmp/stress.json` makes 3,000 polygons with outlines, a tenth glowing, some blended.
- **`BENCH_PROFILE=1`:** a CPU profile of each run, by function: its own time and its time with what it calls. Native canvas calls show by name (`drawImage`, `setTransform`); `(program)` is the browser's own work the profiler can't place.
- **The graphics card:** headless Chromium draws in software. `BENCH_GPU=1` opens a real window with ANGLE on the card. On WSL that needs Mesa's D3D12 driver: `BENCH_GPU=1 MESA_D3D12_DEFAULT_ADAPTER_NAME=NVIDIA GALLIUM_DRIVER=d3d12 LD_LIBRARY_PATH=$HOME/.cache/pw-libs/usr/lib/x86_64-linux-gnu:/usr/lib/wsl/lib pnpm bench` (check `WEBGL_debug_renderer_info` names the card, not llvmpipe). Software and card gave nearly the same numbers before this work, which said the cost was on the main thread, not in rasterising.
- The dev server runs React's development build, which is several times slower than a build: compare runs with each other (before and after a change), not with a budget.
- **Pixels:** a change to how the canvas draws is checked by drawing the same scene (same view, same playhead, set through the store) with the old code and the new and comparing the canvases pixel by pixel in the page (`getImageData`). Expect differences of a level or two where the GPU dithers gradients and blurs (that depends on where on the canvas they're drawn); anything more is a bug. Compare two runs of the old code first: a starter that throws itself at random (Mona Lisa's mesh) differs from itself.

## Results

Chrome on the graphics card (an RTX 4080 through WSL), React's development build, 1440 × 900. Milliseconds of main-thread time per frame; under 16.7 is 60 fps.

| | Before | After |
|---|---|---|
| Neon Street, pan | 28.6 | 0.7 |
| Neon Street, play | 31.9 | 23.8 |
| Neon Street, edit | 48.0 | 30.4 |
| Solar System, pan | 18.1 | 0.7 |
| Solar System, edit | 41.4 | 28.6 |
| Mona Lisa, pan | 40.9 | 0.6 |
| Mona Lisa, edit | 56.5 | 48.3 |
| Spotlights, pan | 35.5 | 0.9 |
| Spotlights, edit | 56.7 | 44.2 |
| Kaleidoscope, edit | 20.3 | 13.3 |
| A striped poster with grain (179 shapes, 39 grain fills), pan | 84.9 | 0.5 |
| The same, select | 87.2 | 5.1 |
| The same, edit | 91.2 | 36.8 |
| 3,000 shapes, 300 glowing, pan | 135.9 | 0.6 |
| 3,000 shapes, zoom | 137.4 | 42.3 |
| 3,000 shapes, select | 141.8 | 6.2 |
| 3,000 shapes, edit | 406.5 | 42.7 |

The patterns page, Size dragged over a fine pattern (when the last step was drawn, and the longest frame):

| | Before | After |
|---|---|---|
| Hexagons | 3,396 ms, 188 ms | 1,163 ms, 84 ms |
| Scales | 4,044 ms, 222 ms | 627 ms, 43 ms |
| Arches | 2,229 ms, 133 ms | 537 ms, 44 ms |
| Bricks | 2,524 ms, 182 ms | 708 ms, 73 ms |

Mona Lisa and Spotlights play about as before: their glows really do change every frame (the scan, the turning lamps), so there's nothing to keep.

Moving patterns played in the editor, in headless Chromium, which draws in software, on four cores shared with other work (1440 × 900, the development build): how many new frames of the pattern are seen a second, of the loop's 24, and all the memory the browser takes at its most. "Before" has every drawing of today but the pictures of finding 18 and the limit of finding 12. While the pictures are being made some show fewer frames than before (for the first seconds Nu Industrial about half as many, Embers fewer than that), since the workers share the processor with the page: with less else running, Embers began at 20 of 20 and Conveyor at 21 of 34. The page can show more than 24 because it draws a light enough pattern between the loop's frames too, which pictures never do. Once the loop is there, the canvas itself is drawn 60 times a second. A pattern the page keeps up with, as Hexagons changing color (26 a second), is left to it and plays the same as before. One that only just does, as Conveyor, may still go over to pictures on a machine that is full of other work.

| | Before | First 5 s | 30 to 45 s | 60 to 90 s | Memory before | After |
|---|---|---|---|---|---|---|
| Isometric city, its traffic (20 s) | 13 | 10 | 14 | 24 | 2,320 MB | 1,780 MB |
| Isometric city, breathing (4 s) | 6 | 5 | 24 | 24 | 4,260 MB | 1,720 MB |
| Nu Industrial, its colors (4 s) | 9 | 5 | 24 | 24 | 3,730 MB | 1,460 MB |
| Heat map, wildfire (16 s) | 6 | 6 | 14 | 24 | 2,320 MB | 1,690 MB |
| Sashiko, mending (18 s) | 7 | 5 | 16 | 24 | 2,360 MB | 1,650 MB |
| Weave with a sheen (4 s) | 1 | 2 | 19 | 24 | 2,230 MB | 1,750 MB |
| Embers (30 s) | 18 | 8 | 20 | 24 | 1,390 MB | 1,560 MB |
| Conveyor (40 s) | 23 | 18 | 19 | 24 | 1,610 MB | 1,440 MB |

## Findings, and what was done

### Per frame: the canvas

1. **The display list was built again every frame,** even when only the view moved (3.6 ms on Neon Street). *Now:* the Viewport keeps it while the document, the preview and the playhead are the same objects, and the faint copy for working inside a group with it.
2. **The whole artwork was drawn again for every pan, hover and selection.** *Now:* once the zoom has rested for a frame, the artwork is kept as one picture of the window and as much again each way (`keptArt` in `render/Viewport.tsx`), put back with one `drawImage` while only the view moves, and made again when the artwork or the zoom changes, or a pan goes past what it holds. It's placed by whole pixels at the same place within a pixel, so it lands on exactly the pixels a fresh drawing would.
3. **Every glowing, fading or blending group was drawn, tinted and blurred on a spare canvas every frame.** *Now:* its pieces are kept (`ILayerKeep`), found by a hash of what it draws (`lookOf()`: its items and glow), not by the group object, which is new each frame. So a still glow is put back while something else is edited or plays. A group is kept only once it has looked the same at the same zoom two frames running, so what moves every frame, or anything while zooming, isn't made only to be thrown away (zooming made a canvas per glow per frame until this rule: 101 → 42 ms on the stress document).
4. **A group of one plain fill went through a spare canvas** to fade or blend. *Now:* it's drawn straight onto the canvas with its opacity and blend mode: only overlapping parts (a stroke over its fill, seams) need drawing together. The same goes for a group of one line, since a canvas draws a line as one thing however it crosses itself: pictures of hundreds of blended lines draw twice as fast.
5. **Grain tiles were made again every frame** on a picture with more than 12 grain looks (the striped poster has 39, each a step stronger): 256 × 256 pixels worked out in script each time. *Now:* 64 are kept.
6. **Every item saved and restored the canvas.** A pattern's thousands of cells each did `save`, `setTransform`, `restore`. *Now:* a run of items saves once, and only an item with a clip saves its own.

7. **A path of many points was handed to the canvas point by point every frame.** A tapered Flow pattern's outlines are a hundred thousand points, and panning it on the patterns page hitched at about 260 ms a frame. *Now:* a path of at least `KEPT_PATH_PIECES` pieces is traced once into a `Path2D`, kept with the path (`keptPathOf()`, a `WeakMap`), and filled or stroked from that while the display list is kept: a steady 60 fps. The editor's bench is unchanged, since a list built anew each frame (playback) traces each large path once either way.

### Per frame: building

7. **`lightReachOf()` searched every shape for every shape,** for every shape, even ones that aren't lights (4.8 ms a frame on Neon Street). *Now:* the reaches are worked out once per shapes array (a `WeakMap`), and only for spotlights.
8. **`pathOfGroup()` searched the groups list at every step.** *Now:* groups are found by id through an index kept per frozen groups array.
13. **The surfaces of every shape were found, also of one that fills none.** A Guilloche is thousands of points in lines that cross everywhere, and finding the areas between them took twice as long as the rest of its display list. *Now:* `topologyOf()` finds surfaces when they're first asked for, and the display list asks only for a shape with a fill.
23. **A moving Engraving was worked out from nothing for every frame:** Moorings is 97,000 places along its lines, and asks 160,000 times what hides one. *Now:* less than half the time, and not a digit of what's drawn differs, so links keep their version.
    - **Rows of numbers:** a line is cut into rows the next one uses again, an ink's points and edges are made straight from them, and lines that are points in a row (`isPlainLines()`) are outlined without looking one up by its id.
    - **It stops looking** once nothing else can change the answer. What a quick reckoning rules out by more than `SURELY` is out; what's closer is asked for exactly.
    - **What stands still is made once** (`keptByKey()`), three pictures' of it at the most: the lines on the things under a sky that drifts, or how the cloth lies while the light goes round.
    - **The page opens a worker's frame four times as quick:** `readPath()` takes each kind of piece by itself, 3 to 4 ms for 67,000 pieces, not 12 to 16.
    - **Measured:** a 1920 × 1080 frame's shapes and display list, in Node on a busy computer: Moorings 345 to 160 ms, Lamplight 475 to 155, Open water 325 to 120. Played on the patterns page with every thread held to a quarter of a core (drawing left out, which a graphics card does), new pictures a second: about 3 to 6, 2.5 to 5 and 4 to 7.5. A 6-second video at 60 a second on two cores: 90 to 59 s, 104 to 67 and 78 to 51; about half of what's left is drawing and packing it.

### Per change: the interface

9. **The timeline scanned every track for every shape,** several times per render, on every edit (5 ms a frame on Neon Street). *Now:* tracks are indexed by owner once per tracks array, the selection is a `Set`, and a group's members come from one walk.

### The patterns page

10. **The picture was made on the main thread inside React's render,** about 150 ms for a fine pattern, so a dragged slider waited for every value. `useDeferredValue` didn't help: one render is one unbroken piece of work. *Now:* after the first, one pattern's picture (its shapes and its display list) is made in a Web Worker (`render/patternWorker.ts`, `usePatternList()`): the slider moves at once, and the picture is made for the latest value whenever the one before is done. `doc/` has no DOM, so the worker runs the same code.
12. **A moving pattern is made again for every frame** (its size or its noise changes, so its shapes do). *Now:* the page hands `usePatternList()` its loop (`render/patternLoop.ts`), and up to four workers make the frames in turn, starting as far ahead of the playhead as one takes to make; what's made is kept, so the loop plays again from that alone. A fine 1920 × 1080 Contours drifting went from 7 pictures a second to 13 on the first pass and 23 on the next. It plays at up to 60 a second: where the workers can't keep up, every second, fourth or eighth frame is made first, evenly spaced (`strideFor()`), and those between once the loop is whole; the last of them, which make 60 of 30 a second, by one worker alone, since all of them at it held up what was playing. The frames take 256 MB at most (64 on a phone or a small computer), as numbers half as long as the page works in, and past that those the playhead has just passed make room for those it comes to. While something in it is dragged every step is another loop, left before its first frame was made, so a paused pattern showed nothing of a drag until the pointer rested (0 of 50 steps, now 49): the first frame of a loop since left is shown while the loop in hand has none, and one that's held makes only the frame it's held on, two at a time, until its settings have rested (`LOOP_REST_MS`). In a document, `withPatternsAt()` keeps the shapes made for each set of posed settings, so a light pattern's loop played again makes nothing, and the scene and the display list share one making per frame; it keeps 400,000 points of them at most, which is a loop of a light pattern and the last few frames of a heavy one (it kept 360 frames whatever they held, over half a gigabyte of a city). Pixel art's rows are one entry in the display list (`"R"` in `doc/path.ts`), and a kind that moves in steps (`flowSteps`, Pixel land's 192 a turn) has frames that are alike, which are made and drawn once: a loop of 24 seconds is 192 light frames, not 720 of seventy thousand pieces each. About half the rows of one step are those of the step before, and a shape made of those is given the very points it had (`shapesOfPixels()`), so what was packed from them is found again.
    - **The whole patterns page was drawn again for every frame that played:** its top bar and every field of its settings, half of the page's time at 30 frames a second. *Now:* where the loop is, is a clock of its own (`IPlayClock`), which only the picture and the play bar follow. The settings follow it about four times a second (`followedTimeOf()`), since numbers can't be read any faster. A hundred lines of Ridgelines' Waves in 1920 × 1080 went from 24 pictures a second to 53, in headless Chromium, which draws in software.
    - **Ridgelines' Waves worked out the whole land for every frame, though only the waves run.** *Now:* how rough each line is, how it trembles and how much of the waves the land takes there is kept by line while the settings are the same but for how far the waves have run (`stillLinesOf()`): 30 ms a frame, not 148.
11. **Corners were matched by string keys,** up to nine per corner (`outlinesParts()`), and contours found each edge's points with `find`. *Now:* number keys and a map. The pattern fingerprints are unchanged.
13. **Every frame of a moving pattern was made, copied and drawn whole, though most of it stood still.** An Isometric city with its traffic moving is 32,000 points, of which 4,700 are new in a frame, and all of them were made, copied and traced again for each. *Now:* four things, each by keeping what's the same. The picture's document takes the shapes as they were made (`docOfPicture()`): read through the schema again, every point was copied, so nothing kept by its array was ever found. The display list keeps what it works out from a shape's outlines alone (`outlineOf()`: its index, box and one path for a fill that's one across it), so another color costs next to nothing. A worker sends the page each outline once and names it after that (`render/patternWire.ts`), and the page keeps a loop's frames as runs of numbers, what stands still once for all of them. And a canvas that plays puts a long run of shapes that have stood still for some frames back as one picture (`IStillRuns` in `render/drawCanvas.ts`), which is never done for a picture that doesn't move or an export, since it can be a few 255ths off along an edge. The page also drew each frame twice, once as the playhead moved and once as the frame's list came; now it draws when the list does.
14. **Working a pattern out went by ids and copies.** Finding the surfaces of a mesh looked its points and edges up by id at every step, corners and sides that coincide were found by words put together for each, every point went through the schema (Zod) and was copied, and a color was read from its hex each time it was blended. *Now:* what's worked out goes by numbers (a point is its place in the list; a pair of numbers finds a third in `pairTable()`, `lib/maps.ts`), and only what comes out has ids again. A pattern's points and edges stay the ones it made (`newShapeOf()`), and a noise field's values and the colors read are kept. Over all the kinds that took a good third off the processor time, and more off the kinds of many cells and marks.
15. **The kinds' small pictures were drawn on the page,** one a frame, all of them again for every color a drag passes over: Heat map's alone held it for 180 ms. *Now:* a worker draws them (`drawKindSoon()`), each as last asked for when its turn comes.
16. **Every worker script held all the kinds,** 250 kB each to load: one for the picture, one for the gallery, one for the variations. *Now:* one script answers for all of them (`render/patternWorker.ts`, started by `startPatternWorker()`), and small pictures share one queue (`render/workerPool.ts`): up to three workers, or the page where there are none.
17. **Finishes draw the picture several times over** (a misprint in its own inks once per plate, a glow once more, then grain and light across all of it), so a fine pattern took two to nine times as long to draw with them, and a finish's slider or grain that lives drew all of it again. *Now:* what doesn't change isn't made, handed over or drawn again: `listOfPicture()` keeps what's under the finishes and `withFinishes()` each finish's own groups, the worker hands over only new ones (`render/patternWire.ts`), and `drawRested()` keeps the canvas up to the first group that changed, puts it back while the view moves and draws at a third of the size while a picture that holds the page up more than 150 ms keeps changing. Setting a finish over a fine weave went from 2 s a step to 25 ms, in software on a busy machine; dragging the weave's own Size holds the page up less than without finishes, which draw it sharp each time.
18. **A picture that's slow to draw held the page up at its first sharp drawing**, once per look clicked: up to 3.3 s for a misprint over a fine weave. *Now:* on the patterns page a still picture with finishes, or one `isHeavy()` says has a lot in it (its pieces of outline and marks, gradients counted twelve times), is made and drawn by a worker (`paintPicture.ts`): coarse first, then sharp, the latest asked for always before anything finer. The page gets a picture and only puts it down, and moves it while the view moves (`usePainter()`); it's never sent the list, which for a fine weave takes a good part of a second to hand over and read. Clicking down the eight looks, the longest hold-up went from 3.3 s to 0.15 s on the same weave, and dragging its Size under any of them from 0.65 s to 0.1 s, in software on a busy machine. A loop that plays is still drawn by the page, from the lists it's kept as: its frames as pictures would take gigabytes.
24. **Added light costs more than twice as much as plain color.** A Scanlines with every stroke added (`screen`) took about 2.2 times as long to draw as one with its strokes drawn plainly, in headless Chromium, which draws in software. *Now:* only strokes that lie over each other, and their halos, are added (`areCrowded()` in `doc/patternScanlines.ts`). And rounded marks under 3.5 px wide are drawn with eight straight sides (`SMALL_MARK` in `render/drawCanvas.ts`), about twice as fast as with curves and the same to look at; exports to SVG and PDF keep the curves.
25. **A tube screen over a picture reads all of it for every frame.** *Now:* it's read into a grid of two to four places a row and no finer (`lightOfPicture()`), a shape costs by the part of the grid it's in, a clip is held only as large as its own area and no more than 24 of them (hundreds of clipped parts would else take gigabytes), and a screen has at most 130,000 strokes, its rows no finer than that has room for (`finestScreenSize()`, where its slider starts). How bright a cell's strokes are for each color is read off a table made once per kind of cell (`screenColorsOf()`), never worked out per cell. Its halos are one blended layer of level bars, each in the color its cell's strokes make together: a halo to a stroke, added a step of light at a time, was seventeen layers and nineteen twentieths of the drawing. Reading a picture and making its strokes takes 0.1 to 0.35 s on a busy machine with four slow cores, a fine weave 1.1 s; a still picture is read once.
22. **Each color set is a picture of the pattern in hand,** some twenty of them for each change. *How it's kept cheap:* one worker draws them all, one after the other, once the pattern has been left alone for a third of a second and only while they're in view, and what's asked for and out of date is let go. They're made from the picture at 960 px across, everything in it as much smaller, which takes a half to a third as long as at 1920 and looks the same so small.

### Drawn by the graphics card

A pattern that plays on the patterns pages is drawn by the graphics card itself (`render/gpu/`), not by the canvas. The canvas works every outline out anew each frame: a rain of 7,000 characters is 7,000 outlines, and each glowing group has a canvas, a blur and a stamp of its own. The card is told where things are and does the rest.

- `encode.ts` turns a display list into steps and one array of numbers, with no DOM. `play.ts` runs them, and `drawPlaying.ts` is what a page calls.
- Areas are drawn into the stencil and then covered, so no outline is cut into triangles. Characters come from a sheet each is drawn on once (`markSheet.ts`). Fine lines are worked out per pixel, up to three px wide. A glow is blurred on a small picture.
- Stills, paused frames and exports are always the canvas's own. So is a frame with something the card isn't taught (`encodeFrame()` gives null), and all of it where there's no card, or one that's too slow to help.
- The two must look alike. Of the 138 moving examples 137 are drawn by the card, and compared with the canvas pixel by pixel the mean difference is 1 to 4 of 255 for most, along edges. The finest engraving differs the most.
- The workers that make a loop's frames encode them too (`cardScale`), and send that in place of the list. Encoded on the page, it cost more than the canvas did for everything but characters: 85 ms a frame of Loom on a fast graphics card, where the canvas took 26.
- A frame goes over packed (`gpu/packed.ts`): its steps as one run of numbers, handed over rather than copied, and an outline that's only sent when it changes. Sent as objects, reading Loom's 2,400 steps kept the page at 15 frames a second with nothing drawn at all.
- **Frames between are worked out, not made (`gpu/glide.ts`).** Where a loop can't be made in time, a worker makes a row of five frames, four or eight apart, and works out those between by the curve through three of them: under half a step in 255 off for glass lights, for a hundredth of the time. It's only done where the outlines stay the same and all of it moves evenly; three gaps in a row that can't be, and the loop is made frame by frame. Glass lights, light bars, weaves, waves and most of Figures do. Engravings, dithers, flows and most split colors draw other outlines each frame, so for those the only way is to make a frame cheaper.
- A kind that keeps its outlines from frame to frame (the same shapes, in the same order, with as many points) plays smoothly however long a frame takes to make. Mind that when writing one: fade a thing to nothing rather than leaving it out.
- More workers don't help past a point: from four to six on eight cores, each frame took half as long again.
- What's held is drawn by the canvas, from a list made once it stops.
- `/patterns/speed` plays heavy examples both ways and says what each step takes on that computer. Making the frames is what most of them wait for.
- A new look in the display list is taught to `encode.ts` too, or it plays on the canvas.

### A document that plays

19. **Closing a loop of a path cost by the whole path so far,** since the browser measures all of it each time: a path of a few thousand loops, as Nu Industrial's marks are, took 140 to 230 ms to trace and the drawing itself 10. *Now:* `tracePath2D()` traces 32 loops at a time and puts the pieces together, and a large mask is kept as one path too. Not a pixel differs, on the canvas and in exports alike.
20. **A busy moving pattern was made and drawn on the page for every frame,** 100 to 700 ms each, so it played at 2 to 7 frames a second and nothing else in the editor could be used meanwhile. Making and drawing cost about as much as each other, so both had to leave the page. *Now:* workers make and draw a whole picture of each frame (`render/patternFrame.ts`), and the canvas puts one picture where the pattern is. How it goes:
    - **When:** only while the playhead moves, and only once the page has been found too slow (it shows fewer than four of every five of the loop's frames, two looks running, or one frame takes it three times what there is for it). A pattern it keeps up with plays from its shapes as before, as smoothly as the screen goes: workers would only take from what it has. For another, pictures are made ahead while the page goes on drawing it, and they take over once they come to as many frames a second as the page shows at its best. Until then the workers are given only as much to do as leaves the page nearly as quick as it was without them (`timeOwn()`), which matters where the machine is busy with other things. Only a pattern that takes the page over 0.4 s a frame, when nothing else can be done there, is taken over at once, with a frame the page draws itself now and then until the first come. Once the playhead has stood still for 0.3 s, or the canvas is pressed, everything is drawn from its shapes; exports never see a picture. A pattern stays on the page too where a picture can't stand in for it: a shape of it is keyframed by itself, hidden by hand or lit by others, or something else follows it (`standingPatternsOf()`).
    - **What's shown:** the frame at the playhead, or the latest made up to 16 frames before it, or the last there was. The playhead and everything else in the document never wait. The first time round there may be time for only some of the frames: every second, fourth or eighth one is made then, evenly spaced and far enough ahead to be there in time, and those between as the loop goes round again. How soon the whole loop is there goes by the machine: its frames times what one takes (0.1 to 0.3 s for a busy pattern, a second for a sheen on fine strands), over three workers.
    - **What's kept** (`render/patternFrameStore.ts`), by the pattern's settings at that frame and by the scale and the part it was drawn at: open pictures for the next dozen frames, 64 MB at most, and packed ones for the loop, 128 MB at most, both for all of a document's patterns together. On a phone, or a computer whose browser says it has 4 GB or less, that's 24 and 48 MB, and two workers in place of three.
    - **How it's packed:** as PNG, exactly the same pixels, where the loop fits as that. Where it doesn't, what's inside the pattern's box as JPEG, since nothing shows through it, and its rim as PNG; or all of it as WebP where something does show through. That's a third to a tenth the size, and hard to tell from the pattern itself. Where it still doesn't fit, it's made with 0.7 pixels to the canvas's one along a side, and only then is every second frame kept, or fourth, and those between made again each time. JPEG and not WebP where it can be: packing takes 10 to 20 ms, where WebP takes over 100 and would halve what the workers make.
    - **When it's thrown away:** another document is opened; past the limits, what's of settings no longer in use first, then of another zoom, then what the playhead gets to last. Nothing else throws any of it away: not an edit elsewhere, nor to the group (its place, opacity and masks are put on the picture as it's drawn), and undoing a change to the pattern finds the frames of before. The workers and the open pictures are let go ten seconds after anything last played, and as soon as the page is out of sight; on a phone every picture is then, since a browser short of memory closes such a page first.
    - **The zoom:** while it changes, the pictures there are stretched; 0.15 s after, they're made for the new one, the pattern whole or, where it's much larger than the canvas, what's in view and some way round it. At the zoom they're made for, each of their pixels is one of the canvas's: the same as the shapes give, within 2 in 255, unless it's packed smaller. A pattern that's turned, or glides between pixels, has slightly softer edges until it rests.
21. **The pattern dialog drew all of its fields again for every frame that played,** which held the page the whole time. *Now:* its settings follow the playhead four times a second while it plays (`panelTimeOf()`).

### Pixel pictures

- **Turning a 3D block drew the whole picture again, all its layers, for each angle.** *Now:* a picture is drawn again only in the box where something standing in it looks different (`partToRedraw()` in `doc/pixels/redrawn.ts`), what lies behind that kept while only it changes, and its canvas takes the same box. A test holds that to the picture drawn whole.
- **Each angle waited for a worker.** *Now:* while a block is looked at, its rough looks from the other angles are made ahead, the nearest first (`makeOneAhead()`, kept small in `doc/pixels/turnsAhead.ts`). What was asked for before the look that's shown is never shown after it, or the block turns back and forth.
- **The outline round what's picked was found through a set of its pixels as text.** *Now:* straight from the image, a line of it at a time (`sidesOfGrid()`).
- **The layers' small pictures followed every step of a drag.** *Now:* they follow once it rests.

### Exporting

22. **An export made and drew every frame on the page, one after another,** so a heavy pattern took minutes (Engraving's Moorings about a third of a second a frame) and held the page up the whole time. *Now:* workers make and draw the frames, several at once, and the page puts them in the file in order (`render/exportFrames.ts`). How it goes:
    - **When:** the page makes the first frames itself. Where one takes it over 30 ms and what's left over 2 s, it starts workers, one fewer than the computer has cores and eight at most, and goes on by itself until the first of theirs comes. Workers that turn out slower than the page was are let go of, which happens on a computer that's busy with other things.
    - **What it holds:** two frames ahead for each worker, 128 MB of pixels at most, each let go of once it's in the file. After an export is cancelled no worker is left, and four in a row left the memory where it was.
    - **The same frames:** GIFs, sprite sheets and animated SVGs came out the same to the byte with workers and without, and so did every frame handed to the video encoder (the video's own bytes differ from one export to the next, workers or not). Where a worker's canvas would draw otherwise it sends the list, and the page draws it (`render/workerDrawing.ts`).
    - **Measured:** 2 s of Moorings as a 1920 × 1080 video at 60 a second, in headless Chromium on four cores. The page's own thread worked 49 and 52 s before, 9 and 11 s after, and each of the three workers 14 to 18 s. By the clock it was 84 s before and 52 after, then 78 before and 82 after: other programs kept all four cores busy meanwhile, so those say little of a computer with cores to spare, and that workers save nothing on one without.

### Turned

23. **Tens of thousands of level rows took six times as long once they were turned** (a round Spectrogram going round, 0.3 s a frame in headless Chromium, 0.08 now): upright, a browser fills them as boxes, but at a slant thousands of them in one path cross every line of the picture. *Now:* turned rows are drawn 256 at a time (`rowPartsOf()` in `render/drawCanvas.ts`), each lot beginning with the row the last one ended on so no hairline shows between them, about three and a half times as fast. And a pattern that moves only by its own settings no longer has every point of it measured each frame for the middle of a group that isn't moved (`poseGroups()`).

## Found, not fixed

- **A fine weave misprinted in its own inks is slow to draw sharp**, away from the page, and its SVG is large (15 MB, against 1.5 without): each plate is the whole picture again, in other colors. In three inks (`inks: "three"`) the picture is drawn once and laid down three times, about twice as fast, and its SVG is 1.9 MB.

- **A pattern's facet shading is thrown anew each time it's made:** each surface strays by a hash of its key, and a pattern's keys are made of random ids. The same settings give slightly different shades, and a dragged slider makes them shimmer (TODO.md).
- **Mona Lisa throws its mesh at random each time it's made,** so the template differs from one visit to the next.
- **A worker's canvas in Chrome doesn't smooth the edge of a mask** (`OffscreenCanvas`: no half-covered pixels along a clip, where the page's has them). Exports leave such frames to the page; the other pictures workers draw have slightly jagged edges there.
- **A pattern that moves a few steps a second is made again for every frame of an export by workers,** though many are alike: each worker keeps only what it made itself, where the page made each step once. Pixel land's Mountain lake gains less by workers for it.
- **What's left is mostly the browser drawing:** blurs, `drawImage` of glow layers, and paths with many points. Spotlights and Mona Lisa play at about 25 fps on a fast card because their glows change every frame.
- **Weave's Herringbone with a sheen draws slowly** where its strands are fine: hundreds of wide see-through strokes over each other, a third of a second in software. Fewer strokes would look different. Workers draw it while it plays, so the page is free, but the first times round show only a few frames a second.
- **An Isometric city that breathes is built again for every frame,** nearly 200 ms of processor time, spread over everything a city is. Workers make its loop ahead of the playhead and keep it, on the patterns page and in the editor, so it plays smoothly once the loop has gone round a few times.

## Rules

- What only the picture needs for every frame that plays isn't state of the page: it goes by the loop's clock (`IPlayClock`), or every panel is drawn again with it.
- A pattern that moves should hand back the very `points` and `edges` of what stands still in it, frame after frame (as `patternCityBuilt.ts` does): everything after it goes by those arrays.
- Don't search every shape (or group, or track) for every shape. Index once per array: documents in the store are frozen and replaced, never changed in place, so a `WeakMap` keyed by the array is always right (`lightReachOf()`, `pathOfGroup()`, the timeline's `keyedTracks`). A draft inside `commit()` isn't frozen: search it.
- Ids are for what's kept. While something is being worked out, a point or an edge is its place in the list: a typed array instead of a `Map` of ids, and no text put together to compare two places. A pattern's own shapes are made with `newShapeOf()`, never `newShape()`, once their points and edges are there.
- Keep what didn't change, keyed by what it's made from, and check it's used only where it gives the same pixels: the same zoom, the same place within a pixel. Exports keep nothing. What's kept is limited by how much it holds (points, bytes), never by a count of frames alone: a few hundred frames of a heavy pattern are gigabytes.
- Don't keep what changes every frame: keep a thing once it has looked the same twice. A cache that misses every frame costs more than none.
- Measure the old code and the new on the same machine in the same session, and compare pixels before and after any change to drawing.
- Heavy work that the interface waits on goes to a worker when it's pure (`doc/` is), with the first result made at once so nothing shows empty. Pictures can be drawn there too (`render/smallPictures.ts`, for the queue in `render/workerPool.ts`; a new sort of picture is one more kind of work there, never a worker script of its own): `drawCanvas.ts` makes its spare canvases with `spareCanvas()`, which works in a worker, so never `document.createElement("canvas")` in it.
- A new kind of thing drawn per surface or per cell is measured on a fine pattern (`pnpm bench -g patterns`) and on the stress document.
