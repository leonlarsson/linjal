# Tools and the canvas

What the tools of the editor do to a drawing.

## Add a tool

Its id in `TToolId` (`editor/store/store.ts`), a file in `src/editor/tools/` exporting an `ITool` (its name, key and hint, pointer handlers that read and write the store, a cursor, optionally what it draws on the overlay), listed in `TOOL_RAIL` (`editor/tools/index.ts`), with its icon in `TOOL_ICONS` (`ui/tools/ToolRail.tsx`) and its settings, if any, in `ui/tools/OptionsBar.tsx`.
The tool rail, the shortcut, Help → Keyboard shortcuts and the status bar's hint pick it up.

## Auto-select

Where: `selectsOnClick` preference, the switch in the Select tool's bar.

On, a press with the Select tool selects what's under it; off, a press moves what's already selected wherever it lands, Ctrl selects for that one press, and Shift and double clicks work as ever.
A shape that lies over everything in a starter (a vignette) is locked there, so clicks reach what's under it.

## Rulers and guides

Where: `render/canvas/Rulers.tsx`, `editor/commands/guides.ts`.

The rulers are two small canvases along the top and left of the Viewport (after the main canvas in the page, placed by a grid, so the main canvas stays the first `canvas`), in the artboard's px from its corner, with numbered ticks 1, 2 or 5 times a power of ten apart (`rulerStepOf()`).
A drag out of one makes a guide (`startGuideDrag()`, which listens on the window until the pointer lets go: whole px, the grid with Shift, removed when let go off the canvas; a press that doesn't move leaves it where it is, and a double click opens `ui/dialogs/GuidePositionDialog.tsx` to type its position); the Select tool takes hold of a guide before anything under it (`guideAt()`, asked by the Viewport before the tool).
Guides are the document's (`doc.guides`, `GuideSchema`: an axis and a position), written through `commit()`, and drawn by the overlay only, so no export shows them.
Snapping asks two functions: `snap()` puts a point on a guide after points and edges and before the grid, each way by itself, and the Select tool lands a side or the middle of the box around what's moved on one (`snapDragToGuides()`), and the side that's dragged when it resizes (`snapResizeToGuides()`, which reads the side off the box as it would be, since a shape at an angle doesn't grow by as much as its handle is dragged).

Whether rulers and guides show, whether guides are snapped to and whether they hold still are preferences (`showsRulers`, `showsGuides`, `snapsToGuides`, `locksGuides`; View menu, Shift+R, Ctrl+;).
Under 900px wide there are no rulers (the Viewport's `hasRulers`), so the canvas keeps the room; guides still draw and snap.
The options bar's Snap to grid button shows the grid while it's on and hides it when it's off; View → Grid shows it without snapping.

## Resizing the artboard

Where: `doc/artboard.ts`, `editor/commands/artboard.ts`, `editor/tools/artboard.ts`, `ui/inspector/ArtboardSettings.tsx`.

Every way of resizing is a box on the page as it is now, which `withArtboard()` makes the artboard: everything drawn moves by minus the box's corner, so the artboard's corner is always 0, 0.
A preset that leaves the artboard's edges off the canvas, or makes it a speck there, is followed by a zoom to fit (`fitArtboardIfLost()`); a size typed or dragged isn't, since the view would jump under it.
The size fields and presets go through `setArtboardSize()` (the box held at `toolOptions.artboardAnchor`; a run of typing or scrubbing starts over from the document as the run began at every step, so passing through 1 px on the way to 1280 rounds nothing away, and `setArtboardOptions()` ends the run), the Artboard tool's drags and the two fits (`artworkBox()`: what's drawn through the whole loop, by `drawnBoxOf()` in `doc/geometry/drawnBox.ts`) through `setArtboard()`.
Such a commit says where the artboard's corner went (`corner` in `commit()`'s options), and the store moves the view with it, on undo and redo too, so the artwork holds still on screen.

While the tool drags, only a frame is drawn (`editor/canvas/artboardFrame.ts`, drawn by the overlay); the document changes once, when the pointer lets go.
A pattern that fills the artboard is made again from its settings for the new size, its cells keeping theirs, unless it was changed by hand (`patternsFillingArtboard()`), which the user is told.
Scale artwork is `scaleDoc()` (`doc/scale/scaleDoc.ts`), which multiplies every length in the document: **a number added to the schema has to be put in its `LENGTHS` or its `NOT_LENGTHS`** (is it measured in px?), or a unit test fails.
`e2e/artboard.spec.ts` holds a scaled document to the original exported at that scale, pixel by pixel.

## Extras

Where: `showsExtras` preference, View → Extras, Ctrl+H.

Off, the Viewport doesn't draw the overlay at all, so the canvas shows the artwork alone (as it does while playing) and every tool still works; guides then aren't grabbed or snapped to.
The rulers stay, being outside the canvas.
The options bar says "Extras hidden" while it's off (`ViewNotes`), with a click to bring them back, since a selection nobody can see is confusing.

## Dragging a size on the canvas

Where: `editor/tools/sizeDrag.ts`.

Alt and the right button (Ctrl and Alt on a Mac), held with a drawing tool, changes its size sideways and one more setting up and down: width and smoothing for the Pencil, size and spacing for Dot, line width for the Pen and the shape tools (`DRAGS`; a new drawing tool with a size gets a line there).
With the Pencil and Dot (`startsAnew`) it's the brush alone: what's drawn already keeps its size, and what's drawn next is a shape of its own.
With the others it also writes the shape being edited when what's drawn next goes into it (`shapeDrawnInto()`), as one undo step.
Escape puts it back.

The overlay's `brush` shows it in red with both numbers.
A tool that wants a press that otherwise opens the canvas's menu says so in `takesMenuPress`.

## Zoom to selection

Where: `zoomToSelection()` in `editor/canvas/view.ts`, Shift+2, View menu, the zoom menu, the target button beside the layers' search.

Centers the view on the box around what's selected, as it is at the playhead, no closer than 8×.

## What the canvas shows

Where: `editor/canvas/shown.ts`.

Solo (`soloIds` in the store, read with `soloOf()`) and Outline view (the `showsOutlines` preference) change only what the canvas draws and what a click on it finds: `shownDocOf()` gives the document with the other shapes hidden, or with every shape as a hairline and nothing filled, the Viewport draws that, and `pickableAt()` hit-tests it and hands back the shapes as the document has them.
Nothing else reads it, so panels, commands and exports work on the real document.

## Gradient stops in the panel

Where: `ui/inspector/GradientStops.tsx`) and the gradient editor (`ui/inspector/gradient/GradientEditor.tsx`.

The panel's strip zooms, steps and drags stops; its expand button (or a double click on it) opens the editor, a wide dialog beside the artwork with a strip to zoom with the wheel, an overview, a list of every stop, several stops picked at once (`pickedStop` in the store is the main one, the one the canvas shows), and the tools in `doc/look/gradientStops.ts` (`simplifyStops()`, `spreadStops()`, `moveStops()`, `adjustColor()`, `recolorStops()`, which is what the colour picker does to several picked stops: each takes the hue chosen and the main stop's change of saturation, brightness and opacity, worked from the stops as they were when the drag began, `colorAtOffset()`, which blends as canvas and SVG draw, channel by channel).
Its edits go through the same `onChange` as the panel, so one visit is one undo step.
Stop handles take no focus (the list is how the keyboard reaches a stop), so the editor's own keys (arrows, Delete, Ctrl+A, registered on the editor with `target`) work while one is held, and they stop there instead of reaching the editor's shortcuts; and handles are stacked by `z-index`, never reordered, because moving an element ends the pointer capture of a drag on it.

## Gradients on the canvas

Where: `editor/canvas/gradientHandles.ts`, `editor/tools/gradient.ts`.

The Gradient tool works on the fill of the one selected shape, or on a surface's own fill once that surface is clicked.
A linear gradient dragged there keeps its line as shares of the box it spans (`gradientLine`; without one it lies across the box by `gradientAngle`), a radial one its middle and radius.
`gradientGeometryOf()` gives where the line and stops are on the page, for the tool and for the overlay that draws them; the stop picked on the canvas and in the panel is one (`pickedStop` in the store).

## Symmetry

Where: `shape.symmetry`, `symmetryMatrices()` in the display list.

A shape is drawn again mirrored or turned around its `origin`, so one half (or one slice) is drawn and the rest follows every edit.
The mirror's line is therefore the origin: switching a mirror on puts it on the flat side of the half (`likelyMirrorSide()`, only when the origin was still in the middle, where the mirror would lie on the shape itself), the Symmetry section's Mirror line moves it to an edge of the box or its middle (`setMirrorSide()`), the overlay draws the line dashed through the origin, and the Select tool drags the origin of a shape with a symmetry (`originAt()` in `tools/select.ts`; it snaps onto the shape's own points, Ctrl doesn't).
Object → Apply symmetry (`applySymmetry()` in `doc/operations.ts`) makes the copies real points and edges of the shape, sharing the points where they meet, so the whole can be edited, filled and shaded as one.

## Drawing with symmetry

Where: `editor/commands/symmetry.ts`, `ui/tools/SymmetryOptions.tsx`.

The Symmetry switch in the options bar of every tool that draws (`canRepeat()`: the pen, the pencil, dots and the shape tools; also Object → Draw with symmetry and Shift+S, which take the Pencil in hand when no such tool is; the status bar says it's on and how to stop) makes what's drawn repeat round one center from the first movement.

### What it makes

There's nothing new in the document: each line is an ordinary shape of its own with a `symmetry` and its origin at the center, one undo step, and nothing stays selected after it, so the panel has the brush for the next.
Only a shape being edited that has a symmetry takes new lines into itself.
`symmetryInHand()` says which of the two it is and gives the **frame** (`ISymmetryFrame`, `doc/symmetry.ts`: the center, the matrix of every copy on the page, the mirror lines), which the tools, snapping and the overlay all go by, and which is worked out with the matrices the shape is then drawn with.
A kaleidoscope is turned so one mirror line stands upright (`uprightTurnOf()`), by the shape's own rotation.

### Live

the tool puts the shape as it'll be kept in the overlay's `drawnShape`; the Viewport draws it by itself over the artwork it keeps (`render/canvas/drawnShape.ts`, through the display list), so a frame costs the line in hand and not what's drawn already, and the pencil's line is thinned as it goes (`settledLineOf()` in `tools/freehand.ts`: only its last three spots can still change, so it costs the same however long it gets, and what shows as the button is let go is what's kept).

### Where a line meets its copies

Where: `symmetrySpotNear(.

Where a line meets its copies `: the center, a mirror line, a copy of its own start) it snaps, on `snap()`'s `symmetry`, and runs on smoothly into them unless it came in along the mirror line; points of a symmetric shape snap there too when they're dragged later.
The center is the artboard's middle, or where Move center put it (`tools/symmetryCenter.ts`, a wrapper round each drawing tool that takes the next press; it isn't dragged while drawing, since that's where many lines begin), and it goes with the last line drawn (`centerShapeId`), so resizing the artboard or moving the drawing takes it along: read it with `symmetryCenterOf()`.

### What shows

The overlay draws it and its lines quietly (`render/canvas/symmetryGuides.ts`), hidden with Extras.
The mode's settings are the tools' (`toolOptions.symmetry`, `editor/commands/symmetryOptions.ts`): Line colors gives each new line the next color of a set that shows on the background, Glow is the brush's own, and Spin turns each line against the one before by whole steps after which its copies lie where others did (`turnStepOf()`), so the loop has no jump; playback stops for a press and goes on after the line.
With a fill in the brush, the space a pencil line wraps is filled, by a hidden edge from its end to its start.

**To start the mode from elsewhere** with a drawing in hand, call `openWithSymmetry(doc, line)` (`editor/commands/symmetryStart.ts`; then go to `/` when that's from another page), or `drawWithSymmetry(line)` for the document that's open: `line` (`INextLine`) says how many copies, whether they mirror, the center, and the next line's color, width, width profile, glow, fill, blend and effects, and whatever it leaves out is as the last line there that repeats has it, its copies turned as that one's are, so the drawing simply goes on.

## Scatter

Where: `doc/scatter.ts`, `editor/commands/scatter.ts`, `ui/dialogs/ScatterDialog.tsx`.

Object → Scatter dots strews dots along the one selected shape's line (to either side, within a spread) or inside the area it encloses, from a seed so the dialog can show the throw on the overlay (`dots`) before it's made.
Several sizes are several dot shapes in a group, around the brush's dot size.

## Repeat

Where: `editor/commands/repeat.ts`, `ui/dialogs/RepeatDialog.tsx`.

Object → Repeat makes copies of the selection round a point (each turned a step further, or kept upright) or in a row (each a step further along), with their groups and keyframes, as one undo step; the dialog draws each copy's box on the overlay first.
With Link copies on they're linked copies (below); otherwise plain ones.

## Stamps

Where: `doc/stamps.ts`, `editor/commands/stamps.ts`, `ui/inspector/StampsSection.tsx`.

A shape's `stamps` (`StampsSchema`) set copies of another shape or group (`sourceId`) along its lines, which is both painting with a shape (the brush's own `stamps`, which `drawingShape()` gives new shapes) and a repeat along a line that stays live.
They aren't shapes: `stampsOf()` in the display list finds where they go at this moment (`stampSpots()` along each chain, `looseStampSpots()` on points that are on no line, `stampMatrix()` for each one's side, size and turn with its random variations from `stampNoise()` by slot) and gives the stamped shapes and a placement per stamp, from where the stamped shapes are on the page to where that stamp is; `buildDisplayList()` draws one draw group per stamped shape over the line (`<line id>:stamps:<shape id>`, `drawnWithId` the line), with the line's opacity, groups and masks.

### Where a stamp lands

The source's middle, as stored, goes onto the line, carried as it's posed now, so its own animation shows in every stamp and where it travels doesn't; hidden, it still stamps.
Hit testing takes a click on a stamp as a click on its line (`isOnStamps`).
Stamps take the stroke's place: switching them on turns the stroke off once a shape is chosen, switching them off turns it back on.
Flow (`flowLaps`) sends them round the whole line a whole number of times a loop, as on a belt; their slots repeat once along the line, so each keeps its looks as it travels and the loop is seamless.

A stamped group is carried as one, by what moves it as a whole, and keeps its masks and layer; a line whose stamped shape is gone draws its stroke instead.
The stroke's trim trims the stamps too (those past it aren't drawn, the rest stay put), which is why Trim shows in both sections (`TrimField`).

### Around it

The overlay outlines a selected or pointed stamped line's stamps (`outlinePath()`; a shape of very many rows, as some patterns are drawn in, by the box round it, `outlineShapes()`), and a selection box and Zoom to selection take them in (`drawnBoundsOf()`); the transform box stays on the line's own points.
Repeat's Stays live is `repeatLive()`: a circle (or a line) stamped with the selection, which is hidden, turned by `stamps.turn` so the first stamp lands on it exactly.
Where a stamp's source sits is `stampSourceOf()`.
Object → Stamp along line (`stampAlongLine()`, a shape or group and a line selected) and Expand stamps (`expandStamps()`, linked copies where each stamp is, or baked points where a placement slants) are the commands; Pick on canvas is `pickShape()` in `tools/select.ts`, the shape-picking sibling of `pickLine()`.

## Text

Where: `editor/commands/text/`, `ui/dialogs/TextDialog.tsx`.

Text is a shape that keeps its words (`shape.text`, `TextSchema`: content, font, size, spacing, alignment).
Its points and edges are the letters' outlines (`filledShapeFromPathData` in `doc/svg/svgPath.ts`, the same path reader and fill rule as SVG import), kept in the document so drawing and exporting need no font, and drawn again by `changeText()` whenever the words or their setting change.
So a text shape's points are never edited: the store's `select()` won't go into one, Flip turns its transform instead of its points, Apply transform skips it, and joining, splitting or combining it makes it a plain shape.
`convertTextToShapes()` gives each letter as a plain shape in a group.

The inspector's Text section changes it in place; a double click or the Text tool opens the dialog on it (`editText()`).
A letter's holes are surfaces kept empty: `surfaces[key] = null` leaves a surface unfilled whatever the shape's fill is (`paintOfSurface()`), which is also how an imported icon's holes and a cut-out from Subtract are held.
`text.boxWidth` wraps lines between words (also set by dragging the bar beside a selected text, `editor/canvas/textBoxHandle.ts`), and `text.onPath` (curves in the shape's own space, set by `putTextOnPath()`) lays one row of letters along a line instead, each turned to it (`layoutOnPath`).
The text names its line (`onPath.lineId`) and follows it: after every `commit()` the store hands the document to `textsOnTheirLines()` (through `setDocFollower()`), which lays the text out again along the line as it is now and gives it the line's place, turn and size, in the same undo step; a text whose line is deleted keeps the curves it last had.

Three ways lead there, all ending in `putTextOnLine()`: the Text tool clicked on a line (`lineAt()` in `tools/text.ts`, the dialog then places the text along it in one undo step), the Text section's Put on path, which takes the Text tool in hand to wait for a click on a line (`pickLineForText()`), and Object → Put text on path for a text and a line selected together.
The inspector names a text's line and a line's texts as buttons that select them (`ShapeLink`), and the overlay draws a selected text's line dashed.
Releasing keeps the words where they were.
Where the text starts on its line (`onPath.offset`, Path offset in the inspector) is the one setting of a text that takes keyframes (`KEPT_IN` in `doc/animation/animatable.ts`; `setPathOffset()` writes a keyframe when it has any and lays the text out again when it has none), which is how a text travels along a line that stays still.

During playback the text rides the line as keyframes and effects move it: the text keeps where each letter stands on the line (`onPath.letters`), and `poseTextsOnLines()` in the display list puts the drawn letters along the posed line, from where the posed text starts, (`outlineAlong()` in `doc/text/textOnPath.ts`), with no font needed.
The font is one of those that come with the app (`FONT_IDS` in the schema, which reads any other name as the first; their names and files are `BUILT_IN` in `editor/commands/text/`), chosen in `ui/inspector/FontField.tsx` in the dialog and in the inspector's Text section alike; there are no fonts from files.
Fonts are read with `opentype.js`, fetched only when text is first used; the built-in ones are the `.woff` files of the `@fontsource/*` packages listed in `BUILT_IN`.
