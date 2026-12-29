# How things are drawn

From a shape to paths, paints and pixels.

## Everything drawn goes through the display list

Where: `doc/display/buildDisplayList.ts`.

A new look (a paint, a stroke option, an effect) is built there from paths, so the canvas, PNG, GIF and SVG all get it.
Never draw artwork straight to the canvas; only the editor's own overlay (handles, guides, the grid) is drawn directly (`render/canvas/overlay/overlay.ts`).

## A shape that glows, fades or blends is drawn on a spare canvas first

Where: `render/canvas/drawCanvas.ts`.

A shape that glows, fades or blends is drawn on a spare canvas first one no larger than the shape reaches: drawing from a canvas costs by its whole size, so never give a group a canvas the size of the view.
A group of one plain fill or one line skips it (it fades and blends straight onto the canvas).

## The editor's canvas keeps what it drew

Where: `render/canvas/viewport/` (`artOnCanvas.ts`, `keptLists.ts`), `ILayerKeep` in `render/canvas/keptLayers.ts`.

The display list while the document, preview and playhead are the same (so panning, pointing and selecting build nothing); once the zoom has rested, the artwork as one picture of the window and as much again round it, put back in one go while only the view moves; and each glowing, fading or blending group's pieces, found by a hash of what it draws (`lookOf()`), kept once a group has looked the same two frames running, so a still glow isn't redrawn while something else moves.
While the playhead moves, patterns the page has been too slow for are shown by pictures of their frames, made ahead by workers and kept by the settings they're of (`render/playing/patternPlayer.ts`; see `PERFORMANCE.md`): the document drawn then has one rectangle in place of all a pattern's shapes (`doc/patterns/standIn.ts`), so whatever is done to its group is done to the picture by the same code.
Whoever asks what's under the pointer or draws marks over the artwork asks `sceneShown()` (`editor/canvas/shown.ts`), which is that document while it's drawn; what changes the document asks `sceneOf()`.
A moment after the playhead stops, and as soon as the canvas is pressed, everything is drawn from its shapes again.

Anything kept is used only for the same zoom and the same place within a pixel, so it lands on the same pixels; exports keep nothing.
Code that's run per shape per frame must not search every shape (index once per document, by a `WeakMap` on the frozen array, as `lightReachOf()` and `pathOfGroup()` do).

## Add a paint kind

Its schema in `PaintSchema` (`doc/schema/`), how it resolves to paths or a gradient in `doc/look/paint/`, and its fields in `ui/inspector/PaintField.tsx`.
Canvas and SVG need nothing if it's built from paths and gradients.
A paint that depends on the box it's laid across has a `span`; ask `spanOfPaint()` rather than reading it.

## Gradients

Where: `doc/look/paint/`.

Three paints are gradients (`isGradient()`: `linear`, `radial`, `conic`), and one function says how far along its stops any of them is at a place (`shareOfGradientAt()`, with `colorOfGradientAt()` for the colour).
Everything that needs a gradient's colour somewhere asks it.
A conic one runs round a middle, and with `gradientTurns` it's a spiral.
Neither canvas nor SVG has both, so a plain conic one reaches the display list as a resolved paint of its own kind, which the canvas fills with its own conic gradient and SVG writes as wedges of one colour with crisp edges, clipped to the path (`conicWedges()`, `conicToSvg()`); a spiral is drawn by the display list as pieces clipped to what it fills (`spiralPieces()`: wedges that each carry a gradient out from the middle with exact stops, overlapping a little unless a stop is see-through), and `resolvePaint()` gives its middle colour wherever a single colour is wanted.

A gradient with `perSurface` gives each surface the one colour it has at that surface's middle, across the whole shape, worked out in the display list's surface loop like facets, so nothing is stored per surface and the gradient stays editable and keyframable; that's what the pattern generator's gradient colouring is (`gradientOf()` in `doc/patterns/kinds/kinds.ts`).
The Gradient tool works a conic one by its middle and the end of its first colour's line (angle and radius).

## The edge gradient

Where: `edgePieces()` in `doc/look/paint/`.

A paint with stops that runs in from the outline: the first colour along every side, the last `edgeReach` in and across the rest, so every side has the same colours and they meet on the corners' diagonals, like a frame's moulding (`runsFromHoles` off: from the outer edge alone).
It isn't one of the gradients (`isGradient()` is false: it isn't laid across a box, so no handles on the canvas, no `span`, no `perSurface`); `hasStops()` is true for both, which is what the stops editor, the keyframe blending (`mixPaints()`) and the gradient tool's starting stops ask.
Neither canvas nor SVG draws it, so the display list does, on each surface by itself from that surface's outline (`polygonsOfSurface()`): the last colour across the surface, then a piece per side of the outline (sides that lie straight on are joined first), each a linear gradient running straight in, mitred at both ends (`MITRE_LIMIT` cuts a sharp corner short), reaching a little past its ends under the next piece so no hairline shows between them, all clipped to the surface.
Which way is in is asked of the surface (`isInsidePolygons()`), so it doesn't matter which way an outline runs or whether it's a hole's.

A side shorter than its mitres are deep is a triangle up to where they cross, and no piece goes deeper than the surface's deepest place (`deepestIn()`, a grid search, only when the surface is narrower than twice the reach), so opposite sides meet in the middle at the same colour.
A see-through stop can't overlap (it would show twice as strong) or the last colour be under the pieces, so the pieces meet edge to edge and the last colour goes inside the mitres' ends only: on a curve, the many short pieces then show faint seams.
Corners rounder than the reach is deep overlap a little inside.

## Grain

Where: `doc/look/grain.ts`.

The one paint that isn't paths or a gradient.
It's specks of a colour, each its own strength, over a background or nothing, from one seeded tile (`grainStrengths()`, `GRAIN_TILE` specks a side) repeated across the page at `grainSize` a speck.
It's fixed to the page, so shapes side by side share one grain instead of each repeating it from its own corner (which shows as a pattern).
It reaches the display list as a resolved paint of its own kind; the canvas makes a pattern of the tile (`grainTileOf()` in `render/canvas/drawCanvas.ts`) and SVG a `<pattern>` holding the same tile as a PNG (`grainDataUrl()`, written without a browser by `pngOf()`), so both draw the same specks.

A paper texture over a whole picture is a locked rectangle on top filled with white grain and blended with Add, its colours under it lowered by what the grain adds on average.

## Marbled ink

Where: `doc/schema/marbled.ts`, `doc/look/marbled/`, `render/canvas/marbledShader.ts`, `render/canvas/drawMarbled.ts`.

A `marbled` paint keeps what was done to the ink (drops, bands, combs, swirls, strokes, ripples), never what it came to.
Each step can be undone exactly, so a pixel asks where it was before the last step, then the one before that, until it finds the drop it was in.
That's why it's as sharp at any size: there's no grid of ink anywhere, and no frame needs the one before it.
On the canvas a fragment shader works that out (WebGL 2, one context for the page); `inkAt()` is the same sums in TypeScript, for SVG, PDF and any browser without WebGL.
**A change to one is a change to both.** They're meant to be the same picture to within a shade or two.
A vector of it would be hundreds of thousands of points, so SVG and PDF hold it as a PNG (`inkPicture.ts`).

What's stirred is smooth, so the card takes a coarse net of places back through the stirring first (`castNet()`) and each pixel is read between them; a comb's teeth are too sharp for that, and so is ink drawn out very thin, where a pixel is taken back all the way.
More than one place in a pixel is looked at only where an edge of ink runs through it.
Its list takes a millisecond or two, so the page makes it itself (`isMadeAtOnce()`): the workers only took a phone's memory.
While it plays, no frame is asked for before the graphics card is done with the last (`isBusyWith()`).

It costs pixels times steps, so the looks a pixel takes go by the work there is (`WORK_WORTH`).
While a sheet plays or changes it's drawn quickly (`inkCare`), and once more at its finest when it has rested (`INK_RESTS`).
Without a graphics card (`isWithoutCard`) what's on the page is rougher and a file is as fine as anywhere, only slower.
Without WebGL at all, `inkAt()` makes one picture that's scaled up, as large as the work allows (`WORK_BY_HAND`): soft, but there.
While it plays, every pixel is drawn with the same looks on every card (`LOOKS_WHILE_PLAYING`), so a slow one shows fewer frames, never a worse picture.
Pixels on a lit edge or among very thin streaks get more, or they'd show as steps and dots.
It once went by how long each frame took, and the picture went soft and sharp again as it played: don't bring that back.
A picture that rests or is exported takes four looks a pixel at the least, however large.

## Facets

Where: `doc/look/facets.ts`.

A shape's `facets` (`FacetsSchema`: a switch, a light angle, contrast, variation) shade its fill, a plain colour, on each surface by where it lies in the shape (`facetColorsOf()`): lighter towards the light, darker away, each straying a little by its own key.
The display list does it as it draws the surfaces, so nothing is stored per surface and the light's angle can be keyframed (`starters/litGem.ts` is that and nothing else); a surface with a fill of its own keeps it.
`focus` bends the grade so less of the shape is lit.
`detail` works the light out finer than the surfaces, for drawing only: `facetPiecesOf()` cuts each surface into triangles, each of those into four per step, and shades each piece (a surface strays as one, so it still reads as one face); a surface no light can reach (`canLight()`) stays one piece, which is what keeps it affordable on a large mesh.

### Lights that are shapes

The light is an angle, or other shapes (`lightIds`): `sceneOf()` then gives the lit shape what each of them shines from at the moment, in its own space, with its colour (`IPosedShape.facetLights`): by the light shape's own `light` (`LightSchema`) that is all of it (`lightSourceOf()`: its lines in short straight pieces and the surfaces they enclose, so a long shape is a ray and a wide one a panel), its lines alone, its middle or one of its points.
Surfaces are lighter the nearer they are to that (`distanceToLight()`, nothing when under it), with nothing left at `lightReach`; several lights add up as light does (`facetColorsOf()`), each giving `light.strength` of its light, less as the light shape is faded (none while `light.isOff`, which its own Light section and the eye on its row under Facets switch), and only within its cone when it's a spotlight (`light.cone`: `lightConeOf()` gives where it opens from and which way in the light's own space, so it turns with the shape; `shareInCone()` fades it over its soft edge, taken at several places on each surface so the cone's edge is clean on a coarse mesh; `cone.beam` draws the beam in the air as a draw group just under the light, `beamItemsOf()`; the overlay draws the cone of a selected light with a handle that aims it and two that open it, `editor/canvas/lightCone.ts`, dragged by the Select tool), reaching as far as its own `light.reach` when it has one (`lightReachOf()`), and `lightTint` mixes each light's own colour into what it lights.
So a light is moved, keyframed or sent along a line as any shape is, and each shape chooses its own lights (`starters/lightShow.ts`: three coloured lamps on orbits over one crystal; `starters/spotlights.ts`: a stage, with four lamps on a truss as spotlights of the wall and the floor, each head turning by its rotation with cone width and colour keyframed, two floor lights that flash on the beat by `light.strength`, and a booth, speakers and a crowd that keep the same beat).
Object → Shade facets and the bucket (`shadeFacets()` in `doc/operations.ts`) write the same shades into the surfaces as fills that stay, from the tool's own light.

## Width profiles

Where: `doc/geometry/widthProfile.ts`.

A stroke's `widthProfile` is a list of stops (where along each line, how much of the width), empty for one width.
A profiled line can't be stroked, so the display list fills its outline instead (`profiledOutline()`: down one side and back up the other, corners joined, ends capped, dashes cut from it), by the nonzero rule (`fill.isNonzero`, the one place a fill isn't even-odd).
Outline stroke takes the same outline (`profiledPolygons()`), and Outline view draws lines plain.
A line can also say how wide it is point by point (a point's `widthShare`, a share of the stroke's width, running straight from one point to the next; left out, all of it), which multiplies with a profile and is outlined the same way: `chainsOf()` puts the shares on each chain, and only the chains that have any are outlined.

The inspector picks one by name (`WIDTH_PROFILES`) or edits the stops by hand (`ui/inspector/WidthProfileField.tsx`).
A line whose points say its width (`widthShare`) and that bends gently all along can ask for an outline in curves (`stroke.hasCurvedOutline`, `doc/geometry/curvedOutline.ts`), which takes far fewer points and stays smooth at any size; Guilloche does.

## Rounded corners

Where: `doc/geometry/corners.ts`.

A point where exactly two edges meet at an angle is rounded by its own `cornerRadius`, or by its shape's when that's null.
The document keeps the corner; `cornersOf()` gives each shortened edge and each corner's arc, the shape's index carries them (`IShapeIndex.corners`), and everything that walks edges to draw or hit-test (`pathOfSurface`, `polygonsOfSurface`, the stroke chains in the display list) takes them.
Code that works on the outline itself calls `bakeCorners()` first (combining shapes does).
While editing, each selected corner shows a ring to drag (`editor/canvas/cornerHandles.ts`).

## Combining shapes

Where: `doc/geometry/boolean.ts`.

Unite, Subtract, Intersect and Exclude work on the areas shapes enclose (their filled surfaces, or all of them when none is filled).
`combineShapes()` puts every shape's edges into one network, cuts them wherever two shapes cross or touch (curves are cut exactly, never flattened), asks of each piece of the plane which shapes it lies in, and keeps the edges with the result on one side only.
The command (`combineSelection()`) works the shapes' transforms into their points first; the bottom shape keeps its id and look and takes the outline.

## Stroke outlines and offsets

Where: `doc/geometry/stroker.ts`.

Outline stroke and Offset path walk a line down one side and back up the other (`strokeLoops`: each curve moved sideways in small pieces, joins at corners, caps at loose ends), then make one clean outline of loops that overlap themselves with `resolveNetwork()` from `doc/geometry/boolean.ts`, which keeps what the nonzero rule calls inside (`windingAt`).
An offset adds the shape's own area to that band, or takes the band out of it.
Both work on the shape as drawn (corners baked first) in its own space, so its transform still applies.
