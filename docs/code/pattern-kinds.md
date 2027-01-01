# The kinds of pattern

How the kinds with rules of their own are drawn.

## Nu Industrial

Where: `doc/patterns/nuIndustrial/nuIndustrial.ts`, `doc/patterns/nuIndustrial/icons.ts`.

Nu Industrial gathers what it draws by level and color (`makeSheet()`), so hundreds of marks are a dozen or two shapes: nothing on it is a shape of its own.
Icons are recipes (`FAMILIES`), each a set of loops in a square from -1 to 1 that never cross; lettering is the baked outlines of `starters/lettering.ts`.
The words and codes are the generator's own (`WORDS`, `codeOf()`, which passes over numbers that mean something to someone), and no icon may be a pinwheel of four (a test checks).
A Poster is composed rather than dealt (`layPoster()`, a composition each: `compositionOf()`); in a Sheet each mark must lie on one ground, and the ink is asked of the ground under it (`inksOn()`, `inkAcross()`).

`heroes` and `grids` are lists, the fields working the first.
A kind can name settings of its own that Simple shows too (`simpleOwn`: Nu Industrial's Fullness, the one between calm and busy).
One that belongs with the style and size goes in `layoutOwn` (Black hole's Hole size): it's shown there, in Simple too, and not in its own group.
Its lines are round its plates (`plates` in `linesOf()`).
Its colors turn by a wipe (`wipeOf()`): the whole sheet drawn in the next colors, the ground's too, in a clipped group over the one before, so everything is always in the set's own colors with an ink picked for its ground.

A place in a Sheet is taken whether or not anything is in it, and large marks have a grid of their own (`underHeroes`), so filling the sheet up or moving a large mark moves nothing else.

## Sashiko

Where: `doc/patterns/sashiko/sashiko.ts`, `doc/patterns/sashiko/motifs.ts`, `doc/patterns/sashiko/clothPieces.ts`.

Sashiko is motifs in running stitch on cloth.
A motif is a recipe (`motifs.ts`): the lines of one repeat, in motif sizes and knowing nothing of px, each from one place where lines meet or turn to the next and never across another, and the two steps that repeat it.

### Stitches and cloth

Stitches are fitted to those lines (`laidLinesOf()`): a whole number to each, or one where the motif `isOneStitch`, stopping as far from where lines meet as keeps the threads apart (`roomAtEnds()`, found by trying, since two arcs that touch need far more room than their angle says).
Cloth is `clothPieces.ts`: patches are cut by halving the largest again and again, so more of them only cut what's there, and mends are laid where none is.
No motif may have a place that a quarter turn leaves as it was but a flip doesn't (key frets are left out for that; a test looks at every one, and at each of its sorts of line alone, since threads can be colored by them).
Every thread of a color is one shape, thousands of stitches in it, and never more than `MOST_STITCHES`: past that the motif is made larger (and past `MOST_EDGE_STITCHES` along edges, those are made longer).

Outlines of one color that lie side by side are kept a hair apart (`pulledIn()`), since a corner inside the next one makes that piece a hole in it.

### Motion

All that moves is a front that runs across the cloth (`orderIn()`), each stitch pulled out and sewn in as it passes: Flow takes them out and sews them in again (`sewnIn()`), Cycle colors sews each in the next thread that shows on its cloth (`threadLooksIn()`, the cloth itself staying as it is).

### Lists

What there can be several of is a list, all of it drawn: `mends` (lots of them, a lot sewn over the one before, `IPiece.layer`), `hems` (each as far in as its own `inset`, the motif stopping inside them all), `seams` (all of them on every edge), `stripes` (striped cloths, each thrown for a piece by itself, so two on one piece make checks) and `motifs`.
What one throws is numbered on from the first's by its id (`throwOfId()` times `THROWS_APART`), so taking one away leaves the others as they were.
The fields work the first of each but for `motifs`, which are shown one by one (`Motifs` in `ui/patterns/settings/PatternSettings.tsx`, in the Motifs group): empty, Motif count deals the pieces theirs, the style's own first (`dealtMotifs()`); with any, the pieces are sewn with those alone, each drawing for a piece by its `share`, at its own `scale` (its stitches staying as long, in finer thread where they're too short for it, `finerFor()`) and `turn`, and Motif count is greyed; another Style lets go of them.
It has two things on its entry that any kind can: `startsWith`, an angle or line width it starts with when it's picked or reset, which goes again with the next kind unless it was changed, and `whyNoLineStyle`, for lines broken in a way of their own: Line style, Gap and Dash length are greyed with it (`whyLineStyleIsOff()`), and March works all the same.

## Ridgelines

Where: `doc/patterns/ridgelines/ridgelines.ts`.

Ridgelines is a land in level lines, made in this order: `landOf()` lays the lines out from the horizon to the front and measures each at the same places across (`heightsOf()`, by the style's own rule in `LANDS`, with what stands on the land put on it), `seenOf()` says which stretches nearer land leaves in sight, `curvesOf()` draws those with few curves, and `looksOf()` colors them.

**Peaks and valleys** are one list, `landforms` (`doc/patterns/ridgelines/landforms.ts`), each with a place, a width and a height of its own that goes from -1 through 0 to 1: over 0 it's a peak (a mountain, or a crater by its `shape`), under it a valley, and the panel names it by that (`landformNameOf()`).
None is special, and a land can have none.
Massif and Crater are plains (`isPlain()`) that hold nothing but their landforms, so the shared Height, Spread and Look farther on (`landShift`) do nothing there and are greyed; a style starts with its own (`startingLandformsOf()`), and picking a style goes through `withVariant()`, which swaps those nobody touched.

### How high the land is

`height` is the land's own (Land height in the panel), and what goes by how high things are asks `tallestOf()`.
Where two meet, the higher wins and the fold between them is rounded (`met()`), so a third changes nothing far from it; a valley is taken off whatever is there, and the horizon stays level over it.
Each takes its lower summits and its roughness by its id (`ownShapeOf()`), so none is a copy.
In a flight they stand still on a plain while the lines run through them, and ride with any other land: up from the horizon, out under the front, and back where they were once round.

`y` is where the foot stands in the picture, its horizon the farthest; `standOf()` and `withTipAt()` turn that and the height into the two handles on the picture.
Throws put down the one Massif or Crater is about and never more, nor any valley: the rest are someone's own (`isPlaced`), which stay, as near as they stood, while Layout is held (`withLandformsStanding()`).

### Flying over it

The land is a cylinder: each line is a slice of it at its own turn, so a flight (`flowShift`) turns it and ends where it began.

**Waves** is the one style that isn't a land flown over: its lines stay where they are and what's in `waves` (a list, each a height, a length, how often it passes in a turn and what's in the middle when they're in step) runs along each of them (`doc/patterns/ridgelines/ridgelineWaves.ts`), whole numbers of times a turn of `flowShift`, a few more or fewer on each line (`waveDrift`; one pace for all the waves of a line, or they'd shimmer where they are instead of sliding along as one; and never the pace of the line beside it, `ownPaceOf()`, or they'd read as sheets moving together), so all are in step at one moment of the loop (`inStepAt`) and it closes; neither how often nor how far apart they drift takes keyframes.

### A wave's place and height

Each wave also has a place on the land (`x`, `y`), where it's highest, how far out from there it reaches (`width`, `depth`) and the way it goes (`angle`, 0 along the lines, 90 to the front, so a crest passes from line to line).
Its `height` says how high it is, whatever else is in the list, on a land as high as `height` says: those a land starts with add up to `USUAL_HEIGHT`, which is all of it. (Until version 14 the waves shared out one height, so one alone was as high at 1% as at 100%; `version13To14()` in `patternLink.ts` keeps older links as they were.) They're placed and dragged on the picture like peaks are (`placedWavesOf()`), a wave's tip being its height, each by itself, those lying in the same place too: a drag that took others along read as a fault.
A peak or valley takes the lines' waves too, by its `waveShare` (shown in this style alone, `landformSettingsOf()`).
It's never thrown at random yet, since a throw that could give it would change what every seed and grid throws: that waits for the next link version.

### Narrowing and rims

Any style can narrow towards the back (`backWidth`: each line then has a `span` of its own, which everything that walks a line goes by) and be framed by `rims`, a list, each a line round the land's own edge, or a little out from it (`offset`), going down in front by its `drop` as the front of a slab, which filled land fills (`frontOf()`, one shape, `Front`).
A rim on the edge follows the land's ends and its farthest lines, and is cut where the land stands before it.

**No line may pop in or out**: there's one line more than `count` while the view is between two, the farthest comes up from the flat as it fades in and the nearest lies down before it goes, and all of it (heights, widths, colors, what hides the sun) has to go by a line's place, never by its number in the list; a test measures the skyline and every line just before and after a line comes in.

### What's hidden

The places across, and which curves are joined into one (`joinedRuns()`), go by powers of two and never by what moves, or lines would shimmer.
Hidden lines are cut by default, so an SVG holds only what's seen; `Ground`, one shape in the ground's color, is there only when something's behind the land.
A line that's all out of sight is kept whole but hidden (`isHidden`), so none comes and goes in the list as the view moves.
Filled land is one shape a line, its line and its area together.

### Colors

What the peaks are colored in is a list, `peakBands`, each a color from a height up to where the next begins (a tree line and a snow line are two), the fields working the first.
Such a color begins at an edge on lines and thins out like snow on filled land, where an edge would be a step on every strip.
A color along a line takes as few stops as keep it within `STOP_TOLERANCE` (`paintOf()`), and a line is never wider than `MOST_INK` of the room to the next, so a grid's small tiles don't turn solid.

### Random throws

Its random throws are whole looks (`ridgelinesLook()`: pen, night, mist, relief, planet, flight), since its settings thrown one by one seldom suit each other.

### Suns and moons

What's in the sky is a list shown whole, called Suns and moons in the panel and `orbs` in the data (a planet is one too): each is drawn in front of those before it in the list, which the panel shows nearest first, a row each with a grip that changes which is in front.
One drawn in lines, or fading, has an `angle` round its own middle (0 is level lines and a fade downward), and what's nearer is cut out of it where it stands on the page, whichever way it's turned.

**A nearer one lets what's behind it show through only as far as it's told to (`fillOpacity`, Fill in the panel, 1 unless set; what's partly seen is drawn a layer per strength, `layersOf()`, the stronger over the fainter, so no seam shows), and has no line round it**: a gap of ground round it, which it had once, was read as a stroke.
What's filled covers what's filled behind it, and what can be seen through (a ring, lines, a fade) is cut out of what's behind (`holeOf()`: a disk by `diskOf()`, by `combineShapes()`, and lines where they go in under it, a hair inside the edge so no sky shows between).
Where the two are of about one color (`alikeness()`), or a moon in front of a planet would vanish, the farther one takes on a little of the sky's color, as what's far off does (`shadesOf()`): one step off the shades of those it stands behind, up or down, so a row of them doesn't fade away step by step, and by how far they're into each other, so nothing jumps when one moves in front.
The nearer one's `separation` says how much (0: they melt into one), and for a ring or lines how wide a gap is left round them.

One wholly behind another is kept, hidden.

### Where a new sun goes

`newOrb()` puts a new one where there's most room, in another size and the clearest color least used, one that's told from those it's put before, and `skyOfSeveral()` is the rare throw with two or three (a planet with a moon, a pair, a row).
An orb someone added, moved or changed says so (`isPlaced`), and every throw of the kind then keeps that whole sky for what it is, but not for where it is, which was picked for one land (`doc/patterns/sky.ts`, which looks at a small picture of the new one): another style in the variations gives each a new place that suits it (`withSkyPlacedAnew()`: in the sky or a good part of it up behind a ridge, clear of the others), and Shuffle, a mood or a held layout leaves each where it is unless the land now hides it, which brings it up as far as it takes (`withSkyKeptInSight()`).
One whose place has keyframes stays on them (`withMovingSkyKept()`, which does the same for peaks and valleys).
Only throws ask for any of this: a place that's typed or dragged is that place, and drawing never moves one.

A sky that was only thrown is thrown again.

### Lights

The light on the slopes comes from a list too (`lights`, from either side, the fields working the first) and from any orb with a `slopeLight`, from where it is; `litAt()` adds them up.

## Weave

Where: `doc/patterns/weave/`.

Weave goes by one rule per structure, which strand is on top where two cross (`IDraft`, from `draftOf()`); `floatsOf()` turns that into the stretches each strand lies on top, and cane and hexagonal, which no draft can say, are lays with floats worked out by where they cross (`passesOf()`).

### How it's painted

It's painted as `passesOf()` lists it: each lay whole, darker, one over another, then the floats that go over what covered them.
So a crossing is never a shape: the strands of a color at a level are one shape of dashed lines, whose dash is the float and whose gap is where it goes under, and thousands of crossings are a few hundred lines.
Depth is such levels, each a little shorter, narrower and lighter than the one under it (no gradient per float).
How many levels a float takes, and what's too small to be worth drawing, go by how large a strand is in the picture (`desktopPx`), never by px alone, so a weave scaled whole is the same drawing.

A strand whose color changes along itself (a streak, or its colors turning) has a shape of its own with a gradient along it, two stops in one place where the change is hard.
Where nothing shows between the strands they're laid whole whatever Tuck under says, or the ground shows as hairlines.
Its colors turn strand by strand (`turnsOwnColors`, with `keepsBackdrop`, since its ground stays): each takes its next color from one end to the other, never through one between two.
What there could be several of is a list.

### Stripes and areas

`warpStripes` and `weftStripes` (`doc/patterns/weave/weaveStripes.ts`) write down the order the strands are set up in, each stripe with its color by number, its strands' width and a finish of its own; empty, the order and run deal it, and `dealtStripes()` lists what's dealt so one can go on from it (List dealt), drawing the same.
`areas` (`doc/patterns/weave/weaveAreas.ts`) are parts woven another way; the cloth's own style and draft settings lie under them all, so they aren't in the list (`draftSettings()` lists those settings once for both).
An area changes only which strand is on top where two cross.
With areas or strands of unlike widths the floats don't come at even steps, so `clothOf()` follows each strand crossing by crossing and gathers what repeats into runs (`gathered()`); a cloth without them keeps the short way, the same drawing number for number.

A color moved or removed takes its stripes' numbers along (`withStripeColors()`), and Remix lets go of these lists unless Layout is held.
`streaks`, `shines` and `finishes` (strands spun another way than the rest: `spunAs()` says how each is, a stripe's own finish before the last of these it's one of, before the weave's own) are lists too, the fields working the first; what a strand is thrown goes by its number from the middle (`ofStrand()`), so a wider picture or another size changes no strand.

### Looks and drafts

A random one is one of the recipes in `LOOKS` (`withWeaveLook()`), each a cloth that exists with the colors that suit it, since settings thrown one by one make a dull cloth more often than not; no throw may show a hooked cross (`showsHookedCross()`, a test checks).
Own draft (`weave.ownDraft`, rows of 1 and 0) is worked in `ui/patterns/settings/WeaveDraft.tsx`, which shows whichever style is in hand and goes on from it; that style is `isMadeByHand`, so no variation offers it.
A kind can also say what else it starts with than its size (`startsWith`).
No key in a pattern's settings may end in `color` unless it holds a CSS color: a link's are read as such (`withStoredColors()`), and a test sends every kind's own settings through a link.

## One line

Where: `doc/patterns/oneLine/oneLineRoutes.ts`, `doc/patterns/oneLine/oneLineCourse.ts`, `doc/patterns/oneLine/oneLine.ts`.

One line is a single line that fills the box, passes each place once and never touches itself: that's what the kind is, so `oneLine.test.ts` holds every style to it at a dozen proportions and with each look on.

### Three steps

It's made in three steps, a file each.
The routes say in which order the line visits the squares of a grid fitted to the box (`ROUTES`, one per style; `refinedRoute()` puts four squares in the place of one where a shape asks for finer, joined so it stays one line).
The course says where the line lies: straight pieces and turns, bent by sway and pull along a flow that can't fold (`carriedBy()`), and how much room each place has (`measureRooms()`: the widest circle there that reaches no other part of the line), so a width is always a share of the room and nothing can make it touch.
The drawing gives each stretch its color and width (`runsOf()`), one shape with an edge per stretch and the width on its points (`widthShare`).

Two colors side by side leave a hairline between them, so the same line lies under it a little narrower, its changes of color elsewhere (`underRuns()`); a line in one color of one width stays a single stroke, for pen plotters.
Dashed or dotted, the gaps along it are smaller than the bare room beside it (`dashesIn()`), so the eye follows the line and not the rows; and it starts solid, coarse and with a dot at each end (`startsWith`, `endDots`), whatever the kind before had, so it's seen to be one line at once.

### Shapes and what follows the line

Its shapes are placed on the picture, by shares of all inside the margin, not of what a bare edge leaves; a placed one runs as fine inside as its outline takes to show (`SHOWS_AT`).
What runs along the line, bends it, glows round it or goes with it is a list in the data (`pulses`, `sways`, `swells`, `glows`, `endDots`, `focuses`, `companions`), and all of each is drawn: where lots of pulses meet the brightest shows (`brightestAt()`), swells multiply, sways together bend it no further than one at full strength does, so it still can't touch itself, and a glow past the first lies under the line on a line just like it, since a shape has one glow.
Two of them are lists in the panel too, rows from the first one on, empty to begin with: the shapes, and the lines beside it (`companions`: Inline, Casing, Shadow, Track).
The others are plain fields for the one there is and have no Add, since a second changes too little to be worth a row, though a link may hold more.

Where shapes come to more squares than the line can take (`MOST_STOPS`), those added last give way, so one placed first never changes for it.
The kind's panel leaves out what does nothing just now instead of greying it (`leavesOutUnused` on its entry, `isLeftOut` on a setting; `isForMotion` is only under Animate), having so many, and a test draws every setting in every style to hold that to what's drawn.
What there's only one of stays a single setting: how thick, round and even the line is, the pen it's drawn with, the colors' way along it, and which part of it is there (two parts would be two lines).
There's no second line interlocked with the first either, since the name wouldn't be true.

### Random throws

The random throws are whole looks (`withOneLineLook()` in `doc/patterns/oneLine/oneLineLooks.ts`), each with ranges of its own, rather than every setting by itself.
Its thickness is a share, so it has no Line width, and the Draw motion (`drawShift`) is its alone.
It can't be a tile that repeats: the line has two ends and turns back at every edge.

## Op art

Where: `doc/patterns/opArt/opArt.ts`, `doc/patterns/shared/warps.ts`, `doc/patterns/opArt/opArtFigures.ts`, `doc/patterns/opArt/opArtTunnel.ts`, `doc/patterns/opArt/opArtLook.ts`.

Op art is a flat, regular figure bent until it looks as if it swells, sinks or winds away.
Its styles are the figures (`FIGURES`: Checks, Stripes, Dots, Cubes and Tunnel), and what bends them is the same for all: `opArt.warps`, a list of bulges, twirls, rolls and waves (a pinch is a bulge below 0, a fold a roll), each with a place, a size, a strength, an edge and a color that gathers in its middle.
The warps are one smooth flow followed together (`bentPlace()`), so their order means nothing and no pile of them folds the figure; a bend added to a place outright would.
A figure is laid out flat and each of its sides carried through the flow as a curve, with the flow's own slope for its handles.

**Tunnel** is a checkerboard laid by the logarithm of the distance to its far ends (`opArt.tunnels`, one to six), so its squares stay square all the way in and run round all of them; each ends in a hole once its squares are too small to draw.
Between ends the squares have to part (a rule of any such board, not a fault to look for), and those there are the largest: between straight tunnels that's a gap, so a tunnel has a `twist` of its own that sweeps it into a stream, several that are thrown are always wound, and one that's added is wound as the last one is.
Don't lay the board out from the place where they part, though that looks the neatest in a still: every square then whirls round while an end is moved.
`overallStrength` works every warp and twist together.

At 0 none of them does anything, so their settings say to turn it up first, and adding one puts it back to 1 in the same step (`withOneMoreBend()`; not a keyframe, where it only is at 0 for now: `isRaisedByAdding()`).
A setting of one thing in a list that's held down by the rest of the pattern says so in its own `whyOff`, which is given the whole pattern second.
Warps and tunnels are placed on the picture (`placedListsOf()`), a warp's diamond being its size.
Where nobody placed them the seed deals their places (`withPlacesDealt()`), which is all Shuffle has to change here.

Shading (`lights`, a list) is only for bulges and rolls, and is left out without one.
The ink is one color or each in turn, `inkShare` how much of the figure it covers.
Flow slides the figure under its warps, or flies into the tunnel.
It can't be a tile that repeats.

## Isometric city

Where: `doc/patterns/city/`, `doc/patterns/shared/horizon.ts`.

Isometric city is a city seen from above at an angle, in three styles (Metropolis, Blocks, Old town).
It's laid out on a plan in plots from the middle of the picture (`cityPlan.ts`: `i` runs down to the right, `j` down to the left), built up block by block (`cityBlocks.ts`, `cityBuildings.ts`), and every block and plot throws its own numbers by where it is, so a wider picture shows more of the same city and a tower put in one place changes nothing in another.

### It's built once and only colored again

`builtCityOf()` keeps the last few by the settings that build them (`builtBy()`, which leaves out the colors, the hour, the clouds, what goes by and how much is lit), and a frame of a loop asks each layer's color for the hour and makes only what moves.
So a new setting says which of the two it is: one that builds goes in that key, and one that only colors, lights or moves stays out of it, or every frame builds the city anew.
Outlines are gathered by what they are and the level they lie on, never by the color that has now (`citySheet.ts`: an `ICityPart` knows how to ask for its color), and a part that isn't there at an hour keeps an empty shape, so a day has the same shapes all through.

**What hides what** is worked out, not painted over: things are taken from the front to the back, and a horizon (`newHorizon()`: `seenOf()`, `cover()`) cuts each face to what shows over all that's nearer.
The lakes use the same horizon with the page turned over (`cityWater.ts`), since what's nearer hides what's farther in a mirror too.

### The light

Where: `cityLight.ts`.

The light is a table of hours, each with how much night, gold and blue there is in it, softened between; `city.hour` runs past 24 so a day can go round, and the Day preset paces it (`DAY_PACE` in `doc/patterns/motion/`: slow at both ends of the day).
The colors are all the pattern's own, turned by that light (`cityColors.ts`): towards night a hue goes round by way of red and violet, or of turquoise, never straight across, which is gray, and colors with no hue to speak of get two nights, blue and violet by the way they face.

### Cars go by the lights

Where: `cityTraffic.ts`.

Cars go by the lights : each goes from its place before a crossing to the same place before the next in its street's turn, so none runs into another and a loop has no seam.
Its places (centers, towers, parks, lakes), trees, traffic, lights, clouds and color sets are lists (`city.*`; `cityThings.ts` for all but the places); places have handles on the picture, the second one at a tower's top.
It can't be a tile that repeats.

## Pixel land

Where: `doc/patterns/pixelLand/`.

Pixel land is a landscape in whole pixels.
It's painted from the back to the front on a screen (`pixelScreen.ts`) that holds a row of colors and a step on it for each pixel, never a color, so nothing is blended: what lies between two steps is dithered once at the end by the grid, and each color then becomes one shape of level lines (`shapesOfPixels()`).
Every layer of the land knows its ground at every column, so whatever's put in the picture finds the ground it stands on (`standsOf()`).

### Colors

the pattern's own are two rows, the sky's and the land's (`rampsOf()`); what the land is made of can have a color of its own, for all of it or for one thing, which becomes six tones for each distance (`pixelPaints.ts`), so a painter asks for a tone of rock or tree and never for a color.

**Things** are one list with a place each (`pixelThings.ts`), handled on the picture by `placedListsOf()`: the seed deals them (`pixelDealt.ts`) until somebody changes one.
By the two mountain lakes it doesn't deal but composes, one of nine views (`pixelViews.ts`: a clearing, a bay, an outlook), each with something near at one side, land from the other and room between.
A click while placing adds another of the one in hand, like it (`addedAs`, `withAdded()`'s third argument).
Which settings show goes by what's in the land, not by its style alone (`growsOn()`, `snowLiesOn()`), since anything can be put in any of them; `pixelLand.test.ts` holds each left-out setting to doing nothing.

**Motion** is in steps (`pixelTime.ts`): `flowShift` and `pixelLand.dayShift` are taken to the nearest of 192 a turn (`flowSteps` on a kind, `inSteps()` in `doc/patterns/motion/`), so frames that are alike are made once, and at 0 everything is exactly the still.

**What it costs** is its rows, up to seventy thousand, so the display list packs a shape that's nothing but such rows into one entry (`"R"` in `doc/geometry/path.ts`, `rowsOf()`), and a moving picture hands on the very points of a color whose rows are those of the step before.
Drawn smaller than a pixel each, rows that meet let what's behind them through as lines, so `drawRun()` lays them all a little taller under themselves first (`hasSmallRows()`).
The two lakes among its examples are settled by eye and held pixel by pixel (`patternExamples.test.ts`): whatever's added may not change them.
It can't be a tile that repeats.

## Botanical

Where: `doc/patterns/botanical/botanical.ts` draws; `plants.ts` grows; `plantsMoved.ts` moves; `leaves.ts`, `flowers.ts` and `plantsDrawn.ts` are the parts; `botanicalLooks.ts` the plants there are and the looks that are thrown.

Botanical is stems, leaves, flowers, berries and tendrils grown by rules.
`gardenOf()` grows a garden once from the settings that decide what grows, as stems (spots along a line, with when each starts and is done) and things on them (each knows its stem, its spot and which way it looks), and keeps the last few, so a moving picture's frames and a change of color or line grow nothing again.
A style is an `IStyle`: what's planted first (`lay`), where the rest may go (`allowed`), whether it goes round the edges (`goesRound`, which is what lets Trailing, Foliage and Scattered repeat) and whether its flowers have to stay in the picture (`isWhole`).
Then `filled()` finds the barest place left, again and again, and grows a twig, a leaf or a tendril into it from the nearest stem; each throw goes by its place, so a change in one corner leaves the others.

Nothing's drawn as a shape of its own: outlines are gathered by layer and color into sheets, and since a shape's fill is even-odd, two that overlap in one would cut a hole, so things that touch go in different sets, and while it moves so do those that may come to (`setsApart()`).
The rim round whatever lies over something else is the ground's color, drawn under it (`cellGap`).
The first three colors are parts, not a palette: the ground, the leaves, the leaves' second green; then the flowers and what's in them.
So the general color sets are dealt into those places by hue and lightness when Botanical is picked (`takesColors`, `plantColorsOf()`) and put back when it's left, and held colors stay literally as they are.

A species (`botanical.species`) is a plant with lists of its own (leaves, flowers with their rings of petals, berries, tendrils); one is picked by name and `speciesNamed()` gives all its settings, which a link then holds, so a plant that's drawn better later changes no link.
Plants placed on the picture (`botanical.plants`) are dragged by the root and the tip.

### Motion never grows anything again

`blownBy()` turns each stem about its root by the gust there (one gust a loop, going the way of the wind, the tips late), and everything on a stem goes with its spot, so nothing can come loose from it; `grownBy()` says how far each stem and thing has got.
Both are nothing at the ends of their range, so the first frame is the still picture.
Size and Turn would grow it anew every frame, so they're greyed as motion (`growsAnew`).

## Spectrogram

Where: `doc/patterns/spectrogram/spectrogram.ts`, `doc/patterns/spectrogram/spectrogramSound.ts`, `doc/patterns/spectrogram/spectrogramLook.ts`.

Spectrogram is a sound as a picture, made up from settings: no sound file is read.

### Sound

`loudnessIn()` adds the energy of every voice up on a grid of cells and only then takes it on a scale by factors, which is what makes lines glow and quiet things show; a voice is one line and its echoes at whole multiples of its pitch, so they bend together and part as they go up, louder where its resonances lie.
Torn lines and breath are noise drawn out along time.
When a sound comes and goes is a list of stretches made in one place (`stretchesOf()`, evenly by `repeats` and `repeatGap`): all it's made of goes by the list alone, each stretch by its own length and in whole cells, so the list can be as uneven as it likes, short to a cell, and two sounds given one list keep time.

### Drawing

Loudness comes in `colorSteps` steps, a shape each, a step's shape holding every run at least that loud, so tens of thousands of cells are a dozen shapes of level lines, which the display list packs (`rowsOf()` there, which also packs very many lines that don't touch, and says which it is, since only rows that touch are drawn taller when small).
As Lines or Dots they're `MOST_SOUND_MARKS` at the most, as cells `MOST_SOUND_CELLS`; finer than that, they're drawn larger (`finestSoundSize()`, which is also where Cell size starts and what its hint says, for a picture this large).
However wide or low the picture and however many the voices and their lines, making one is a bounded amount of work: `gridOf()` takes fewer cells where `loadOf()` says the voices would take too long to lay, only what's ever seen of a round one is made, and a sound torn into very many runs is made again coarser.
Something new that a voice is made of is counted in `loadOf()`.

Round, rows of cells still, asked of the ring at each place; as Lines, rays.

### Motion makes nothing again

`madeOf()` keeps the marks by what they hang on, Flow (`flowShift`) only moves or turns their shapes (by their own transforms, straight with a second copy after the first, whose runs reach a cell into it, step by step, so no line shows where they meet), and a sweep is a gradient laid over them, so a new setting that moves something has to stay out of `keyOf()`.
Since the pattern's own shapes are moved then, `transformCarried()` in `doc/patterns/kinds/kinds.ts` reads where a pattern was moved to in a document against where its settings put each shape.

**Voices** are a list, dealt by the seed and the style (`dealtVoices()`) until one is changed: then all of them are the settings' own (`dealsVoices` off), until a throw or another style deals them anew (`doc/patterns/shared/dealt.ts`).
Each has a handle on the picture, on its lowest line however that bends (`bendsAt()`), and one at its end, which sets its length and bend and leaves its middle where it is (`placedVoicesOf()`).
`sweeps` is a list too, of which the panel shows the first.
It can't be a tile that repeats.

## Engraving

Where: `doc/patterns/engraving/engraving.ts`, `doc/patterns/engraving/engravedForm.ts`, `doc/patterns/engraving/engravingLines.ts`, `doc/patterns/engraving/engravingSheets.ts`, `doc/patterns/engraving/engravingSea.ts`, `doc/patterns/engraving/engravingLight.ts`, `doc/patterns/engraving/engravingLook.ts`.

Engraving is a lit picture drawn by lines alone: no fill, no gradient, every tone a line that swells or thins.
Its styles (Spheres, Drapery, Shells, Knots, Rings, Clouds, Sea) are only what a new one starts with (`startingCompositionOf()`): what's in the picture is a list, `engraving.forms` (balls, chains of rings, shells, knots, clouds), as the lights, the hatches and the cloth's folds are, and any of them can stand in any style.

### Tone

`blockedBy()` and `darkOn()` say how dark each place is from the lights, what stands in their way, what the page throws back and how closed in it is; a shadow comes in little by little, since a threshold there shows as a jump once the light moves.

### Lines

A hatch is the level lines of a field: `cutField()` for the cloth and the sea, `cut()` of a form for what's round (`ballForm`, `tubeForm`, `heapForm`), each line numbered.
Where a form turns away and its lines crowd, lines drop out by the number's rank, the odd ones first (`rankOf()`, `isCrowdedOut()`), and those left take over their ink (`widthAt()`), so a line fades out along its way and none is born beside another.
The second and third hatch begin where it's dark enough (`startsAt`).
Towards the light a line breaks into flicks that hang on its own length (`flickAt()`), never on the light.

### From a cut to a shape

`printCut()` cuts a line where something hides it (thinning just before; the outline of what's behind draws in to a point, `DRAWN_IN`), moves it by hand (`waver`, after it's known what shows, or a steep edge would swallow it), and `printThinned()` keeps few points of it, as knots in an `IInk`, true to its course within a fifth of a px however wide it is: points picked by the widths alone let lines crawl as the light moved.
All lines of an ink are one open shape whose points carry `widthShare`, so a picture is a handful of shapes.
A pale ink on a dark ground (`isPale`) draws the light instead of the dark.

### Flow moves one thing in each style

Where: `movesOf(.

Flow moves one thing in each style `) and everything else keeps still: the light goes round (Spheres, Shells), the forms turn (Knots, Rings), the cloth moves, or the swell rolls in under a still sky.
A whole turn is no turn, so a loop ends on the lines it began with.

**What stands still is made once** and kept by what it was made from (`keptByKey()` in `lib/maps.ts`, three pictures' at the most): the things (`keptThings`), the lines on them (`keptOnThings`), all the rest (`keptRest`), how the cloth lies and the sea's course.
The lines go by every setting but those said not to matter, so a new one is in their key by itself; `thingsBy`, `foldsBy` and `waterBy` list what theirs go by, so a setting that shapes the things, the cloth or the water has to be put there, or what was kept for its old value shows.

### Quick ways are exact

what a quick reckoning rules out by more than `SURELY` is out, and what's close is asked for as it always was, so not a digit of any link changes (`PERFORMANCE.md`, finding 23).
A cut (`ICut`) is rows of numbers the next one uses again: whoever is handed one reads it there and then.
`size` is from one line to the next and never finer than `MOST_LINES` across the picture.
It can't be a tile that repeats.

## Scanlines

Where: `doc/patterns/scanlines/scanlines.ts`, `doc/patterns/scanlines/scanlinePictures.ts`, `doc/patterns/scanlines/scanlinesLook.ts`, on `doc/finishes/screenLight.ts` and `doc/finishes/screenStrokes.ts`.

Scanlines is an old tube screen seen from close by, and there's no pixel in it: only upright strokes of light in level rows.
- **Light first.**
  Each thing on the screen (`scanlines.pictures`, up to 24; `picturesIn()` is what's there, dealt by the seed or somebody's own) is laid into a raster of light, a channel for each stroke of a cell, a row of the raster for each row of the screen (`layPicture()`, one short function a picture in `PICTURES`).
  Ghosts, bands, faults, static and the glass's own glow are light too, or a change to where a row is read (`IRowWay`).

### Then strokes

Where: `strokesOf()`.

Each cell reads its row's light, softened along the row alone, as a beam does, and becomes one stroke a color, in `lightSteps` steps.
A step is one length, one width and one brightness, so a screen of tens of thousands of strokes is a few dozen shapes of equal marks, each one entry of the display list (`"D"`, outline `pill`).
These two files know nothing of patterns, so anything with light in it can be drawn as a screen.

### What makes the look

A brighter stroke is longer and wider as well as lighter, and each color hangs a little lower than the last (`fringeDrop`), so there's a fringe of the last color under everything.
Red, green and blue side by side are a third of the light each, so far off a halo over the cell makes them add up to white (`haloOf()`); close by it's nearly gone, or the colors turn to pastels.

### Two layouts

Where: `strokeLayout`.

`beside`, a stroke for each color, where a picture's own color is how much of each stroke's light it takes (`sharesOfColor()`), and `over`, one color with the next hanging out under it, where a picture's own color is a channel of its own.
- **The deal knows no colors.**
  A picture says which of the pattern's colors light it by their places (`inks`, none being all of them), so `dealtPictures()` gives the same pictures in any set and in either layout, and one that's been moved is recolored with the rest; `color` is only for a color the pattern hasn't got.
  A color set any pattern takes is put in order first (`lightsFrom()`): its brightest is the light, its dimmest hangs under that.
- **Blending costs.**
  Strokes that don't overlap are drawn plainly, about twice as fast as added light, and only those that do (`areCrowded()`) and the halos are added (screen on a dark ground, multiply on a light one).
- **While it moves** there are as many shapes, in the same order, whatever is on the screen: a step nothing is as bright as just now is a hidden shape.
  A screen never has more than `MOST_SCREEN_STROKES`; finer than that, its rows are taken larger.

### To add a picture

Its name in `SCANLINES_PICTURES`, its function in `PICTURES`, its icon in `ui/patterns/settings/samples/ScreenPictureSample.tsx`, how many of what it has in `PICTURE_COUNTS` (as many as it really draws, no more), and which settings it leaves out in `SCREEN_PICTURE_SETTINGS`; the tests then try each of its settings.

## Growth

Where: `doc/patterns/growth/grown.ts`.

Growth is a grid of cells grown row by row from one side (`grow()`): each cell copies the tone, a place along the colors, of the cell over it, beside it or at a slant, and which goes by the bed it lies in (`bedsOf()`, laid over one another, the large first).
A cell that begins with a tone of its own starts a rod.
Every cell's chance is its own, by its place (`throwAt()`), and every bed draws all its numbers whether or not they're used, so no setting throws another anew.
`age` counts the cells back to where a color began, which is what glints run along (`flowShift`), so they go the way it grew.

The cells are drawn as Pixel land's are (`shapesOfPixels()`), one shape to a shade, with three `shadesUnder` each: otherwise the next color shows between two rows of one shade at a zoom that puts them between px.
A setting that decides how many beds there are takes no keyframes.

## Split color

Where: `doc/patterns/splitColor/splitColor.ts`, `doc/patterns/splitColor/splitFigures.ts`, `doc/patterns/splitColor/splitLook.ts`.

Split color draws a figure in lines alone, in the figure's own room (`ILine`: places across, down and towards us), and puts them on the page through `viewOf()`.
A flat or solid figure is sides (`sidesOf()`), each cut into strips a line can go down without leaving them (`stripsOf()`, in a room bent straight by `lineBend`); a round one is a place `along` and `round` it (`IWound`), and a line wound round that.
Every color is one shape with the same lines a step aside, blended with Add or Multiply (`mixesAsLight()`), so a color costs a shape and no more.
Lines are cut into pieces by their length in the figure's own room, so a piece is the same one however it's turned, and how loose it is goes by where it is on the page (`loosened()`): that's why turning takes figures apart and puts them together without a flicker.

A round figure hides its own far side unless `showsFarSide` says otherwise: `sightOf()` lays it out as a small picture of how near it is at each spot, a place behind that is out of sight, and `seenOf()` cuts lines there last of all, once pieces have come loose, so a piece going round the edge is cut shorter bit by bit and doesn't blink.
The seed's figures (`figuresIn()`) depend on the picture's shape, so the panel asks `splitFiguresIn()` with its size.
`angular()` makes a line's turns straight pieces before that, `warped()` in the view wrings and ripples a place, and `slid()` cuts what's on the page into slices last.
A new figure is an id in `SPLIT_FIGURES`, its outline or `IWound`, its name and its stance; its small picture in the panel is drawn from it (`sketchOfFigure()`).

## Light bars

Where: `doc/patterns/lightBars/lightBars.ts`, `doc/patterns/lightBars/lightShapes.ts`, `doc/patterns/lightBars/lightLook.ts`.

Light bars is rows of one shape, each copy with one gradient along it that has moved a little since the copy before, blended with Add or Multiply (`barsAddLight()`): nothing glows, so it costs a gradient a copy.
A row (`LightRowSchema`) says how its copies are laid out, and `copiesIn()` where each stands (`foot`), which way it goes and how strong it is; everything else, the warps too, is done to those.
A row that goes all the way round has no first and last copy: near a spread of 2 it closes little by little, so dragging there jumps nothing.
Cuts are outlines clipped to bands across the copy, a surface each.

What moves over a whole turn goes through `turnShareOf()`, since sums of fractions fall just short of 1.
A new shape is an id in `LIGHT_SHAPES` and its outline, its foot at 0 and its end at -1; a new layout an id in `LIGHT_LAYOUTS`, a case in `copiesIn()`, what fits it (`FITS`) and the shapes that suit it (`DEALT`).

## Figures

Where: `doc/patterns/figures/figures.ts`, `doc/patterns/figures/figureShapes.ts`, `doc/patterns/shared/cards.ts`.

Figures are posters: one bold shape in ink on one color, with a large word.
The style is the figure (`FIGURE_SHAPES`), and `figures.layout` how several cards lie (`placesOf()` in `cards.ts`, which holds what every pattern made of cards shares: places, inks, frames, `bendOf()`).
A new figure is an id in `FIGURES`, a function of its room that draws round `at` as far as `reach` with the pen and says what it's made of, counted, and words for it in `FIGURE_WORDS`.
It names the settings it goes by in `uses`; the others are greyed where it's the only one shown.

The words are the generator's own list, never typed, so no link carries someone's text.
Letters come from `starters/lettering.ts` as areas whose holes are named (`pen.area(…, holes)`), since every loop is a surface.
Areas side by side go in two shapes by turns (`rowOfAreas()`): two that touch in one shape stop being areas.
A line that goes over itself lays a strip of the ground under it first (`pen.lift()`).

Lines are held to what a shape can have (`WIDEST_LINE` in the pen), since a heavy one on an 8K picture is wider than that.

## Turing

Where: `doc/patterns/turing/turing.ts`, `doc/patterns/turing/turingField.ts`.

Turing is grown in two steps.
`turingField()` makes the field as the pattern stands still: a grid with `PLACES` to a ridge, asked `ROUNDS` times to be as the mean close by and unlike the mean further off (`blurred()`, sums of rows and columns, so any width costs the same), drawn along a way where there is one (`courseAt`) or round set corners (`turns`).
It's kept for the last few patterns (`grownFor()`), by everything it hangs on, so what moves must not be in there: motion, swell, layers and wear are how the field is read afterwards (`readAt()`, `inkNow()`), at a height that goes by how much ink there is (`levelFor()`, `depthIn()`).
Growing it anew in each frame would be slow, and ridges would jump about.

A setting that changes what grows goes in `wantsOf()`, one that's only read goes out of the key.
Outlines are closed right along the picture's side by a ring of bare places outside it.
A piece's color goes by the island it was at rest (`islandsOf()`), so it keeps it while it sways.
Its edges are numbered, since a surface left empty is named by them.

`madeFromCorner()` (`doc/patterns/shared/`) works a kind out from 0, 0 and moves it, which any kind that throws by place should use.

## Map

Where: `doc/patterns/map/map.ts` and the rest of that folder.

Map is one land drawn sixteen ways.
`landOf()` (`mapLand.ts`) pushes the land up by its kind (`upliftOf()`, raised or lowered until there's some of both land and sea), wears it by the water that comes past (`wear()`) and gives its heights, rivers and tops; it's kept for the last few asked for.
`placesOn()` (`mapPlaces.ts`) founds towns where there's flat ground near water and leads roads between them the cheapest way over the net.
`makeSheet()` (`mapSheet.ts`) is what every type draws with, in units of its own that `size` scales: height tints, shading, contours, water, `label()`, which writes only where there's room, and `share()`, which reads a part's amount against what the type has.

A type is an entry in `MAP_LOOKS` (`mapStyles.ts`): its colors, what it starts with and a `draw`.

### What moves keeps its shapes

letters are gathered into a shape to a character, so whatever may say another number later calls `ready()` first, and a line that may be empty is asked for with no points.
What stands on the shore is placed by the water at rest, so a tide moves only the water.
The letters are faces of the dots' `character` (`face`, outlines baked by `scripts/bake-characters.mjs`).

## Carved

Where: `doc/patterns/carved/carved.ts`, `doc/patterns/carved/carvedCut.ts`, `doc/patterns/carved/carvedLands.ts`.

A land is a height at every place (`CARVED_LANDS`), cut at `count` levels; each level's outline is a step, with a flat top and a wall that falls from its edge.
`cutterOf()` draws a step and knows nothing of lands, so a pillar is cut by it too: anything with an outline can be.
A new land is an id in `CARVED_STYLES` and an entry in `CARVED_LANDS`; it has to be smooth, or its walls show kinks.

The land is read on a grid, and an edge is a curve through where it crosses (`curvedThrough()`).
`angularity` reads it at fewer places and leaves the curve out; which side of an edge is higher is asked of that same grid, or walls would face the wrong way.

Walls are drawn from the far one to the near one (`near`), in pieces that each have one gradient.
A piece's gradient starts from the line between its two ends, so the next piece's shade is the same where they meet, and it laps over that one by a pixel only.
A wall starts a little under its top, or what's below shows as a line between the two.
How many steps are behind a pillar goes by the land at rest, so it doesn't jump from one side of a step to the other as they move.
The paper, the chips of lost ink and the torn edge are in `doc/patterns/carved/carvedPaper.ts`, which draws over anything.

## Black hole

Where: `doc/patterns/blackHole/blackHole.ts`, `doc/patterns/blackHole/scene.ts`, `doc/patterns/blackHole/lensing.ts`.

A picture is a light at every place of a grid (`lightIn()`), then marks: what draws it (`drawnWith`) knows nothing of where the light came from.
How light is bent is worked out once for each amount of bending (`lensingOf()`): for a ray that comes in so far off the middle, how far out it is after so many degrees, and how far it's turned in all.
`traceHole()` finds where each place's ray meets the disk, once, twice or three times: that's the arch over the dark and the ring under it.
A trace goes by the hole and the grid only and is kept, so a disk that turns costs a look at its light and no rays.

Each ring of the disk goes round a whole number of times a loop, the inner ones more often, so the loop closes and the disk still winds as it should.
The bright side is `lopsided`: light that comes towards you is brighter, by how fast its ring goes and how steeply it's seen.
Holes are drawn one after the other, each bending the sky but not the others' disks, and only its own disk goes before the dark of each.
Orbits are lines and not marks on the grid: `orbitsOf()` asks the same table the other way round, for how far off the middle a ring is seen at each angle.
A signal's faults (`throughScreen()`) move the light before it's drawn, so every way of drawing it has them.
The ways to lay out specks are shared with Dither, in `doc/patterns/dither/ditherLevels.ts`.

## Folded

Where: `doc/patterns/folded/folded.ts`, `doc/patterns/folded/plan.ts`, `doc/patterns/folded/foldedDeals.ts`.

A strip is laid out from above first (`planOf()`): where each fold is on the floor, and nothing of how tall or what's drawn.
Every panel keeps its length however far it's folded, so folding one up looks like paper and not like a picture squeezed.
Then the floor is seen from `above`, and a panel is a way from a place on it (across, up) to a place in the picture (`IPanel.at`).
Everything drawn on a panel is given in the panel's own places, the breaks in a line and its shake too, so they stay on the paper as it moves.
What's thrown for a panel goes by its strip and its place in it (`key`), never by the order they're drawn in.
Panels are put in order from far to near only when they're solid: see-through ones look the same in any order, and an order that changes blinks.
The shimmer where panels overlap is nothing but their lines crossing.
Colors are laid over each other as ink is on light paper, and as light is on dark.
A style is a list of strips (`FOLDED_SCENES`), dealt from the seed until someone changes one, and so are the fillings.

## Coral

Where: `doc/patterns/coral/coral.ts`, `doc/patterns/coral/coralGrowth.ts`.

Coral is grown, not drawn: closed lines of points that push away whatever is nearer than `apart`, are drawn back between their neighbors, and get new points where two have come too far apart or by chance (`stepOn()`).
A hair's difference after one step is another coral after three hundred, so the growing is sums, products and square roots only, which every browser works out to the last bit: no `Math.sin()`, `Math.hypot()` or `**` in there, starts are rounded, and turns come from `turnOf()`.
`coralLife()` keeps every eighth step, so `grown` can be dragged or keyframed; a share of a step moves the points by that share.
Each pair of points is asked once, from a grid (`feel()`).

A coral has at most `MOST_POINTS`, past which its folds are made wider.
What starts to grow is `bedOf()`: a style (`CORALS`) says from what and where, `pieces` come first, and a stone a coral started round is a hole in it.
The bed is kept for the last few patterns (`bedFor()`), by the settings it's grown from: one that only changes how it's drawn belongs outside that key.
Ripples and sway move what's drawn, never what's grown.

## Flux

Where: `doc/patterns/flux/flux.ts`, `doc/patterns/flux/partRays.ts`, `doc/patterns/flux/light.ts`.

A Flux is a list of parts, each lines of light: a style (`FLUX_SCENES`) only says what a seed deals, and `fluxPartsIn()` gives those or somebody's own.
`DRAWN` has a function to a part's kind, which gives its lines and knows nothing of how they're drawn; `makeLight()` wears them, ghosts them and draws them, and knows nothing of what they are.
Adding a kind of part is an id in `FLUX_PARTS`, a function in `DRAWN`, its name and what a new one starts with in `fluxDeals.ts`, and its small picture.

Light adds up without a blur: lines are dealt into sheets (`burn` says how many) that are blended one onto the other, and in a sheet lines alike in color, strength and width are one shape.
On a light ground it's ink instead: sheets multiply, and what fades goes to white.
A line is worn mostly by a place of its own in the noise. Worn by where it lies alone, lines side by side break off together and it reads as blocks.
Places are counted from the picture's corner until they're drawn, so the noise falls alike wherever the pattern is.
In a sheet the dim lies under the bright, always in one order, and each shape is named by its light: that's how it's the same shape from frame to frame.
What's outside the picture isn't worn or drawn, but takes its turn all the same: what's random is by a line's number.

## Marbling

Where: `doc/patterns/marbling/marbling.ts`, `doc/patterns/marbling/marblingSteps.ts`, `doc/patterns/marbling/marblingDrops.ts`.

The whole pattern is one rectangle with a `marbled` paint (_Marbled ink_ in `docs/code/drawing.md`): the kind only writes the list of what's done to the ink.
A style (`MARBLING_STYLES`) says how drops fall and which combs, swirls and strokes follow; the settings multiply that, so 1 is always as the style has it.
`touches` come last, one step each, and are what's dragged on the picture.
`progress` shows it being made: `upTo()` cuts the list by the work in it, not by its length, so three combs take as long to watch as two hundred drops.
Flow gives each step a little sway of a whole number of turns, so a loop closes exactly; nothing is carried from frame to frame.

## Petals

Where: `doc/patterns/petals/petals.ts`.

Petals round one middle or several (`petals.blooms`, placed on the picture), each turned by `turnBetween` from the one before, the golden angle at first, so the spirals show up by themselves; a tenth of a degree off makes others.
Petal number `n` is `spread * n ** power` from the middle: a power of 0.5 has them all alike, and Growth raises it, so they get larger further out by the same rule that spaces them (`apart`).
They're drawn from the outermost in, each over the foot of the next, with a gradient along it that's dark at the foot (Depth), one half darker (Crease, a shape of its own over the petal), and all of it lit from one side (Light).
A style is a petal's shape (`PETAL_LOOKS`); Length and Width go by it. Sunflower has seeds out to `seeds` and long petals round them.

Flow moves every petal on by as many places as there are arms and turns the whole by what's left of that many turns, so after a loop each petal is where another was, in that one's color: anything that tells petals apart has to go by their arm or their place, never by their number alone.
A bloom that ends inside the picture shrinks its last petals, or they'd pop in and out there.
`MOST_PETALS` holds the count, by making them larger (`finestPetals()`).

## Mid-century

Where: `doc/patterns/midCentury/midCentury.ts`, `doc/patterns/midCentury/cutCells.ts`, `doc/patterns/midCentury/midCenturyLayout.ts`.

The whole picture is one shape, whose lines are every outline cut where it meets another, and each area between them is a surface with a color.
So nothing lies under anything else, no hairline shows between neighbors, and in the editor any area can be filled anew.
`cutPicture()` lists the curves (bands of each piece, cuts, strips, the picture's sides); `cutCells()` cuts them up, asks what lies in the middle of each area, and drops lines with the same color on both sides.
What an area shows goes by a number, never by comparing colors: two parts can be the same color and still not be the same part.

A piece on ground of its own color takes another (`instead` of `dealtColors()`), or it would vanish.
Lines that graze each other are where areas get lost, so the picture adds up what it covers and, when some is missing, nudges each piece by a fraction of a pixel and cuts again.
Every curve is rounded to a fine step first (`settled()`), since whether two that touch also cross would else go by a last digit.
What's slow is bands times pieces times strips: `bandCountsOf()` caps the bands of all pieces together, not of each.
An arch grows from its foot and sways little, so it never lifts off the ground.

## Circuit board

Where: `doc/patterns/circuitBoard/circuitBoard.ts`, `doc/patterns/circuitBoard/circuitRoutes.ts`.

Circuit board lays its traces over a grid of places, each taken once, so no two can touch (`routesOf()`).
A trace is walked a step at a time, and goes where the score is best: straight on, beside a trace that's there, the way the style pulls; two slants never cross one square (`slants`).
A grid is a `LATTICES` entry (eight, four or six ways), so another way to run is another entry.
Chips take their places first and their legs start the first traces, then the rest is filled from places in a dealt order.

The board is laid out unturned, larger than the picture, and kept for the last few patterns (`boardFor()`), by the settings that change the layout alone, so what moves must not be in there; turning, melting, bulging and folding (`panes`) are done as it's drawn.
Lights are parts of a trace from its start to past its end (`lightEnd()`), so a loop closes with nothing special at 0.
Everything goes through the shared pen, one shape to a color and level.

## Metro

Where: `doc/patterns/metro/metro.ts`, `doc/patterns/metro/metroRoutes.ts`, `doc/patterns/metro/metroBundles.ts`.

Metro is a map of made-up lines over a lattice of places (`metroGridOf()`, on the lattices it shares with Circuit board), told by whole numbers so every browser lays out the same one.
It's laid out in steps, each a file: the hubs the style deals (`hubsOf()`), which of them each line goes through (`metroLines.ts`), the cheapest way there (`metroRoutesOf()`), and how lines on one track lie side by side (`bundlesOf()`).
A route is paid for by its steps, bends, lines it parts from and places it crowds (`COSTS`), so a look that's wrong is mostly a cost that's wrong.
One search may take a tenth of `MOST_WORK` at most, and a share is kept for the lines still to come (`KEPT_SHARE`), or a line with no way to go, or a ring with its many searches, would leave none for the rest.
Lines on one track keep their order and their slots from interchange to interchange.
Where they can't, an interchange is made for it, and the change of slots is under its marker; too near another, they drift over in sight.

`metroLayoutFor()` keeps the last few layouts by the settings that change them, so what moves must not be among those: trains, `drawn`, widths, how large a hub is, how a line looks and everything that bends the map are done as it's drawn.
Names are placed last, where nothing is in their way (`metroNames.ts`), from syllables of our own: no real station, city or operator is ever named.
Zones (`metroZones.ts`, `metroBands.ts`) go by how many stops out they are, with straight sides along the lattice's ways; notches and round ones looked wrong beside the lines.
Rivers run the lattice's ways too, between its rows, so none lies along under a line.
Hubs are the style's until one is moved or a line of one's own names one (`dealsHubs`); a handle stays where it's put, with the hub at the nearest place.

## Readouts

Where: `doc/patterns/readouts/readouts.ts`, `doc/patterns/readouts/instruments.ts`, `doc/patterns/shared/pen.ts`.

Readouts are cards with an instrument each.
`readoutCardsIn()` deals the cards by the style (or gives the placed ones, `readouts.cards`), and `readouts()` draws each: ground, frame, names, the instrument, and its readings under it or in a table beside a round one in a wide card.
An instrument (`INSTRUMENTS`) is a function of its room, a seed and how far round its loop it is, that draws with a pen and gives back what it can say of the drawing: only what's true of it (what's counted, where the highest is), never made up.
A new one is an id in `READOUT_INSTRUMENTS` and that function.

The pen (`makePen()`) is for any pattern that's a drawing of things: lines, areas, dots and small type, gathered into few shapes by how they look, clipped to a window and bent on the way (`through()`), which is where twist, bulge, steps and an unsteady hand happen, so every instrument has them.
Two rules keep the shapes the same through a loop: what can come up later is asked for from the start (`dots([], look)`), and type that changes says `isLive`, which has every digit there.
The ink is color 2 unless it can't be read on color 1.

## ASCII

Where: `doc/patterns/ascii/ascii.ts`, `doc/patterns/ascii/asciiScenes.ts`, `doc/text/characters.ts`.

ASCII asks a scene how bright each place of a grid is and types a character there.
A scene (`SCENES`) is a function of a place, in half shorter sides from its middle, made for a seed and how far round its loop it is, so a new one is an id in `ASCII_SCENES`, that function and its name in `ASCII_SCENE_NAMES`.
It must be back at 1 where it was at 0: what scrolls is `loopingNoise()` by whole rounds.
A character is a mark like a dot (`TMarkOutline`'s `char …`, `characterMark()`), so all alike ones of one color are one shape of points, one entry of the display list.

Their outlines are baked from the typewriter font by `node scripts/bake-characters.mjs` into `characterOutlines.ts`; what a keyboard hasn't got (suits, arrows, blocks) is drawn in `DRAWN`.
Every shape that can ever come up is there in every frame, empty or not (`everUsed`), so nothing drops out as it moves.

## Glass lights

Where: `doc/patterns/glassLights/glassLights.ts`, `doc/patterns/glassLights/glassLayout.ts`.

Glass lights draws each piece of glass as rings one in the other, each half over the next, painted by a conic gradient on its stroke: `lightAt()` says how much light of each color there is that far out and that way round, as a sum of `IGleam`s (the rim, its inner band, the rims seen again inside, slivers outside), a glow and a film.
So a new sort of light is one more gleam, and no shape is added.
A piece's outline is how far out its rim is by the way from its middle (`outlineOf()` in `doc/patterns/glassLights/glassShapes.ts`, where a new shape is one more entry), and a ring of any shape but a bubble is drawn as the area between two sizes of its outline (`bandRing()`), since a line of one width leaves a comb at sharp tips and folds over itself there.
Every piece has a random source of its own, by its id.

What runs round in Flow goes a whole number of times.
A stroke may take a conic paint; SVG, which has none, gets wedges masked by the stroke (`conicToSvg()`), as many as the ring is long (`wedgesOfLine()`).

## Guilloche

Where: `doc/patterns/guilloche/`.

Guilloche is hair-thin lines woven into rosettes, ribbons, borders and fields.
Everything in it is a **ring**: two edges, each with waves of its own, and weaves between them (`strands` that swing from edge to edge, `courses` that run along, `rays` straight across).
A ring is laid on an `ILay`: a rosette's goes round a disk, a band's along a line (a border, a ribbon, a field's straight strips), so a weave or a wave is written once for all of them.
The files: `guillocheLines.ts` is the engine (rings to fitted curves), `guillocheDesigns.ts` the designs (which rings each is made of; a part's own `rings` in the data take their place), `guillocheParts.ts` new parts and their handles, `guillocheLook.ts` the styles, each a whole composition, and a throw, `guillochePlaces.ts` how a composition takes the picture's shape, and `guilloche.ts` puts it together in `guillocheIn()`.
- **Lines are fitted, not sampled.**
  Each is a formula with known crests; points stand there and at even steps between, as few as keep it within a tenth of a px (`pointsNeeded()`), and `fitBetween()` finds the handles.
  A rosette's ring falls into alike parts, so one part is traced and the others are it, turned (`laid()`), and rings are kept between frames (`keptRings`).
  `alikeIn()` says how many parts are alike with the strands counted in, which is also how far a ring may turn in a loop: ask it, never the petals alone, or a loop jumps where there's no room for even strands.
- **Rings that turn against each other have to overlap** by more than their petals swing at `relief` 1.35, or the ground shows between them for part of the loop.
  A hem goes at the pace of the petals it's sewn to.
- **A picture's longer side is where a composition's x runs,** so a tall one is composed again and not cropped.
  Parts are kept in composition places; `placeIn()` and `placeFrom()` go between those and places on the picture, and everything that asks where a part is (handles, a click, a tip) goes through them.
- Clicking adds another design in other inks each time (`Mixed`, `newRosette()` and the others, from the seed and the id), as large as there's room for.
  Parts put there by hand (`isPlaced`, or an id that starts with `ADDED`) are kept by throws and by another style.
  Its borders are Engraved borders in the settings, since the frame round any pattern has Borders.
  Rosettes lie over the rest, but a style's own that fills the picture has `isBehind`, or nothing added would show (a test checks).
- `shines` is a list of lights that lie across it, drawn over the lines (`shineShape()`: a glow on a dark ground, the paper's own color on a light one).
  `swell` widens lines at their crests by `widthShare` and `stroke.hasCurvedOutline`.
  Colors turn by themselves (`inksOf()`), the ground stays.
  Flow slides every ring by its `pace`; Breathe moves `relief`.
  No numbers, portraits or arms in it, ever: ornament alone.
  It can't be a tile that repeats.

## Wireframe

Where: `doc/patterns/wireframe/wireframe.ts`, `doc/patterns/wireframe/room.ts`, `doc/patterns/wireframe/hiddenLines.ts`.

Every shape is a mesh: places in space, the lines drawn between them and the faces they're round (`IWireMesh`), made around the middle in a box from -1 to 1 (`solids.ts`, `surfaces.ts`).
`standing()` turns one, bends it and moves it on, and the generator puts it in the picture and sees it from one eye (`seenAt`).
What's hidden is worked out exactly (`hidingBy()`): in the picture's own places both a line and a face are straight in `w`, 1 over how far away something is, so each line is cut where a face covers it.
No pixels are looked at, so it's sharp at any size and nothing jitters as it moves.
A face of four corners that doesn't lie flat bends along its middle, and that bend is drawn when it's an outline (`folds`), or hills end in loose lines.
How faint a line is goes in ten steps, and a shape is ready for each step of each color from the first frame, so none comes or goes as it plays.
Land, tunnels, wells, rings of water and the four-dimensional cube run by themselves with Flow (`RUNS`); all else turns by its own `spin`.
Land and tunnels come towards you by whole rows: a row that has gone by is put at the far end again.
So what's thrown for a line goes by `nameOfLine()`, which counts the rows gone by, or wear and gaps would hop from row to row.
Their first and last rows stay put, for the others to come out of and go into.
A new shape is a mesh in `surfaces.ts` or `solids.ts`, a line in `MADE` in `room.ts`, a name in `WIRE_SHAPE_NAMES` and a sample in `WireSample.tsx`.
