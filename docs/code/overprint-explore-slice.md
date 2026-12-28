# Overprint, Explore and Slice

Three pages to play with patterns on.

## The pages to play with patterns on

Where: `ui/patterns/playPages.ts`.

Overprint, Explore and Slice, are one list.
The pages menu in every top bar lists them after the generator and the pattern editor, whose own menu brings the pattern in hand along (one, not a grid), as the menu at the end of its top bar does.
A new one is added to the list, and its sign on the patterns' start page is given its address (`MODES`, `ui/patternsHome/modes.ts`).

## Overprint

Where: `routes/patterns_.overprint.tsx`, `ui/overprint/`, `doc/print/overprint.ts`, `editor/overprint*.ts`, `render/overprint/plates.ts`.

`/patterns/overprint` prints patterns over each other in see-through inks.
A print (`OverprintSchema`) is its paper, its sheet's size and margin, and `inks`, a list by ids: each holds a pattern's settings, a color, a strength, which parts take ink (`prints`), and where its plate lies (`x`, `y` as shares of the sheet, `turn`, `scale`).
`docOfOverprint()` is the one place it becomes a picture, for every export and Open in editor: all in a group cut off by the sheet, a pattern group per ink with an `ink` finish, blended with Multiply on pale paper and Screen on dark (`pressOf()`), so the group outside its ink is clear and nothing goes by the order.

### The page never draws that document while it's worked on

Workers draw each plate once, as how much ink there is everywhere (`makePlate()`, `plateAlone()` says what it goes by: no color, strength or place), and the page tints them and lays them over each other (`drawInks()` in `render/overprint/printPicture.ts`), which comes to the same pixels as the document; so sliding, turning, recoloring and every small picture beside it cost one drawn image.
A new setting of an ink goes in `TPlate` only when it changes the plate itself.
Clip to margin is the sheet's (`clipsToMargin`, on unless a link says otherwise) and each ink can have its own (null goes by the sheet's); off, a plate is made for the whole sheet instead of being left uncut (`marginOfPlate()`), so a tiling or lines go on to the edge, but for a disc or rings in the middle of bare paper, which no margin cuts and which would only grow.

### Dragging and zooming

Closer than the plates are fine (`PLATE_WIDTHS`), what's in view is drawn from the document once the view rests (`useSharpWindow()`).
While an ink is dragged only the stage knows where it is (`PrintStage`): the page hears once, when it's let go, which is one step of undo (`useHistoryOf()`, the generator's own history for any picture).
However it's slid or sized, some of it stays on the sheet (`heldOnSheet()`).

### The page

The page is a table and a wall, not a column of settings, and is kept that calm: the sheet lies large on the dark, and beside it, loose and without boxes or sections (`PrintPanel`), are the sets of inks as circles that cross (`InkCircles`), the papers, what each ink prints as a plate in its color, and every pattern in the picked ink's color, all in view and a click each.
Whatever else there is to set goes behind the dots beside the plates (`InkSettings`, the picked ink's own) or behind More (`PrintSettings`: prints to start from and the sheet), never into the panel.
One ink is always picked for the patterns; its handles are on the sheet only once it was taken hold of or picked (`isInHand`).
Print is the page's moment (`TPrintStage`: `table`, `press`, `wall`): the stage rolls the inks on one by one, then the print hangs framed with its name, inks and size beside it (`PrintLabel`) and one large Save.

That motion follows the press alone, a click on the sheet ends it, and with less motion asked for the print is on the wall at once; whatever changes the print goes back to the table.
On a phone the same choices are rows to slide along under the sheet, the plates bars of their color, and wherever nothing hovers each plate says its pattern's name.
An ink is called by its color (`namesOfInks()`), its pattern by `nameOfPattern()`, a print and its file by `nameOfOverprint()`.

### Another

What Another will give is thrown ahead (`next`) and its plates drawn while nothing else is wanted, so it's there almost at once.

What there is to pick is in `editor/overprint/platePatterns.ts`: `PLATE_PATTERNS` (patterns set up to print well, each with the part it plays, `TPlatePart`; those in `CALM` are quiet), `INK_SETS` (a paper and its inks, light to dark, so another set keeps what's drawn in the dark ink dark), `OFFERED_PRINTS`, and `randomOverprint()`, which puts parts together by `RECIPES`: never more than one that isn't quiet, large shapes in light inks and what's drawn in the darkest.

### What's thrown

Round a held ink that isn't quiet only quiet ones are thrown (a pattern of someone's own counts as loud).
A disc or a ring sits in the middle of its plate and is slid from there, or the plate's margin would cut it flat on a wide sheet.
A pattern that's good only by itself is `isOnlyPicked`: there to pick, never thrown.
So is one that another seed makes something else of (Globe).

A figure stands alone on its plate, so its `count` is given (Figures would lay out several), and what only looks good lit has its lights off (Circuit), since on paper they're gaps.
Its seed is thrown too, so a pattern has to print a fair part of its sheet whatever the seed (Glow has three lights, since one alone mostly fell off the sheet; a test throws each).
A new pattern, set or recipe is looked at on a few dozen throws before it's kept.
The last pattern in the generator comes first among the patterns and the prints to start from (Yours), and Open in Overprint, in the menu at the end of the generator's top bar, makes a print round the pattern in hand (`printAround()`, handed over by `patternBrought`), cropped as it was.

Every print hangs on the wall in a frame, but it's saved in one only when `frames` holds any (a list, from the sheet outward, so a mat and a frame are two; none at first, and the fields and Save with frame work the first): they lie outside the sheet, on the table too, so `docOfOverprint()` is the sheet alone, and with `framed` what's saved, printed or opened in the editor (`savedSizeOf()` says how large).

### Links and the first picture

Links are `/patterns/overprint#` and the print in base64url, **versioned like patterns'**: `v` is `OVERPRINT_LINK_VERSION` (`editor/overprint/overprintLink.ts`), raised when the same print would draw something else, and each ink says in `patternV` which version of the generator its pattern is of, so a pattern's own changes are taken care of by `olderToNow()`; a link that holds no print says so and leaves what's in hand; `overprints.test.ts` pins what first links draw, with what they may leave out.
The server sends a ready-made picture of the print a newcomer gets, where the page will draw it (`PrintStill`, `offered.webp`), and a script in the head puts a small one of the visitor's own there (`lib/keptPrint.ts`).
`node scripts/bake-previews.mjs overprint` makes that picture and the link preview's again, after a change to the prints.

## Explore

Where: `routes/patterns_.explore.tsx`, `ui/explore/`, `editor/explore/`, `render/pictures/exploreStudio.ts`.

`/patterns/explore` is walls within walls.
A wall is one pattern, large, with six round it, each a step away (`pickVariations()` with `hasNoShuffle`): three near it, three further off, and never one that's nearly blank (`isNearlyBlank()`) or the same to the eye as the one it's from or another of the six (`isNearlySame()`).
In a wide window they fill it from edge to edge, cut off by its edges, so the wall is seen to go on; a phone has all of each under the one gone to.
Go to one and it's the large one of a wall of its own.

In on the one in the middle fills the window with it, and in again draws back to it with another six (`turn`).
It's kept calm: seven pictures, room between them, no words on the wall, and nothing moves by itself.
- **The camera is `exploreView.ts`**, plain code without React: where it is (`trail`), what it's on the way to (`aim`) and how far along (`t`, a spring towards `goal`).
  The wheel, two fingers, a drag, a click and the keys all only set those (`exploreWheel.ts` says which turns of a wheel are asked for: one swipe goes one wall, however long a trackpad glides on).
  `exploreMotion.ts` says where every picture is at any `t`, and nothing else: on a wide wall, where the six are nearly as large as the middle one, it comes closer on the way than where it ends (`SWELL`), or going in would be only a slide.
  A frame writes `transform` and `opacity` and nothing more; React draws the page again only when there are other pictures on it.
  Where a picture is laid is one element's, by `ExploreStage.module.css` alone (so the server has it right), and its moving another's inside that: one element for both had the browser work out every place anew each frame.
- **What the six differ in** is a bit of all unless it's asked for in the bar (`ExploreWay`: Colors, Layout, Mood or Patterns, `VARIATION_WAYS`).
  It belongs to the wall (`differsIn` on its step, part of its key), so going in goes on that way and coming out is as it was; another choice puts other six round the same wall, in its place on the trail.
  All six then come from one list of steps (`ways` in `stepsFor()`), and only where nothing in that way can be told from the pattern in hand is another kind shown.

### Going in shows the very same picture all the way

A tile is kept by its pattern's `id`, so the one gone to is the same element on both walls.
When the walls change under what's on screen (`eased()`), what each picture is off by is kept and goes little by little, so nothing jumps whatever's done halfway.

### Pictures are made by workers, the nearest to where someone is going first

Where: `want()` takes all that's wanted, in order, each time that changes, and what's left out waits.

A tile isn't shown until it has a picture, so none is ever blank, and a finer one melts in once the view rests.
On the first wall nothing is made until something is pointed at.
What's kept is capped by its pixels, not its number (`MOST_KEPT`), and a canvas is emptied once its picture is handed over (`bitmapFrom()`).
How many workers there are goes by the machine (`workersFor()`: three where it has plenty, else two, or one), and one that has drawn forty pictures gives its place to a fresh one between two walls (`mostEach`, `renew()`), as it seldom gives back what it has once taken.
- **The first wall and those just inside it are ready-made**, by `node scripts/bake-explore.mjs`, which has the choice of the seven (examples, one evening's colors from cold to warm) and saves each at four widths, for the browser to take the one that fits; run it again after a change to what one of them draws (`explore.test.ts` says when an example has changed).
  The server draws that wall whole, and a script in the head hides it for someone who comes by a link or back to a wall further in (`lib/exploreArrival.ts`).

### Each wall come to is a place in the browser's history

Where: `useExploreHistory.ts`.

Each wall come to is a place in the browser's history so its Back goes out one wall, and going out on the page goes back there too.
A pattern's `id` is its way there from the first wall, so it's the same after a reload (`exploreInHand.ts` keeps the trail for as long as the tab is).
What the page draws first is always the first wall, so whatever goes by the trail as it opens asks `view.shown`, never what it was drawn with.
- The address stays the page's own.
  Copy link is `/patterns/explore#` and the pattern as the generator's links hold it (`patternToLink()`), so there's no version to raise here; the generator's Open in Explore hands its pattern over by `patternBrought`.
  Of a grid Explore takes the first pattern (`tileAloneOf()`) and says so.

## Slice

Where: `routes/patterns_.slice.tsx`, `ui/slice/`, `doc/slice/`, `editor/slice/`, `render/slice/sliceDraw.ts`.

`/patterns/slice` is one picture, cut by drawing a line across it: another world opens on the line's other side.
A slice (`SliceSchema`) is a size, `pieces` and `cuts`, both lists by ids, a gap and the color seen in it.
The first piece is the picture before any cut; each cut has a `shape`, its two places and its `parts`, which piece it goes through (`of`) and which one is on its right (`into`).
`placedSlice()` works out every outline from that, so a cut that's moved takes its pieces along; `placedOnce()` and `placedTight()` (with no gap) keep that for each picture, and go on from what was known of one with the same first cuts, so a line that's tried costs one cut and not all of them.

A piece's pattern is made at a size of its own (`patternSize`) and lies behind the piece where its `frame` says (null lays it across the whole picture), brought in so far that it always fills it (`laidPattern()`).
`docOfSlice()` is the one place it becomes a document, for every export and Open in editor: a pattern group a piece, cut off by its outline, on that outline's own color where the pattern leaves its ground bare (`isGrounded()`).
- A cut runs straight, `bent` into an arc (`bulge`), or is a `round` window over all there is (`doc/slice/sliceCourse.ts`).
  A line and an arc are one thing, a course that has two sides, by which any outline is cut (`sideOf()`); an arc goes on straight past its ends, so it has two sides everywhere.
  A window doesn't take from what's under it: it's drawn after, with a ring of the ground round it where there's a gap, and none may hide a piece (`isAllSeen()`).
  What a hand drew is made one of the three by `strokeOf()`.
  Another shape is a kind in `CutShapeSchema`, a branch in `placedSlice()` and a way to draw it.

### What a cut opens is the heart of it, and it's bold

Where: `worldBeside()` in `editor/slice/sliceThrows.ts`.

A pattern unlike its neighbors, on a light ground where they're on a dark one, all in one set of four colors from dark to light (`SLICE_COLORS`).
The patterns are the worlds of `editor/slice/sliceWorlds.ts`, picked by eye from the examples and the throws: each says what it's made of (`texture`; `GOES_WITH` is what each looks its best beside), its order of colors on either ground, whether it's a hero, and where its subject is, which `framedIn()` puts where there's most room in the piece, so no cut takes the sun or the tower.
Now and then the same pattern goes on over the cut in other colors (`SAME_SHARE`), which a piece can be set to as well.
`COMPOSED` are the pictures made by hand, the first the one a newcomer sees, and one throw in ten is one of them.

Randomize shows nothing any of the last five pictures had (`RESTS`, `seenAgain()`), and where there's no such picture the one where the least of it is seen again.
A new world, set or rule is judged on a sheet of thirty of `randomSlice()`'s: of each, would you post it?
- A cut leaves no sliver: a piece has a least size, width and corner (`soundnessOf()`), and `planCut()` moves or turns the line as little as it takes.
  A drawn cut that can't be helped keeps the size alone; a cut that's dragged makes no piece worse (`hasNoSliver()`).
  A random picture is thrown again instead (`isStrict`).
  A picture given another shape keeps every piece: its arcs bow less or move, and its windows are smaller, as far as it takes (`cutsInSize()`).
  Sixteen pieces are the most by hand (`PIECES_OFFERED`); a link may hold more, and Randomize throws a few.

### With no gap the pieces lie a little under each other

Where: `seated`, `UNDER_NEXT`.

With no gap the pieces lie a little under each other in the order `placedSlice()` gives them, or the ground would show between two as a hairline.
Everything drawn from a document cuts a pattern off whole for the same reason: `cutsAsOne()` in the display list makes a clipped pattern one layer, with the outline's own fill, cut once, on the canvas and in every file.

### While a finger moves, nothing is drawn from a pattern's shapes and React does nothing

Where: `SliceStage`.

What's in hand is in a ref, painted once a frame, on a canvas over the one with the picture at rest, and the lines over both are written straight into the SVG (`drawOver()`).
A pinch is the same (`drawsPinch` of `usePictureView()`).
The page hears once, when the hand lets go, which is one step of undo; what can wait then does (the shelf by `useDeferredValue`, what's kept for a reload by `atRest()`).
Where a line goes is looked for a few ms a frame (`planningCut()` gives back control after each line it tries, and looks at no more than `MOST_LOOKS` in a picture with a window), and what was found last shows until then.

Something new that's done for each move goes by the same rules, and is measured on a phone's screen with the processor slowed four times.
- Each pattern is a worker's picture that's only laid (`render/slice/sliceDraw.ts`): a coarse one, which is what moves, and a fine one where more of it is seen, which comes up softly once the hand rests.
  They're made for whoever asks, in this order (`wantPictures()`): what's `shown`, what the `next` cut opens, what comes after that (`later`), and the next picture Randomize has (`board`), which is thrown while the one before is looked at.
  What a cut opens goes by the piece it starts in and not by its line (`nextIn()`), so it's there before the hand moves.
  A phone keeps fewer (`MOST_PIXELS_ON_SMALL`; past its nine largest pieces only what there's room for, `ALWAYS_ON_SMALL`), and what nobody asks for is closed.
  While a line is drawn, all of each piece it makes shows see-through over what's there, with the wedge behind the pointer solid (`washPiece()`), so it's plain what a cut takes; a piece or a side that changes comes and goes softly (`shownNext()`), and the side that's new stays so until the other is clearly smaller (`KEEPS_SIDE`).
  Looked at from closer than a fine picture does (`isPastFine()`), what's in view is drawn from the patterns' own shapes by a worker once the view rests (`useSharpSlice()`, as an overprint's is), so it's as sharp as an export however close.
  A cut that's let go parts and settles (`sliceOpening.ts`), the one thing here that moves by itself, and not under reduced motion.
  The bars never wait for a picture without an end (`LONGEST_WAIT` in `Slice.tsx`).
- The bar under it (`SliceBar`) says what's in hand in large words, and holds the shelf (`SliceShelf`): every world in the picture's colors, for the piece that's picked or for what the next cut opens.
  The wheel and two fingers size a picked piece's pattern (`takesWheel` of `usePictureView()`), and the picture anywhere else.
- Links are `/patterns/slice#` and the slice in base64url, **versioned like prints'** (`SLICE_LINK_VERSION`, and `patternV` in each piece), without what goes without saying.
  The server sends the first picture ready-made for windows of a few shapes (`ui/slice/pictures/`, the wide ones in two sizes, so none is blurred on a large screen).
  The bars are sent with it (`SliceTop` and `SliceBarAtFirst`, without what only a script knows), it goes at the first touch, and it fades over the one that's drawn.
  What's kept of one's own for a reload is as sharp as it was on the screen, and only kept once its fine pictures are there (`onceShownFine()`); `node scripts/bake-previews.mjs slice play` makes them and the previews again.
  A script in the head puts a small one of the visitor's own there (`lib/keptSlice.ts`, by `lib/keptStill.ts`, which the overprint page's goes by too).
  What's in hand between visits is `playInHand()`'s, for any page to play on.
