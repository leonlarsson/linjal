# Pixel pictures

The pixel tools, blocks, frames and the pixel look.

## Pixel pictures

Where: `doc/pixels/`, `editor/pixels/`, `ui/pixels/`.

A pixel picture is a shape with `pixels` (`PixelsSchema`), laid across the box of its points, as text is a shape with `text`; so moving, resizing, groups, masks, keyframes, effects, linked copies, undo, saving and sharing need nothing of their own.
A pixel is what it's of, how light it is and which way it faces (`IPaint` in `paint.ts`), and the palette and light say its color (`ramps.ts`, `draw.ts`), so either can change after it's painted.
`layers`, `frames`, `lights`, `colors` and `palettes` are lists with ids and every object is loose: what a later version adds is kept, and a layer of a kind this one doesn't know isn't drawn.

## Kept small and frozen

A layer's paint is boxes of at most 128 pixels, each a list of the looks in it and a base64 string of runs, single pixels and copies of what came just before (`packedPaint()`, `looksIn()`; one kind of number is spare).
A stroke writes only the boxes it touched, and the rest stay the same objects, so undo and copies share them.
Never unpack by yourself: `paintOf()` and `pictureOf()` keep what they unpacked.
A box that can't be read leaves the rest of it empty, and `checkDoc()` says so.
- **Drawn** by the display list as a resolved paint of its own kind (`pixels`), as grain is: unsmoothed on the canvas, rows of crisp shapes in an SVG, a picture with its smoothing off in an animated SVG and a PDF.
  A click on an empty pixel goes through to what's under it.

## Drawing

Where: `editor/pixels/stroke.ts`.

While the pointer is down only the changed box is redrawn and shown through the store's `preview`; the document gets one `commit()` when it lets go.
What's drawn from where one pressed (a `drag` tool), and with Shift the straight part of any stroke, is drawn again from the paint as it was at every move (`drawAgain()`): straight means a slope that comes out clean in pixels (`straightened()`), and Shift and a click draws a line from where the last stroke ended.

## Adding a tool

What a tool is never goes by its name in an `if`.
One that **paints** is an entry in its group's file in `doc/pixels/tools/` (`draw.ts`, `nature.ts`, `light.ts`, `change.ts`): its name, key, hint and search words, what it `takes` (which of size, tip, color, texture, text show in the options bar), and what a dab, a drag or a press does to an `ICanvas`.
What only it can be set to (how tall grass is, whether ivy hangs only from edges) is its `settings`, a list of amounts and switches made in `ownSettings.ts`: the tool reads each by the same object (`amount(c, GRASS_HEIGHT)`), the options bar shows them with a reset, and what's changed is kept by tool (`toolSets`).
As it starts, a setting draws what the tool drew without it, and a unit test finds one that changes nothing.

Give a new tool those it needs from the start.
What a stroke that found nothing says is its `foundNothing`.
What sets it apart it says itself (`isBoxed`, `isCleanLine`, `reach`, `sample` for its picture in the browser), so a new difference is a new field there.
One that does **something else** (selecting, placing blocks, lights, the eyedropper) is a file in `editor/tools/pixels/`, an `IPixelHand` with the events of the editor's own `ITool`, listed in `HANDS` in its `index.ts`.

Either way the rail, the browser, its key, the options bar's name and the status bar's hint follow (`pixelToolInfo()`, `PIXEL_KEYS`); only a tool with a button of its own is named in `PixelRail`.
Whoever gets a press keeps it until it ends, though a key picks another tool meanwhile, and is told when it's put down (`onLeave`).

## Kinds of layer

Where: `doc/pixels/layers/`.

A layer's kind is one entry of `LAYER_KINDS`, an `ILayerKind` in a file of its own (`paint.ts`, `blocks.ts`): how it's drawn, which lamps it brings, what it becomes when the picture gets other frames or another size, whether it's empty, what's wrong with one written by hand.
Drawing, frames, resizing, the checker and the panels ask the table, so another kind is its schema, its file and a line; nothing outside asks a layer's kind but the tools that work on that kind alone.

## Picture layers

Where: `doc/pixels/picture/layerStack.ts`, `editor/pixels/layers.ts`, `ui/pixels/PictureLayers.tsx`.

They're rows of the Layers panel, under the picture in hand, while Pixels is on (`pictureRowsOf()` in `ui/pixels/pictureRows.ts`), and its header's buttons then work on the one in hand; a layer of blocks lists each block in it under its name (picked, reordered by dragging and found by the search there; the layers start folded in a picture with many); Lock empty and Clip to below are the inspector's Layer section.
A block goes behind what it covers, onto that block's layer, by Backward or Ctrl+[ (`withBlocksStepped()` in `doc/pixels/block/blockOrder.ts`). A block built from a model (`solid`; marked 3D in the browser) takes up to a second to make: while a new look is on its way it's shown as it last was (`imageToShow()` in `doc/pixels/block/placed.ts`; files wait for the true one, `whenBuilt()`), and the looks one click away from the one picked are made ahead (`editor/pixels/blocksAhead.ts`). Every such block has `turn` and `tilt` (`viewOf()` in `doc/pixels/block/settings.ts`), which the panel's Rotate button steps. A layer is renamed, locked, copied and merged into the one below (`withMergedDown()`, in every frame, looking as it did; `whyNoMerge()` says why not). `clipsToBelow` shows it only where the first layer below that isn't clipped has something (`baseOf()`), and a painted layer's `keepsEmpty` has the tools change only what's painted on it, through the same mask a selection is.

## Changing a picture

What's shown while something's going on goes through `showLive()`, and what the document gets through `commitPixels()` (`editor/pixels/live.ts`), never a `commit()` of one's own: it leaves a deleted picture deleted, remembers what's drawn already and takes the live picture away.
A press is dropped (the hand's `onDrop`) when the document or the frame changes under it.

## Several frames at once

Where: `editor/pixels/pickedFrames.ts`.

Frames are picked in the strip (Shift+click a run, Ctrl+click one more, or All frames), kept by the editor and not the document, and count only while the frame at the playhead is among them.
What changes paint does it in the others too with `withOthersPainted()`, in the same `commitPixels()`: a stroke is drawn again whole on each frame's own paint (`drawWhole()`, same seed), and what's selected is taken up, moved, flipped and put down in each (`IHeld.others`).
A new command that changes a layer's paint goes through it as well.
Frames that hold the same drawing are changed once.

## Named animations

Where: `doc/pixels/picture/clips.ts`, `editor/pixels/clips.ts`.

A picture's `clips` are runs of its frames with a name (Idle, Walk), made in the frame strip from the frames picked.
`withClipsKept()` keeps each a run as frames are copied, moved and deleted, so whatever changes `frames` goes through it.
They're one kind of the document's [Named animations](animation.md#named-animations) (below), which says how one is picked, played and exported.
Nothing drawn depends on them.

## Quick at any size

A move costs by what it touches, never by the picture.
`ink()` passes over what this stroke has inked, a tip's pixels are worked out once (`visitTip()`), and what's joined is found by one `flood()`.
A tool goes through those and never over every pixel of the picture at a move.
On the village scene a move takes 1 to 3 ms, and filling all of 1024 × 1024 about a quarter of a second.

A frame's picture is kept by what shows in it (`keyOfFrame()`), so a stroke redraws its own frame and no other.

## A brush's tip

Where: `IBrushTip`.

Size, round or square, and hardness, each tool's own (`tipOf()`, `setTip()`).
There's no soft edge in pixel art, so under 100% it thins out in dots.
A tool that says `tip` in its `takes` paints through `inTip()`, and the outline under the pointer (`reachOf()`) goes round exactly the pixels it touches.
Alt and the right button (Ctrl and Alt on a Mac) drags size and hardness with the brush shown in red (`editor/tools/pixels/resize.ts`); a tool that wants a press that would open the canvas's menu says so in `takesMenuPress`.

## The mode

The pixel tools are one tool to the store (`"pixels"`), with what they draw with in `usePixelOptions`.
`isInPixels` says the rail, the options bar and the inspector show them (`PixelRail`, `PixelOptions`, `PixelPanel`), and stays on for the tools both kinds of drawing use (`isForBothModes()`: Select, Artboard, Hand, Zoom); the vector tools' keys do nothing meanwhile, and picking a vector shape brings the vector tools back.
The editor's outermost element says the mode in `data-mode`.
`enterPixels()` and `leavePixels()` are the only ways between (the Vector | Pixels switch, a double click, Escape), and a start can open the editor in it: `startDoc(doc, { then: enterPixels })`, as `/pixels` does.

Drawing with no picture selected makes one across the artboard.
In Pixels the tools' keys go to the pixel tools (`IN_PIXELS` in `useShortcuts.ts`).

## Blocks

Where: `block.ts`, `library.ts`, `blocks/`.

A block is a recipe that draws itself in the picture's palette and light (`docs/pixel-blocks.md` says how one is written).
A picture holds them on a layer of kind `blocks`, each as what it is and never as pixels (`PlacedBlockSchema`: the block, its version, where its foot stands, its throw `seed`, size, side and only the settings that were changed), so it can be changed for good; Turn into pixels paints them into the layer over theirs.
The recipes are a hundred kB, so they're fetched only when a picture holds one or the browser shows (`blockKit.ts`, which nothing imports but `blockLoader.ts`): what draws can't wait and draws again when they're here (`onBlocks()`), and what makes a file or checks one waits first (`blocksFor()`).
A recipe is never changed so that an old throw draws otherwise: `drawings.txt` holds a print of each, and a test compares them.

## Blocks that are built

Where: `solid/`, `blocks/built/`.

A recipe with `solid` in place of `parts` builds a model out of boxes, posts, roofs, beams, balls and rocks (`Model`; x runs down to the left, y down to the right, z up, one unit a pixel along a level edge), and `photograph()` draws it from above on its corner: holes cut out of walls (`hole()`), shadows and hollows, all by one `cast()`, and snow where `letItSnow()` says.
A model that's turned is never built again: it's kept as it stands (`models` in `block.ts`), and the camera and the sun go round it, so what the sky's lights see of it and the texels of its walls are worked out once.
A recipe is therefore not told its angle; what must stay toward the viewer says so (`lamp()`'s `before`).
What comes out is an `IBlockImage` as any block's (what each pixel is of, how light, which way it faces), with how much it darkens the ground (`darkens`) and how much its own lamps light it (`lit`), so palettes and lights work on it and a lamp never shines through its own walls.

The four sides are one setting (`SIDE`).
`kit.ts` has what buildings share (courses, panes, openings, pinnacles).
One takes up to a second to draw, so in the editor workers make them (`buildBlocksAway()` in `render/canvas/builtBlocks.ts`): `imageOfPlaced()` gives null until then, the picture is drawn without it and again once it's there (`onBlocks()`), what makes a file waits (`blocksFor()`), and nothing makes paint of a layer that's still coming (`isComing`).
In a worker, on the server and in tests they're made on the spot.

## Seen from the ground, and landscapes

A built block's `camera` is `corner` (from above) unless it says `front` (`CAMERAS` in `solid/photograph.ts`): from the ground, x to the right, its front towards "-y", as `fairy-castle` is.
A recipe with `scenery` is a piece of a landscape painted by code, as wide and tall as its settings say (`blocks/landscape.ts`, drawn by `scenery/`: `alps`, `crag`, `wooded-hill`, `stand-of-firs`, `alpine-meadow`, `cloud-bank`, `mist`), on an `ISheet`, whose `put()` dithers one shade into the next.
`isMadeByCode()` says a recipe is either; workers make those.
They're for standing behind each other, the furthest first and hazier; a building stands on a `wooded-hill` that goes on well past both its ends, with a second one before it whose trees stand up to its walls, or it looks set on a stone.

Every range's front row must be at the ground (`alps` fades there), or it's a wall of land.
A ramp's sixth number says how late its hue turns, for shadows that stay blue under golden light.

## Land, painted

Where: `editor/pixels/land.ts`, `editor/tools/pixels/land.ts`, `doc/pixels/scenery/area.ts`.

The Land tool's brush makes a cliff, mountains, a wooded hill, a meadow, a road or clouds of what it's been over.
What it makes is a block like any other, with an `area` among its settings (`kind: "area"`, a drawn outline as text, `textOfArea()`) in place of the settings that shape it otherwise (its `replaces`, greyed then).
A stroke goes on with the piece picked or the one of that kind under it, Alt or Carve takes away, and Escape lets go of it so the next stroke starts another.
While it's painted it's made here at each move (`buildHere()`), not by a worker, at most two fifths of the time.

All its noise goes by the place in the picture (`area.left`, `area.top`), never by the piece's own corner, so nothing in it moves as it grows.
For another kind of land: a scenery function that takes an `IArea`, `drawnIn()` among its settings, and a line in `LANDS`.

## What lights a picture

Where: `doc/pixels/block/blockLight.ts`, `editor/pixels/lights.ts`, `ui/pixels/Lights.tsx`.

The picture's own `lights` (a sun, and lights put in by hand), and the blocks that bring one (`recipe.lamp`, or `m.lamp()` in what's built).
A placed block's `light` (`shines`, `strength`, `reach`, not there while it's as it is by itself) says how its own differs, and is no part of its image, so a light is turned down without the block being built again.
A block has one switch for its light, in the Light section of its panel: its own setting (`lit`, `light`; `lightSwitchOf()`) where it has one, which puts the lamp itself out too, else `light.shines`.
The panel's Light in the picture lists all of them, a block's by its name, each with an eye; pointing at a row shows on the canvas where it is and how far it reaches (`pointedLights`).

Never put one of the picture's lights on top of a block that shines: turning the lamp off then leaves its light behind.

## Lamplight has colors of its own

A pixel's place is its color × 8 + its shade, and the same places again, from `warmFrom()` on, in lamplight (`tableOf()` mixes them towards the palette's `light`; a palette of a handful of colors has none).
Take a place apart with `colorOfPlace()`, never by dividing.

## Changing how something is drawn, once people have pictures

What a tool paints is kept as pixels, so a tool can be changed, replaced or taken away and nothing painted with it moves.
A block, land too (what was painted is kept as its outline, `area`), is kept as its id, settings and seed, and drawn afresh, so a change to its recipe changes it in every picture: fine for a better shadow, not for another look.
For that, give the recipe a `revision` and write it on each block that's put down from then on; one without it is the first, so nothing needs converting, and the first drawing stays for those.
A block, version or setting that's renamed keeps its old id, and one that's no longer offered is left out of the browser, never out of the library.

`drawings.txt` and the landscape's fingerprints fail on any change, so none is made by accident.
What a version doesn't know it keeps and passes over.
Menus, panels, layers and tools' places are kept in no document, so they're free to change.

## Placing and moving

Where: `editor/pixels/blockPlacing.ts`.

The block in hand is `usePixelOptions().block`, shown where it would stand; a click places it, a drag a row.
The Select tool picks and drags them (`withBlocks()` in `tools/pixelBlocks.ts`, around the tool itself), and Delete, Duplicate and the arrows ask the picked blocks first.

### Painting over blocks

While any of that goes on only the box it touches is redrawn (`showLive()`), and the document gets one `commit()`.
Painting with a layer of blocks in hand goes on the paint layer over it (`paintLayerFor()`).
With Auto-select off a press moves what's picked wherever it lands, and only Ctrl, Shift, a double click or the Layers panel picks.
A tool that works on what's there (`sees: "thing"`: Recolor, Smudge, Lighter, Ivy and the like) works on the layer in hand where it has something, and else on the blocks seen there (`editor/pixels/under.ts`); a stroke of one that changes nothing says why (`whyNothingAt()`), so a tool never just does nothing.

What it does to a block is painted on that block, and so is any brush begun on the block that's picked: `paints` on the placed block (`doc/pixels/block/ownPaint.ts`), sheets measured from its foot, which `blockAt()` lays into its image, so it's moved, flipped, sized, copied, picked and exported with the block, and Remove paint takes it off.
A block that can be turned (`solid`) or is an outline (land) doesn't take it (`takesPaint()`): there it goes on a layer right over.
While the stroke goes on its paint is a layer of its own in a picture opened up round the block (`openedAt()` and `closedAt()` in `editor/pixels/blockPaint.ts`), so no tool knows of blocks.

### Blocks that turn and change

What a block marked 3D is is said in one place (`ui/pixels/about3d.ts`); they're experimental, and nothing leads with them.
A block can change from frame to frame (`doc/pixels/block/blockFrames.ts`): it's what it is in the first frame, and its `inFrames` say how it is from other frames on, held until the next, as a painted layer holds its drawing.
Where it stands, its size, version and every setting (a 3D one's angle) can differ; its paint goes with it.
Whatever draws or picks blocks asks `blocksInFrame()` for how they are in a frame, and whatever changes one writes through `withBlockChanged()`, never into the stored block, which would be the first frame's; `changesAllFrames` makes the same change in all of them.

Fill in between works the steps out and marks them `isBetween`, so they are worked out again once an end is changed; numbers go as they read (an angle from 0 to 355 is nearly a whole turn), and `withFullTurn()` goes once round without a jump.
A tool that only works along edges says where in its `worksAt`, by the same test its strokes use, and `editor/pixels/edges.ts` marks those pixels on the canvas while it's in hand (`showsEdges`).
A tool's `hint` says what it does, and is shown where it's picked.
What lies under the layer a stroke is on is drawn once a stroke (`IUnderlay` in `doc/pixels/picture/draw.ts`).

### Handles

What's picked has handles (`editor/pixels/blockGizmo.ts`, on the box, handles and hit test every selection has: `gizmoAround()`, `gizmoHandleAt()` in `editor/canvas/gizmo.ts`): a corner resizes, the one over the box turns, Shift in steps; both are a drag like moving is (`goOnShaping()`), one undo step.
A flat block turns by its `rotation` (`turnedImage()` in `doc/pixels/block/turnedBlock.ts`, whose every pixel is a whole one that was there; its paint goes along, `fittedOf()`), a 3D one by its Turn setting.
The block a stroke would stay with is outlined while a brush is in hand (`blockStruckAt()`, `brush.onBlock` of the overlay); a stroke begun in a gap of the picked block counts as begun on it (`isGapIn()`).
Turn all the way (`turnAllRound()` in `editor/pixels/frames.ts`) adds the frames a turn needs where there are few.

What the overlay draws by a store of its own (`useOnionSkin`, `usePixelOptions`) needs the Viewport subscribed to that store, or a switch shows only at the pointer's next move.
- **The browser (`ui/pixels/PixelBrowser.tsx`, `editor/pixels/browser.ts`)** holds what's put down or painted with, by its picture: blocks, textures, palettes.
  Tools and brushes aren't in it: they're on the rail (`PixelRail.tsx`), each group's behind its button, with the brushes someone made (`OwnBrushes.tsx`) under Brushes.
  A tool is a way of putting things down and the browser is where what it puts down is picked, so a new kind of thing gets a tab there, not a panel of its own.
  Its search goes through every tab, versions too, and finds tools as well.
- **Selecting pixels (`doc/pixels/picture/selection.ts`, `editor/pixels/{mask,selection}.ts`)** is one tool with four ways (Box, Ellipse, Lasso, Color; `SELECT_ID`).
  Which pixels are selected is a mask, never the document's; while there is one, every tool paints only inside it (`newCanvas()`'s `mask`).
  What's moved, nudged, flipped, turned or pasted is a piece held over the layer as it is without it, for as long as nothing else changes the picture, so what it passes over isn't lost and each move is one undo step; undo takes the selection back too (`rememberMask()`).
  A piece carries the ids of its colors, so it can be pasted into another picture.
  Edit and Select menu commands ask it before blocks and shapes (`removePixels()`, `copyPixels()` and the rest say whether they were meant for it).
  What's shown while something changes, for strokes, blocks and pieces alike, goes through `showLive()` and `commitPixels()` (`editor/pixels/live.ts`).

## Frames

Where: `doc/pixels/picture/frames.ts`, `editor/pixels/frames.ts`, `ui/pixels/FrameStrip.tsx`.

A picture's `frames` play by themselves, a whole number of times in the document's loop (`lapsOf()`), and `frameAt()` says which shows at a moment (`IPosedShape.pixelFrameId`, which the display list and hit testing read).
The frame that's worked on is the one at the playhead (`frameInHand()`), so there's no second idea of where one is.
A layer holds its last drawing until it has another (`sheetAt()`), and a stroke goes on the one that shows, so a background is the same in all of them; Own drawing gives the layer one of its own there.
A new frame has its own on the layer in hand, a copy or empty.

Anything that changes the list goes through `withFrames()` or `withFrameAdded()`, which keep what every frame shows.
While nothing else in the document moves, the loop's length follows the frames; Length and a file's speed slow the frames as they do keyframes (`paced()`).
Onion skin is the overlay's (`drawOnionSkin()`), so no export has it.
The strip shows once there are two; Add frame is in the timeline's bar.

## Turn into pixels

Where: `doc/pixels/paint/fromPicture.ts`, `render/pictures/turnIntoPixels.ts`, `ui/pixels/TurnIntoPixelsDialog.tsx`.

Object → Turn into pixels draws what's selected, or everything, four times as fine as the pixels, gives each pixel the color most of it has (never a mix, so outlines hold), and dithers only where the drawing's color lies between two.
Its own colors are picked from the whole loop (`mainColors()`) and kept in the picture's `colors`, or a palette's are used.
A drawing that moves gets a frame for each step.
The shapes stay, hidden, under it.

The dialog previews the moment at the playhead through the store's `preview`.

## Where a pixel is

Where: `render/canvas/pixelGrid.ts`, `editor/pixels/pointer.ts`, `ui/pixels/PixelReadout.tsx`.

With a pixel tool in hand the overlay draws lines between the pixels once they're large enough on the screen, a stronger one every eight, and numbers along the top and the left, the pointer's own marked (View → Pixel grid, `showsGrid`).
Pixels are counted from 0, 0 at the top left, as in the data.
The status bar says which one the pointer is on and its color by name.
A new picture goes across the artboard or is a small square (`setNewPictureSize()`): with nothing drawn yet the artboard takes its shape, so an export holds the sprite alone.

The frame strip's preview (`ui/pixels/FramePreview.tsx`) plays the frames by its own clock, only when asked, while one of them is drawn on.

## Text in pixels

Where: `doc/pixels/letters.ts`.

Two faces drawn for this, as rows of dots in the source (tall, and small, which has capitals alone); a letter with a mark over it is the plain one and the mark, so a new language needs its marks and nothing else.
The Text tool puts the words typed in the bar (`letters` in the pixel options) where one clicks, as paint: they aren't text any more after that.
A character there's no letter for is an empty box.

## A px for each pixel

The export dialog offers `1 px a pixel` and its multiples where a drawing is pixel pictures on one grid (`pixelSizeIn()`), for sprites in their real size.
Where only a picture's frames move, a sprite sheet, an animated SVG and (at rates a GIF can hold) a GIF take one frame for each of them (`rateOfFrames()`).
Picture size… (`ui/pixels/PixelSizeDialog.tsx`, `doc/pixels/picture/resize.ts`) gives a picture more or less room (cropped or extended from an anchor, or fitted to what's drawn) or the same drawing in more or fewer pixels, never a mix of two: every frame, block and light comes along, its pixels stay square and whole px, and one laid over the whole artboard takes the artboard with it (`putResized()`).
Scenes (`doc/pixels/scenes.ts`) are whole pictures the browser opens as new documents, written as uses of the tools, textures, blocks and lamps; a test checks they open whole.

Convert to shapes (`doc/pixels/picture/toShape.ts`, `editor/pixels/toShape.ts`) makes the frame that shows one shape with a surface to each patch of color, up to `MOST_SIDES` sides.
Brushes of one's own (`doc/pixels/paint/ownBrush.ts`, `editor/pixels/ownBrushes.ts`) are made of the selected pixels, hold their paint and any own colors in it, and are kept in this browser, not in the document; one tool (`OWN_BRUSH_ID`) draws with whichever is in hand (`stamp`).
Lights (Y, `editor/pixels/lights.ts`, drawn by `render/canvas/pixelLights.ts`, fields in `ui/pixels/Lights.tsx`) puts lamps in the picture and moves them and the sun by handles; lamps show more the darker it is (`daylight`), and paint that's fixed is left alone by all of it until Let light change them (`lightAllPaint()`).

## Pens

A pointer from a pen carries how hard it's pressed and the places it was at since the last move (`IPointer.pressure`, `passed`).
What pressure changes is a list (`penChanges` in `editor/pixels/options.ts`: size, hardness), `penTip()` makes a tip of it, and `strokeOf()` goes from one tip to the next along the stroke.
A pen's other end rubs out.
Once a pen has been used, a finger moves the view among the pixel tools, and a hand resting on the glass while it draws does nothing.

In a test, a pen is Chromium's `Input.dispatchMouseEvent` with `pointerType: "pen"` and `force`.

## For programs that draw

Where: `doc/pixels/paint/written.ts`, `routes/api/pixel-blocks/`, `routes/api/pixel-picture.ts`, `server/pixelBlocks.ts`.

Paint may be written as rows of characters with what each stands for (`PaintRowsSchema`), packed as the schema reads it, so nothing else knows of it.
`/api/pixel-blocks` lists the blocks, colors, palettes and textures from the same data the asset browser shows, each block with a card (`cardOf()`) and a PNG, and `POST /api/pixel-picture` draws a picture without a browser.

### When something is wrong

`plainIssues()` (`doc/checking/issues.ts`) says what's wrong inside a choice of kinds, which Zod alone calls an invalid input.
A new block, palette or texture is in all of it by itself; a new thing to say about one goes on its card.

### The guide

`docs/pixel-art.md` is the one guide a program needs for a pixel picture, served as `/pixel-art.md` with whole addresses: it assumes nothing, so what's added to pixels is added there in the same change, with its default and its limit.
Beside it are the palettes in hex and as charts (`/api/pixel-palettes`), a group of blocks on one sheet with names and sizes (`/api/pixel-blocks/sheet.png?group=`), whole pictures to learn from (`/api/pixel-examples`, `doc/pixels/examples.ts`: `examples/pixels/*.json`, written as rows, and the scenes) and every frame side by side (`?frame=all`).
Whatever's asked for wrongly is refused in words that say what there is, never drawn as something else.
`unknownKeysIn()` (`doc/checking/unknownKeys.ts`) walks the schema, so the checker names any misspelled setting in any document by itself.

To see whether the guide is good enough, give a fresh agent nothing but the address and look at what it makes.

### Pictures the server draws

Where: `server/keptBlocks.ts`.

Pictures the server draws : building a picture's buildings is nearly all they cost (a second or two of CPU time, against a tenth for the drawing), so every route that draws blocks calls `blocksOnServer()` or `buildOnServer()` first, never `blocksFor()`: what's built is kept in the data center's cache (`server/kept.ts`, exact to the byte by `server/builtImage.ts`), and the next picture only builds what's new in it.
An address whose answer is always the same (a block's page and picture, a sheet, an example) is wrapped in `keptAnswer()` with the parameters it goes by, so it's made once; a new parameter has to be named there, or it's ignored.
Everything's kept under a hash of the code it's drawn by (`DRAWN_BY` in `vite.config.ts`: a folder the server's pictures come to depend on is added there), so a changed recipe is never served old and other deploys throw nothing away.

### What's asked for most is drawn as the site is built

Where: `scripts/drawAhead.ts`, a step of `pnpm build` in `vite.config.ts`.

What's asked for most is drawn as the site is built , since a cache still leaves someone in each data center to be first, and an example took a server there up to 13 seconds: the lists, every group's sheet, every block and version with its picture, the examples and the palettes, by asking the routes themselves, and each building built on the way.
Each is a file in `/drawn/` under its key, which `readKept()` reads before the cache (the `ASSETS` binding in `wrangler.jsonc`), so a posted picture finds the blocks' plain looks there too.
A new block or example is in it by itself; a new address whose answer is always the same is added to the list in that script.
An answer that isn't a 200 stops the build.

What nobody could draw ahead (a seed, another palette or scale, a posted picture) is still drawn when asked for.
A request on Workers can't wait for another's work, so nothing on its way is shared there.

## The pixel look

Where: `ui/pixelLook/`, `lib/look.ts`.

In Pixels the whole interface is dressed in pixels: `usePixelLook()` puts `data-look="pixels"` on the page, and `pixelLook.css` gives the tokens of `styles.css` other values (night blue, square corners, one size of letter, buttons lit from above by `--control-edge`).
It names no component, so a new panel wears it by itself as long as it takes its colors, corners and sizes of text (`--text-tiny`, `--text-label`, `--text-value`, `--text-large`) from tokens; something that looks wrong in it has one written out.
Its font is the pixel letters of `doc/pixels/letters.ts` (a character missing there falls back to the usual font), and its icons are the usual ones walked onto grids of whole pixels, one drawing for each size, which `Icon` shows instead.
Both are written by `node scripts/bake-pixel-look.mjs`: run it after adding an icon or a letter, or a unit test fails.

The canvas writes its own chrome with `chromeFont()`.
All of it is fetched the first time Pixels is opened, so Vector costs nothing more.
The `hasPixelLook` preference (View menu, Preferences → Panels; on unless changed) turns it off.

## Where it is

`/editor/pixels` is the editor with the pixel tools in hand, and `/editor` with the vector ones: the address follows the Vector | Pixels switch (`useEditorAddress()`, in place, so Back leaves the editor rather than changing tools), so a reload keeps them and a link to it is a place to draw.
With nothing open it begins an empty picture (`startPixels()`, the start page's New pixel art and File → New too).
`/pixels` goes on to it.
A block that only sways is put down still (`isStill`), since Add frame says the next one is the same; Moves by itself in its Animate section lets it.
- **Add** **a texture** in `textures.ts` and `textureList.ts`, **a palette** in `ramps.ts`; the rail, the bar, the pictures of each and the keys come from those lists.
  A tool changes only the pixels it's drawn over, uses only the palette's colors and never blurs.
  A color or a texture is kept by its id, so an id never changes.
