# Exports and printing

Every way a drawing leaves the app.

## Exports

Where: `render/exports/index.ts`.

Every format draws the display list, cropped to the artboard.

### Frame rates and formats

GIF, video and animated SVG are made at a frame rate picked in the export dialog (`frameRatesOf`), not the document's: frames are spread evenly over the loop, a GIF's on whole hundredths of a second (50 a second at most); an animated SVG is only looked at that often, and moves between them (see [Animated SVG](#animated-svg)).
Video is encoded by the browser's own `VideoEncoder` and wrapped by `mediabunny`, loaded only when a video is made: MP4 (H.264) where the browser can, WebM otherwise, at a quality picked in the dialog (`VIDEO_QUALITIES`, the best unless changed).
A still (PNG, SVG) is of the frame picked in the dialog, which starts at the playhead.
The dialog opens on the format last exported, kept in this browser for documents that move and still ones apart (`render/exports/exportFormat.ts`); before that on PNG for a still one, and GIF, or video where it's long or large, for one that moves.

### Where SVG isn't offered

A pattern worked out a pixel at a time, as Marbling is, would only be a picture inside an SVG, which is no better than a PNG.
Its kind says `hidesSvg` (`doc/patterns/kinds/kindTypes.ts`), and that's all a new kind like it has to say.
`hidesSvg()` (`doc/svg/hidesSvg.ts`) then answers for a whole document: yes when everything in it is such a pattern, unless a finish draws it anew in shapes (`drawsAnew` on the finish's kind: Screen, ASCII, Pixels, Wireframe).
Everything that offers SVG asks it: the dialog's formats (`exportFormatsOf()`), the Export menus (`SvgMenuItem` in `ui/export/`) and a finished print's label.
It's left out rather than greyed, since nothing the user could do to that pattern would make an SVG worth having.

### Speed, part and loops

Every animated format takes a `speed`: `exportDoc()` exports `retimeDoc(doc, 1 / speed)`, so half speed is the same loop twice as long, and the document isn't touched.
They also take a `range` (From and To in the dialog's Part, in the document's own seconds): `spanOf()` keeps it inside the loop, and frames are spread over that part instead of the whole loop.
A GIF or video (`canRepeat`) can hold its loop several times (`loops`): the dialog's Loops and Total, on its Length row, are one answer, `TWantedLoops` in `render/exports/exportLoops.ts`, kept as it was asked for, so a length stays when the speed or part changes and always comes out as whole loops (`loopsFor()`, up to `MOST_REPEATED_SECONDS`).
Only the first loop is drawn and encoded: a GIF's bytes for a loop are put in again, and a video's encoded frames are given later times in a second file (a film starts on a frame that needs none before it), so twenty loops take as long as one.

### GIFs

Drawing is most of what a GIF takes, so no frame is drawn at full size twice where that can be helped (`render/exports/gifFrames.ts`): its 256 colors are picked from every frame before the first is written, and the frames drawn for that are held on to until they're written, as many as 128 MB has room for, spread over the loop; the rest are looked at as copies a quarter the size, never passed over, or the color of a short flash would be lost.
A copy gives only colors no held frame is near (`gatherColors()`), since made small it mixes neighboring colors into ones the GIF never shows, and those took the place of a gradient's own.
Back and forth, the frames home are the bytes of the frames out, in the other order.

### Whether it loops

`closesOnItself()` compares the pictures at a span's two ends, small, to say whether repeating it jumps; it asks the pictures and not the keyframes, since a part can close by itself and what's out of sight doesn't matter.
No size is guessed before a file is made, by the owner's choice (a guess that's off by a third is worse than none), and nothing is called large by its pixels and frames: the message after an export says the real size.
The part of the loop is kept as it was asked for too (`partOf()`): the end set last stands, and one put past the other lets go of that one.
What a file does at the end of its part is a span's `playback` (the dialog's Playback, `TPlayback`): `loop` starts over; `backAndForth` runs home the way it came, so any part closes on itself, twice as long; `once` stops, on a last frame that is the very end of the animation (a loop leaves that one out, being its start again), so a GIF is written to play once and an animated SVG keeps its last frame up.

A document that doesn't end where it starts wasn't made to loop, so the dialog starts on Once for it and says so, unless the part taken does close; a part that jumps out of one that closes starts on Loop, with a warning whose buttons are the ways out.
`framesFor()` and `shareOfFrame()` say how many frames that is and where each one is, `secondsOf()` how long it plays; nothing else may work a length out as end minus start.

### Making the frames

The frames come from `openFrameMaker()` (`render/exports/exportFrames.ts`), in order, for every format that moves: `frames.each(thing, count, workAt, use)`, where `thing` is what's made of each (`IExportWork` in `render/exports/exportWork.ts`: a picture, its pixels, a GIF's packed frame, or the display list itself), so a new format says what it needs and never loops over the document by itself.
The page makes the first ones, and where frames take it over 30 ms and what's left over 2 s, workers make the rest (one core fewer than the computer has, eight at most), two ahead for each and 128 MB of pixels at most; whatever no worker makes, or makes in good time, the page does, and workers that turn out slower than it are let go of.
A worker runs the same functions as the page and must give the same file to the byte: it first draws a test card and compares it with the page's (`render/workers/workerDrawing.ts`), and where it would draw something otherwise (its canvas, in Chrome, doesn't smooth the edge of a mask) it sends the display list and the page draws that.
So anything new that's drawn another way in a worker's canvas has to be put on the card.

### Keeping the page alive

Every frame is followed by `breathe(signal)`, which lets the page draw and is where Cancel stops an export (`signal` in `exportDoc()`'s options; it then throws), so a format that loops over frames without it freezes the page and can't be stopped.
It gives the page a turn every 10 ms of work rather than after each frame, by a message and not a timer (a browser holds timers back for 4 ms, and for a second in a tab behind others).
What plays behind the dialog waits while it's open (the editor's playback, or a pattern page's by `usePatternPlayback()`'s `setHeld`) and the dialog's own preview while a file is made, since each frame they'd draw is time taken from the export.
In the editor, the `cropsToArtboard` preference draws the canvas as an export would.

## Animated SVG

Where: `doc/motionSvg/`.

The file holds each thing once, with keyframes that take it where the display list has it, not a picture a frame.
Nothing in it knows of effects, keyframes, riders or patterns: `startMotionSvg()` is handed the display list at each moment `momentsOf()` names (every frame, every keyframe, and either side of a jump), so a new look or effect needs nothing here.

### The steps

`follow.ts` finds what's the same thing from one list to the next (shapes by name, then by make, place, size and color) and keeps its numbers as `Rows`; a tiling that turns or grows goes farther in a moment than its cells are apart, so there one move is looked for that takes nearly all of them along (`wholeMove.ts`; stripes, never seen whole, tell it by their long sides, `stripeMove.ts`), and its cells are kept in a frame that goes by it, each drawn whole and cut by the edge itself where that's the same picture at every moment (`wholeCells.ts`); `write.ts` asks of each what it really does and writes the least that says so: a path whose points all go together is moved by a `transform` (`moves.ts` takes it apart into places, turns and sizes, so a spin is two keyframes), neighbors that move alike share a group, a path of many loops (a sewn cloth's stitches) is taken apart into them (`loops.ts`; loops of a fill that touch stay together, or a hole would fill), dots that come and go where they are (a dither's) are written in bunches with when they're there, never more than about two bunches a frame, since each is one more thing to play (`marks.ts`), and one whose make changes is said in the pieces of all its makes, those it hasn't got at no length (`stretches.ts`).
`fit.ts` finds the fewest keyframes that stay within a tolerance at every moment, straight, on an easing curve or beside the samples: an eighth of a pixel at most, less in a small document (`toleranceFor()`), measured on the page, so what's drawn larger is held to less.
`outline.ts` lets a corner slide along a line it's on, `fewerPoints.ts` leaves out points nobody would miss, `gradients.ts` the stops that say nothing.
Only a path that's truly drawn anew from moment to moment (`framesOfPath()`, or where that's shorter by half) steps at the frame rate picked.

### What browsers get wrong

It's all SMIL (`<animate>`, `<animateTransform>`) and no CSS: a path's points, a gradient's line and a clip can be animated by nothing else in every browser, one clock can't drift from another, and it plays in an `<img>` and wherever scripts aren't let in.
So the artboard's edge is a clip and not an `<svg>` inside the other, which would have a clock of its own.
Safari paints again only where a thing that moves is itself, not how far its glow reaches, so a filter's group with something moving in it moves by a thousandth of a px too, which has it painted whole (`filteredWhole()`).
And a `<use>` of a group with something moving in it now and then stands still there, from when the file is opened, so the misprinted inks' picture is written once for its prints only while it's still, and out in each of them when it moves (a `<use>` of one moving path holds).

Such faults show only in WebKit: after a change here, look at a file in Firefox and WebKit too, at several moments one after another.
SMIL can't ask for `prefers-reduced-motion`: a page that wants a still picture then puts one in a `<picture>`.
Writing is a generator that lets go every little while, for `breathe()`.

### Tests

`e2e/animatedSvg.spec.ts` holds what a browser shows of a file to the pictures of the document.

## PDF

Where: `doc/pdf/pdfWriter.ts`, `doc/pdf/pdfArtwork.ts`.

A PDF is written from the display list, like SVG, with no package and no browser, and all in it stays lines and shapes but what's blurred, which PDF has no form for: `drawGlow` (`glowPixelsOf()` in `render/canvas/drawCanvas.ts`) hands over a glow as a picture and `drawAsPicture` a finish's blurred layer, each in its place in the order.
`addArtwork()` writes the drawing once, as one object in the document's own px, and every page shows it through a matrix and a box (`IPdfPage`, all in points from the page's top left), so a poster over many pages holds it once.
`PdfFile` keeps the objects (small ones packed together, one that says the same as an earlier one being that one), `PdfContent` writes drawing instructions and skips what's already said, and `walkPath()` (`doc/geometry/path.ts`) is the one place that unpacks a path's packed segments, for SVG and PDF alike: a new kind of segment is one more case there.
What's drawn a certain way for a reason that doesn't show: a gradient is split where it has a hard edge or changes a lot (`runsOf()`), since readers work its colors out in 256 steps and would put the edge pixels off; a conic one is a fan of triangles, drawn whole before it's faded, since some readers overlap them; circles are each drawn by the same words at another place, which pack to a few bytes a dot; Add, which PDF hasn't got, is made exactly from half of both and a dodge over a background, and is Screen where there's nothing solid behind it, which the dialog says when a drawing has it (`drawsAddAsScreen()`, by the same rule).

Nothing about transparency is said unless something is see-through.
Check a change in two readers, Poppler's `pdftoppm` and Chrome's own (PDFium): they get different things wrong.

## Printing

Where: `doc/print/paper.ts`, `doc/print/printLayout.ts`, `doc/print/posterLayout.ts`, `render/exports/printExport.ts`, `ui/export/PrintFields.tsx`, `ui/export/PrintPreview.tsx`.

What a drawing is printed on is one set of settings (`PrintSettingsSchema`: the paper, how the picture lies on it, bleed, a list of marks; lengths always in mm, `unit` only says how they're shown; all in `paper.ts`), and `layOutPrint()` makes the pages of it, a list, with no browser: the PDF and the dialog's preview (`drawPrintPages()`, laid out by `floorOf()`) both draw those pages, so they can't differ.
A paper is a line in `PAPERS`, a mark a kind in `MarkKindSchema`.
It's the export dialog's PDF tab, which File → Print… (Ctrl+P, on the patterns page too) opens at (`wants: "print"`), with the browser's own print window as its second button (`render/exports/printPdf.ts`).
The settings last exported with are kept in this browser (`render/exports/printSettings.ts`), but not the orientation, which follows the picture until it's picked, nor that it was a poster, since nobody wants a pile of sheets for not looking.

**Bleed** has to be drawing, so `printableOf()` finds out whether there is any past the artboard: patterns that fill it are made larger where that leaves them the same inside (`withPatternsPast()`: one that repeats, and few others), and `goesOnPast()` looks for a step right at the edge that the lines a little further in haven't got.
Where the drawing ends there, the picture is printed a hair larger instead and the dialog says by how much; when in doubt it's that, since the other mistake is a sliver of background along the cut.
Repeat, for a document that's one pattern with Repeats on (`isRepeatingDoc()`), lays its tiles all over the paper.

### A poster

Where: `settings.poster`, `layOutPoster(.

A poster `) is one picture over several sheets of the paper, a page each, row by row: as many as asked for, or as few as a finished size takes, the sheets turned the way that comes out best until one is picked.
Each sheet shows its part and a strip (`overlap`) of the next one's to its right and below; its left and top edges are cut along the picture and glued over the strips of those before it.
So whatever helps with that (`poster.marks`, a list of kinds: `lines`, `label`) is drawn in a strip or outside the picture, never where the finished poster would show it, which a test asks of every mark; the dashed line lies a millimetre into the strip, since right at the seam it would show as soon as someone glues a hair off.
A mark over the picture lies on white (`isWhite`), or it wouldn't show on a dark one.

Bleed and crop marks are for one sheet.
Ctrl+P is `ui/shell/usePrintKey.ts` where it isn't one of the editor's shortcuts: the browser never gets the key, or it would print the window; in the export dialog it picks the PDF tab, behind any other dialog it does nothing.

### A real size

Where: `render/exports/realSize.ts`, `ui/export/RealSizeFields.tsx`.

A real size is shared by the SVG and PNG tabs: an SVG says its width (`width` in `displayListToSvg()`'s options), and a PNG is made with so many pixels to an inch and says so (`withPixelsPerInch()` in `doc/print/pngSize.ts`), a resolution that takes more than a canvas holds (`fitsInCanvas()`) being greyed.

## Copy as PNG

Where: `render/exports/copyPng.ts`.

`copyAsPng()` puts a picture on the clipboard through the same `exportDoc()` a PNG file comes from, and says how it went in a toast; whoever asked ticks its button when it gives back true.
It hands the clipboard a promise of the picture straight from the click, since a browser only lets a click copy and may have forgotten it by the time a large one is made.
The editor's (`copyArtboardAsPng()`: the palette only, by the owner's choice: no icon in the top bar, since a copy icon alone could mean copying anything, and not in the File menu) is of the frame at the playhead; the export dialog's is of the frame and scale picked there (the kit `Dialog`'s `alternative`, a second way to finish beside the main action, greyed for the other formats); the patterns page's is in its Export menu.

## Copy as CSS

Where: `doc/svg/compactSvg.ts`, `doc/geometry/smallestRepeat.ts`, `editor/patterns/patternCss.ts`, `render/exports/copyCss.ts`.

In the patterns page's Export menu, a `background` rule with the pattern as an SVG in its address: a tile that repeats with its size, any other with `center/cover no-repeat`.
`compactSvg()` writes a display list far shorter than `doc/svg/svg.ts` does (what lies under everything as the background color, shapes of one look joined where nothing lies between them, sides from place to place in the fewest digits, corners shared by neighbours rounded alike so no gap opens) and `smallestRepeat()` finds the smallest part of the tile that is the tile again, in whole px; a half-drop or brick is written as the straight tile it makes, twice as wide or tall (`straightTileOf()`).
What it can't write shorter it gives to `doc/svg/svg.ts` (`NotCompactError`).
A new thing in the display list has to be taught to it or thrown there.

Past 32 KB the message says how large it is and offers a file instead, by a button in the toast (`notify()`'s `action`).
