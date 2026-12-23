# Drawing a document

A guide for whoever writes a Linjal document without the editor's mouse: an AI model asked to draw something, or a person with a script. It holds what the document is made of, how to build a picture from those parts, what has worked and what hasn't, and how to check your work before anyone opens it.

`AGENTS.md` is the guide to changing the editor's code. This one is about making artwork with it. Read this whole file before you draw anything.

## How to work

A document is plain JSON. You can't see what you wrote until it's drawn, so every drawing goes round this loop, and you go round it many times:
1. **Write** the document: a JSON file by hand for something small, a builder script for anything else.
2. **Check** it: `pnpm doc:check <file.json>`. It says whether the editor will open it, and names what would be dropped or never drawn.
3. **Render** it: `pnpm doc:render <file.json> <out.png> --times 0,2,4`. This draws it exactly as an export would, at the moments you ask for. It needs the dev server (`pnpm dev`). Give it an `<out.gif>` instead and it writes the whole loop as a GIF, which is how to judge motion: timing, a jump in brightness, something that pops in.
4. **Look** at the pictures, and compare them with what you meant. Then change the document and go round again.

Never hand over a document you haven't rendered and looked at. Most mistakes are invisible in the JSON and obvious in the picture: a fill that isn't there, a shape off the page, light that's a hard slab, a beam that sits on top of the moon.

On a machine where Playwright's Chromium lacks system libraries, see "Verifying visually" in `AGENTS.md`.

### By hand, or with a builder

Write JSON by hand only for a handful of shapes. Past that, write a builder: a TypeScript file that exports `build`, a function that returns the document. A builder gives you loops, arithmetic, named colors and helper functions, and it can import the app's own shape makers.

```
pnpm doc:build <builder.ts> <out.json>
```

`docs/example-builder.ts` is a complete one, a lighthouse at night in about 250 lines, that uses each building block once. Read it next to this guide. What a builder can import:
- `#/doc/makers`: `newDoc`, `newShape`, `makeGroup`, `makePoint`, `makeEdge`, `polylineShape`, `rectShape`, `ellipseShape`, `polygonShape`, `gridShape`.
- `#/doc/starters/streetKit`: the shortest way to draw. `patch` (a filled outline), `parts` (several lines in one shape), `curves` (lines that bend smoothly through their points), `box`, `oval`, `solid`, `gradient`, `radial`, `stroke`, `glow`, `NO_STROKE`, and `lettering` (a word as outlines).
- `#/doc/effects`: `newEffect(kind)`. `#/doc/ids`: `newId()`. `#/lib/math`: vectors, `seededRandom`.
- `#/doc/schema`: every schema. `FollowSchema.parse({ lineId })`, `StrokeSchema.parse({ width: 3 })` and the like fill in every default, so you write only what differs.
- The built-in starters in `src/doc/starters/` are builders too, and the best worked examples there are: `prism.ts` (small), `street.ts` (a large scene in perspective), `solar.ts` (motion along paths), `monaLisa.ts` (a picture as a mesh).

Use `seededRandom(seed)`, never `Math.random()`, so the same builder makes the same picture every time.

## The document

```json
{
	"id": "example",
	"name": "Sunrise",
	"width": 400,
	"height": 300,
	"background": { "color": "#0b1026" },
	"shapes": [
		{
			"id": "sun",
			"name": "Sun",
			"points": [
				{ "id": "p1", "x": 200, "y": 110 },
				{ "id": "p2", "x": 240, "y": 150 },
				{ "id": "p3", "x": 200, "y": 190 },
				{ "id": "p4", "x": 160, "y": 150 }
			],
			"edges": [
				{ "id": "e1", "a": "p1", "b": "p2", "handleA": [22, 0], "handleB": [0, -22] },
				{ "id": "e2", "a": "p2", "b": "p3", "handleA": [0, 22], "handleB": [22, 0] },
				{ "id": "e3", "a": "p3", "b": "p4", "handleA": [-22, 0], "handleB": [0, 22] },
				{ "id": "e4", "a": "p4", "b": "p1", "handleA": [0, -22], "handleB": [-22, 0] }
			],
			"origin": [200, 150],
			"fill": {
				"kind": "radial",
				"stops": [{ "offset": 0, "color": "#fff3b0" }, { "offset": 1, "color": "#ff8a3c" }]
			},
			"stroke": { "enabled": false },
			"glow": { "enabled": true, "color": "#ffb060", "radius": 24, "strength": 1.5 },
			"effects": [{ "id": "fx1", "kind": "breathe", "amount": 0.06, "cycleCount": 2 }]
		},
		{
			"id": "ground",
			"name": "Ground",
			"points": [
				{ "id": "g1", "x": 0, "y": 200 },
				{ "id": "g2", "x": 400, "y": 200 },
				{ "id": "g3", "x": 400, "y": 300 },
				{ "id": "g4", "x": 0, "y": 300 }
			],
			"edges": [
				{ "id": "h1", "a": "g1", "b": "g2" },
				{ "id": "h2", "a": "g2", "b": "g3" },
				{ "id": "h3", "a": "g3", "b": "g4" },
				{ "id": "h4", "a": "g4", "b": "g1" }
			],
			"fill": { "kind": "solid", "color": "#141a3a" },
			"stroke": { "enabled": false }
		}
	],
	"animation": {
		"duration": 4,
		"tracks": [
			{
				"id": "t1",
				"shapeId": "sun",
				"property": "transform.y",
				"keys": [
					{ "id": "k1", "time": 0, "value": 0 },
					{ "id": "k2", "time": 2, "value": -30 },
					{ "id": "k3", "time": 4, "value": 0 }
				]
			}
		]
	}
}
```

That's a whole document. Everything left out takes its default; `src/doc/schema.ts` is the full list, with a comment on every field, and it's the final word where this guide is short.
- **Units and axes.** One unit is one pixel of the artboard at 100%. `x` runs right, `y` runs **down**. Angles are degrees, clockwise; 0° points right, 90° points down.
- **Order.** `shapes` is bottom first: a later shape is drawn over an earlier one.
- **The background moves too.** A track with `"shapeId": "document"` keyframes the background by its path: `background.color`, `background.patternColor`, `background.patternSize` (the cell size) and `background.patternLineWidth` (line width, or the dot radius of `dots`). No shape may have the id `document`.
- **Guides.** `guides` is a list of lines the editor draws across the canvas for whoever edits the picture to line things up with and snap to: `{ "id": "g1", "axis": "vertical", "position": 200 }` is a line 200 px from the left, `"horizontal"` one that far from the top. No export shows them, so they're never part of a picture; leave them out unless the person editing will want them (the middle of the artboard, a margin).
- **Colors** are `#rrggbb`, or `#rrggbbaa` for a see-through one. No names, no `rgb()`, no three-digit hex.
- **Ids** are any strings, unique across shapes and groups together; point and edge ids are unique within their shape. In a builder, `newId()`.
- **Size.** Pick the artboard for what the picture is for: 1280 × 720 or 1920 × 1080 for a scene, 512 × 512 for an icon or a loop. Up to 8192 a side.

## Shapes

A shape is a network of **points** joined by **edges**. It isn't a path with a start and an end: any point can have any number of edges, and one shape can hold several separate lines.
- An edge is straight unless it has handles. `handleA` is the curve's handle at point `a`, `handleB` at point `b`, each written as an **offset from its own point**, not as a position. A quarter circle of radius `r` has handles `0.5523 × r` long, along the tangent.
- For a smooth line through a list of points, don't work handles out by hand: `curves()` does it (each handle is a sixth of the way between the neighbors on either side).
- Wherever edges close a loop there is a **surface**, and a surface can be filled. `fill` fills every surface of the shape. An open line has no surface, and a fill on it does nothing (the checker says so).
- One surface can have its own fill in `surfaces`, under its **key**: the ids of the edges around it, sorted as strings and joined by `+` (`"e1+e2+e3+e4"`). `null` there keeps that surface empty, which is how a hole is made: the inner loop of a ring or a letter's counter. A wrong key is silently never drawn; the checker catches it.
- Edges of one shape shouldn't cross without a point where they meet: which surfaces they close is then a guess. Put a point there, or use two shapes. (`crossing` on a shape is what the editor keeps when someone drags a point across an edge; leave it out.)
- `transform` moves, turns and resizes the shape around its `origin`, a point in the shape's own space. Points stay where they are; the transform is applied on top. Set `origin` to the point the shape should turn and grow around (a pendulum's pin, a lamp, a wheel's hub); the makers set it to the middle.
- The simplest thing that works: write points where they should be on the artboard and leave `transform` alone. Use the transform for motion.
- `cornerRadius` rounds every corner where two edges meet; a point's own `cornerRadius` overrides it. The corner stays one point.
- `isLocked` keeps a shape from being clicked: use it for anything that covers the whole picture (a backdrop, a vignette, a grain layer), or nobody can select what's under it. `isHidden` hides a shape; a hidden line still carries its riders and stamps.

### How many shapes

**Things that look alike and move alike are one shape.** Ninety stars are one shape with ninety points and dots on them, not ninety shapes. Every window pane of a building is one shape of many closed loops (`parts()`). Rain is one shape of many short lines. This matters more than anything else for a document that plays smoothly and can be edited after: one shape has one color to change.

Make something its own shape when it has its own color, its own motion, or a person would want to select it by itself. Put the parts of one thing (a lighthouse, a planet, a sign) in a group.

## Paints

A paint fills a surface or colors a stroke.

| `kind`   | What it is                                  | Fields that matter                                                                                                                                                                                                                                           |
| -------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `solid`  | One color                                   | `color`                                                                                                                                                                                                                                                      |
| `linear` | A gradient along a line                     | `stops` (two or more `{ offset, color }`, offsets 0 to 1), `gradientAngle` (0 left to right, 90 top to bottom), `gradientLine` (its start and end as shares of the box, instead of the angle), `span`                                                        |
| `radial` | A gradient out from a middle                | `stops`, `gradientCenter` (shares of the box, `[0.5, 0.5]` is the middle), `gradientRadius` (a share of the box's longer side), `span`                                                                                                                       |
| `conic`  | A gradient round a middle, or a spiral      | `stops`, `gradientCenter`, `gradientAngle` (where the first color lies: 0 points right, 90 down, on round clockwise), `gradientTurns` (0 for a plain turn; otherwise a spiral that goes round that many times by `gradientRadius`), `gradientRadius`, `span` |
| `edge`   | A gradient in from the outline, mitred      | `stops` (the first along every side, the last `edgeReach` in and across the rest), `edgeReach` (px on the page), `runsFromHoles` (false: from the outer edge alone, not a hole's)                                                                            |
| `dots`   | Halftone dots that shrink in one direction  | `color`, `backgroundColor`, `dotSpacing`, `dotSizeShare`, `dotSizeShareAtEnd`, `fadeAngle`, `gridAngle`, `span`                                                                                                                                              |
| `hatch`  | Parallel lines                              | `color`, `backgroundColor`, `lineSpacing`, `lineWidth`, `hatchAngle`, `isCrossed`, `span`                                                                                                                                                                    |
| `grain`  | Seeded specks, fixed to the page like paper | `color`, `backgroundColor`, `grainSize`, `grainStrength`, `grainSeed`                                                                                                                                                                                        |
- `span` is the box a gradient or pattern is laid across: `"surface"` (each surface by itself, the default) or `"shape"` (the box around the whole shape). **For a shape with more than one surface you almost always want `"shape"`**, or every pane, stripe or letter gets its own little copy of the gradient. The kit's `gradient()` and `radial()` set it.
- A gradient can have any number of stops, and stops may end see-through (`#ffffff00`). That's how light, shadow, fog and soft edges are made: there is no blur.
- Any gradient (`linear`, `radial`, `conic`) takes `perSurface: { variation }`: each surface of the shape then gets the one flat color the gradient has at its middle, with the gradient laid across the whole shape, in place of the gradient running through it. That's a low-poly mesh colored by one fill: keyframe the fill (its stops, its angle, its turns) and every cell follows. `variation` (0 to 1) lets each surface stray along the gradient so neighbors differ. A surface with a fill of its own keeps it. A conic gradient's first and last stops meet at a hard seam unless they're the same color; for a spiral with no seam, run the colors there and back.
- `edge` is worked out on each surface from its own outline: every side gets the same colors, meeting on the corners' diagonals like a picture frame's moulding, and where the surface is narrower than twice `edgeReach` they meet in its middle. A ring with `runsFromHoles: false` and `edgeReach` as wide as the ring is a moulding running across it from the outside in (a frame for `marginPaint`); with it on, the colors run in from both edges. It has no `span` or `perSurface`, and no handles on the canvas. Opaque stops look right everywhere; a see-through stop on a curved outline shows faint seams between the pieces it's drawn in, so keep glows on curves to `radial`.
- A stroke takes `solid`, `linear` or `radial` only.
- A see-through color at one stop should be the **same color** as its neighbor with alpha 0 (`#ffd76a00` beside `#ffd76a`), not transparent black, or the blend goes grey in between.

## How a shape is drawn

- **Stroke** (`stroke`): `enabled`, `paint`, `width`, `cap` (`butt`, `round`, `square`), `join`, dashes (`dashLength`, `dashGap`, `dashOffset`), trim (`trimStart`, `trimEnd`: which share of each line is drawn, for lines that draw themselves on) and `widthProfile` (stops of `[where along the line, share of the width]`, for a line that tapers: `[[0, 0], [0.5, 1], [1, 0]]`). **A new shape's stroke is on by default**, 2 wide, in mint green: a filled shape that shouldn't have an outline needs `"stroke": { "enabled": false }` (the kit's shape helpers already turn it off).
- An edge can have its own `color` and `width`, or be `isHidden`: not drawn, but still closing its surface.
- A point can have a `widthShare` (0 to 1, all of it when left out): how wide the lines through it are there, as a share of their width. An edge runs from the share at one end to the one at the other, so a line can thin and thicken wherever it has points, however many edges it runs over, where `widthProfile` is one set of stops for a whole line. Both can be on: they multiply.
- **Glow** (`glow`): `enabled`, `color` (null glows in the shape's own colors), `radius` (up to 200), `strength` (1 is the shape's brightness once more). It's the look of neon and of anything lit. Each glowing shape is drawn on a canvas of its own first, so glow costs; see "What it costs".
- **Dots** (`dots`): a marker on every point (`placement: "everyPoint"`), on marked points (`isDot` on the point), or on line ends. A shape of points with no edges and dots on is the cheapest way to draw many small things.
- **Opacity and blend** (`opacity`, `blend`): `normal`, `add`, `screen`, `multiply`, `overlay`. **Light is `add`** (or `screen`): a glow, a beam, a reflection, a highlight. Shadow is `multiply`.
- **Symmetry** (`symmetry`): draws the shape again mirrored (`mirrorX`, `mirrorY`, `mirrorBoth`) or turned around its origin (`radial` with `copyCount`, optionally every other copy mirrored). Draw one wedge, get a snowflake. A mirror reflects across the shape's `origin`, so to draw one half and get the other, put the origin on the half's flat side (not in its middle, where the mirror would fold the half onto itself). A shape with a `radial` symmetry looks the same after a turn of 1/`copyCount` (2/`copyCount` with every other copy mirrored), so a `spin` whose `amount` is a whole number of those loops without a jump and needn't go all the way round.
- `hueShift` turns every color of the shape around the color wheel.
- **Facets** (`facets`: `enabled`, `lightAngle` in degrees with 0 from the right and -90 from above, `contrast` 0 to 1, `variation` 0 to 1) shade the shape's fill, which must be `solid`, on each surface by where it lies: lighter on the side the light comes from, darker on the far side, so a mesh of surfaces reads as a cut solid from one color. It's worked out whenever the shape is drawn, so keyframing `facets.lightAngle` from 0 to 360 sends the light once round it. A surface with a fill of its own in `surfaces` keeps that fill. `focus` (0 to 1) narrows what's lit to a smaller bright patch. List other shapes' ids in `lightIds` and those shapes are its lights instead of an angle: a surface is lighter the nearer it is to a light, with none of it left at `lightReach` pixels away, and several lights add up. A light shines from its whole shape, so a long thin shape is a ray that lights all along itself and a wide one a panel; the light shape's own `light` says otherwise (`source`: `area` for its lines and what they enclose, the default, `lines` for its lines alone, `middle` for the middle of its box, `point` with a `pointId` for one of its points) and how much of its light it gives (`strength`, 0 to 1, which can be keyframed as `light.strength`). With `light.cone.enabled` it's a spotlight: it lights only what lies within a cone that opens from its middle (or its point), `cone.width` degrees wide, pointing `cone.angle` degrees on top of the light shape's own rotation (0 to the right, 90 down), fading over the outer `cone.softness` of it (0.6 unless you say; 0 is a hard edge); `cone.beam` (0 to 1, 0.25 unless you say, 0 for none) draws the beam itself in the air under the light, in its color, as far as it reaches. A light's own `light.reach` overrides the `lightReach` of everything it lights (null, the default, leaves it to them), which is how a spotlight reaches further than the small lamps beside it. All of these take keyframes (`light.cone.angle`, `light.cone.width`, `light.cone.softness`, `light.cone.beam`, `light.reach`). Turn the light (keyframe `transform.rotation`, or let it turn with a path) and the cone sweeps. `lightTint` (0 to 1) is how much of each light's own color (its fill's, else its stroke's) shows on what it lights, so colored lamps color a neutral shape and mix where they meet. A light's `opacity` dims its light as well: a lamp faded to 0.3 gives 0.3 of its strength. A light is moved by moving that shape (its transform's keyframes, a `follow` line, an effect), and the lit shape needs no keyframes at all. `facets.detail` (0 to 3, 0 unless you say) works the light out finer than the surfaces: each step shades every lit surface in four times as many pieces, so light grades across a surface and a spotlight's edge is clean on a coarse mesh, without a point more in the shape. It costs drawing time, so use 1 or 2, and on shapes lit by lights that are shapes.

## Groups

A shape names its group with `groupId`; `groups` lists them (`{ id, name, parentId }`, and a group can be inside a group). A group's shapes lie together in the order.
- A group has its own `opacity`, `blend`, `effects`, `transform` and `follow`: it fades, turns, grows and travels as one thing, around the middle of everything in it.
- `isClipped: true` makes a **clipping mask**: the group's bottom shape (the first of its shapes in `shapes`) is the mask, and everything above it in the group shows only inside that shape. That's how bands stay inside a planet's disc, a reflection inside a window, and a pattern inside a letter.
- An empty group is dropped.

## Motion

Everything loops. `animation.duration` is the loop's length in seconds. There are three ways to move something; reach for them in this order.

### 1. Effects: motion that loops by itself

An effect happens a whole number of times per loop (`cycleCount`) and always ends where it began, so any mix of effects is seamless. No keyframes. Each is `{ id, kind, amount, cycleCount, phase, angle, waveLength }`.

| `kind`    | What it does                                                                        | `amount` is                                           | Usual |
| --------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------- | ----- |
| `pulse`   | Scales up fast, then eases back                                                     | how much bigger                                       | 0.12  |
| `breathe` | Scales up and down smoothly                                                         | how much bigger                                       | 0.05  |
| `spin`    | Rotates around the origin                                                           | whole rotations per cycle (negative is the other way) | 1     |
| `sway`    | Rocks back and forth around the origin                                              | degrees to either side                                | 8     |
| `float`   | Moves back and forth along `angle`                                                  | distance                                              | 8     |
| `wiggle`  | Moves each point randomly                                                           | distance                                              | 2     |
| `wave`    | Sends a wave through the points, traveling along `angle`, crests `waveLength` apart | height                                                | 6     |
| `flow`    | Moves the dashes along the stroke (needs `dashLength`)                              | dashes per cycle                                      | 2     |
| `draw`    | Draws the stroke on, holds, erases it from the start                                | share of the cycle it holds                           | 0.3   |
| `travel`  | Runs a piece of the stroke from start to end                                        | the piece's length, as a share                        | 0.25  |
| `blink`   | Switches on and off                                                                 | share of the cycle it's on                            | 0.5   |
| `fade`    | Fades out and back in                                                               | how far it fades                                      | 0.6   |
| `hue`     | Turns the colors around the wheel                                                   | whole rotations                                       | 1     |
- `phase` (0 to 1) starts an effect partway through its cycle. Give alike things different phases so they don't move in step: twenty lanterns swaying together look like one sheet of paper.
- `wiggle` and `wave` move points, so they work on anything with points: a flame, water, a flag, steam.
- On a group, `pulse`, `breathe`, `spin`, `sway`, `float`, `blink` and `fade` move the group as one; the others are taken by each shape in it.

### 2. Riding a line

A shape or a group with `follow: { lineId, lapCount, … }` is carried along another shape's line a whole number of times per loop: a planet on its orbit, a car on a road, a fish on its course. A shape is carried by its `origin`, a group by its middle.
- `turnsWithLine` faces it the way it's going; `goesBackAndForth` turns it round at the end; `ease` paces each trip; `startShare` (0 to 1) is where on the line it starts.
- `trail` draws the stretch of line just behind the rider, tapered and fading: a comet's tail, a streak of light.
- The line is an ordinary shape. Hide it (`isHidden`) if it shouldn't show.
- **Stamps** (`stamps` on a line) set copies of another shape or group along the line, by `spacing` or `count`, and `flowLaps` sends them round it as on a belt: a string of lights, traffic, footsteps, a border.

### 3. Keyframes

A track holds keyframes for one property of one shape: `{ id, shapeId, property, keys: [{ id, time, value, ease }] }`.
- **A property is the path of a setting in the shape**, and every setting that is a number, a color, a position (`[x, y]`) or a paint can be keyframed by its path: `transform.x`, `transform.y`, `transform.rotation`, `transform.scaleX`, `transform.scaleY`, `opacity`, `hueShift`, `cornerRadius`, `stroke.width`, `stroke.trimStart`, `stroke.trimEnd`, `stroke.dashLength`, `stroke.dashGap`, `stroke.dashOffset`, `glow.radius`, `glow.strength`, `glow.color`, `dots.size`, `dots.color`, `symmetry.copyCount`, `stamps.spacing`, `stamps.size`, `follow.startShare`, `follow.trail.length`, and so on. A setting of an effect goes by the effect's id: `effects.<effect id>.amount` (also `phase`, `angle`, `waveLength`). Not keyframed: switches and choices (`enabled`, `cap`, `blend`), text, and the counts that keep the loop whole (`cycleCount`, `lapCount`, `flowLaps`). A value outside the setting's range is kept inside it. (`transform.x`, `transform.y`, `transform.rotation` and the scales are the shape's `transform`.)
- Whole paints: `fill`, `stroke.paint`, and `surface:<key>` for one surface's own fill. The value is a paint. Two of a kind blend (their colors, stops, angle and gradient line), and a solid blends with a gradient; other pairs switch over at the second keyframe.
- One point: `pt:<point id>`, with the value `[x, y]` in the shape's own space.
- A group, by the same paths, with the group's id as `shapeId`: `opacity`, `transform.x`, `transform.y`, `transform.rotation`, `transform.scaleX`, `transform.scaleY`, its effects' settings and how it rides a line (`follow.…`).
- `ease` takes the value from this keyframe to the next: `linear`, `easeIn`, `easeOut`, `easeInOut` (the default), `backOut`, `elasticOut`, `bounceOut`, `hold` (stays, then jumps at the next keyframe: for flicker and for anything that switches) and `custom` with `easeCurve: [x1, y1, x2, y2]`.

**The loop's seam.** A value holds before a track's first keyframe and after its last; it does not wrap round. So a track must end on the value it starts with: put a keyframe at time 0 and the same value again at `duration`. The exceptions are a rotation that ends a whole number of turns on (0 to 360), and anything that's out of sight or faded out at the seam (a train that leaves the page and comes back in from the other side). The checker lists tracks that end elsewhere than they start.

**Keyframes are for what effects can't do**: a sequence, a one-off within the loop, a sign that flickers in a pattern, a sweep of light. If you find yourself writing hundreds of keyframes to move something along a curve, it wants `follow`; to make something bob, it wants an effect.

## What can't be written by hand

- **Text.** A text shape keeps its words, but its points are the letters' outlines, laid out by the editor from a font. JSON can't make those. In a builder, `lettering(name, text, center, height, look, { font })` from the street kit gives a word as outlines, in the fonts baked into `starters/lettering.ts`; `textOnLine()` in `starters/textOnLine.ts` makes real, editable text on a line. Where such a text starts on its line is `text.onPath.offset` (a share of the line's length, -1 to 1), and a track with the property `text.onPath.offset` sends the text along the line: keyframes 0 → 1 on a closed line make a seamless marquee. Otherwise leave words out and let the person add them in the editor.
- **Blur, drop shadows, filters.** There are none. Soft edges are gradients that end see-through; a shadow is a darker shape under the thing, with `multiply` or a gradient.

## What works

These are the moves that have made pictures look good here. Each was learned by rendering, looking, and changing it.

**Build back to front, in a few big layers.** Backdrop (a gradient, never a flat color), far things (dim, small, low contrast), the subject, near things, then light, then texture. Write the builder in that order, with a comment per layer.

**Limit the palette.** Pick five or six colors before drawing and name them as constants: a dark and a mid for the ground, one or two for the subject, one accent that's used sparingly, one for light. Put them in `palette` so the person editing has them. Pictures drawn with whatever color came to mind per shape look like clip art.

**Never leave a large area one flat color.** A sky, a wall, a floor, a sea: a gradient of two or three close colors. Flat is for small things.

**Light is a see-through gradient with `add`, not a brighter fill.** A lamp is a small bright shape with a glow, over a large radial gradient that ends see-through, blended with `add`. A beam is a triangle whose linear gradient ends see-through at the far end. A window lights the wall beside it and the ground under it: add those patches. A wet street mirrors what's above it, dimmer and stretched down.

**Neon** is a stroke (no fill) in a bright color, round caps and joins, with a glow in the same color at 2 to 3 times the stroke's width and strength around 1.6; then a thin near-white stroke of the same lines on top for the hot core. Lettering as tubes is `lettering()` with a look that has no fill.

**Depth comes from four things together**: far things are smaller, higher up toward the horizon, lower in contrast, and nearer the backdrop's color. A scene in perspective is easiest measured in real units through a function that puts a spot in the world onto the page (`spot(x, y, depth)` in the street kit), so everything agrees on one vanishing point.

**Texture last.** A full-page rectangle on top filled with white `grain` (`grainStrength` 0.03 to 0.06, `grainSize` 1 to 1.5), blended `add`, locked. It takes the vector cleanness off and ties the colors together. Lower the colors under it a touch, since it adds light. For a mottled paper, a second, coarser grain under the first (`grainSize` around 10, weaker).

**A vignette** (a full-page rectangle with a radial gradient from see-through to dark at the corners, locked) pulls the eye in.

**Motion: a little, in many places, out of step.** A scene comes alive from five or six small loops with different `cycleCount` and `phase`, not one big move: a sign that flickers, steam that wiggles, rain that flows, a light that breathes, one thing that travels. Keep `cycleCount`s small and different (1, 2, 3, 5) so the whole doesn't visibly repeat until the loop ends. Loops of 6 to 12 seconds suit a scene.

**Flicker** is `opacity` (or `glow.strength`) keyframes with `ease: "hold"`: on, off for a twelfth of a second, on, off, on, at uneven times, ending on the value it began with.

**A sweep of light** across a shape is a keyframed paint: the same `linear` gradient at both keyframes (dark, bright, dark stops) with its `gradientLine` moved from one side of the box to past the other. It fades softly where a mask would cut hard.

**Light that moves over facets** is the cheapest way to make a still drawing feel lit. Give a meshed shape `facets` and name small glowing shapes as its `lightIds`, then move those lights (along a hidden line with `follow`, or by keyframes): nothing on the lit shape is animated, and it all stays editable. What made it look good: a dark fill so lit facets stand out; `lightTint` high (0.8 and up) with strongly colored lights; a short `lightReach`, so facets flare as a light passes instead of glowing all the time (a light that never moves, or a long shape used as a light, lights its surroundings constantly and flattens the picture); one mesh behind everything, nearly black, lit by the same lights, so the light spills onto the background.

**Lights that are one, then several** (a beam that splits, sparks that merge): where several lights sit on the same spot they add up and the picture jumps in brightness. Keyframe each one's `opacity` (or `light.strength`) to a share there, 1 over their number, and up to 1 as they part.

**Something passing inside glass** is draw order: the glass, then the thing, then a second copy of the glass on top with the same points and edges and a see-through fill (about a quarter opaque) and its outline. Inside, the thing is dimmed and crossed by the facet lines; outside it's crisp.

**Light bent by glass** is worth working out and not drawing by eye: Snell's law per color at each face gives where every ray leaves, so beams meet the glass exactly. Light is slower in glass, so a rider on a path through it takes `pace: "byPoints"` (the same time through the glass as across the gap). A faint reflection off the face the beam strikes says "glass" more than anything else.

**A patterned backdrop needs no hand-written loops.** `makePattern()` (`#/doc/patterns`) returns `{ shapes, groups }` for a box, always one group: `kind` is a tiling: `triangles`, `shards`, `splinters` (large angular pieces with many corners; with `"palette"` and four muted colors it's a splinter camouflage), `cells` (rounded uneven polygons round thrown points), `squares`, `hexagons`, `cubes` (stacked cubes seen from a corner, the top drawn lighter and one side darker whatever the coloring, by `shadeStrength`: 1 as made, 0 the colors exactly, up to 3), `bricks` (`variant` `running`, `stacked` or `basket`), `herringbone` (zigzags along `angle`), `chevrons` (`count` points across, `height` how far they reach as a share of one's width, `variant` `up` or `down`, or `classic`, the zigzag as first drawn, turning as often as `size` says and ignoring `count`; with `"tiled"` the bands take `colors` in order from the top, each as tall as its color's share: `colors: [red, grey, black]`, `colorShares: [1.35, 0.45, 1.2]`, `count: 1`, `variant: "down"` and a `size` large enough that one turn through the colors covers the box gives one large V of red over a thinner grey stripe and black), `quilt` (half-square triangles in pinwheels, any way as `stray` rises), `penrose` (thick and thin rhombs that never repeat, round `center`), `stripes` or `rays` (round `center`, curling by `twist` turns). `colorShares` (numbers by each color's place, only how they compare counts, a missing one is 1) say how much each color takes: a mesh's `"gradient"` places each stop in the middle of its color's share (not `spiral`), `"palette"` deals a color as often as its share, and `"tiled"` `chevrons`, `stripes` and `rays` make each band as wide as its color's share. A tiling is one shape, a surface per cell: give it `coloring: "facets"` and then your own `facets.lightIds` to light it with shapes, `"palette"` for a fill per cell dealt from `colors`, `"tiled"` for each cell's color by its place in the tiling (checks, a cube's faces, a brick's direction; any neighbors that differ for the irregular ones), or `"gradient"` for `colors` laid across the cells by `gradientShape`: `linear` along `angle`, `radial` out from `center`, `conic` round it, `spiral` round and outward at once; the mesh's `fill` is then that gradient with `perSurface`, yours to change or keyframe. Or layers: `waves`, `peaks`, `steps` (bands graded through `colors`, or with `variant: "lines"` just their tops as lines), `rings` (round `center`, `markShape` `circle`, `square`, `diamond`, `hexagon` or `star`), `plaid` (`gingham` or `tartan`), `scales` (fish scales of `count` rings, or `flat`), `arches` (`count` bands round each cell's corner, as `rainbows` or as `rings`; they touch their neighbours unless `cellGap`, a share of a cell, leaves room; `height` stretches them, 0.5 round, 1 twice as tall, 0 half as tall), `wash` (soft patches of color that run into one another), `weave` (strands going over and under each other, with settings of its own described below). Or scattered: `bubbles`, `dots` (a halftone along `angle` that grows by `height`, even at 0), `blobs`, `confetti` (`markShape` `mixed` or one outline). Or lines, drawn by `lineWidth` and `lineStyle` in `colors` (or all in `lineColor` when it's set): `contours` (a map's contour lines over hills of noise, `count` levels with every fifth heavier, `height` the relief from rolling hills to steep peaks, `cellGap` the share of the lowest land left flat so the hills stand apart, `heavyLineEvery` every how many lines one is heavier (5, or 0 for none); or filled `bands`, with `hasLines` drawing their contour lines over them, each a darker shade of its band unless `lineColor` is set; `map` and `outlined` are styles kept for older links, not for new pictures), `truchet` (quarter arcs, `lines` or filled `triangles` that join from tile to tile) and `flow` (lines side by side through a field of turns, `tapered` or `even`). Some more have settings of their own under their own name, on top of the shared ones, and are described after this paragraph: `heatmap` and `sashiko` (lines), `dither` and `nuIndustrial` (scattered). Everything but a tiling lies on a backdrop of the first color, the rest drawn on it. An unknown `variant` or a `markShape` a kind doesn't offer is its first. Spread `DEFAULT_PATTERN` and set `box`, `size`, `stray`, `count`, `seed` and `colors`; a mesh draws the lines between its cells with `hasLines` (on a layered or scattered kind, a line round each shape), by `lineWidth`, `lineColor` (null is a darker shade of the first color), `lineStyle` (`solid`, `dashed`, `dotted`) `lineOpacity` (0 to 1, for every kind's lines) `lineEnds` (`auto`, `round`, `square`, `flat`; dots stay round), `lineGapScale` and `lineDashScale` (0.25 to 4, shares of the style's own spacing and dash, 1 as before), and `linePosition` (`center`, `inside`, `outside`: where outlines and contour bands' lines lie on their edge, inside being uphill for contours; other lines stay centred); and, made for motion and still at 0, `lineDashOffset` (dashes moved along their lines, in whole dashes and gaps, so 0 to 1 marches them once and loops), `colorOffset` (the colours turned through each other, a whole turn at 1; a backdrop keeps its own) `flowShift` (what runs through a heat map, a dither, Nu Industrial, Sashiko or a weave: pulses, twinkling, ripples, light, stitches; whole turns loop) and `fieldShift` (the noise under contours, flow, a heat map and a dither drifted round its loop, back where it was at 1), with `fieldShiftReach` how far it goes from where it was (0.25 a gentle sway, up to 2). A pattern group's settings take keyframes like any group's, by their paths in tracks that name the group (`pattern.size`, `pattern.lineOpacity`, `pattern.colors.2` by place; not `seed`, `box` or `colorShares`), and the pattern is then drawn as its settings are at each moment (a pattern whose settings don't move is drawn from the shapes the document holds; the patterns page's presets are such tracks, any of them at once, each going round a whole number of times a loop: March is `lineDashOffset` from 0 to 1 per time round at an even pace, Cycle colors `colorOffset` the same, Drift `fieldShift`, Flow `flowShift`, Turn `angle` 360 per time round, Breathe `size` out by a share and back, Pulse lines `lineWidth` out and back, each time round); put its shapes first in `shapes` and its group in `groups`. The group carries those settings as `pattern` (null on any other group), which is what lets the editor make it again: don't write `pattern` by hand on a group whose shapes you drew, since making it again replaces them. `margin` stops it that far inside the box all round (the group still keeps the box you gave); `marginPaint` fills that margin with any paint (a color, a gradient laid across the whole box, an `edge` gradient for a frame's moulding, `dots`, `hatch`, `grain`; null leaves it empty, so what's under shows), and `borders`, a list of up to six (each `color`, `width`, `style` `solid`, `dashed` or `dotted`, and `offset` in px out into the margin, 0 just inside the pattern's edge), draw lines round the pattern, the first lowest: a cream `marginPaint` with a thin and a thick dark border a little apart makes a framed print. Both go over the pattern's shapes in its group, the margin covering the pattern's outermost pixel. `clipsToMargin` cuts the pattern off where the margin starts, so no line or mark reaches into it. `randomPattern(seed)` gives a whole set of settings at random (kind, colors from `PATTERN_COLOR_SETS`, everything else) when you want a backdrop and don't mind which. It's the same thing Object → Generate pattern makes in the editor.

**A heat map** (`kind: "heatmap"`) is many paths between a few hotspots, each part of them colored by how much else passes near it, from the first color (the ground) up to the last (the hottest), so give it a ramp: near black, deep red, orange, amber, near white. `variant` is `trails` (wandering), `arcs` (one clean curve each), `orbits` (round and round a hotspot) or `streets` (on a grid). `count` hotspots of `size` px, spread over the box by `height`, the paths straying by `stray`; `lineWidth` 0.5 to 1.5 at 1920 wide, since they're many. Its own settings are in `heat` (any left out take their defaults): `pathCount`, `bundling` (0 every path its own way, 1 one road), `linger`, `strayShare`; `reach` (how far heat spreads, a share of the shorter side), `exposure`, `contrast`, `swell`, `glowStrength`, `glowReach`; `pulseStrength` and `pulseCount`; `grounds`, a list of what lies under the paths, the first lowest, each `{ "id": "g1", "style": "bands" }` (`none`, `bands`, `squares`, `hexagons`) with `strength`, `steps` (5 to 8 reads as a map, 16 or more as a soft glow), `cellSize` and `cellGap`; (every `id` in a pattern's lists is its own in that list: letters, digits, `-` and `_`, no more than 24) and `specks`, a list of lots of specks, each `{ "id": "s1" }` with `count`, `size`, `variation`, `spread` and `twinkle`. Either list can be empty for none, or hold several to draw them all. To choose where the heat is, put hotspots in `points`: each `{ "id": "p1", "x": 0.5, "y": 0.5, "pull": 0.7 }`, `x` and `y` as shares of the way across and down, `pull` from 0 to 1 for how strongly it draws the paths. They're the first of `count`, so `count` equal to how many there are leaves only yours, and each takes keyframes (`heat.points.p1.x`). To draw lines between them, add `connections`: each `{ "id": "c1", "pointIds": ["p1", "p2"] }` (two or more, in the order it goes through them) with `route` (`straight`, `curved`, `wavy`, `wandering`), `bend` (-1 to 1, the sign picks the side), `waveCount`, `pathCount` strands, `fan` (how far apart they run midway, 0 one line), `pulseStrength`, `pulseCount`, `pulseSpeed` (whole; below 0 runs back), `isInStep` (strands pulse together) and `sway`. Their pulses and sway move with `flowShift`; `heat.pathCount` 0 leaves the connections alone in the picture. On a light first color set `glowStrength` to 0: light doesn't show on paper.

**A dither** (`kind: "dither"`) is a soft picture in no more than its few colors, its tones made by how many specks of one color lie among those of the one before. `variant` is the picture: `clouds`, `orbs`, `balls` (lit from a side), `ripples`, `spiral`, `marble`, `ridges`, `waves` or `sweep` (one gradient across, with `count: 1`). `size` is a speck, `count` how many parts it has, `stray` how rough it is, `cellGap` the room between specks, `markShape` `square`, `circle`, `diamond`, `cross` or `ring`. Its own settings are in `dither`: `method` (`bayer2`, `bayer4`, `bayer8`, `dots`, `lines`, `crosshatch`, `noise`, `smooth`, `crisp`), `strength` (0 is flat bands), `scale`, `brightness`, `contrast`, `warp`, `inverts`, `edgeFade`, `shrink` (smaller specks where it's dark), `glitch`, `glowStrength`, `glowReach`. Specks of 6 to 12 px at 1920 wide read as dither; below 5 they blur into plain color, and there are never more than about 36,000 of them. Two colors give the starkest look, four or five a rich one.

**Nu Industrial** (`kind: "nuIndustrial"`) is the marks a machine is covered in, all drawn from the seed: icons, barcodes, codes, gauges, hatching, lettering and small print on one grid, in flat colors. `variant` is `sheet` (a flat ground with one large mark and a few small ones), `poster` (next to nothing: a field, a word, an icon), `panels` (plates side by side), `icons` (an icon in every cell) or `tape` (tapes of prints that run past). `size` is a cell of its grid, which everything is measured by (70 to 160 at 1920 wide), `stray` how much plates differ in size, `cellGap` the room between plates. The first color is the ground; the one that reads best on it is the ink. It was made for flat, loud colors: `#ffd60a #0d0d0c #f7f7f3`, `#c6f432 #0b0c0e #f1f3ee`, `#2437ff #f1f3ee #0b0c0e #c6f432` or `#f7f7f3 #0d0d0c` alone. `colorOffset` doesn't blend them: from 0 to 1 a wipe across gives everything the next color in turn, the ground too, and holds each a while, so 3 s of loop per color is a good pace. Its own settings are in `nuIndustrial`:
- `fullness` (how much has something on it), `accentShare` (how much is plates in the other colors), `markKinds` (how many different marks there are, 1 to 12), and how often each sort is dealt: `iconShare`, `codeShare`, `gaugeShare`, `textureShare`, `letteringShare`.
- `iconSet` (`all`, `parts`, `marks`, `signs`), `iconStyle` (`solid`, `plate`, `outline`, `mixed`), `finePrint` (Panels), `cornerStyle` (`square`, `cut`, `round`) with `cornerSize`.
- `composition` places a poster's few things: `auto`, `corner`, `band`, `crop` (one thing far too large, run off the edge), `split`, `row`, `block`, `middle` or `stripe`.
- `heroes`, a list of what's drawn large on a sheet, each `{ "id": "h1", "subject": "icon" }` (`icon`, `number`, `dial`, `ribs`, `burst`, `none`) with `take` (which one), `size`, `x`, `y`, `turn`, `grooveDepth` and `hasCallouts`; `grids`, a list of registration marks, each `{ "id": "g1", "style": "crosses" }` (`squares`, `crosses`, `corners`, `lines`, `none`) with `step`, `size` and `strength`. Either list can hold several or none.

What works: three colors, a loud ground with black and white; one large thing and a great deal of nothing; `fullness` under 0.3 and `markKinds` of 4 or fewer. Many different marks at once read as clutter, not as a machine.

**Sashiko** (`kind: "sashiko"`) is running stitch in thick thread on cloth, in the geometric motifs of Japanese mending. `variant` is the motif: `hemp` (hemp leaf stars), `circles` (linked circles), `waves` (overlapping waves), `tortoiseshell` (hexagons), `nested` (hexagons inside one another), `feathers` (arrow feathers), `persimmon` (persimmon flowers in steps of running stitch), `steps` (other such steps, thrown from the seed), `mountains`, `net` (a fishing net), `squares` (interlaced), `crosses` (linked), `fence` (a bamboo fence's slanting rows) or `rice` (eight single stitches to a star). `size` is one repeat of the motif (90 to 180 at 1920 wide; below 60 the stitches blur), `lineWidth` how thick the thread is (about 0.03 of `size`; from 2 px its twist shows), `angle` turns the motif on the cloth (leave it at 0 as a rule: the default of 30 looks sewn askew). The first color is the cloth and the rest are thread, each used only on cloth it shows on. Cloth and thread should be far apart in lightness: `#1d2d52 #f5eddd` (indigo and off-white), `#22355c #f3ead7 #9db6cf #c9553c` for a patchwork, `#eadfca #b5342b #2f4a73` (linen with red thread), `#17161a #d9a441 #f1e6cf` (gold on black). `lineStyle` does nothing, since it's always in stitches. Its own settings are in `sashiko`:
- The stitches: `stitchLength` (a share of `size`; every line takes a whole number of them, so they're fitted to it), `stitchGap` (against their length), `meetingGap` (the open middle where lines meet: 1 just keeps the threads apart), `strandCount` (1 to 3 threads side by side), `lengthVariation`, `wobble` and `slack` (how unevenly it's sewn; 0 for all three is a machine), `relief` (the thread's shadow and twist), `threadColoring` (`one`, `patch`, `motif`, `line` or `blend`), `chalkStrength` (the lines marked on the cloth to sew along; with `lineOpacity: 0` they're all there is, a pattern to print and follow).
- The patchwork: `patchCount` pieces of cloth (1 is one cloth; 6 to 25 a patchwork), `patchVariation` (0 halves every piece), `motifCount` different motifs dealt to them (the style's own first), `turnedShare`, `crookedness`.
- The cloth: `shadeVariation`, `accentShare` (pieces cut from cloth in the later colors), `weaveStrength`, `fadeStrength`.
- Five lists, each item with an `id` of its own, all of them drawn. One you give takes the place of the usual one, so give all you want in it:
  - `motifs`, what the pieces are sewn with in place of `variant` and `motifCount`: `{ "id": "m1", "motif": "waves", "share": 0.5, "scale": 1, "turn": 0 }`. `share` is how often it comes up against the others, `scale` how large it is against `size` (its stitches stay as long, so there are more of them), `turn` in degrees. The same motif can be there twice, at two sizes.
  - `mends`, lots of smaller pieces sewn on over the rest, each lot over the one before: `{ "id": "m1", "count": 4, "size": 0.26, "frayLength": 0.4 }`, `size` a share of the shorter side.
  - `seams`, how the edges of the cloth are sewn down: `{ "id": "s1", "style": "running" }` (or `whip`, `cross`, `none`), with `inset` (farther in from the seam, in motif sizes; running only), `stitchScale` (how long its stitches are against the rest) and `threadOffset` (0 is the piece's own thread, 1 the next color that shows on it). A `running` one and a `whip` in the next thread go well together.
  - `hems`, rows round the picture's edge: `{ "id": "h1", "rowCount": 2 }` with `inset`, `spacing` (1 is close together), `stitchScale` and `threadOffset`. Each is as far in as its own `inset`, so give a second one a larger one than the first, or they lie on each other.
  - `stripes`, the striped cloths some pieces are cut from: `{ "id": "t1", "share": 0.15, "direction": "mixed", "spacing": 1, "thickness": 1 }` (or `upright`, `across`). A piece cut from two is checked: one `upright` and one `across`, both at a `share` of 0.5 or so.

What works: one motif over one cloth in two colors for something calm; `patchCount` 9 to 24 with a lot of 2 to 6 `mends` in one family of blues and one warm color for something rich. A second lot of a dozen or more at `size` 0.09 reads as years of repair. A hem of 2 or 3 rows makes one motif read as a finished cloth; a second hem in another thread, `inset` 0.45, makes it a border. One motif at two or three sizes, chosen in `motifs`, is calmer than many motifs at one.

**Ridgelines** (`kind: "ridgelines"`) is a land seen from the side, drawn in level lines one in front of the other, each hiding what's behind it, with suns, moons and planets behind it all. `variant` is `massif` (a mountain in the middle), `range` (edge to edge), `islands` (flat sea between them), `dunes`, `crater` or `valley` (open in the middle). `count` lines (30 to 60 at 1080 tall; a dozen for a calm one, 70 or more when the land is filled), `size` how far apart its hills and folds are, `height` how high the land itself rises (not in `massif` and `crater`, which are plains with only their `landforms` on them), `stray` how rough. The first color is the ground, the rest run from the horizon to the front, and the last is also the peaks' and the sun's. Its own settings are in `ridgelines`:
- `landforms`, a list of up to 12 peaks and valleys put on the land, in any style: `{ "id": "p1", "x": 0.3, "y": 0.5, "height": 0.7, "width": 0.35 }`. `x` and `y` are where its foot stands in the picture (between the horizon, at `roomAbove`, and the front: the farther down, the nearer it is), `height` goes from 1, a peak nearly as tall as the picture's shorter side allows, through 0 to -1, a valley sunk that deep, and `width` is a share of the land's. `shape` is `mountain` or `crater` (a ring of summits, one in its middle). Those that meet make one ridge with a pass between them. `massif` and `crater` are a plain with these alone on it. In a document say the list, an empty one for a land without them: left out, there's one mountain in the middle (a link's goes by its `variant`). Say `isPlaced: true` on each, and Remix keeps them.
- The land: `spread` (how much of it rises), `landShift` (which stretch of it is seen, -3 to 3; both do nothing on a plain), `likeness` (0 each line its own, 1 one smooth land), `sharpness`, `tremble` (the pen's hand, on the flat parts too), `winding`.
- The view: `depth` (how far off the horizon is: 0 evenly spaced lines), `horizonCurve` (a small planet), `roomAbove`, `roomBelow` and `roomBeside` as shares of the picture (below 0, `roomBelow` lets the land run off the bottom edge; with room on every side it's a block on a bare ground).
- Colors: `landFill` (`none`, `flat` or `mist`, each line's color fading down into the air behind it), `colorsBy` (`line`, `height`, `peaks`, `one`), with `height` `peakLine` (how high up the last color is reached), with `peaks` `peakBands` (up to 6, each `{ "id": "b1", "from": 0.6, "tone": 1 }`: a color for all that's higher than a share of the highest, up to where the next begins, so a tree line and a snow line are two), `haze`, `skyLight`.
- `lights`, a list of lights from beside the land, each `{ "id": "l1", "strength": 0.6 }` (-1 to 1: the slopes lit from the left or the right) with `tint` and `tone` (how much of which color it lights them in).
- Lines: `hiddenLines` (`cut`: truly cut, so an SVG can be plotted and lies on any ground; `covered` by areas in the ground's color; `shown`), `widthGrowth` (how much heavier the front is), `crossLineCount` (lines from the horizon to the front, which make it a net), `glowStrength`, `glowReach`.
- `orbs`, a list of up to 12 suns, moons and planets (Suns and moons in the panel), the farthest first: each stands in front of those before it and hides what it covers. Each is `{ "id": "o1", "style": "full" }` (`full`, `fading`, `ring`, `lines`) with `angle` (for `lines` and `fading`, in degrees clockwise: at 0 the lines are level and it fades downward, at 90 they're upright and it fades to the left), `size` (its width as a share of the picture's shorter side), `x`, `y`, `tone` (which color, 0 to 1 along the colors after the ground), `separation` (how clearly it stands out from one of its own color behind it, which takes on some of the sky's: 0.5 unless said, 0 melts the two into one shape; for a ring or lines, how wide a gap is left round them), `fillOpacity` (how much one drawn as `fading`, `ring` or `lines` hides of those behind it: 1 unless said, and at 0 they show right through it), `halo`, `shine` (its light on the land and the water under it) and `slopeLight` (the slopes that face it lit, the others in shade, from where it is). An empty list is a bare sky; without `orbs` there's one sun. Say `isPlaced: true` on one you've made with care, and Remix keeps the sky: each as it is, in a new place that suits the new land.

What works: a high peak off the middle with one half as high beside it, its foot over or under the first's by a tenth, and a sun behind the pass between them; a valley (`height` -0.3 to -0.5) in front of a peak's foot rather than on the horizon, with 40 lines or more so its far side reads; no more than five in all. A single sun that touches the horizon or stands behind the summit, never one that floats clear of both; several of clearly different sizes (one of 0.5 or more behind the land, the rest under 0.2), each in a color of its own, a small one in front of the large one's edge or well clear of it; `slopeLight` on one of them, the brightest; `lineOpacity: 0` with `landFill: "mist"` and 6 to 9 lines for paper mountains; a light's `strength` or a `slopeLight` of 0.6 or more with `likeness` over 0.8 and 70 lines for land that looks solid (less alike, each strip is lit its own way and it looks torn); `halo` on dark grounds only; a planet in lines tilted by 15 to 30 degrees, or a moon that fades to the side away from the sun. A light ground wants one or two dark colors, no more.

**Weave** (`kind: "weave"`) is strands going over and under each other: cloth, cane, ribbon, basketwork. Those that run down are the warp, those across the weft. `variant` is the structure: `twill` (each strand a step on from the one before, so diagonals climb), `plain` (over one, under one), `herringbone` and `diamond` (a twill that turns back), `satin` (long floats, their ties kept apart), `basket` (several strands side by side as one), `cane` (a chair seat's six ways), `hexagonal` (strands three ways) or `own`. `size` is from one strand to the next (6 to 16 at 1920 wide is cloth, 30 to 60 basketwork, 80 and up ribbons), `cellGap` the room between them, `stray` how uneven by hand they are, `angle` the way it all lies. The first color is what shows between the strands. Its own settings are in `weave`:
- `overCount` and `underCount` (2 and 2 is the usual twill, 4 and 1 a satin), `twillStep`, `leansLeft`, `turnEvery` (strands before a herringbone or diamond turns), `weftScale` (the weft's width against the warp's), and `tucksUnder` (false cuts each stretch on top free, so it lies by itself as a tile or a pill). For `own`, `ownDraft` is one repeat as a weaver draws it: up to 16 rows of up to 16 characters, `"1"` where the warp is on top and `"0"` where the weft is, such as `["1100", "0110", "0011", "1001"]`. Every strand should go both over and under somewhere in it.
- **The order of the colors is half the look.** `warpOrder` and `weftOrder` are `single`, `turns` (stripes, `warpRun` strands each), `tartan` (a sett that mirrors), `cabin` (light and dark by turns, changing over every `warpRun`: log cabin), `mixed`, `fade` (one color giving way to the next strand by strand) or `blend`; `weftOrder` is also `same`. `splitsColors` gives the warp the first half of the colors and the weft the rest, which shows the structure; false gives both all of them, which makes checks and tartans.
- `warpStripes` and `weftStripes` write that order down instead, as a weaver does: a list, each `{ "id": "t1", "colorNumber": 2, "strandCount": 8 }` (`colorNumber` counts the pattern's colors, 1 being the background), with `widthScale` (its strands' width against `size`, 0.2 to 8) and `finish` (`{ "enabled": true, "roundness": 1, "gloss": 0.9, "fiberCount": 0 }` spins it another way than the rest). They come over and over from the middle of the picture; with `mirrorsWarpStripes` (or `mirrorsWeftStripes`) they run to the last strand and back, as a tartan's half-sett does. The weft takes the warp's while `weftOrder` is `same`, it has none of its own and `splitsColors` is false. An empty list is dealt by the order.
- `areas` weaves parts of the cloth another way, a list, each over the one before: `{ "id": "a1", "shape": "border", "style": "herringbone", "strandCount": 12 }`. `shape` is `border`, `down`, `across`, `squares`, `checks` or `diamonds`, `strandCount` how wide each is, `spacing` how far to the next and `offset` how far it's moved (a border in from the edge), all in strands. `style` is any structure but `cane` and `hexagonal`, with `overCount`, `underCount`, `twillStep`, `leansLeft`, `turnEvery` and `ownDraft` of its own.
- `depth` (0 is flat), `depthReach`, `roundness` (a ribbon at 0, a cord at 1), `gloss`, `endRoundness`, `fiberCount` (fine lines along each strand, 4 to 10 for straw).
- `streaks`, a list of stretches of another color along the strands, each `{ "id": "s1", "share": 0.3 }` (how many strands have them) with `strands` (`both`, `warp`, `weft`), `length` and `spacing` in strands crossed, `softness`, `colorFrom` (`next`, `last`, `light`) and `speed` (whole); and `shines`, a list of lights lying across the cloth, each `{ "id": "l1", "strength": 0.3 }` with `width`, `angle` and `place`. Either list can hold several or none.

What works: houndstooth is a twill 2 and 2 with `warpOrder: "turns"`, `warpRun: 4`, `splitsColors: false`, two strand colors, and no gap or depth. A tartan is the same twill at `size` 8 to 16 with `warpOrder: "tartan"`. A figure (`diamond`, `own`) wants one color each way, far apart in lightness. A tartan of your own is six to eight stripes, one broad ground, one or two of 1 or 2 strands in the lightest color, mirrored. A damask is one satin with an area of the opposite one (`overCount` 4 and `underCount` 1 against 1 and 4), in two colors close to each other, the warp one and the weft the other. A metal thread is a stripe of one strand with a round, glossy finish. Broad ribbons want colors close to each other and a shine; `cane` wants a dark ground and one or two straw colors.

**One line** (`kind: "oneLine"`) is a single unbroken line from one end to the other that fills the whole picture at any proportions, passes every place once and never crosses or touches itself, whatever its settings. In `variant` `folded` (the classic folding curve, made for any rectangle), `wander` (a random walk, straighter as `stray` falls), `switchback` (rows back and forth; blocks of them as `stray` rises), `keys` (a meander, `count` keys side by side) and `spiral` (in from the edge) it goes another way. `size` is the room from one pass to the next (20 to 60 at 1920 wide). The first color is the ground, the rest run along the line. `lineWidth` does nothing: its own settings are in `oneLine`:
- `thickness` (0.02 to 0.95 of the room it has: at 0.5 line and gap are equally wide, which two flat colors like), `roundness` (0 square, 0.5 half circles, 1 wide open), `runsDown`, `zigzag`, `inset` (bare ground all round).
- `focuses`, a list of shapes the line draws without leaving it, each `{ "id": "f1", "shape": "heart" }` (`none`, `ball`, `disc`, `ring`, `moon`, `heart`, `star`, `band`, `hills`) with `detail` (how many times over it runs twice as fine inside, 0 to 3), `swell` (thicker or, below 0, thinner), `pull` (rows drawn in, or pushed apart like a lens), `x`, `y`, `size`, `turn` and `softness`. Every one in the list works on the line.
- `coloring` (`length` from end to end, `bands`, `place` across the picture by `angle`, `focus` by the shape, `single`) with `colorRuns`. `pulses`, a list of lights that run along it, each `{ "id": "p1", "strength": 1 }` with `count`, `length` (of its tail) and `speed` (whole places moved on for each turn of `flowShift`; below 0 they run back): one lot of 9 long ones at `strength` 0.7 with one of 4 at `length` 0.08 reads as slow and quick traffic. `glows`, a list, each `{ "id": "g1", "strength": 1, "reach": 16 }`: a tight one and a wide faint one together look like neon.
- `sways`, a list of what bends it like cloth, each `{ "id": "s1", "strength": 0.4, "scale": 0.4 }` (a second at `scale` 0.07 makes it tremble); `swells`, a list of what thins and thickens it as it goes, each `{ "id": "s1", "strength": 0.8, "spacing": 12 }` (a slow one at 60 with a quick one at 3 looks written by hand); `nib` (a broad pen: thin where the line runs the way `angle` points), `evenWidth`.
- `companions`, a list of lines that go with it, each `{ "id": "c1", "style": "inline" }` (`inline`, `casing`, `shadow`, `track`, `none`) with `width` and `strength`; `drawnShare` (how much of it is there), `drawShift` (taken back from its start by 0.5, drawn again by 1); `endDots`, a list, each `{ "id": "d1", "at": "both", "size": 0.8 }` (`both`, `start`, `end`).

What works: a bright line at `thickness` 0.35 to 0.5 on near black, or ink on paper; `spiral` or `switchback` with a `ball` at `detail` 0 and `swell` 0.8 for an engraving; a `heart` or `star` at `detail` 2 with `coloring` `focus` and three colors; `nib` 0.9 at `thickness` 0.6. In one color with no swell, shape, sway or pen it's a single stroke in an exported SVG, as a pen plotter wants it.

**A tile that repeats** (`repeats: true` on a pattern): its box is one tile, and copies of it laid beside and under each other join without a seam, for fabric, wallpaper, wrapping paper and web backgrounds. `repeatLayout` says how the copies lie: `straight` in a grid, `halfDrop` with every other column half a tile down (as wallpaper hangs), or `brick` with every other row half a tile along; the last two hide the grid.
- **Which kinds:** every tiling but `penrose` (`triangles`, `shards`, `splinters`, `cells`, `squares`, `hexagons`, `cubes`, `bricks`, `herringbone`, `chevrons`, `quilt`) and `stripes`; `waves`, `peaks`, `steps`, `plaid`, `scales`, `arches` and `wash`; `bubbles`, `dots`, `blobs` and `confetti`; `contours` (`lines` and `bands`), `truchet` and `flow`. The others (`penrose`, `rays`, `rings`, `heatmap`, `dither`, `nuIndustrial`, `weave`) are drawn as they are without it.
- **A whole number of cells goes into the tile,** so `size`, and `angle` where the kind goes by one, come out at the nearest that fits; a small tile moves them more. A box of 6 to 12 cells a side keeps both close to what was asked, and is large enough that the eye doesn't find the repeat at once.
- A gradient runs out through `colors` and back, so it comes round with the tile; `conic` and `spiral` run out from the middle instead. `margin`, `borders` and `marginPaint` aren't drawn: a tile has no edge to frame.
- It goes on repeating at every moment while `lineDashOffset`, `colorOffset`, `fieldShift` or `lineWidth` move. Leave `size` (but for `bubbles`, `blobs`, `confetti` and `wash`), `angle` and `count` still: a whole number of cells has to fit, so they would jump.
- What works: even coloring (`"palette"`, `"facets"`, `"tiled"`) hides the repeat best, a strong gradient or one large mark shows it. For thrown kinds, put 30 things or more in a tile, and use `halfDrop`.

**Patterns that move** (a pattern group's tracks in a document, or `motion` in a patterns page link; worked examples in `examples/patterns/`, still ones beside them, each opened and checked by a test and with a note on what makes it work). One or two moving settings is enough; three starts to look busy. What has worked, each found by rendering and measuring frame to frame:
- **Pick what moves by what the kind is.** Lines kinds march (`lineDashOffset`, on `dashed` or `dotted` lines only, but for Sashiko, whose stitches always can; a whole number per loop, 4 on an 8 s loop is a calm pace). Bands and rings cycle colors (`colorOffset` 0 to 1). A heat map's pulses and a dither's ripples, stripes, marble and light run on `flowShift` (0 to a whole number), and so does all that moves in Nu Industrial (dials turn, levels rise, hatching marches, tapes run past: give a tape 30 s a turn or more, since all its length goes by, and the other styles about 12), One line's pulses (each goes to the next one's place a turn, so more pulses make a slower pace: about 700 px a second along the line can be followed, and a few that go twice as fast among them read as overtaking), and the light and the streaks on a weave (8 to 12 s), and the sewing of Sashiko (0 to 1 takes the stitches out one after another across the cloth and sews them in again, `sashiko.unpickedShare` of it bare at a time: 1 takes all of it out first, so it draws itself; 12 to 18 s). Sashiko also marches (`lineDashOffset`, each whole one a stitch along) and turns its colors (`colorOffset`, sewn over in the next thread while the cloth stays); a dither's clouds, orbs and ridges drift instead, and Ridgelines can. Over Ridgelines `flowShift` is a flight: lines come up at the horizon and pass in front, and 0 to 1 is once over the whole land (about 0.4 s a line, so 18 s for 45; `winding` and `crossLineCount` make it quicker to the eye). A heat map at `fieldShiftReach` 0.08 sways without its roads being remade. Flow and contours drift (`fieldShift` 0 to 1, with `fieldShiftReach` 0.1 to 0.12, as the examples have it; the default 0.25 moves the land much further). A gradient colouring turns (`angle` 0 to 360). Rays breathe by `twist`, waves by `height`, each out and back with `easeInOut` (three keys: the start, halfway at the far value, the end back at the start).
- **A colour turn needs colours that come back.** `colorOffset` blends the last colour into the first, so dark to light leaves a hard seam sweeping across the picture once a loop. Write the colours out and back (dark, mid, light, mid, dark; at least five), and a gradient's `angle` turn the same. Out and back also keeps the middle of rings from being every colour at once blended to mud. A weave doesn't blend: each strand takes its next color from one end to the other, so any colors do, at 3 to 4 s of loop per strand color.
- **Lines thick enough to read as lines.** Flow at its default width, many thin lines side by side, blends into a haze that shimmers as it drifts: give it 6 to 8 px at 1920 wide and a `size` near 40, so there are fewer of them. A colour swell of 0.15 to 0.25 (`colorOffset` out and back) makes them catch the light without changing colour.
- **Render the far end of every out-and-back track,** not only its start: a setting can look fine where it begins and break where it turns. Rays twisted to 1.3 showed their straight pieces at the tightest; 0.8 didn't.
- **Slow loops.** 12 to 30 s: a pattern is a backdrop, so the motion should be noticed after a while rather than at once. Drift and slow reshaping want the long end (24 to 30 s); a march or colour cycle the short end.
- **Check it frame to frame, not by stills.** Two frames a 30th of a second apart should hold the same shapes by name (`makePattern(...).shapes`), each moved a pixel or less on average; the first frame and the last should be the same. The test beside the examples does exactly this.

**A picture as a mesh** (a face, a landscape in low-poly): lay points along the outlines that matter and strew more between them, closer where detail is; triangulate; make every triangle one surface of **one** shape with its own fill in `surfaces`. A second shape with the same points and edges and only a stroke gives the wires. `monaLisa.ts` does this for 10,000 surfaces.

**Stripes, bands and soft-edged lines** are one long shape with a `linear` gradient across it whose stops are the profile across the band: color, a sharp or soft edge, the shadow beside it. Many stops are fine (over a hundred work), and one shape with one gradient is far better than a hundred thin shapes. Where a band bends, cut it into strips along the bend, each a little longer than its slot so the next covers its end: no seams.

**Recreating a reference picture.** Don't draw from the impression of it. Measure it: read the pixels, find where edges are and what the colors are along a line across each feature, and build from those numbers. Then render at the reference's size and compare the two as numbers, block by block (the mean difference per 16 × 16 block, and a picture of where they differ), and work on the worst block until none stands out. Matching by eye stalls at "about right"; measuring gets to a few levels in 255.

## What doesn't work

- **A fill on an open line.** Close the loop: the last point joined back to the first.
- **Forgetting the stroke is on.** Every filled shape gets a green outline unless the stroke is disabled. If the render has thin mint lines around things, this is why.
- **`span: "surface"` on a shape of many surfaces**, when one gradient across all of them was meant.
- **Fading to transparent black.** The gradient goes muddy halfway. Fade to the same color with alpha 0.
- **Hard-edged light.** A see-through white shape with a hard edge reads as a sheet of plastic. Light always ends in a gradient.
- **One huge glow for atmosphere.** `radius` stops at 200, it costs, and it's a blur of the shape. A big soft light is a radial gradient.
- **A shape per star, per raindrop, per window.** Slow to play, and impossible to restyle. One shape.
- **Hundreds of keyframes to move along a curve.** `follow` does it with none, and stays editable.
- **Everything moving in step.** The same `cycleCount` and `phase` on alike things. Spread the phases.
- **A track that doesn't end where it starts.** It jumps at the seam.
- **Grain or a vignette that isn't locked.** Every click in the editor selects it.
- **Things laid out by eye in a perspective scene.** They drift off the vanishing point and the picture looks wrong without anyone being able to say why. Compute positions.
- **Pure black and pure white over large areas, and full saturation everywhere.** Darks want a hue (a navy, a deep plum); keep full saturation for the accent.
- **Detail before composition.** Block in the big shapes, render, and look at the picture at thumbnail size first. If it doesn't read there, detail won't save it.
- **Names like "Shape 14".** The person who opens this will work in the layer list. Name every shape and group for what it is ("Moon", "Shop sign glow"), and number alike things.

## What it costs

The built-in starters are the measure of what plays smoothly:

|                                | Shapes | Points | Surfaces | Glowing shapes | Keyframes |
| ------------------------------ | ------ | ------ | -------- | -------------- | --------- |
| A small loop (Prism)           | 8      | 75     | 17       | 7              | 32        |
| A full scene (Neon Street)     | 406    | 5,800  | 650      | 58             | 390       |
| A mesh (Mona Lisa)             | 27     | 5,400  | 10,200   | 22             | 72        |
| Motion on paths (Solar System) | 253    | 4,800  | 340      | 24             | 910       |
- Points and surfaces are cheap. Shapes cost more than points: thousands of points in one shape are fine, thousands of shapes are not.
- A shape that glows, fades, or blends is drawn on a spare canvas first. Dozens are fine; past about 80 glowing shapes it shows. Give one glow to one shape made of many lines rather than many glowing shapes.
- A large glow radius on a large shape costs most. Keep big glows for small things.

## Before you hand it over

- [ ] `pnpm doc:check` says it opens, with no warnings, and every note is one you meant.
- [ ] Rendered at three or four moments across the loop, and you looked at each picture.
- [ ] Rendered at the loop's start and just before its end (`--times 0,7.95` for an 8 second loop): the two look alike, so the seam doesn't jump.
- [ ] No stray outlines, nothing important off the artboard, no flat backdrop.
- [ ] Every shape and group is named; parts of one thing are grouped; full-page layers are locked.
- [ ] The colors you used are in `palette`.
- [ ] The summary line (`Holds: shapes …`) is within what the starters show plays smoothly.
