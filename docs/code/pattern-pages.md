# The pages about patterns

The start page, the generator, the editor, and a page for each kind and example.

## The patterns' start page

Where: `routes/_patterns.tsx`, `ui/patternsHome/`, `editor/patterns/patternsHome.ts`.

`/patterns` is what anyone meets first, and always itself: nobody is sent on past it because they've a pattern open.
The first of it is one print on a wall (`PrintRoom.tsx`) and the words beside it, large, at the left of a wide window with the print at the right, both on the margins the tiles under them keep (`--edge`), and under it on a tablet held upright and on a phone: Randomize and a strip of sets of colors (`ColorStrip.tsx`) change it right there, and the way into the generator takes that very picture along.
Under it are the kinds (a dozen until Show all) and a few examples, each a link to its own page, others at each load and at a press of the row's own Randomize, which goes through all of them before any comes back (`editor/examples/shownExamples.ts`).

### Whose pattern it shows

The visitor's own where one is in hand (`patternInHand()`, `editor/patterns/patternInHand.ts`: this tab's, else the one last kept), with Continue; otherwise one of the prints (`PRINTS` in `editor/patterns/prints.ts`), which becomes theirs, kept and with an undo, from the first press and not before.
It's the generator's own history (`usePatternKept()`, `pageHistory`), so undo there goes on from what was done here and the other way round.
- **Every link ever sent has `/patterns#` in it, and always will,** so a pattern after this address, a kind's or `/mönster` goes on to `/patterns/generator` before anything is drawn: a script in the head (`lib/patternArrival.ts`) as the page loads, a redirect in the route when it's gone to within the site, and `usePatternInAddress()` for one pasted while the page is open.
  Copy link writes the same address as ever.
  The same script marks `<html>` when a pattern is kept, so the offered one never flashes by before someone's own.

### Every page about patterns has the same top bar

Where: `TopBar`'s `isRoomy`: taller, with larger buttons and few of them.

On the five a picture is made on (the generator, the pattern editor, Overprint, Explore, Slice) it's one component, `ui/patterns/PatternBar.tsx`: Undo and Redo, Copy link, Open in editor as its icon alone, Support Linjal, Export, and a menu at the end with everything else the page can do (`more`), Back to link and About.
It's one row in any window: on a phone the buttons are their icons, and what doesn't fit moves into that menu.
A new action goes in the menu, not in the bar.

### The pages menu

Where: `ui/shell/PageMenu.tsx`, its `at` the page it's on.

#### To and from the editor

The pages menu is after the name in every top bar: a button that says where one is, whose menu leads to every other page: the editor, the Pattern generator, the Pattern editor, Overprint, Explore, Slice and the patterns' start page.
There's no switch beside it: the app has too many pages for halves.
Editor goes to the open document, else the start page (`editorAddress()`), and on the start page itself with nothing open it starts a drawing; from the editor, what's open is kept first (`openPatternPage()`).
In the editor's folded menu the patterns pages are its first item (`PatternPageItems`).

File → Patterns page goes to the one last open in this visit, else to the start page (`patternsAddress()` in `editor/patterns/patternsPlace.ts`).
- **The prints** are throws picked by eye, one subject in two or three colors, each with a wall of its own, and composed for the two sheets there are (`editor/patterns/prints.ts`): upright, 4 by 5, over the words on a phone and in a small or upright window, and wide, 4 by 3, beside the words and out to the margin in any other (`WIDE_SHEET` in `pictures.ts`, `useSheet()`).
  `changes` are for both and `wide` for the wide one: a second poppy, the tower's top in.
  The print's place there is a little narrower or lower than the sheet, which covers it, so what matters stays a twelfth in from every side.
  A picture that's a print on one sheet isn't one on the other: it's drawn.
  The server picks the one a visit begins on, and the tab keeps it for as long as it's open (`usePrint.ts`).
  Randomize gives ten of the others first, in an order of chance, each at once since it's ready-made (`editor/patterns/handpicked.ts`), and then throws; no kind and no set of colors comes back within `PRESSES_APART` presses, the page loaded again between them or not (the tab keeps the last ones), a throw that leaves a color out or turns the set round being in that set still (`lookOfColors()`).
  A print takes the size of the picture in hand (`printFor()`), so nobody's wallpaper changes size, unless that's only the other sheet's (`sizeAfter()`).
  Another is an entry in the list and its four pictures (`node scripts/bake-start-page.mjs prints <id> <id>-wide`); it's a pattern's link like any other, so it says which version it's thrown from.

### Any pattern hangs there as a print

It's made for the sheet's shape (`onSheet()`), not cropped to it, and a grid hangs in its own shape.
`usePlayed.ts` draws it off the page, and lets a hand over it move what has a place in it (a light, a sun, a middle, the lie of the land: `playedAxes.ts`), which goes along when it's opened; the same is on sliders for the keyboard.
Someone's own pattern goes back to how it was when the hand leaves it, and is opened as it was: only what the keys made of it is kept.
- **It can be stretched** by its left side, its top and the corner between them, with a mouse or the arrow keys, where it's on the wide sheet (`PrintSides.tsx`, `useStretch.ts`): the pattern is laid out again for the shape, its cells and lines as large as they were, and that's the picture's own size from there on, so Randomize, the generator, undo and a link have it with nothing more said.
  What tells such a picture from one of a size picked in the generator, which hangs on a sheet, is its size being among those stretched here (`stretched.ts`, in this browser, with how large it hangs and the size a double click puts back).
  Nothing else moves with it: its row is as tall as it hangs by itself, and it stands on the row's foot.
  A drag goes by the sizes as it began, never by what it has just changed.
  It's drawn as often as the workers can while it's dragged, the last drawing held meanwhile; a kind whose shapes are others at every size would flicker, which is seen in the drawing itself (`isAnother()` in `usePlayed.ts`), and is laid out when the hand stops.

### All of the page is in the colors of what's on its wall

A print's wall is written down beside it and stays however it's played with or stretched (`printFrom()`), any other's is worked out from the picture as drawn (`walls.ts`; a grid's from all its tiles, `colorsIn()`), and the words, the buttons and the signs from that and the pattern's own colors (`tones.ts`), always readable (`colors.test.ts`).
They're a few registered properties on `PatternsHome.tsx`'s root (`--ground`, `--ink`), which alone fade from one print to the next, so whatever is drawn in them changes at one time (`--swap`, none under `prefers-reduced-motion`).
This page alone isn't in the app's own colors: what's its own takes those two, and the shared parts under it the tokens `.below` gives them.
- **Its tooltips** are in its own colors, the other way round from the wall (the kit's `TooltipColors`, which any page that isn't in the app's own colors gives), so they're seen on a dark wall and a bright one alike.

### The signs

Where: `Signs.tsx`.

The signs along the foot of the first screen lead to what there is to do with patterns on a page of its own (`MODES` in `modes.ts`).
One without an address yet says it's coming soon and leads nowhere, and is given its address in the change that brings its page.
With none in the list the row isn't there, and the print has its room.

### A slow computer waits for nothing

The prints and every tile are ready-made (`ui/patternsHome/pictures/`, by `node scripts/bake-start-page.mjs prints` or `kinds`; a test says which is missing; an example's is the preview its link has, less the label at its foot, or the small one of it), the kinds under Show all loading once they show.
What's changed is drawn off the page, or its ready-made picture fetched (`useIsComing()`; the next one is, before it's asked for), the picture before and its wall staying until it's there and the last press winning, and the die on Randomize turns into a loader where that takes a while.
Nothing moves by itself.
- **The server draws it,** as a kind's page, so the same holds for what it may import.

### Nothing pops in on it

What's in the first paint stays as it is.
A browser paints none of a page before all of it is there and scrolled to where it was (the `expect` link in `routes/__root.tsx`, for every page; one whose end hasn't come after `LONGEST_HELD`, on a connection that stalls or drops, is shown as far as it got).
How the page looked is kept (`lib/keptLook.ts`, written by `useLookKept.ts`): beside the pattern in hand a small copy of it as it hangs (left out where it'd take more than some 110 kB) with the page's colors and its strip of sets, and in the tab the same of the print a visit began on.
A script at the end of the wall's section puts that in its place before anything is painted, only where it's of the very pattern in hand; the page then goes on from there.

What's only for someone with a pattern, or only for someone without, is sent as well, and shown by `data-has-pattern` on `<html>` (Continue, Open pattern generator).
A pattern of which nothing is kept has no colors until it's drawn: the page shows nothing for `LONGEST_HELD` at most (`useWall.ts`), so its first colors are the right ones, and after that a plain dark that fades into them.
What differs by the window's width goes by the styles too, here and on a kind's page (`ui/shell/ByWidth.tsx`): `useMediaQuery()` knows nothing until the scripts have run.
- A new kind of pattern is on it by itself, once its picture is baked; to be among the dozen shown first it goes in `FIRST_KINDS`, in another's place.

### The examples are four others each time the page is loaded

Where: `editor/examples/shownExamples.ts`.

The examples are four others each time the page is loaded as unlike each other as can be had: no two of a kind, a family or a main color, and two at most that move.
The server picks them (the route's `loader`) and sends them with the page, so they're there from its first paint; it doesn't know which were shown last, so now and then one of them is again.
The tab keeps which they were, so they're the same four after a look at one and back.
A new example is among them by itself: `vite.config.ts` writes the little that's asked of each into the build (`scripts/listExamples.ts`), since the examples themselves are too much to load for a row, so the dev server wants a restart to know of one.
- **Show all grows that row into a wall of every example**, in the page's own colors, and that has an address: `/patterns/examples`, with what's looked for on it (`?family=lines&moving=true&q=red`, `useExamplesWall.ts`, and `ui/shell/useWallAddress.ts` for what the gradients' has too).
  So the server draws the wall as it was left, Back and a reload find it, and a link to it can be sent.
  The two addresses share one route that stays put (`routes/_patterns.tsx`), so nothing but the row changes between them; someone who comes to it by its address is taken to the examples before the first paint (`ComeToExamples.tsx`).
  What's found, in which order and by which words (`editor/examples/exampleList.ts`), the filters (`ui/patterns/examples/ExampleFilters.tsx`) and the arrow keys (`ui/patterns/examples/useExampleKeys.ts`) are the generator's gallery's own: change them there, for both.
  No picture is fetched before it's near (`loading="lazy"`, and `content-visibility` over it), its ground being there all along, and in a window up to 1100 px wide it's a small one (`public/example-tiles/`).
- **A set of colors keeps its place** whichever is pressed: the pattern's own colors are first, found in the steps that led to it (`ownColorsOf()`), and nothing that says which pattern it is goes by its colors (`keyApartFromColors()`, `apartFromColors()`).

## The Pattern generator and the Pattern editor

Where: `ui/patternSimple/`, `routes/_making.tsx`.

A pattern is made on one page with two addresses and two names.
The **Pattern generator** (`/patterns/generator`) is the simple one, designed for a phone first and what a first visit gets; the **Pattern editor** (`/patterns/editor`) has every setting, grids and variations.
`PatternPage` is drawn round both, so going between them (Go to the pattern editor at the end of the generator's settings, the pages menu) keeps the pattern, its undo and what plays.
Always call them by those names, and the drawing editor just the editor.

A pattern that comes from elsewhere (a long link, an example, a kind's page, Continue on the patterns' start page) always opens in the generator, whichever was used last, so one button always leads to one place; a grid goes on to the pattern editor, which alone shows them.
The way through the site is one line: the start page (`/`) leads to drawing, to `/patterns` by See them all, and to the generator by Make a pattern and its four pictures, each with its own pattern; `/patterns` is the overview, and leads on to the generator; and from there to the pattern editor, Overprint, Explore and Slice with the pattern in hand.
Links and addresses that say `/patterns/editor` still open there.
- The generator is the picture alone (`isSimple` in `ui/patterns/page/PatternPage.tsx`), and under it `SimpleBar` with the pattern's name, which opens every kind as a picture (`KindShelf`, which stays open while kinds are tried, with a search over them, the one the patterns' start page has too: `kindsFound()` in `editor/patterns/kindSearch.ts` goes by a kind's name, family, styles and its own page's words, so a new kind is found without a list of words kept for it), its shelves (all as tall as each other, `--shelf-height`, so the picture stays as it is from one to the next; a button whose shelf has something on says so by a dot and in its tooltip, the kit `Button`'s `mark`; on a phone held upright what's out takes the place of the name, the colors and the throws, under one row of all four and Done; `SHELVES` in `patternSimple/shelves.ts`: Examples, every one by its ready picture with the kind's own first, `ExampleShelf`; Finish, the looks on the pattern in hand, `FinishLooks`; Motion, `MotionPresets`, only those that can move it, each its icon over a small picture of the pattern, since a still can't show a small movement, which plays it while it's pointed at, `useMotionPictures()`, which like the looks' come from `useTilePictures()`: both clear to a waiting tile the moment the pattern is another, `dropsOld`, where the pattern editor's looks keep theirs while a slider moves; one out at a time, staying out while things are tried, the picture whole above it with its play bar; the last two are the same parts the column's Finish and Motion groups show), a swiped row of color sets (`ColorRow`), the throws and Settings.
  Settings is a panel over the picture's edge (`BasicSettings`) with the few that shape the pattern in hand the most, what its finish and motion are (each a button to its shelf) and the image's size: the column's own fields (`PatternSettings` with `isBasics`: Style, the marks' Shape, `simpleSettingsOf()`, `simpleOwn`, Height, Irregular and Line width, whichever the kind has), so a kind's are right there with nothing to add.
  It has no kinds, throws, colors, lists or groups; those are the bar's or the pattern editor's.
  What a throw does is the page's own (`thrownApart()`, `thrownFrom()`, `shuffled()`), so both throw alike.
- The picture is seen by itself (`isBare`): it fills its room where it's about that shape (`filledOrFitted()`), else it lies whole on a dark shade of the pattern's own ground, with only a play bar when it moves, and a Fit button once it's zoomed.
  A first visit's picture is the shape of the window it's on (`firstSizeHere()`).
- On a phone held upright, Randomize and Remix give a picture of a phone's shape where the one in hand lies down (it came from a larger screen), unless that size was picked by hand (`sizeOfThrow()`).
  Export animation is in the pattern editor's Export menu, and in the generator's only for a pattern that came moving; Explore, Overprint and Slice make stills.
- It has no tour: it's for being clear without one.
  The pattern editor has (`usePatternTour()`), offered once to who's new when they first come there, also from the generator, whose pattern they then have with them.
- What's under the picture is never smaller than a thumb on a phone held upright (44px, a test measures it), so its buttons are the kit's `xl`, `soft` or, for Randomize, `solid`.
  A new setting never goes in the generator: it has a pattern, its colors and the throws, and that's what makes it simple.
- Simple in the pattern editor's footer leads to the generator; the short list it once was is still what a grid's tiles and the editor's pattern dialog show.

## The patterns page

Where: `routes/_making.tsx`, `ui/patterns/page/PatternPage.tsx`, `editor/patterns/patternLink.ts`.

`/patterns/editor` is the generator without the editor, for someone who wants a background and nothing else: the settings beside a large picture of a size picked there by what it's for (`SIZES`: Desktop, 4K, Phone and so on, or any width and height, which a chain between them keeps in proportion); the size is the whole picture's, and a grid says what that leaves each tile, or with `grid.sizesEachTile` it's each tile's and the picture is as large as they add up to (`wholeSizeOf()`, which everything that draws or saves asks); PNG sizes past what a canvas makes are greyed.

### The picture and its settings

The settings are `ui/patterns/settings/PatternSettings.tsx`, the same fields the dialog shows (the dialog adds where it goes, the page how large the picture is), so a setting added there is in both.
The picture is a document made on the spot (`docOfPicture()`: an artboard with `makePattern()` across it), drawn through the display list (after the first, one pattern's is made by a Web Worker, `render/workers/patternWorker.ts` through `usePatternList()`, so a slider dragged over a fine pattern keeps moving and the picture follows with the latest settings), saved by `exportDoc()` as PNG or SVG, and handed to the editor by `openOnArrival()`, where the pattern is a group that can still be changed.

### The address and Copy link

The page's address stays clean, `/patterns/editor` alone: the pattern in view is kept in this browser (`rememberPattern()` in `editor/patterns/patternInHand.ts`, as its link, under the app's name), so a later visit opens on it (a reload on what this tab had, see its undo below), and the first visit on one of `FIRST_PATTERNS` (`editor/patterns/firstPatterns.ts`: throws picked by eye, each a kind and a seed, since a throw from any seed is a dull one now and then).
Copy link is the one place the link is made (`patternToLink()` after `/patterns#`, read back through the schema by `patternFromLink()`).

### Links are versioned

every link says which version of the generator it was made for (`v`, `PATTERN_LINK_VERSION` in `editor/patterns/patternLink.ts`; a link from before links said so is version 1, unless it also has no `colorShares`: that's version 0, from before Chevrons changed, which older copies of other apps go on making, and `olderToNow()` gives its Chevrons the Classic style, unless it names Up or Down, which came with the change).
Links are public and other apps make them, so a change that makes the same settings draw something else (a kind's geometry, how it's coloured, what a seed throws) raises the version, turns an older link's settings into ones that draw what it drew in `olderToNow()` (keeping the old drawing as a style for old links where settings alone can't say it, as Classic Chevrons do), tests that against the old drawing, and says so in its commit message; a new setting whose default draws as before needs none.
`editor/patterns/patternFingerprints.test.ts` holds a fingerprint of what every kind draws for two seeds, what grids throw and what random settings draw (those of still patterns are in `drawnFingerprints.ts` beside it), so such a change fails it until it's made on purpose that way, and pins links of older versions to fingerprints taken with that version's code (`VERSION_1_LINKS`, alone and as a grid's own tile), so a translation is tested against the real old drawing.
Moving links are pinned there too (`MOVING`): every setting that takes keyframes, every ease, every kind and each example, at moments through the loop, with the keyframes written out, since a link holds those and never a preset's name; so a preset can change, but how a setting, an ease or a pose moves can't without a new version.

A new setting that takes keyframes needs a recipe there (a test says which is missing) and a default that draws as before.
A new kind or color set changes what a grid's seed and Randomize's throw, so it raises the version, with older grids still thrown from the older list: a kind or a color set says which version it came with (`addedIn`), a grid which version's kinds it throws (`kindsAsOf`, 2 for a link from before grids said so), and `randomPattern()` takes that.
A new style, mark shape or choice of a kind's own setting (a dither's method) is the same: a link that names another draws as before, but what's thrown changes once it can be thrown, so it says its version and is left out for older grids in the same way, or is never thrown.
`olderToNow()` runs a link's settings through each step from its version on (`STEPS`: version 0 to 1, Classic Chevrons; 1 to 2, the one lines model; 2 to 3, Heat map and Dither, 3 to 4, Nu Industrial, 4 to 5, Sashiko, 5 to 6, Ridgelines, 6 to 7, Weave, 7 to 8, One line, 8 to 9, Op art, 9 to 10, Isometric city, 10 to 11, Pixel land, 11 to 12, Guilloche, 12 to 13, Engraving, 14 to 15, Botanical, and 15 to 16, Spectrogram, which changed only what's thrown, and 13 to 14, the heights of Ridgelines' waves), and a grid's own tiles too, from version 1 on (grids came after version 0).

The agents' guide's example says the same version (`EXAMPLE_PATTERN.v`, kept equal by a test).
A link's colors may be written as CSS writes them (`#fff`, a name, `rgb()`): `storedColorOf()` (`lib/cssColor.ts`) makes each hex as the link is read, since what a kind blends its colors by reads nothing else; a document takes hex only, but for its patterns' own colors.
A pattern must also come out the same in every browser, so never put things in order by sorting with a random comparison (it goes by how the engine sorts, which changed in Chrome 149): shuffle them from the seed.
Documents are not versioned: the app hasn't shipped, so they have no conversions.

### Opened by a link

A page opened by such a link (someone's shared pattern, or a tile of the start page) shows it, keeps it in place of the one before (which is an undo back), and takes it off the address; so does a link pasted into the address bar of the page already open (`hashchange`).
Such a link, unless the site itself offered the pattern (`generatorLinkTo()`), is also kept for the tab as it came (`linkedPicture`), so once the pattern is changed, Back to link (beside Copy link; the arrow alone on a phone) puts it back as the link had it; it's greyed while nothing has changed, and isn't there on a page no link opened.

### Grids

Shows (under the picture) makes it a grid instead (`GridSchema`: columns, rows, a gap, a background, a seed): `docOfPicture()` then puts a `randomPattern()` in every tile, its size brought down to the tile, each still a pattern group once opened in the editor.
A click on a tile works on that one alone: the same settings fields, written to `grid.ownTiles` by the tile's place (`tileSettingsOf()` gives a tile's own pattern or the grid's throw), with Back to random to drop them and Use alone to make it the one pattern across the whole picture, its sizes grown by as much as the picture is larger than the tile so it looks as it did (`tileAloneOf()`).
The grid is drawn tile by tile over several frames (`drawGrid()`), from the tiles as last drawn while its settings move, so the sliders aren't held up.

### Looking at the picture

The picture is looked at like the editor's canvas (`Preview`, by `ui/patterns/usePictureView.ts`, which the overprint page's print goes by too: the view, its wheel, pinch and keys in one place, so what a press or a drag does is all that's left to whoever shows the picture): the wheel zooms towards the pointer, a drag moves it, two fingers pinch to zoom and move it (and pick no tile; the editor's canvas pinches through the same `pinchedTo()`, `editor/canvas/pinch.ts`), and the line under it has Fit, Zoom out, a menu of zooms and Zoom in (Ctrl+0, Ctrl+1, Ctrl+=, Ctrl+-).
The canvas is the room's size and the picture is drawn into it where the view puts it: one pattern from its display list each time, so it's sharp however close, a grid from its tiles' kept drawings while anything moves, which are drawn finer once the zoom has rested (in steps of twice the size) and past what those may hold from the tiles' display lists.
A tile's pattern is made for its own size in the picture, never for the zoom, so zooming never throws it again.
A tile that repeats is looked at with its copies round it (`ui/patterns/TilesLook.tsx`, a button beside the zoom: One tile, 3 × 3 or Fill, and Tile edges, a line where one tile ends; `drawTiled()` in `render/pictures/tiledPicture.ts` lays the tile as drawn once, at whole device pixels).

It's a look alone: nothing of it is kept, shared or exported, which all give the one tile (and PNG of a straight tile for a half-drop or brick, since a stylesheet and most shops lay tiles in a grid only).

### The bars and the column

Its top bar is the one of every page a picture is made on (`ui/patterns/PatternBar.tsx`); on a phone held upright Undo and Redo are beside the throws.
The picture is stacked on the settings only in a window that's narrow and tall enough (`useStackedLayout()`, repeated in two stylesheets); a phone held sideways has them side by side.
What's in the column and in the bars goes by their own width (container queries), never the window's.
The settings column keeps its scrollbar's room on both sides (`scrollbar-gutter: stable both-edges`), so the fields don't shift when it starts scrolling and every line between its parts (its header's, a section's, the one where Simple ends, its footer's) stops as far from each edge, a control's own (the tabs') as far in as the fields; it's dragged wider at its edge (kept in this browser).

### The throws

Randomize (a whole new pattern), Remix (new colours, style and settings for the same kind: `randomPattern(seed, kind)`), Shuffle (another throw of the same settings) and Reset are the column's pinned header (`Throws` in a `ColumnHead`), and after them a magnifier swaps the row for a search over every setting (the kit `PanelFilter`, as the inspector's), which shows every setting while it has words in it whatever the mode, so a setting Simple leaves out is found too; blocks that aren't fields (the kinds, the presets, the kind's examples) are found by their names (`Searchable`), the kinds from every family, and each group by other words for it too (the kit `Section`'s `keywords`: Motion by animate, Colors by colour), and Randomize says Random where the row is too narrow for the word (a container query on the row, at the width measured).
A grid has the same row for all its tiles at once (`isForAll`): Randomize all throws the grid again (dropping tiles' own patterns), Remix all and Shuffle all remake every tile from what it is (`remixedGrid()`, keeping each one's kind; `shuffledGrid()`, another seed), keeping them as the tiles' own, and there's no Reset there: the Grid section's own Reset (in its header) puts back its columns, rows, gap and background (`GRID_LAYOUT`), leaving the tiles as they are.

### Under the picture

The picture's own settings aren't in the column at all but on the line under the picture, beside the zoom (`Preview`'s `controls`), so nothing above the throws can look thrown too: its size in a popup from a button named by its preset and the size it comes out at (Preset, Size and a grid's Size is of, greyed for one pattern), and Shows, One, Variations or Grid.
The column (and the dialog's own column, in `ui/patterns/PatternDialog.module.css`) scrolls rather than squeezing what's in it, so no control is shorter for a kind with more fields.

### Playing

A pattern that moves (one, not a grid yet) plays there through `usePatternPlayback()`, shared with a short link's view: the playhead, resting on whole 30ths of a second, the settings and picture as they are there, and the shared `PlayBar` (`ui/timeline/PlayBar.tsx`, the link preview's too) on the line under the picture; the preview gets the loop (`render/playing/patternLoop.ts`), whose frames `usePatternList()` makes ahead of the playhead on up to four workers and keeps, up to 60 a second.
Only the picture and the play bar follow the loop's clock frame by frame; the page and its settings follow a few times a second, so nothing that draws the page may listen to that clock.

### Exporting

Export adds Export animation…, which opens the editor's export dialog on the picture's document (`ExportDocDialog`, the dialog File → Export is too: format, frame rate, size, speed and part of the loop), greyed until a motion is picked, and PNG and SVG are of the frame at the playhead.
The play bar marks the keyframes' times on its scrub bar (`keyTimesOf()`, `PlainSlider`'s `marks`).

### Examples in the settings

The settings offer examples to start from, still and moving, right after the kinds: see [Pattern examples](#pattern-examples) below.
A link carries the motion only when there is one (`motion`, no version, since nothing draws differently), so a still pattern's link is as it was.

### Undo and redo

The page has an undo and a redo of its own (`editor/patterns/pictureHistory.ts`, `usePictureHistory()`): whole pictures, a hundred back (`pageHistory`), so a look at the editor doesn't lose them, with a link that arrives and Back to link among them, and without the view, the tile picked or the playhead.
They're kept for the tab in `sessionStorage` (`editor/keeping/tabSteps.ts`, whose `keepStepsIn()` and `readStepsIn()` keep the overprint page's as well), each picture as its link and read back as any link is, so a reload comes back to what was in hand with its undo, redo and Back to link, and two tabs each keep their own; what this browser keeps of the pattern (`rememberPattern()`) is what a new tab opens on.
They're written once the pattern has rested and as the page is put away, the steps nearest the one in hand first, up to `MOST_KEPT_LETTERS`, fewer where the browser has less room; one that keeps nothing opens as a new tab does.
`setPicture()` works out for itself what a step is, so no field has to say: a drag, or a field typed in, is one step for as long as it changes the same setting, and a click is always one of its own, also apart from the keys that follow it.

Undo and Redo (`ui/shell/UndoButtons.tsx`, the editor's too) are before Copy link, and on a phone beside the throws, which shorten to make room.
The editor's pattern dialog has the same history while it's open, beside its throws, and takes the undo keys (`setDialogUndo()`), so they never undo the drawing behind it.
It doesn't touch the editor's store.

### To and from the editor

The pages menu is after the name (see [The pages menu](#the-pages-menu)).
Leaving the editor goes through `openPatternPage()`, which keeps what's open first and goes by the router's own navigation (handed over by the editor, `setPatternPageGoer()`), so nothing is loaded again, landing on the page last open there, with the pattern it keeps.
The other way, the page reads what the editor will open on while it shows (`readKeptSoon()`, once the browser is idle), so the editor is there from its first frame even when the visit began on the patterns page.

## The color sets on the pattern in hand

Where: `ui/patterns/settings/PatternColorSets.tsx`, `render/pictures/usePatternPieces.ts`, `render/pictures/patternPieces.ts`, `doc/patterns/pictureParts.ts`.

On the page and in the editor's dialog alike, each set is a small picture of the pattern in those colors, on the same `ColorSets` as the brush's.
- **It's the pattern as it's drawn large,** a part of it, never one made for a small box: a kind that goes by its count would be far too full there.
  The whole picture is made smaller with everything in it (`madeSmaller()`), which looks the same and is far sooner made; a tiling is a smaller sheet with its cells as large as they are.
  Which part, and how close, is read off the pixels (`readPicture()`): as much as can be told so small, and closer where that's mostly bare.
  Lines too thin to be seen so small are drawn heavier, every one by as much, where that shows at least twice as much of them (`madeToBeSeen()`, which goes by the picture's edges) and leaves most of the picture as it was: lines so close that they'd run into one stay as thin as they are.
  So no kind says anything about its pictures, and a new one needs nothing but a look at them.
- **Every pattern gets them, on any computer.**
  One worker draws them one after the other, a third of a second after the last change and while they're in view, however long each takes, and stops asking once the pattern changes.
  The plain colors are there until each is done, and back at once when the pattern becomes another one (Randomize, Remix, another style, an example), so no set shows one that's gone; after Shuffle, and while amounts change as a slider is dragged (`isOnlyNudged()`), it's still much the same picture, so the last ones stay until the new ones are there.
  Never give up on one by the clock: then what someone sees goes by how fast their computer is.

### A few sliders' tracks are drawn the same way

Where: `ui/patterns/settings/TrackPicture.tsx`, `makeTrack()`.

A `SliderField`'s and a `BetweenField`'s `track`, the pattern in hand at a few values along it, melting into one another.
Only where a picture says more than a word: Size, the kind's count, the four moods, and the one or two a kind names in its entry's `pictured` (Isometric city's Skyline, One line's Bare edge).
Every other slider is plain, always, or the column would be all pictures (the owner found designs too busy), so look at each before naming it.
They're drawn quieter than the pattern, and the handle has a dark edge all round (`Fields.module.css`), so it's what's seen first on any of them.
- **A track is honest or it isn't there,** which no kind has a say in: the same place in the pattern has to look different from one value to another (`isTold()`), and along a Size or a Count nothing may seem to shrink or get fewer (`looksLikeMore()`), as it can where a small piece of a large picture misses the few large marks.
  Where the values leave everything in its place (`isLaidAlike()`), the track is one unbroken piece of the pattern, unless that has a gap in it (`areAllFilled()`); otherwise each slice shows one place, or for a size or a count what's usual in it, near the middle one's place.
  A tiling's are small sheets of their own, all their colors in each, or the setting would seem to change the colors.

### They come and go without moving anything

A pictured track is as tall as the number beside it.
Nothing is worked out while a slider is dragged, only once the pattern has been left alone a moment, and then the color sets go first: the tracks have a worker of their own that waits for them, and one nobody wants any more is stopped (`stop()` in `render/workers/workerPool.ts`).
A track goes by every slice's settings (`trackKeyOf()`), since two sliders at their least can be the very same pattern.
The last pictures stay until the new ones are there where only amounts changed or it was shuffled (`canStay()`), and go at once where the colors did.

## The generator's tour

Where: `ui/patterns/usePatternTour.ts`, the kit's `TourCard`.

A newcomer to the pattern generator is shown around by doing it, on their own pattern: a card beside the real control (outlined, by its `data-tour` mark) says what to do, and once the pattern changes by that control it says what just happened and what else is there (`asks`, `tells`), so nothing is read before it's tried.
The steps are Randomize, Remix and Shuffle, the kinds, a change by hand, sharing it by link and saving it (the one before the other, as their buttons stand; these two only say what's there and ask for nothing, `isOnlyTold`); someone who brought a pattern from the start page begins with changing it by hand (`ORDER_FOR_ONE_BROUGHT`), so the first step doesn't throw theirs away.
The card covers and dims nothing, takes no focus, and every control works as ever; where the page is one column it's a strip in the page's own layout.
It begins with a welcome (`ui/patterns/PatternWelcome.tsx`: what this place is, in a few plain words beside six finished patterns, or beside their own for who brought one, as most do from the patterns' start page; Show me how and Look around myself), so nobody's first sight of the generator is an order to press something.

It's offered once (kept in `localStorage` under the app's name), to nobody a real link brought or who had a pattern here before (`isNewcomer` in `ui/patterns/page/PatternPage.tsx`; the start page says `isNewHere` for a pattern first made there), steps aside for a grid, a crop, placing and dialogs, and starts again from Show me around in About.
A control that's moved or renamed takes its `data-tour` mark and the tour's words with it.
Every end-to-end test is a first visit, so `playwright.config.ts` marks the tour as had; `e2e/patternTour.spec.ts` is its own.

## A page about each kind

Where: `doc/patterns/pages.ts`, `routes/patterns_.$kind.tsx`, `ui/patterns/examples/KindPage.tsx`, `editor/patterns/kindShowcase.ts`.

`/patterns/weave` shows what a weave can be, for whoever searches for that or is sent it: pictures first, few words, every example's leading to its own page, and Make your own to the generator.
It isn't the generator: that has one address, `/patterns/editor`, which nothing done in it changes (the owner's choice, so picking a pattern does the same wherever it's done).

### What a page is made from

`PATTERN_KIND_PAGES` holds what each is called and says, and its type asks it of every kind: its `slug` (public, so it never changes afterwards), the `word` before "pattern generator" in its title, and, as lists, so a page can have more of any of them later: `paragraphs` (the first is true of that kind and no other, what it makes and what for, and is what a search result shows), `examples` (the first is large at its top, any more come first under it, before the kind's others; each by its file's name, with `opensAt`, how far into its loop it's shown and starts, for one whose loop starts with little on it, and `focus`, the place kept in view where the large picture is cut to its box), `throws` (random ones picked by eye, each with its seed, the link version it was thrown as and, where a throw alone is dull, `settings` of its own over it, filling the page up to six where the examples are few) and `related` kinds, which are first in the row it ends on.
No slug can be `edit`, `examples` or another name the site keeps for a page of its own (a test has the list).
It's a file of its own that imports nothing, since every page of the site loads it.
A new kind is one entry there and a run of `node scripts/bake-previews.mjs` with the dev server up, which makes its preview picture from its first example (or from its `preview`, an example for the picture alone, for a kind with one that tells more when it's as small as in a chat, as Pixel land has) and adds its line to `public/sitemap.xml` (run it with the slug again when the example or its drawing changes); `kindPages.test.ts` says what's missing.

An address written another way (`HeatMap`) goes to the kind's own, and one that means no kind to `/patterns`.
A picture there, as the start page's, leads to the generator through `generatorLinkTo()` (`ui/patterns/generatorLink.ts`), whose history state says the site offered it: the generator then has no Back to link, which is for a link someone was sent.

### How it behaves

The page scrolls as a whole (`data-scrolls` on `<html>`, set in `routes/__root.tsx` by its route, as for the patterns' start page; every other page is the window's height), so the keyboard scrolls it at once.
Nothing on it plays by itself (see [Nothing plays by itself](animation.md#nothing-plays-by-itself-owners-rule)): the large picture has a Play in its corner and plays from then on while a quarter of it is seen (`useIsSeen()`), and a moving tile plays while it's pointed at or focused, which a finger doesn't.
Under `prefers-reduced-motion` only the large one's Play moves anything.
A moving picture opens in the generator at the moment it was shown at (`opensAt` in the link's history state).

What's out of view or paused has no more frames made (`usePatternList()`'s `rests`).

### What's on it

The example across the top, still until Play is pressed, the name, the description and Make your own; then the kind's other examples, made up to six by throws picked by eye (`showcaseOfKind()`, the `throws` of its page, thrown as of the version they were picked at), so no page is empty and each shows how different one kind can be; then six other kinds, the next in the list and five far from it, so a search engine gets from any page to all.
Every picture is a file, and nothing is drawn until something is played: drawing them took hundreds of megabytes, and an iPhone closed the page.
An example's is its `public/example-tiles/<id>.webp`; the one across the top (in two sizes) and the throws are in `public/kind-pages/`, named by `editor/patterns/pageFiles.ts`.
`node scripts/bake-kind-pages.mjs` writes those missing, with the dev server up, or a kind's again by its id after its page, first example or drawing changes; a test says which are missing.

### Pictures that are out of date

Every ready-made picture of a pattern is listed in `editor/patterns/bakedPictures.ts`: those on the kinds' and the finishes' pages, the previews of their links and of the examples', and both start pages'.
The scripts that make them note what each was made from in `editor/patterns/bakedLooks.json`, and `bakedPictures.test.ts` fails with the commands to run once that has changed: the example's file, how it's shown, or how its kind draws, by a few of the kind's pinned fingerprints.
Nothing is drawn for it, so it takes no time, and a new setting that changes no drawing makes nothing out of date.
Never change the notes by hand: a picture is up to date once it's made again.

It can't see a change to how something is painted that no fingerprint holds, such as Marbling's shader or a finish: make those pictures again by hand.
Explore's, Slice's and Overprint's pictures, the templates' and the pages' own previews aren't on the list.

### Into the generator

Make your own, the large picture and each tile go to `/patterns/editor#…` with that picture, so what was in hand there is one undo back, as with any link (an example's picture has its own page as its address, for a copy of the link or a new tab: [Each has a page](#each-has-a-page) under [Pattern examples](#pattern-examples)); only looking at the page touches nothing of it.
A pattern after a kind's own address goes to the generator too.

### The server sends the page's words, headings and links

Where: it and the patterns' start page are drawn there: no `ssr` setting, so nothing it renders may ask for the window, and what does waits for `useHydrated()`, and nothing it imports may make an id as it's imported, see Conventions.

The server sends the page's words, headings and links so it needs no `ui/shell/WithoutScripts.tsx`; the generator lists every kind's page there.
The route's file name has an underscore (`patterns_`) to be beside `/patterns` rather than inside it.

### How someone gets to one from the generator

Copy link's arrow has Copy link to the Weave page, named by the kind in hand and greyed for a grid.

## Pattern examples

Where: `examples/patterns/`, `editor/examples/patternExamples.ts`, `ui/patterns/examples/PatternExamples.tsx`, `ui/patterns/examples/ExampleGallery.tsx`.

Patterns to start from, still and moving, and **one file each, listed nowhere**: a file there is a link's JSON with its `name` and a `note` (what makes it work, for whoever makes the next one), found by the build (`import.meta.glob`), and everything else a list needs (its kind, family, style, loop, the words a search finds it by, its colors' names from `lib/colorWords.ts` among them) is worked out from it.
The order is the kinds' own and then by name; the gallery's All kinds spreads the families and kinds through each other (`mixedExamples()`), so a new one finds its own place.
Settings and motion are read (as a link is, `pictureOfHeld()`) only when asked for, so a long list costs nothing to have.

**To add one**: put its file there and run `pnpm examples`, which writes the README's list and links and runs the checks (`patternExamples.test.ts`: it opens, it has a name, a note and the usual size, it's no copy of another, a moving one loops without a jump and no shape drops out between frames, and the README is as it would be written).
Then `node scripts/bake-previews.mjs` makes the picture its link is previewed with.
It needs no pin in `patternFingerprints.test.ts` (the moving ones made before that have one, which stays).

### What one has to be to get in

A picture you'd put on your own wall, looked at full size and not only as a tile; made at 1920 × 1080; showing something its kind doesn't show by itself (a color share, a line, a style, a size far from the usual), and not a near copy of another in color, density or mood: beside the rest in the gallery, it's told apart at a glance.
One idea each: if the note needs two sentences to say why it works, it's usually two.
A name of one word, two at most, for what it looks like and never for how it's made.
A moving one is slow, closes on itself and is good as a still too, since its first frame is its tile ([Patterns that move](patterns.md#patterns-that-move) in `docs/drawing-documents.md`).

### How many

About four for a kind, up to eight for one with many styles (Heat map, Dither, Nu Industrial, Sashiko, Op art).
Past that a new one takes the place of the weakest.
A kind with none is better served by one good one than a rich kind by its ninth.

### Each has a page

Where: `editor/examples/exampleLinks.ts`, `routes/patterns_.$kind_.$id.tsx`, `ui/patterns/examples/ExamplePage.tsx`.

`/patterns/ridgelines/canyon` (`addressOfExample()` and, for the router, `linkToExample()` in `doc/patterns/pages.ts`, which say where one is for everything that links to it) shows it alone to be looked at, still, in the very view a shared pattern has (`PatternView`), with a line that names its kind and links to that one's page, and arrows on the picture to the examples beside it, which the arrow keys and a swipe do too: its kind's own first and then all the others (`examplesStartingWith()`; the history's state keeps whose come first, `firstKind`), or in the gallery's order where it was opened from all of them (`openedFrom`).
Each takes the last one's place in the history, so Back leads to where the first was opened.
There's no Close, which says nothing to someone who came by a link: a link at the top left names the page it leads to, the example's kind or All examples where it was opened from those, and goes back in the history where that page is what's behind it, so it's as it was left.
Its link is previewed with its own picture, `public/og-examples/<id>.jpg`, which `node scripts/bake-previews.mjs` makes for those without one, with the dev server up (after a change to one, run it with `examples/<id>`), adding it to the sitemap too, and with it `public/example-tiles/<id>.webp`, the same small and without its name; `exampleLinks.test.ts` says what's missing.

`/patterns/examples` is all of them, on the patterns' start page, and `/patterns/examples/<id>`, where each was before, sends on for good to where it is now.
The id is what finds it, so one with another kind's name before it goes on to its own, and one that means nothing to that kind's page.

### An id is public, so it's for good

Links to it are out there.
One that's renamed or taken out leaves its id in the `formerIds` of the example its link should open now, itself renamed or the nearest to it, and the old address goes on to the new one.
`examples/patterns/public-ids.txt` has every id there's been; `pnpm examples` adds to it, nothing is ever taken off it, and a test fails when one leads nowhere.
- **A tile of one is a link to its page as well,** wherever it's shown: a plain click does what a click does there (puts it in hand; on a kind's page, opens the generator on it), and a right click or a long press, Ctrl or the middle button do what the browser does with any link, Copy link and a new tab among them, so there's no menu of our own.
  The kit's `AddressButton` is that (`PictureTile` with an `href`), still a button to a screen reader and to Space.
  With one in hand just as it came, Copy link's arrow on the patterns page has the link to its page too.

### Where they show

In the column (`PatternExamples`), after the kinds' pictures, up to four of the kind in hand (`rowOfExamples()`: still and moving mixed, the one in hand always among them), so it never grows, and Show all, which opens the gallery (`ExampleGallery`, a kit `Dialog` with `size="window"`): filters by family, a switch for only those that can move (each is a still picture as well, so none is ever left out as moving), and a search by name, kind, style, color and dark or light.
One click puts one in hand, still until Play is pressed, and closes it, as one step of undo; it's a choice and not a throw, so it replaces what's held too, and the footer says so while anything is; opened again in the same visit it's as it was left.
The page and the editor's dialog share all that; in the dialog an example's keyframes are stretched to the document's loop, and a grid's tile takes the settings alone, since tiles don't move.

### What keeps it quick with hundreds

A tile shows its file in `public/example-tiles/`, fetched once it's near, over its first color.
One example plays at a time: the one pointed at for a moment or held by the keyboard, so none does under a finger.
None does under `prefers-reduced-motion`.
What plays behind the gallery waits while it's open.
