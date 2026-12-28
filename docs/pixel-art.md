# Making pixel art

This is all you need to make a pixel picture for Linjal and hand it over as a link: a scene, a sprite, an icon, a walk. You write one JSON document. The site draws it for you as a PNG, so you can look at your work without a browser, and keeps it as a link the person opens in the editor.

## What to do

1. **Look at one.** `https://linjal.app/api/pixel-examples` lists finished pictures; each is there as its document and as a PNG. Read `https://linjal.app/api/pixel-examples/traveler` for a figure that walks, `https://linjal.app/api/pixel-examples/lighthouse-at-dusk` for a scene.
2. **Decide the size and the palette.** 160 × 90 for a scene, 320 × 180 for a large one, 400 × 110 for a wide view, 16 to 32 a side for an icon, about 24 × 32 for a figure. See the palettes as charts (_Colors_, below).
3. **See what's ready-made.** `https://linjal.app/api/pixel-blocks` lists over 600 things that draw themselves in your palette and light: trees, houses, rocks, food, people, clouds. `https://linjal.app/api/pixel-blocks/sheet.png?group=Trees&palette=dusk` shows a whole group in one picture. A figure of your own, you paint.
4. **Write the document**, starting from the one below.
5. **Draw it and look.** `POST` it to `https://linjal.app/api/pixel-picture?scale=4`; the answer is a PNG. Look at it at `scale=1` too. Change what's weak and draw it again: three or four rounds is usual, and the difference between a first try and a good picture is all in them.
6. **Check it.** `POST` it to `https://linjal.app/api/check`: `{ opens, errors, warnings, … }`. Every warning is something you wrote that does nothing, a misspelled setting too.
7. **Share it.** `POST` it to `https://linjal.app/api/user-docs?expiresIn=604800` (an hour is `3600`, a day `86400`, a week `604800`, 30 days `2592000`). The answer has a `url`. Whoever opens it sees the picture, plays it if it moves, can export it (PNG, GIF, sprite sheet and more) and can edit a copy, every layer still there. It's public to anyone with the link until it expires, so tell the person that. Without the network, give them the JSON as `name.linjal.json`: File → Open takes it.

```sh
curl -s -X POST -H "Content-Type: application/json" --data @picture.json "https://linjal.app/api/pixel-picture?scale=4" -o picture.png
```

## A whole document

A slime that hops in a meadow, 40 × 24 pixels: painted sky and grass, a bush that's a block, and the slime painted in two frames. It opens as it is.

```json
{
	"id": "slime-doc",
	"name": "Slime in a meadow",
	"width": 800,
	"height": 480,
	"animation": { "duration": 1, "framesPerSecond": 24, "tracks": [] },
	"shapes": [
		{
			"id": "picture",
			"name": "Slime in a meadow",
			"points": [
				{ "id": "p1", "x": 0, "y": 0 },
				{ "id": "p2", "x": 800, "y": 0 },
				{ "id": "p3", "x": 800, "y": 480 },
				{ "id": "p4", "x": 0, "y": 480 }
			],
			"edges": [
				{ "id": "e1", "a": "p1", "b": "p2" },
				{ "id": "e2", "a": "p2", "b": "p3" },
				{ "id": "e3", "a": "p3", "b": "p4" },
				{ "id": "e4", "a": "p4", "b": "p1" }
			],
			"stroke": { "enabled": false },
			"pixels": {
				"width": 40,
				"height": 24,
				"paletteId": "morning",
				"lights": [{ "id": "sun", "kind": "sun", "x": 34, "y": 2 }],
				"frames": [{ "id": "f1", "seconds": 0.5 }, { "id": "f2", "seconds": 0.5 }],
				"layers": [
					{
						"id": "ground",
						"name": "Sky and grass",
						"kind": "paint",
						"sheets": [
							{
								"frameId": "f1",
								"paint": [
									{
										"x": 0,
										"y": 0,
										"rows": [
											"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
											"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
											"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
											"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
											"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
											"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
											"abababababababababababababababababababab",
											"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
											"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
											"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
											"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
											"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
											"cbcbcbcbcbcbcbcbcbcbcbcbcbcbcbcbcbcbcbcb",
											"cccccccccccccccccccccccccccccccccccccccc",
											"cccccccccccccccccccccccccccccccccccccccc",
											"cccccccccccccccccccccccccccccccccccccccc",
											"cccccccccccccccccccccccccccccccccccccccc",
											"gggggggggggggggggggggggggggggggggggggggg",
											"hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
											"hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
											"hhiihhiihhiihhiihhiihhiihhiihhiihhiihhii",
											"iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii",
											"iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii",
											"iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii"
										],
										"marks": {
											"a": "sky 5",
											"b": "sky 6",
											"c": "sky 7",
											"g": "leaf 6",
											"h": "leaf 5",
											"i": "leaf 4"
										}
									}
								]
							}
						]
					},
					{
						"id": "plants",
						"name": "Plants",
						"kind": "blocks",
						"blocks": [{ "id": "b1", "block": "bush", "x": 28, "y": 19, "seed": 2 }]
					},
					{
						"id": "slime",
						"name": "Slime",
						"kind": "paint",
						"sheets": [
							{
								"frameId": "f1",
								"paint": [
									{
										"x": 6,
										"y": 13,
										"rows": [
											"...oooo...",
											"..oLLsso..",
											".oLssssso.",
											".osesseso.",
											".osesseso.",
											".odssssdo.",
											".oddddddo.",
											"..oooooo.."
										],
										"marks": {
											"o": "leaf 0",
											"L": "leaf 6",
											"s": "leaf 4",
											"d": "leaf 2",
											"e": "metal 0"
										}
									}
								]
							},
							{
								"frameId": "f2",
								"paint": [
									{
										"x": 6,
										"y": 13,
										"rows": [
											"..........",
											"..........",
											"..oooooo..",
											".oLLsssso.",
											"oLsessesso",
											"ossessesso",
											"oddssssddo",
											".oooooooo."
										],
										"marks": {
											"o": "leaf 0",
											"L": "leaf 6",
											"s": "leaf 4",
											"d": "leaf 2",
											"e": "metal 0"
										}
									}
								]
							}
						]
					}
				]
			}
		}
	]
}
```

- **The shape is a rectangle, and `pixels` is laid across it.** 40 pixels on a shape 800 wide come out 20 px each. Make that a whole number, the same across and down. A document can hold several pictures; give them all the same size of pixel, since mixed sizes look like a mistake.
- **`layers`** go from the furthest back to the front. Give each part of the picture one of its own, with a name: the person will want to hide, move or change it.
- **`frames`** are what's shown one after another. A still picture has one. The document's `duration` should be all their `seconds` together.

## Colors

A pixel isn't a color but what it's _of_ and how light: `"leaf 4"`. The materials are `sky`, `water`, `leaf`, `pine`, `earth`, `sand`, `stone`, `brick`, `wood`, `metal`, `cloth`, `skin`, `bloom` and `light`, each in eight shades from `0`, the darkest, to `7`. The palette (`paletteId`) says what they look like, so changing it dresses the whole picture anew, blocks and all.

The palettes: `morning`, `golden-hour`, `dusk`, `autumn`, `night`, `winter`, `winter-night`, `desert`, `neon`, `faded`, and four of only a few colors, `four-greens`, `four-grays`, `three-inks` and `blueprint`. **Look at the chart before you paint**: `https://linjal.app/api/pixel-palettes/dusk.png`, or without `.png` every shade in hex. The names are what a color is for, not how it looks everywhere: in `dusk`, `leaf` runs from purple to orange.

Nothing keeps you to a material's own use. Pick whichever has the shades you want: a red cape is `brick`, a yellow scarf `light`, a white wall `stone 7`.

A color of your own goes in `colors` as `{ "id": "slime", "name": "Slime", "shades": ["#12332b", "#1f6b4a", "#4fb36a", "#b6ec8f"] }`, from dark to light, and is then `"slime 0"` to `"slime 7"`: four shades are each used twice, so give it eight to have all eight.

## Painting

A layer of the kind `paint` has `sheets`, one for each frame it's drawn anew in, and a sheet's `paint` is a list of boxes, the later over the earlier. A box is `{ "x": 6, "y": 13, "rows": […], "marks": {…} }`:
- `x` and `y` are its top left in the picture. A row is a text, one character a pixel. A dot or a space is empty, and a short row ends early.
- `marks` says what each character stands for: `"leaf 4"`, or `{ "color": "leaf", "shade": 3, "takesLight": true, "faces": [0.6, -0.4] }` for a pixel the picture's light works on, facing right and up. A plain one looks as you wrote it, whatever the light, which is what you want nearly always.
- **Paint a figure in parts**: a box for the body, one for each leg, one for the arm. The next frame then moves a box instead of being drawn again.
- **Write rows by hand for anything with a shape, and from a script for what's large**: sky, water, a field.

## Blocks

A layer of the kind `blocks` holds things that draw themselves: `{ "id": "b1", "block": "oak", "version": "autumn", "x": 40, "y": 70, "seed": 3 }`.
- **`x` is the middle of its foot, and `y` the row just under it**: a block with `y` 70 has its lowest pixels in row 69. Grass that begins in row 70 therefore carries it.
- List them from the back to the front: what stands higher up in the picture first.
- `version` is another look, `seed` another throw of the same: give each tree its own, so no two are alike. `size` is 0.25 to 4 (1 looks best), `isFlipped` its other side, `rotation` degrees clockwise (90, 180 and 270 keep its pixels exactly). Trees sway and fires flicker from frame to frame by themselves; `isStill: true` holds one still, which looks better with only two or three frames.
- `sets` changes its settings, `{ "body": "leaf-1" }`: which there are is in `https://linjal.app/api/pixel-blocks/oak`. Colors there are materials, with `+1` or `-2` for lighter or darker, never one of your own from `colors`.
- `https://linjal.app/api/pixel-blocks?group=Trees` gives the sizes in pixels of a whole group; `…/sheet.png?blocks=oak,oak/autumn,pine&palette=dusk` shows the ones you name. `givesLight` marks those that light what's round them in the dark.
- **Look before you use one, and leave room.** Three blocks that are seen whole are worth more than ten that hide each other. Paint what there's no block of: that's what makes the picture yours.
- To paint on a block, put a `paint` layer over it with `"clipsToBelow": true`: it shows only where the layer under it has something.

## Light

`lights` has a `sun` at a place in the picture (it may be outside it), and `daylight` is 0 at night to 1 at noon. They work on blocks, and on paint that says `takesLight`; plain paint stays as you wrote it. Put the sun on the side your own shading has it.

For a night scene, set `daylight` to 0.1 to 0.3, with `night` or `winter-night`, give the ground and walls `takesLight`, and let the blocks light it. A lamp, a fire and a torch bring their own light (`givesLight` in the list of blocks), so don't put a lamp on top of one: change the block's own with `"light": { "strength": 1.5, "reach": 1.4 }`, both times what it is by itself, or turn it off with `"light": { "shines": false }` (one with a switch such as `lit` in its settings has that to put the lamp itself out). Only for a light nothing in the picture gives, or one you painted, add a lamp: `{ "id": "l1", "kind": "lamp", "x": 50, "y": 40, "reach": 30, "strength": 1 }`. Below about 0.6 it gets dark fast.
- **Most houses' windows glow but light nothing**: a cottage has no `givesLight`. Put a small lamp just before the wall, `reach` 14 to 20 and `strength` 0.5, so a little falls on the ground.
- **A lamp lights whatever is within its reach in the picture, however far behind it is meant to be**: a forest across the lake as well. Keep the reach short, and the lamp low, over the ground it should light.
- **Look at the palette's chart for walls and roofs**: in `night`, `wood` is gray and `brick` purple. `light-3` gives warm timber.

## Sprites and walks

- **A sprite for a game** is a small picture with nothing behind it: `"background": { "isTransparent": true }` in the document leaves it see-through. The person exports it as a sprite sheet.
- **A walk is four frames**: legs apart, one passing the other, apart the other way, passing again. The body is a pixel lower where the legs are apart. The far leg and arm are darker than the near ones. 0.12 to 0.15 seconds each.
- See them side by side with `?frame=all`, and check that the feet stay on one row and nothing jumps but what should.
- What stands still is on layers of its own with one sheet, in the first frame: a layer goes on showing its last sheet until it has another.
- **Several animations in one picture**: name each in `clips`, `{ "id": "walk", "name": "Walk", "frameIds": ["f3", "f4", "f5", "f6"] }`, frames next to each other. Each can then be played and exported alone. Two frames are an idle or a blink, four a walk, six to eight a run.
- To move a whole picture across the page, move its shape with keyframes: smoother than frames, and nothing to draw.

## What makes it look good

- **The outline tells what it is.** Fill it with one color and look: if you can't tell, no shading will help.
- **Three or four shades of a color, in large clusters**, lighter towards the sun. No shade for its own sake, no lone pixels in a flat area unless they're stars.
- **Outline in the darkest shade of the same color**, not black, or not at all. What touches must differ: a blue sleeve on a blue coat is gone, a cream one is seen.
- **Curves in steps that grow or shrink evenly**: 4, 2, 1, 1. A step of one between two of three is what makes a line look jagged.
- **Dither only where two bands meet**, a row or two of every other pixel. A whole sky of it is noise.
- **Skies in bands** of one material, light at the horizon. Water in flat strokes, as under _Water and shores_.
- **Three depths**: something far and pale, the thing itself, something dark and close at a corner. Keep birds, clouds and hills off the outline of what matters.
- **A building stands on ground**: level before its door and on past both its ends, with a way to it.
- A figure 12 wide has two pixels for the shade of its head and one for an eye. Two pixels tall reads as an eye better than one.

## Water and shores

There's no block for a lake: paint it from a script, on a layer of its own, from the far shore down.
1. **Bands of `water`**, the darkest at the far shore and a shade lighter each time towards you: 2, 3, 3, 4, 5 by day, 0, 1, 1, 2, 3 at night.
2. **Flat strokes over them**, one row high, a shade lighter or darker than their band: 3 to 8 pixels long at the far shore, 10 to 30 near you, some fourteen to a row of 400. No slanted ones, no lone pixels.
3. **What stands on the far shore, upside down under it.** It's the color of the thing itself (`pine` for a forest) in one or two of its darkest shades, about three quarters as tall. Leave the first few rows whole, then let every fourth row be plain water, and move each row a pixel or two to the side. It says "calm water" more than anything else here.
4. **The sun's or moon's path**, straight under it: rows of `light 6` with `light 4` at their ends, 3 pixels wide at the far shore and 12 near you, each a pixel off the last, every third row left out. It ends where the beach begins.
5. **The shore in three steps**: a row of the lightest water, two or three rows of `sand` a shade or two darker where it's wet, then dry sand. Its edge runs in long flat steps, 10 to 40 pixels each.
6. **Give the beach something**: a few stones of different sizes near each other, a tuft of grass, a log. Bare sand looks unfinished.

## Large scenes

- **Landscapes** are built of large blocks one behind another, each as wide as its `sets` say (`width`, `height`): `alps` (`peaks`, `snowline`, `haze`), `wooded-hill` (`trees`, `hump`, `top`, `haze`), `crag`, `alpine-meadow` (`hasPath`), `dirt-road` (`verge`), `stand-of-firs`, `cloud-bank`, `mist`. `snowline` is from how high up there's snow: 0.4 is a white range, 0.7 rock with white peaks, 1 none. `haze` over about 0.35 turns the rock from gray to the sky's color. The furthest first, with the most haze and the smallest trees; each a little wider than the picture. The example `castle` is all of it at 800 × 450. In a view 110 high they're far lower than they start out: mountains 60, a hill 30 with `trees` 8.
- Any of them but the mist and the firs can have an outline of its own, `sets.area`: `"left,top,width,height:"` and then, row by row from its top left, how many pixels are out, in, out … in base 36 with commas between; a run goes on from the end of one row into the next. A small peak, `..##..`, `.####.`, `######`, is `"0,0,6,3:2,2,3,4,1,6"`. The block's `x` is then `left + width / 2` and its `y` is `top + height`.
- `fairy-castle` comes on a hill of its own (`ground`: `"hill"`, `"walls"` for foundations, `"nothing"` on land you draw). Put a wooded hill behind it and another before its foot, both going well past its ends. `turn` turns it, `tilt` looks at it from higher up.
- **Blocks seen from above** (`great-church`, `timber-house`, `smithy`, `old-tree`, `tall-fir`, `outcrop`, with `passer-by`, `street-fence` and `lantern-post`) are small 3D models drawn as pixels. They're experimental: use them only when asked, or for a building that must be seen from another angle. They go with each other and not with blocks seen from the side, need a picture of 640 × 360 or more, and take `turn` (0, 90, 180 and 270 are cleanest), `tilt` (the same for all), `lit` and `snow`. The example `winter-night` is made of them.

## Defaults and limits

|                                 |                                                                                                    |
| ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `width`, `height` of a picture  | 1 to 1024 pixels                                                                                   |
| a box of `rows`                 | 512 × 512; use several for more                                                                    |
| `paletteId`                     | `morning`                                                                                          |
| `lights`                        | none; give it a sun if you use blocks                                                              |
| `daylight`                      | 0.9                                                                                                |
| a frame's `seconds`             | 0.125, 0.01 to 60; up to 1024 frames                                                               |
| a mark without a shade          | 4                                                                                                  |
| a lamp's `reach` and `strength` | 40 pixels, 1                                                                                       |
| layers                          | 256; 4096 blocks on each                                                                           |
| `/api/pixel-picture`            | 2 MB of JSON; `scale` 1 to 64, as many as fit in 1600 px across; `frame` a number from 1, or `all` |
| `/api/user-docs`                | 5 MB                                                                                               |

Anything with a default may be left out. The whole format is `https://linjal.app/schema.json` (large, and you seldom need it), and the rest of what a document can hold, vector shapes, gradients, keyframes and effects, is in `https://linjal.app/guide.md`.

## How the editor keeps paint

A document that comes from the editor has its paint packed: a box then has `width`, `height`, `colors`, `looks` and `pixels` in place of `rows` and `marks`. Leave such boxes as they are and add your own, in rows, after them. To read one: `looks` are the different pixels in it, each a place in the box's `colors`, how light in eighths of a shade (shade 5 is 40), which way it faces in eighths to the right and down, and 1 where the light mustn't change it, with zeros at the end left out. `pixels` is base64 of whole numbers (seven bits to a byte, lowest first, the eighth bit on when more follow), row by row, each four times a thing plus a kind: kind 0 is one pixel of look n, counted from 1 (0 is empty); kind 1 is the same, and the next number says how many more are alike; kind 2 is n pixels copied from as far back as the next number says. A block's `paints` is what someone painted on it in the app: keep it.

## With the source code

- `pnpm doc:check` and `pnpm doc:render` do what `/api/check` and the app's export do, and `pnpm dev` serves every address above on http://localhost:3100.
- In a builder, draw with the editor's own tools and textures: `drawOnce()` on a `newPaint()` (`src/doc/pixels/tools`), `packedPaint()` into the layer, and `pixelShape()` puts it on the page. `src/doc/pixels/scenes.ts` has the app's scenes, `src/doc/pixels/paint/ramps.ts` the palettes, and `docs/pixel-blocks.md` says how a block is made.
