# Finishes

What lies over a whole pattern: ink, glass, a screen.

## Each has a page

Where: `doc/finishes/finishPages.ts`, `editor/patterns/finishShowcase.ts`, `ui/patterns/examples/FinishPage.tsx`, `routes/patterns_.finishes.$finish.tsx`.

`/patterns/finishes/ascii` shows a finish over seven examples, made of the same parts as a kind's page (`PageHero`, `ShownTiles`): each opens in the generator with the finish on, and those that move can be played.
`/patterns/finishes` is all of them, and the patterns' start page shows six (`FinishShelf`).
`FINISH_PAGES` holds a page's address, title, words and which examples it shows with what settings; the type asks one of every new finish.
Its pictures are files in `public/finish-pages/`, which `node scripts/bake-kind-pages.mjs` makes where they're missing, with the dev server up (`finishes/ascii` after it makes one page's again, after a change to how the finish draws), and `node scripts/bake-previews.mjs` puts it in the site map and makes the picture its link is previewed with (`public/og-finishes/`).

## How a finish works

Where: `doc/finishes/index.ts` and the other `doc/finishes/`, `doc/look/specks.ts`, `ui/patterns/settings/PatternFinishes.tsx`.

What's done to a whole picture once it's drawn, so it looks printed, lit, worn or shown on a screen: `finishes` on a pattern's settings, a list of `ink`, `grain`, `misprint`, `glow`, `light` (with a list of lamps, placed on the picture as hotspots are), `wear`, `folds`, `split`, `pixels`, `dither`, `ascii`, `screen` and `glass`, empty unless chosen, each with an id.
They work on what's drawn and never on what the pattern was made from, so every kind takes every one: `makePattern()` puts one more shape last in the pattern's group, a **finishing sheet** (`shape.finish`: a locked box that draws nothing itself), and `buildDisplayList()` hands what's drawn so far of its group (of everything under it, for a sheet in no group, as over a grid) to `withFinishes()`, whose groups take its place.
So the canvas, SVG and PDF draw a finish with nothing of their own but the speck tiles and a group's blur and prints (`IDrawLayer`'s `blur`, `clips` and `prints`; a PDF has no print's curves, so it draws the picture again in each print's colors).
Misprints come first wherever they are in the list, since plates print the picture itself and not the light on it, but for `wireframe` and then `ink`, which are before even them. An ink makes the picture one color (`inOneInk()` in `doc/finishes/finishInk.ts`: how much ink each color takes goes by its lightness among the picture's own, what there's most of left as bare paper, and a thinner coat is that much less of the ink in red, green and blue, so a plate can be drawn once and given any color after; its paper is laid under a picture with no ground of its own. A picture that moves is judged once, as it is at rest, or ground and ink would change places from one frame to the next: settings posed for a time carry what they are at rest in the finish itself, `withRestKept()`, through workers and exports, never into a document or a link, and what else moves is seen without its keyframes and effects, `pictureAtRest()` in the display list), and for a split, which parts what was printed, and a screen, which is next after that, since it shows what was printed and all else falls on its glass, and then for ribbed glass, which stands in front of all that's shown; the rest go in the list's order.

### A split

Where: `doc/finishes/finishSplit.ts`.

A split does the same with light: the picture drawn once and put down in a few colors that add up to it, each a step further along (`prints` blended with Add over black), all a little larger so no edge is bare.
Prints whose curves only keep a share of each color are laid down by the canvas without reading a pixel (`isTint()` in `render/canvas/drawCanvas.ts`), and the picture is drawn where the middle one lies, so that one is as sharp as the picture was; the canvas a picture is drawn on for its prints is as large as what they show of it (`readByPrints()`), never as far as they lie apart.
Where its colors grow, turn or lean from is placed on the picture (`splitMiddlesOf()`), as lamps are: a list of what's placed on the whole picture and not in its pattern says `isOnWhole`.

### Pixels

Where: `doc/finishes/finishPixels.ts`.

Pixels are made of what was printed and before a screen: each is the color most of its place has, from a palette of the picture's own, the pattern's or one of the pixel editor's, with dots of two where a color lies between them (`mixerOf()`).
Their own colors are picked from the picture at rest, once for a whole loop, as an ink's coats are (`goesByRest()`), or a loop would flicker.
Plain squares are one small picture (`IPixelsPaint`), so a frame is one thing to draw however many there are; circles and diamonds are marks.
Turn into pixels is the same idea on a canvas, for a picture to go on drawing in.

### A dither

Where: `doc/finishes/finishDither.ts`, `doc/finishes/pictureColors.ts`, `doc/patterns/dither/ditherLevels.ts`, `ui/patterns/settings/FinishInks.tsx`.

A dither is made after pixels and before characters, one look at the picture for each speck, along a grid that can be turned.
Its methods are the Dither pattern's (`levelsFor()`, `thresholdOf()`, `SPREADS`), so a new one there is had here too.
With chosen inks a place goes by how light it is between the picture's darkest and lightest, and between two inks by the light their specks come to together.
In the picture's own colors it's a mix of two of them, or passes on what it was off by in red, green and blue.
Those colors are picked far apart (`farApart()`), where pixels take the ones there are: a flat picture would have nothing left to dither.
What picks and matches a picture's colors is shared with pixels (`pictureColors.ts`), and they're picked at rest, once for a loop, as theirs are.
Plain squares are one small picture, any other speck a mark, with those in the paper's color left out.

### Characters

Where: `doc/finishes/finishAscii.ts`.

Characters are typed after what's printed and before a screen: the picture is read the same way, two places by two for each character, and typed by how far each place is from the picture's ground, with the sets, cells and strays of the ASCII kind (`doc/finishes/asciiCharacters.ts`, shared by both).
It's judged by the picture's colors as set, never by those in it at the moment, or a loop would flicker.

### A wireframe

Where: `doc/finishes/finishWire.ts`, `doc/finishes/wire/wireBones.ts`.

A wireframe takes each thing in the display list and draws its outline in place of its fill, before any other finish, so an ink or a misprint prints its lines.
What was solid is filled with the paper's color first, which is how a shape hides the lines behind it; within a draw group all fills come before all lines, so cells side by side share a whole line.
A line much wider than the wire's is drawn as a tube: its own width, and the paper's color a little narrower over it.
With gaps in its lines a side two cells share is drawn once (`sidesNotIn()`), or the dashes of one would fill the other's gaps.
Echoes are that same trick again, wider each time.
Lines in the ground's color that only part shapes from each other are left out, since their outlines are there already.
Corners, handles and where lines would run on are read off a path by `bonesOf()`, which passes over points a line only runs through.

### Glass

Where: `doc/finishes/finishGlass.ts`, `doc/finishes/glass/`.

Glass is the one finish that isn't draw groups: ribs are the same all along their length, so a pane (`IDrawLayer`'s `glass`) only says where they meet and how far one bends what's behind it.
Everything it's in front of is drawn once, and then each pixel looks up which part of that it shows: by the graphics card, in one go (`render/canvas/glassShader.ts`, WebGL onto a canvas of its own that's put on the page's), or strip by strip in canvas calls where a browser has none (`render/canvas/drawGlass.ts`, from `glassPasses()`).
The two have to look alike, so what a rib does (`SEEN`, `shadeAt()`, `shineAt()`) is changed in both.
What's behind it is kept between drawings (`behindGlassOf()`), so sliding ribs or a dragged slider cost the same over any pattern.

Which glass it is (`glass`) is one choice, and bend, blur, frost, color split, shine and shade are shared by all.
A pane of plain ribs says only that. Any other carries `more`: ribs that swing or go in rings round places (`way`), or a glass cut into pieces (`cut`).
What a cut glass does is one function each in `doc/finishes/glass/glassCuts.ts`: given a place, counted in pieces, it says how far off that place is seen from and how light falls on it.
The graphics card runs the same functions from `render/canvas/glassCutShader.ts`, written out line for line, and a browser without one runs the first a pixel at a time (`render/canvas/drawGlassPixels.ts`). Change both; an end-to-end test draws every glass both ways and compares them.

A new glass is a name in `CUT_GLASSES`, its function in both files, its place in `CUTS` (how large a piece is) and `MOST_MOVED` (how far off it can show, which a unit test checks), and its settings and name in `doc/finishes/finishKinds/glass.ts`.
It takes everything it throws from whole numbers (`thrownFor()`), since each graphics card rounds a sine its own way, and moves by `phase` in whole turns only, so a loop closes.
The middles of rings are a list (`doc/finishes/finishRings.ts`), placed on the picture as lamps are.

SVG, CSS and PDF get it as a picture (`render/exports/layerPicture.ts`), an animated SVG leaves it out and the export dialog says so.

### A screen

Where: `doc/finishes/finishScreen.ts`.

A screen leaves nothing of the picture under it: `lightOfPicture()` (`doc/finishes/pictureLight.ts`) lays the draw groups into a coarse grid of colors, with their clips, blends, layers, prints and glows but no canvas, so a worker, a server and a test get the same, and the strokes Scanlines is drawn in (`strokesOf()`, `strokeMarks()` in `doc/finishes/screenStrokes.ts`) are made of that.
Anything new in the display list that changes a picture's colors has to be read there too.
From afar a color has to keep its hue (white white, gray gray), and strokes that are all as bright as each other don't do that, so how bright each one is for a color is looked for in what the strokes come to together, halo and all (`screenColorsOf()` in `doc/finishes/screenColors.ts`: a small table per kind of cell, for any width, color and strength of stroke).
A test gives it flat colors and measures what it draws of them with the same `lightOfPicture()`; a change to how strokes or halos are drawn has to be made in `cellColorOf()` too, or that test fails.

### A finish reads the picture it's on

Where: `doc/finishes/finishReading.ts`: how light it is and how much of it shines, at 720 places looked up among its shapes, no picture drawn for it.

A finish reads the picture it's on , so one look does for a pale picture and a dark one: a glow is weaker the more there is that shines, bare paper fainter on a dark picture, and a misprint's paper is the picture's ground where that can be paper and nothing on it would be lost (`paperFor()`, `losesOn()`, the document's own color under a kind without a ground), else a plain pale or dark one.
What's read has to change little by little as a picture moves, or a loop would jump; inks and paper go by the colors as they're set, not as they've turned.
A misprint in the picture's own colors draws it once a plate, in other colors, each color shared between the plates of the inks it's near (`ownPlates()`); one in three inks draws it once and lays that down three times (`IDrawLayer.prints`: each through a curve for red, green and blue, and moved), inks that lean towards the picture's own (`threeInks()`).

### Lengths

Every length in a finish is in **finish units** (`unitOf()`: 1440 to the side of a square as large as the picture, so a pixel at 1920 × 1080, four at 8K), which is why a finish looks the same however large the picture is saved; no speck is drawn smaller than three quarters of the picture's px.
What only lies over the picture (`OVERLAYS`: grain, light, wear, folds) is made once for as long as it and the sheet are the same, whatever moves under it.

### Adding a finish

A new finish is a schema in `FinishSchema`, an entry in `KINDS` (`doc/finishes/finishSettings.ts`: its name, settings and colors, which the panel, the search, the timeline's names and the Add menu read) and its drawing; one that works on the picture's colors goes through `recolored()`.

### Looks

Where: `doc/finishes/finishLooks.ts`.

Looks are a few finishes that go together, one click each and shown on the pattern in hand (`render/pictures/useLookPictures.ts`, a worker, coarser by `seenSmall()` so they can be told apart that small), and finishes that are no look's have a tile of their own after None, Custom, so what's on is always marked; under Simple the Finish section is the looks alone.

### How they're chosen

Finishes are chosen and never thrown: Randomize, Remix, Shuffle and Variations keep them (`randomPatternFor()`), Reset clears them, and a link holds them only when there are any, so no link version was needed; but a link with some holds their settings, so what each kind of finish draws is pinned too (`PINNED` in `render/canvas/finishes.test.ts`, its specks with it), and a change to that raises the version as one to a kind does.
They're the whole picture's: over all of a grid and not each tile (`finishSheetOfPicture()`), out to a filled margin and the borders but not over a margin left empty, and none on a tile that repeats, where light and folds would end at each copy's edge.

### Finishes that move

Some settings are for motion, and close their loop: `shift` of a grain (twelve throws a turn; the Live grain preset), `shift` of a split (its colors go round each other; Color orbit), of a wireframe (its dashes run on; Run lines), of pixels and a dither (their dots change places; Shimmer), of characters (typed over and back; Retype) and of glass (ribs are a rib on at each whole one, other glass is back where it was; Move glass), and a lamp's place (Move light).

### What's kept between drawings

On the patterns page what doesn't change isn't made or drawn again: `listOfPicture()` (`render/pictures/pictureList.ts`) keeps what's under the finishes, and `drawSteady()` (`render/pictures/restedDrawing.ts`) the picture up to the first group that changed.
A still picture with finishes, or a heavy one without (`isHeavy()`), isn't drawn by the page at all: `usePainter()` has a worker make and draw it (`render/pictures/paintPicture.ts`), coarse first where that takes long, and the page puts the picture that comes back on its canvas and moves it with the view; `usePatternList()` then rests (`isIdle`).
A loop that plays, and a browser whose workers can't draw, go the other way: the list comes to the page and `drawRested()` draws it.
A finish or a lamp can be turned off and keep its settings (`isHidden`, not there for one that shows, so links don't grow; `shownOf()` leaves them out in the one place finishes are drawn): the eye on its row, `PickRow`'s `isShown` and `onShow`, which any list whose items can be left out for a while should use.
