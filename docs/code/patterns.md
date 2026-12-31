# Patterns

How the pattern generator works, whatever the kind.

## How a pattern is made

Where: `doc/patterns/kinds/kinds.ts`, `editor/commands/patterns.ts`, `ui/patterns/PatternDialog.tsx`.

Pattern links are public, so before changing what a kind draws read [Links are versioned](pattern-pages.md#links-are-versioned); `patternFingerprints.test.ts` fails when a drawing changes.
Object → Generate pattern makes shapes from settings (`PatternSchema`): `makePattern()` gives one group holding a mesh (`meshShape()`: cells as outlines, corners and sides that coincide made one by `outlinesParts()`, so each cell is a surface, with point and edge ids numbered from the seed, `numberedIds()`, so a surface's name, and with it Facets' stray, is the same each time the same settings are made; coloured by facets, by a fill per cell dealt from the colours, by each cell's place in its tiling, or by a gradient fill that's flat on each surface, see Gradients), layers (bands, rings, plaid, scales, arches, a colour wash of radial fills), strewn shapes (bubbles, halftone dots, blobs, confetti) or lines (contours, Truchet tiles, flow), all from a seed, and never more cells than `MOST_CELLS`.
The parts they're built from are in `doc/patterns/shared/` (cutting outlines by a box, `joinedAtCorners()` for tilings whose corners meet another cell's side, a noise field, smooth lines, marks of an outline), the newer tilings in `doc/patterns/tilings/tilings.ts` (each an `IMesh`: its cells, and `tilesOf()` for the Tiled colouring where the tiling has its own; without it, `neighbourlyTiles()` keeps neighbours apart; `shades` draw a cube's faces lighter and darker, by as much as `shadeStrength` says: 0 the colours exactly, the Shading slider)), and the patterns of marks and lines in `doc/patterns/marks/` (contours are marching squares over the noise, every fifth an index contour drawn heavier; filled bands keep a hollow's surface empty by how many loops it's inside, and a map draws its lines over all its bands, hiding those along the box's edge).

### What a kind says of itself

Each kind's entry in `PATTERN_KINDS` says its family (`PATTERN_FAMILIES`, which are also the tabs the pictures are picked under: one family shows at a time, the chosen kind's own unless another is picked to look through, and while another shows the kind's family is bold with a dot, the kit `Segmented`'s `isMarked`), which settings it goes by and what they're called there, its `variants` (`variantOf()`) and `markShapes` (`markShapeOf()`), its picture's size and the ranges a random one is thrown between (picking another kind, `withKind()` puts the size and count to the middle of those, so the switch is quick and looks right); **Every kind's lines follow one model** (`linesOf()`): a kind's lines are its cell lines (`cells`, a tiling), a line round each filled shape (`outlines`), contour bands' contour lines (`contours`), the pattern itself (`pattern`, the kinds drawn in lines, always on) or nothing (`none`, the wash).

### Lines

The same settings shape them on every kind: the switch (`hasLines`, named by `lineSwitchNameOf()`: Cell lines, Outlines, Contour lines; it's the section's own switch and title, so off, its settings fold away; none where they're the pattern, whose section is Lines), Line width, Line style and Line color, whose null is Auto, each kind's own colours for its lines (a darker shade of the first colour, of each band, or the colours), and which the kind's own lines take through `ownLinePaint()`, Line opacity (`lineOpacity`), which `patternStrokeOf()` fades every colour of a line's paint by, Line ends (`lineEnds`: Auto as each style draws them, or round, square or flat; dots stay round, so it's greyed for Dotted), and Gap and Dash length (`lineGapScale`, `lineDashScale`: shares of each style's own spacing, which grows with the width, so 100% is the look before; Gap is greyed for Solid, Dash length for anything but Dashed), and Line position (`linePosition`: Center, Inside or Outside, which `placedLine()` in `doc/patterns/marks/` draws for every kind alike: outside, the line twice as wide under its area, which covers its inner half; inside, twice as wide in a clipped group whose mask is the area; for contour bands, inside is uphill. Only outlines and Bands' contour lines have a side, so `whyLinePositionIsOff()` greys it elsewhere; a pattern's own groups like these stay where they are when it's clipped to its margin, going inside that clip).
A line option only some kinds have is a setting in their `uses` (Contours' Heavier every, `heavyLineEvery`, `heavyLines`: every how many contours one is drawn heavier, 0 never).
A style picks only the geometry, never whether lines are drawn: Contours is Lines or Bands, and what was Map is Bands with Contour lines on.
A greyed line setting says why (Turn on Outlines first), and the kit's `ColorField` shows Auto (`isAuto`) with a Back to Auto button (`onAuto`).

A new kind says what its lines are in `linesOf()` and gets all of that; a new line option is added once, for every kind.
`drawsLines()` is the kinds that are lines alone, `takesOutlines()` the `outlines` ones, and `drawsOwnLines()` those whose width and style shape lines of their own whether or not their switch is on (the lines kinds, and the old Map).

### Styles

A style that doesn't draw by one of its kind's settings says so in its variant's `leavesOut` (the setting and why in a few words): `whyLeftOut()` gives it, the field shows greyed with that as its tooltip, and it isn't counted under All (Gingham's Irregular, Truchet Halves' Angle, Classic Chevrons' Count).
Chevrons are `count` points across the box, Up or Down (`variant`), their bands counted from the one at the top so the colours run down in order; Classic is Chevrons as first drawn (the zigzag turns as often as the band's size says, so Chevrons is greyed), kept for older links and never thrown at random (`isForOldLinks` on a variant); a style kept for old links shows in Style only while it's the one in use.
Contours' Map and Outlined are two more, from version 2: a random pattern still throws them where it threw Map and outlined Bands before, so every seed and every grid's tiles keep their pattern (`thrownAs`, what a thrown old style is now, and `thrownOutlinedAs`, the old style a throw with its lines on stays).

### Color shares

Each colour has a share (`colorShares`, by its place; one without takes 1, so empty is all alike; `sharesOf()` gives them adding up to 1): a mesh's gradient puts each stop in the middle of its colour's share of the way (not the spiral), Mixed deals a colour as often as its share, and where bands take the colours in turn (Chevrons, Stripes, Rays, `bandStartsOf()`, `rayTurnsOf()`) a band is as wide as its colour's share; `whySharesDontApply()` says when none of that applies, in a few words the greyed strip shows across itself and in full in its tooltip.
They're set on one strip under the colours (`ui/patterns/settings/ColorShares.tsx`): a drag on the line between two colours gives one what the other gives up, the arrow keys step it, and the shares move with their colours when one is moved or removed; a set or random colours start them alike again.

### Shards and Splinters

Shards keeps its points apart as it throws them and moves a point off the side it all but lies on (`THINNEST_SHARD`), so no cell is a sliver.
Splinters joins those shards a few at a time into one outline each (`splintersIn()`), large angular pieces with many corners, some bent inward; with Mixed colouring, neighbours of one colour read as one piece.

**Heat map and Dither (`doc/patterns/heatMap/heat.ts`, `doc/patterns/dither/dither.ts`)** have many settings no other kind has, so each keeps them in a group under its own name (`heat`, `dither` in `PatternSchema`, and `nuIndustrial`, `sashiko` and `ridgelines` since), and `doc/patterns/settings/ownSettings.ts` lists them once: each one's path, name, hint, range, what a random throw gives it (`thrown`, `thrownOften`), whether it's measured in px (`isInPx`, so a grid's tile and a kind's picture take it smaller, `withOwnScaled()`) and why it does nothing just now (`whyOff`, checked by a test that draws both ways), the setting it belongs to (`ownerPath`, which shows it under that one) and its shorter name there (`label`).
The fields under All and Animate (`OwnField` in `ui/patterns/settings/PatternSettings.tsx`, a folding group each), the search, the count of what Simple leaves out, `randomPattern()` and the timeline's names all come from that list, so a setting is added in the schema and there, and nowhere else; a later kind with settings of its own does the same.
`patternToLink()` leaves such a group out of a link while nothing in it is changed, so other kinds' links don't grow.

### Heat map

A heat map lays every path straight from the settings (none is found by trying), adds the paths' lengths up on a grid spread out by `reach` (`heatOf()`), and colours each stretch by the heat there in `PATH_STEPS` steps, the coolest drawn first; only the paths glow, since each glowing shape costs a blur a frame.
Its grounds and its lots of specks are lists too (`heat.grounds`, `heat.specks`: all are drawn, and the fields work the first of each, listed as `heat.grounds.*.steps`, which `ownPathIn()`, `ownValueOf()` and `ownPatch()` read; the panel can show more later with no change to a link).
Two more of its settings are lists shown whole: hotspots someone placed (`heat.points`, each with a place and a `pull`) and lines drawn between them (`heat.connections`, each a bundle of paths with a route, a bend, strands and pulses of its own, `connectionsOf()`), whose items' settings are listed in `HOTSPOT_SETTINGS` and `CONNECTION_SETTINGS` as the rest are, and shown by `Hotspots` and `Connections` in `ui/patterns/settings/PatternSettings.tsx` (a `PickList` of `PickRow`s as the borders are, the picked one's fields under its row by `ItemFields`).

### Hotspots and connections

A connection names the hotspots it goes through by id (`pointIds`, two as the panel makes it, as many as wanted in the data), goes when one of them does, is drawn exactly (no pull bends it) and moves by `flowShift` (its pulses a whole number of places a turn, `pulseSpeed`, which takes no keyframes so its loop stays seamless; its `sway` back where it was).
Placed hotspots work like this: they're the first of the kind's `count`, so with as many as that none is thrown, and `placedOf()` moves the ends of the paths they draw to them and bends those passing by (what's at one hotspot is left to it, so two close together each keep their heat under their own handle), a path changing over little by little as a pull changes, so their places and pulls can be keyframed (`heat.points.<id>.x`) without a jump.
They go with the next throw unless Layout is held, as everything placed by hand does.
On the patterns page they're also placed on the picture itself: Place on picture, under Add hotspot, starts a mode (`placing` in `OwnPatternPage`, `ui/patterns/handles/PlaceHandles.tsx`) in which a click on the picture adds one and each has a handle to drag (a dot, named once it's pointed at or picked; where several lie on each other a press takes the nearest and a click on the picked one goes on to the next), over the canvas, so no export shows them; Delete removes the one picked, which is the list's too (`IPicturePlaces`), and Escape or Done ends it, as a throw (Randomize, Remix, Shuffle, Reset) or an example does.

That mode works on whatever a kind has a list of with places (`placedListsOf()` in `doc/patterns/settings/ownSettings.ts`: a heat map's hotspots, Ridgelines' peaks and valleys, and its suns and moons, and the shapes in One line, whose tip is their size (`tipName`)), one list at a time (`placingIn`), so a kind with another such list says so there and has the handles, the button and the keys.
Its edits go through `withSettingsEdit()` like a field's, so a keyframed place gets a keyframe at the playhead.
The editor's dialog and a grid's tile have the button greyed.

### Dither

A dither picks each speck's colour by a tone (`pictureOf()`) against a threshold (`thresholdOf()`) or by passing on its error (`SPREADS`), one shape to a colour, its specks points drawn as `dots`; its larger marks (`LARGE_MARKS` in `doc/patterns/dither/ditherMarks.ts`: dashes, splitting squares, half squares) are picked by the same `markShape` and ask the same picture (`toneAt()`, `levelsOn()`), and a mark shape says which link version it came with in its kind's `marksAddedIn`, so older grids never throw it.
The display list keeps many dots as one entry (`"D"` in `doc/geometry/path.ts`: their outline, size and places in one typed array), which is what lets a loop's frames of twenty thousand specks be made by a worker and kept.

### What a new kind is made of

A new kind (see the add-pattern skill) is an id in `PATTERN_KIND_IDS`, an entry in `PATTERN_KINDS` (which settings it goes by, its picture, its random ranges) and a function from the options to an `IMesh` in `MESHES` or to shapes in `OTHERS`.

### A pattern stays live

The group keeps the settings (`group.pattern`), so it stays live: `withPatternAdded()` puts a new one in a document (clipped by a copy of a shape's outline when it goes inside one) and `withPatternRemade()` makes a group's shapes again from other settings, keeping a clipped group's mask, the ids and lights of its shapes, and where the pattern has been moved, turned and resized to: its shapes' transforms are read against the same settings made afresh (`carriedPattern()`), by where their points are, since resizing the artboard moves the settings' `box` along with the shapes.
Both are pure, and both the command (`applyPattern()`) and the preview use them.

### The dialog

The dialog picks a kind by its picture (each drawn through the display list in the colours chosen, by a worker: `drawKindSoon()`) and shows the result on the canvas without touching the document: the store's `preview` (a function from the document to the shapes and groups to draw, applied by `withPreview()` in `editor/canvas/shown.ts`; nothing else reads it), which any dialog that previews real shapes can use.
The inspector's Pattern section, on such a group, opens the dialog on it (`editPattern()`, `patternGroupId` in the store) or throws it again (`shufflePattern()`).
The dialog starts from the settings last used, kept in this browser between visits (`rememberSettings()`, read back through the schema); its Reset puts `DEFAULT_PATTERN` back but keeps the kind in hand (`startingSettingsOf()`), and its color sets, each a small picture of the pattern in hand, swap all the colours for one of `PATTERN_COLOR_SETS` (two to six colours each, dark first; a random throw takes a whole set or all but its second; a kind made for certain colors has sets of its own, `colorSets` on its entry, the first color its ground, shown before those under "Made for" its name, and Reset and its random throws go by them), and the die at the end of that row makes four up that go together (`randomColors()`).
Color 1 is the background (behind everything but a tiling's cells) and the rest are used in order, so each colour's grip reorders them (`RowGrip` in `ui/patterns/settings/PatternSettings.tsx`: dragged onto the row the pointer is over, among its siblings marked `data-grip-row`); a field's `action` holds a few buttons side by side.

### Margin and borders

`margin` comes off the box all round in `makePattern()`, while the group keeps the box it was given; `frameShapes()` draws over the pattern what's round it: the margin filled by `marginPaint` (one shape with the pattern's box as a hole, so a gradient spans the whole box, the hole a pixel smaller so it covers the edge where a layered pattern's layers all end and the lower ones would show through; the settings show it with the editor's own `PaintField`) and `borders`, lines round the pattern that each `offset` moves out into the margin, square-cornered, their outer side never nearer the pattern than a pixel out (as the fill's hole, over the hairline a mesh's cells have along its edge) (Add border puts a new one a little outside the last, like it).
With `clipsToMargin` (Clip to margin, off by default so older links draw as they did) the pattern's own shapes go in a clipped group inside the pattern's (`clippedToBox()`), its mask the box inside the margin, so nothing of the pattern (a line's half along the edge, a mark across it) reaches into the margin; the frame stays outside it, and `withPatternAdded()` and `withPatternRemade()` carry that inner group (made again with the rest).
Kind pictures leave all three out.
Unlike the rest of the settings, these aren't shown greyed until they apply but left out (the owner's choice, to keep the column short): Clip to margin and Margin fill show once there's a margin.

The borders are a list from the pattern's edge outward, by their offsets (they're kept in the order added; only the list is sorted, and order means nothing where they don't overlap, so there's no reordering), a row each (a sample of its line on a lighter ground, its width, style and offset in words), and the fields of the one picked there open right under its row (`PickList`, whose Add is beside its name): every list of this kind folds the open row's settings on another click, and puts them out of the way while a row is dragged by its grip, the row staying under the pointer.

### The settings column

The column is framed by two pinned bars that say what each control's scope is: its header (`ColumnHead`) holds what throws the pattern, Randomize, Remix, Shuffle and Reset (a grid's Randomize all), above the settings and in no group of them, since they change every one; its footer (`SettingsShown`, drawn as the line under the picture is, which it lines up with) holds which settings the column lists, Simple or All, saying under Simple how many more All has (`settingsUnderAll()`), as the line where the Simple settings end does too (Looking for more?, with a button to show them) (the kit `Segmented` with `size="sm"`, so it doesn't read as one of the fields; greyed with its reason for a grid with no tile picked).
Both pull out over the owner's padding (`--column-pad`, 10px unless set) and stick to its scrolling edges. (Simple is the editor's pattern dialog's alone: the pattern editor has All and Animate, given `shown`, since its simple one is the Pattern generator.) The settings show Simple, All or Animate (kept in this browser by `readSettingsMode()`/`rememberSettingsMode()`, Simple unless another was picked; the page and the dialog share it).
Simple is the kinds, the kind's Style, one amount and its marks' Shape (`simpleSettingsOf()`: `simpleAmount` on a kind says whether that's its size or its count), any setting of its own it names (`simpleOwn`), Line width for the lines kinds, and the color sets, with a line under them when the colours are no set's (their swatches, Your colors, and Edit, which shows All); it leaves the rest out rather than greying it, which doesn't go against [Don't hide what isn't available yet](interface.md#dont-hide-what-isnt-available-yet), since the footer names where the rest is, and the switch's All half carries the mark (`isMarked`) for what `changedUnderAll()` names: the settings Simple leaves out that were changed since the last throw (Randomize, Remix, Reset) or since settings came from elsewhere (a link, another tile; `PatternSettings` tells those by their not being what it last sent), and a frame whenever there is one.
Against the kind's start instead, nine random patterns in ten would carry it, and a mark that's nearly always there tells nothing.

Under Simple the fields aren't grouped (the families are the kit's `Tabs`, since they only choose which pictures show); All shows every setting, grouped in the kit's `Section`s, which fold and are remembered like the inspector's (`patterns.<group>`).
Pattern (the kinds and examples), Layout (style, size, count, seed and the other loose fields, what Hold calls Layout) and Colors start open and everything else folded, a row each whose summary says what's in it: what it holds, how many or what's on, never nothing, so a setting is found without opening them (a new section gives a `summary`).
Two quiet headings part them (`.chapter`): the kind's name over its own sections and its lines, and Whole picture over Frame, Crop, Finish and Motion.
The lines' switch is at the right end of its header (the kit `Section`'s `toggle` with `keepsArrow`), which folds like the rest whether it's on or off.

The footer has Fold all or Unfold all (`FoldAllButton`, for the sections inside a `SectionFolds`).
Shares show for tilings only, the one family they can apply to.
A link never changes which is shown.
Margin fill is a `PaintField` with `isOneSurface`, which leaves out Fit to and Flat per surface, since the margin is one surface.

### Opening the dialog

Everything that opens it goes through `openPatternDialog(target)`, which opens it on the selected pattern to change it when one is selected (`patternOfSelection()`, which looks through the groups inside a pattern too), and on a new one otherwise, and says which it will do (`patternCommandName()`: Generate pattern… or Change pattern…; Object menu, the wand at the foot of the tool rail, Shift+G, the canvas's right-click menu, whose Fill with pattern opens it set to go inside the selected shape, as the button of that name under Fill in the inspector does, greyed with why not, `whyNoPatternInside()`, and Pattern… in File → New, which starts a blank artboard (of the size picked, in the dialog) and opens the dialog on a random pattern, `randomPatternSettings()` handed in as `startsFrom`, rather than the last settings; it doesn't change what the dialog starts from next time unless it's added).

### Seeds

The pattern's seed (which throw of its settings it is; Shuffle steps it) is typed in Seed (`ui/patterns/settings/SeedField.tsx`; under All, and in a popup a right-click on Shuffle opens, the kit's `Popover` placed against it by `anchor`, both showing the word last typed, `useSeedWord()`, and the pattern following each keystroke through the kit `TextField`'s `onType`), as a game's world seed is: a whole number is itself and any other text a number made from it (`seedOfText()` in `lib/seedText.ts`, FNV-1a, case and inner spaces counting), the same in every version since a pattern's seed is in its links (a test pins one), and the word stays on show while it's still the seed in use; it's kept nowhere (a reload or a link shows the number), since a pattern holds no text anyone typed.
The field and the function are for any seed that's thrown: Randomize's and a grid's could take a word the same way later.

### Patterns that move

Where: `doc/patterns/motion/`.

a pattern group's settings take keyframes like any group's, by their path (`pattern.size`, `pattern.colors.2` by place, through `PatternColorSchema`, which parses as any text did; not `seed`, `box` or `colorShares`), and `withPatternsAt()` makes each pattern whose settings move as they are at the time asked, by `withPatternRemade()`, so its shapes and the groups inside it keep their ids at every moment, however many shapes come or go (`doc/patterns/ids.ts`: what the settings made before and what they make now are laid beside each other by name, order and look, `pairedPlaces()`, and one that wasn't there gets an id made of its name and place, the same every time; the document's shapes are told by their outlines among those the settings made, `placesAsMade()`, never by their names, which a copy or a rename changes): what's selected, stepped into or keyframed stays so.
A shape that's there only for a while isn't the document's, so the Select tool takes its group (`isInDoc()`), and shapes a kind tells apart should have names of their own; `sceneOf()` and `buildDisplayList()` both ask it, it keeps what it made per set of settings (a light pattern's whole loop, a heavy one's last frames), and a pattern with no keyframes is drawn from the shapes the document holds, so nothing still draws differently.

### Settings made for motion

Four settings are made for motion, each still at 0: `flowShift` (what runs through a heat map, a dither or a weave, and the flight over Ridgelines, back at each whole turn), `lineDashOffset` (in whole dashes and gaps), `colorOffset` (`turnedColors()`: in whole turns, each colour blending into the next; a backdrop keeps its own; a kind that says `turnsOwnColors`, as Nu Industrial and Weave do, is given the colours as they are and turns them itself) and `fieldShift` (`noiseField()`'s octaves going round circles at whole paces, back at 1; Flow lays its lines out on the land at rest and, drifting, traces each again from its start for as many steps through the moved land, so none drops out or changes colour).

### Motion presets

A picture on the patterns page has a `motion` (`PatternMotionSchema`: a loop's length and tracks by the setting's path), which `docOfPicture()` makes the group's tracks and `tracksOfMotion()` names; `settingsAt()` poses the settings, `withSettingsEdit()` turns an edit of a keyframed setting into a keyframe at the playhead, `withKeyToggled()` is a diamond's click, and `PATTERN_MOTIONS` are the presets: each moves one setting, so any of them can be on at once (the tiles are switches, Still turns them all off), each with a speed (`PRESET_SPEEDS`: whole times round a loop, or a part of once) and some with an amount, made into a track by `trackFor()` and read back from it by `tuneOf()` (`presetsOn()`, `withPreset()`), so nothing but the keyframes is kept; Drift's amount is a setting of the pattern, `fieldShiftReach`.
While a setting is dragged what plays waits where it is, and plays on once it has rested (`useDragged()` in `ui/patterns/usePatternPlayback.tsx`): each step is another loop, of which only that frame is made.
A speed under 1 goes half as far as it says and comes back, so the loop closes whatever the kind, and its easing keeps it slower than once round all the way (`throughRounds()` in `motion/rounds.ts`, read back by `speedOf()`); a finish that goes round several times a loop goes on as long as its rounds come out whole.
`slowerOff` says which can't: what would be seen going backwards (a city's cars, a clock) and what goes out and back already.
`whyOff()` is the reason a preset is greyed, and `lengthFor()` how long a loop it needs to go at a pleasant pace, which the first one switched on gives the loop while its length is still the usual one.
Turn, like the Angle field, goes by `whyNoAngle()`: greyed wherever the angle changes nothing drawn (a unit test draws every kind to check), and where it turns only the colors (`isAngleOfColors()`: tilings' gradients, Truchet) its tooltip says so (`hintOf`); a preset that's on can always be turned off.
A throw (Randomize, Remix, Reset) on a moving pattern is new settings, never keyframes at the playhead: `motionAfterThrow()` makes each preset that was on again for them where it can move them, and drops one's own keyframes, all on Randomize and Reset, on Remix those of settings it changed (they'd pull the new pattern back towards the old).

### Keyframes in the settings

`PatternSettings` shows all that when given `moves` (`IPatternMoves`; the page does, and the editor's dialog, which reads the group's keyframes as a motion with `motionOfGroup()`, shows the settings at the playhead and writes them back with `withMotionOf()` on Update): the Motion presets under Simple and All (Mood and Motion are the two groups that fold under Simple too, last in it, folded at first and remembered apart from All's, so Simple stays short; folded, Motion's header says what moves it, `motionSummaryOf()`, through the kit `Section`'s `summary`, words after the title shown only while it's folded; under Simple and All it ends on a line, Want more than presets?, whose Show Animate switches the column to Animate, where the loop's length and keyframes are), and under a third mode, Animate (All with what moves it; greyed where nothing can move), each preset's speed and amount, Loop length, the four motion settings and a `KeyToggle` (the diamond without the editor's store; `KeyButton` is it for the document) on each number field.
A diamond that would leave its setting one keyframe stops it instead, holding that value (`withKeyClicked()`, `withTrackStopped()`), so `onChange` can carry new settings with the motion.
The timeline names a pattern group's tracks by `patternSettingName()`.

### Randomize

Its Randomize is `randomPattern()`: a family, then a kind in it (so the many tilings don't crowd out the rest), colours from `PATTERN_COLOR_SETS` and every setting within the ranges that tend to look good, from a seed; a new kind or setting gets its range there.

## Patterns that repeat

Where: `doc/patterns/shared/repeats.ts`, `doc/patterns/shared/wrap.ts`, `doc/patterns/shared/across/`, `ui/patterns/settings/RepeatFields.tsx`.

With `repeats` on, a pattern's box is one tile, and copies of it laid by `repeatLayout` (`straight`, `halfDrop`, `brick`) join exactly, at every moment it moves.
`whyNoRepeat()` says which kinds can't and why: those have no Repeats switch and no Tiles button (the owner's choice, since nothing would bring them), while a style that can't, in a kind that can, has them greyed with the reason; such a kind draws as it is, and so does every pattern with it off, to the last digit, so links needed no new version.
How it works: nothing is cut at the box and mended.
`wrapOf()` gives the tile's two steps to its neighbours, a generator makes each thing once on that endless sheet, `copiesShown()` draws it again wherever a copy of it reaches into what's shown, and an inner clipped group (Inside tile) cuts the lot at the box.

So what crosses one edge comes in at the other by itself, a cell cut by the edge is one cell with one color and one stray, and half of a line along the edge is drawn on each side.
A tiling is made by the generator that always makes it and then stretched by the little that puts a whole number of its own steps into the tile's (`TILINGS`: `unit`, `again`; a turned one takes the nearest angle that meets itself), a mesh in room round the tile that's set off its corner (`ROOM_CORNER`, or cells would lie on the very lines corners are looked up by); thrown points are copied round the tile before the mesh is made; noise and bends are made of whole waves; dashes are fitted to the length after which their line comes round (`withWholeDashes()`).
A gradient runs out and back along the nearest wave of the tile (`nearestWave()`); a conic or spiral one runs out from the middle, which its field says (`whyNoRoundGradient()`); margin and borders are left out; Breathe and Turn are greyed (`whyNoGrowing()`, `whyNoTurning()`).
`repeatFitOf()` is the size, angle and count it really came out at, shown as Drawn at.

`makePattern(options, shown)` can draw more of the sheet than the tile, which is how it's proved: `doc/patterns/shared/seamTesting.ts` (for tests) asks of a tile that its edges join (`seamFault()`), that another part of the sheet shows the same (`sheetFault()`) and that nothing is left bare (`gapFault()`), and `repeats.test.ts` asks it of every kind, style, coloring and layout; `EVERY_SEAM=1` runs every setting with every layout, which takes minutes.
A new kind goes in `TILINGS` or `WRAPPED` once it passes them, or in `NEVER_REPEATS` with a true reason; never blend or mirror one into a tile.

## Adding a kind of pattern

Follow the skill in `.claude/skills/add-pattern/SKILL.md`, which has the order of work, every place it touches and what has gone wrong before.

## Handles on the picture

Where: `ui/patterns/handles/PatternGrips.tsx`, `doc/patterns/grips.ts`.

On the patterns page a pattern is sized, turned and moved on its picture.
From its middle goes an arm: the handle along it, pulled out, makes the pattern larger (or gives it more, for a kind that goes by a count), the one at its end turns it, the one in the middle moves that; and everything placed on it (`allPlacedOf()`), however many there are, has a ring that's dragged there and then, without Place on picture (the few nearest the pointer show, so they neither crowd the picture nor catch a press meant to move it; under a finger only the one picked by a tap), which is still how things are added and shaped, and hides these handles while it's on.

### Which handles there are

`patternGripsOf()` reads what there is off the kind's entry (`uses`, `sizeRange`, `countName`), so a new kind has all of it with no more code: what the kind doesn't have isn't there, and what does nothing just now is greyed with the panel's own reason (`whyNoAngle()`, `whyLeftOut()`), but for a kind that leaves such settings out of its panel (`leavesOutUnused`).
A size starts where the picture begins to change, here and in its slider (`sizeRangeIn()`): a kind that can only get so fine says how fine by `cellsPerSquare`, or by a `finestSize` of its own, or the first part of the way would do nothing (a test takes a step up from there on every kind).
A smaller size in a link or a document stays as it is, and is shown as the least, which draws the same.
They change the settings as the fields do (`changeSettings()`, or `setTile()` for a grid's picked tile, whose handles lie on that tile; a tile that repeats has them on its middle copy), so nothing is added to a pattern or its link, and no export knows of them.

### Rules for them

what's held stays under the pointer, and nothing moves by itself, so the arm lies still while the size is pulled and the pull is let go of where it is (`rest`); one drag is one undo step whatever it changes (`data-one-step`, `isOneStep` in `editor/patterns/pictureHistory.ts`); Shift, Alt, Ctrl and Escape do what they do in the editor (Shift turns by 15°, sizes by ten steps and keeps a move to one way; Alt goes a tenth as fast and copies what's placed, `withPlaceCopied()`; Ctrl doesn't snap the middle to the picture's; Escape puts the whole picture back as it was at the press, keyframes too); a pattern that moves waits while something is held and goes on after (`setHeld`); each is a button or a slider the arrow keys work.
They're marks alone, but for the one pointed at or held, which says what it is and what it's at.

### When they show

They show while the pointer moves over the picture or the keyboard is on one, fade once it rests, and Show handles, in the zoom's menu under the picture (it's about what's seen over it, as the zoom is), puts them away for good (`readShowsHandles()`).

### Heavy patterns

While a pattern that takes long to draw is dragged there, `render/pictures/pictureFollower.ts` moves, turns or enlarges the picture drawn last until the real one comes.
It does that only where it's true to the kind: each real picture that comes is held against the last one moved and unmoved, and what's nearer is done from then on, so there's no list of kinds to keep (many aren't enlarged or turned as a whole, and those wait for the real one).
What a drag began with it keeps to its end, and a real picture that comes late has the last one moved over it at once, or the pattern would step back under the hand.

### What they leave alone

Only the pattern is moved: its margin, and what's drawn in that, holds still.
It's for one still pattern, not a grid's tile or a pattern that moves.
A finger's press is told to the picture (`landFinger()`), so a second finger makes it a pinch and what the first one dragged goes back.

## Crop

Where: `crop` in `PatternSchema`, `doc/patterns/shared/crop.ts`, `ui/patterns/handles/CropOverlay.tsx`.

Which part of a pattern shows in its picture, moved, zoomed and turned as a photo is in its frame; the picture keeps its size.
It's the whole pattern that's moved, where the handles change the pattern itself, so the two are never on at once and never share a word or a mark.
`makePattern()` makes the pattern exactly as it would whole, and `croppedShapes()` then only moves its shapes, by their transforms (so a gradient, a dash and a dither's specks go with it, sharp at any zoom), inside a clip at the margin; the margin, borders and finishes stay still.
No kind has to know of it, no seed throws otherwise, and a pattern shown whole has no `crop` in its link.

### The numbers

`crop` is `zoom` (1 is whole), `rotation` in degrees, and `x` and `y`: which part shows, 0 its left or top side and 1 its right or bottom one, so **no value of any of them can leave a strip bare**; turned, it's shown as near as its corners need (`zoomOfCrop()`), whatever `zoom` says.
Shown whole there's nothing outside to move to, so a drag brings it in just as far as it takes to follow the hand (`draggedCrop()`).
They take keyframes (`pattern.crop.zoom`), and since only the last whole pattern is moved (`lastWhole` in `doc/patterns/kinds/kinds.ts`), a step costs next to nothing however slow the kind; `render/pictures/pictureFollower.ts` moves the picture drawn last meanwhile, always truly.
A tile that repeats can't have it (`whyNoCrop()`).

**Whatever asks where something of the pattern is on the picture goes through `seenAt()` and `placeSeenAt()`** (the handles and Place on picture do; a lamp of a finish is the picture's own and doesn't), and whatever compares a pattern's shapes with those made afresh takes them as they lie (`carriedPattern()`, `uncarriedShapesOf()`).

### On the page

On the patterns page Crop, beside the picture's size on the line under it, starts the mode, which is all there is meanwhile: the handles are away, and `CropBar` stands in place of that line (Reset, Zoom, Rotation, Cancel, Done), so **the only zoom on show is the pattern's**, never beside how near the picture is looked at.
The frame holds still with room round it (`viewToCrop()`), where the rest of the pattern shows faint (`Around`: the pattern drawn whole once by a worker, then only laid as the crop lies).
A drag moves the pattern, the wheel or a pinch zooms (`zoomOfWheel()`, `ui/shell/wheel.ts`, the picture's own wheel too), two fingers turn it, and a corner pulled in picks the part that then fills the frame (`mostPulled()`, `pulledCrop()`); the arrow keys and + and - do the same.
Done keeps it as one step of undo and Escape or Cancel leaves none (`croppedSince()`).

A cropped pattern's button says how near it is.
The numbers are under All and Animate (`ui/patterns/settings/CropFields.tsx`), in the editor's dialog too.
Shuffle and any changed setting keep it, as does a throw with Layout held; Randomize, Remix, Reset and another kind let it go.

## Choosing instead of setting

Where: `ui/patterns/PatternVariations.tsx`, `doc/patterns/variations.ts`, `doc/patterns/holds.ts`, `doc/patterns/moods.ts`.

The patterns page's Shows has a third way to look at one pattern, Variations: the pattern in hand in the middle and the largest, six variations round it, and beside it, in any window but a narrow one, what was in hand before and what was undone (Earlier and Later, whose room `variationLayout()` keeps before it sizes anything else: `nearStepsOf()` of the page's own history, so a click there is undo or redo by several steps).
`variationLayout()` lays the seven out for the room there is, taking the plan that shows them all the largest, and a test asks it of every size of window.
A click on one of the six (or its key, 1 to 6) makes it the pattern in hand, one step to undo, and it gets six of its own; Six more (M) throws six others for the same one.
The first of the six is always the same settings arranged anew (Shuffled), the best of a few throws of the seed, and a small step only for a pattern no seed changes.

Reset lets go of what's held too (`holdNothing()`).
Which view was picked and what's held are kept in this browser (`editor/patterns/patternChoices.ts`, under the app's name), never in a link; a page opened by a link shows its pattern alone.

## The six of the patterns page

Where: `pickVariations()`.

The six of the patterns page are three close to the pattern and three further off, each place with a list of steps it can take (another seed, part of the way to a mood, a color set, a style, another coloring, another kind), all from the pattern, a seed and what's held, so the same three give the same six.
Each is looked at before it's shown: a render 96 px wide is read by `lookOfPixels()` (`doc/patterns/pictureLook.ts`) and turned down when it's too like the pattern in hand or another of the six (`lookDistance()`), has too little in it (`richnessOf()`), or doesn't do what it's called (a "Lighter" that isn't).
A step says what it changes in words, its caption and its name for screen readers.
The one taken by a step of a mood gets one that goes on the same way, and Six more passes over what was just offered.

They keep the frame.
They're drawn by up to three workers (`render/pictures/variationStudio.ts`, a queue of `render/workers/workerPool.ts`, through `usePatternVariations()`), as large as the picture and scaled down, so they look as they will in hand; places are settled in order, so which worker was done first never changes the six.
The last eight sixes are kept drawn, so an undo brings back the six a choice was made from, and one pointed at for a moment has its own six begun.
Where they all go is `variationLayout()` (`ui/patterns/variationLayout.ts`), for any room and any picture's shape.

## Holds

Where: `doc/patterns/holds.ts`.

Kind, Colors and Layout, the row under the throws, are left alone by Randomize, Remix and the six alike: every throw goes through `thrownFrom(settings, seed, held, keepsKind)`, which with nothing held is `randomPattern()` exactly.
Kind is the kind, its style and its marks' shape; Colors the colors, their shares, how they're laid and the line color; Layout is all the rest, the frame too, so a setting added to the schema is the layout's unless it's listed there (a kind's own by its path, in `OWN_COLOR_SETTINGS`: how Sashiko deals its cloth and threads their colors, what Ridgelines color by, how a weave's strands take them, and how One line's lie along it, unless they go by a shape the other hasn't; a draft someone drew goes with Kind).

### A press always gives another picture

what someone placed or chose by hand (a sun, a card, motifs, a weave's stripes) stays through Shuffle, colors and every other slider, and goes with Randomize and Remix unless Layout is held; Undo brings it back.
Where a kind lays its things out by itself until one is moved (`deals…` beside a list), what says how they're laid out would do nothing from then on, so another Style, their count and each setting marked `laysOut` in `doc/patterns/settings/ownSettings.ts` have them laid out anew instead of being greyed: `DEALT` in `doc/patterns/shared/dealt.ts` lists those kinds, `dealtAnew()` is the change, `patchByHand()` makes it for a field.

**What the buttons never throw is kept as two lists** in `doc/patterns/extraThrows.ts`: `EXTRA_THROWS`, of which a throw in four changes one, gently and only where it does something (`withExtraThrow()`), and `NEVER_THROWN`, each with why.
A test holds every setting no throw gives a value to one of them.
Only the buttons go by it, never `randomPattern()`, so links and grids are as they were.
Shuffle is `shuffled()`, wherever it's asked for.

### What a hold keeps

A group only one kind has is taken whole from the thrown pattern when the kind changes (`withLayoutOf()`), so a new kind's is added there.
A layout held on another kind keeps how large and how many it was for its own kind, and that kind's own group of settings as it was thrown (a new kind's group is added in `withLayoutOf()`).
A pattern that repeats stays one through every throw and all six variations, laid as it was, so they're only of kinds, styles and gradients that can (`randomPatternFor()`).
With all three held only the seed is thrown, and the row says so, or that a throw changes nothing (`seedMatters()`).

What's held says so where it's set too (`HeldNote`).
A grid's tiles are all thrown, so its row is greyed.

## Moods

Where: `doc/patterns/moods.ts`; the four sliders of the Mood group, folded at first under Simple, the kit's `BetweenField`.

Calm to Busy, Neat to Wild, Quiet to Loud, Dark to Light.
A mood is read off the settings (`moodOf()`) and moving it writes ordinary settings (`withMood()`), so nothing of it is in a link.
Each setting a mood moves has a place from the first word's end to the second's, and all go the same share of the way left to them; the two about colors work in OKLab on the colors themselves (`doc/patterns/moodColors.ts`), keeping the marks clear of the ground, which goes slowly near its two ends and hurries past the middle, where little stands out from it (`groundPlaceAt()`).
A kind takes part by its entry: its `uses` and random ranges, `ground` (what's behind its marks, where that isn't its first color; a style says its own), `cellsPerSquare` (how fine it gets before `MOST_CELLS` stops it) and `moods` (settings a mood moves another way than on most kinds, or not at all); a setting of a kind's own by its `moods` in `doc/patterns/settings/ownSettings.ts`, between what's `thrown`.

A mood that can do nothing is greyed with why (`whyMoodIsOff()`).
A slider works from the pattern as it found it for as long as nothing else changes (`ui/patterns/settings/PatternMoods.tsx`), so going to an end and back loses no color.
On a pattern that moves, `withMovedKept()` (`doc/patterns/motion/`) makes the presets again and leaves settings with keyframes of their own as they were.
