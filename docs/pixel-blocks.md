# Drawing pixel art blocks

A block is a recipe: a few parts, drawn in order, the first furthest back. The engine turns it into pixels, in any palette, under any light, at any size. Nothing is stored as a picture.

```json
{
	"id": "crate",
	"name": "Crate",
	"tags": "box cargo",
	"outline": 0.8,
	"parts": [
		{ "part": "box", "texture": "planks", "size": [16, 15] },
		{ "part": "bar", "of": "wood", "shade": 4.6, "from": [-6, 2], "to": [6, 13], "thick": 2 }
	]
}
```

## Where things are

`[right, up]`, in pixels, from the middle of the block's foot. Up is up. `[0, 0]` is on the ground in the middle. Things that stand (`box`, `tube`, `fir`, `rock`, `puff`, `flame`, `pixels`, `twigs`, `fronds`) are placed by the middle of their foot; round things (`ball`, `ring`, `crown`) by their middle.

Any number can be two instead, `[12, 18]`: one between them is thrown for each block, so no two are alike. In a place that reads `"at": [0, [27, 31]]`.

## Colors

A part says what it's **of**, never a color: `sky water leaf pine earth sand stone brick wood metal cloth skin bloom light`. `bloom` is the pink and red of flowers and fruit, `cloth` the palette's strong second color (blue in Morning), `light` warm yellow and gold.

`shade` is how light it is by itself: 0 is the darkest, 7 the lightest, 4 is usual. Light then adds up to about 2 either way, so 1.5 to 2.5 reads as dark, 3 to 5 as the material's own color, 6 as white or pale. White things are `sky` or `stone` at 6. Black things are `metal` at 0 or 1.

A plus or minus after it makes it lighter or darker for good: `leaf+2` is a pastel green, `metal-2` near black, `stone+2` white, `wood-1` a dark wood. Half steps work too. Use it when the thing is of that color; use `shade` for how one part of it differs from the next.

`"of": "brick|wood"` throws one. `picks` throws one for the whole block: `"picks": { "wall": "planks|brick" }`, then `"texture": "$wall"` or `"of": "$wall"`.

## Parts

| Part     | Fields                                                                                     |
| -------- | ------------------------------------------------------------------------------------------ |
| `box`    | `at`, `size: [w, h]`, `round` (corners), `isFlat` (no light on its edges)                  |
| `ball`   | `at` (middle), `size`, `keeps`: `top`, `bottom`, `left` or `right` half only               |
| `tube`   | `at`, `size`, `top` (width at the top), `bulge`, `lean`, `isOpen` (dark inside at the top) |
| `bar`    | `from`, `to`, `thick`, `thin` (at the far end), `sag` (hangs like a rope)                  |
| `shape`  | `points`, any flat shape by its corners                                                    |
| `ring`   | `at` (middle), `size`, `thick`, `from`, `to` in degrees, 0 to the right, 90 up             |
| `crown`  | `at` (middle), `size`, `leaf`: 1 small, 2, 3 large, `fruit: { of, count, shade, size }`    |
| `fir`    | `at`, `size`, `tiers`                                                                      |
| `twigs`  | `at`, `height`, `spread`, `forks`, `thick`, `leaves: { of, size }`                         |
| `fronds` | `at`, `count`, `length`, `spread`, `droop`, `thick`, `isFeathered`                         |
| `rock`   | `at`, `size`, `moss: "leaf"` (or `"sky"` for snow)                                         |
| `puff`   | `at`, `size`: cloud, smoke, foam, wool                                                     |
| `flame`  | `at`, `size`                                                                               |
| `pixels` | `at`, `rows`, `key`, `isFlipped`: drawn by hand, a line of text to a row                   |
| `block`  | `at`, `block` (an id), `version`, `sets`, `scale`, `isFlipped`: another block in this one  |
| `slot`   | `at`, `setting`, `scale`, `isFlipped`: whatever block that setting holds, or nothing       |

Every part also takes `id` (for versions to change it by), `when` (only then is it drawn), `of`, `shade`, `texture`, `faces`, `glows`, `chance`, `repeat: { times, by }` and `isMirrored`.

`faces: [right, down]` turns a flat face from us, so the light tells the sides of a thing apart: the left side of a house `[-0.4, 0]`, the right `[0.4, 0]`, a roof `[0.3, -0.6]`, a table's top `[0, -0.6]`, the underside of a thing `[0, 0.6]`.

`pixels` is for what no part can say: a face, a door, a sword's hilt. In `rows`, a digit is a shade of what it's `of`, a letter is looked up in `key` (`"l": ["light", 6, true]`, the last meaning it glows), and anything else is nothing. It isn't resized with the block, so keep it small.

On the block itself: `outline` (how much darker the outer edge is: 0 for plants and soft things, about 0.8 for things of wood and stone, 1.5 for small things one picks up), `lamp: { at, reach }` for what lights its surroundings, `sways` (a tree in the wind), `swings` (a hanging sign) and `bobs` (a boat), in pixels, for what moves, `floats` for what isn't set on the ground.

## Settings, versions and what stands on it

One block is one kind of thing: the kitchen sink. What someone may want otherwise is a **setting** (its color, its width, whether the tap runs). Another make of it is a **version** (a sink of the seventies, one of marble). What only stands on it is a block of its own in a **slot** (the pan on the stove). Never bake a pan onto a stove: someone will want it without, or with a kettle.

A stove, cut down to what matters (the whole one is in `src/doc/pixels/blocks/kitchen.ts`):

```json
{
	"id": "small-stove",
	"name": "Small stove",
	"about": "A white stove with a lit window in its oven door.",
	"outline": 0.8,
	"lamp": { "at": [0, 6], "reach": 16, "when": "light" },
	"settings": [
		{ "id": "body", "name": "Color", "kind": "color", "starts": "stone+1" },
		{ "id": "light", "name": "Oven light", "kind": "switch", "starts": true },
		{
			"id": "width",
			"name": "Width",
			"kind": "number",
			"starts": 24,
			"least": 20,
			"most": 40,
			"step": 2
		},
		{
			"id": "left",
			"name": "On the left plate",
			"kind": "block",
			"starts": null,
			"choices": ["saucepan", "kettle", "wok"]
		}
	],
	"parts": [
		{
			"id": "back",
			"part": "box",
			"of": "$body",
			"shade": 4.6,
			"at": [0, 18],
			"size": ["$width", 7]
		},
		{ "part": "box", "of": "$body", "at": [0, 1], "size": ["$width", 17], "round": 1 },
		{
			"part": "box",
			"of": "metal",
			"shade": 1.4,
			"at": ["-$width/4", 18],
			"size": [8, 1],
			"isMirrored": true
		},
		{
			"id": "door",
			"part": "box",
			"of": "metal",
			"shade": 1,
			"at": [0, 4],
			"size": ["$width-8", 6],
			"round": 1
		},
		{
			"when": "light",
			"part": "box",
			"of": "light",
			"at": [0, 5],
			"size": ["$width-10", 4],
			"glows": true
		},
		{ "part": "slot", "setting": "left", "at": ["-$width/4", 19] }
	],
	"versions": [
		{
			"id": "50s",
			"name": "Fifties stove",
			"tags": "retro enamel",
			"about": "A pale blue enamel stove with a tall rounded back.",
			"sets": { "body": "water+1", "width": 28 },
			"parts": { "back": { "size": ["$width", 14], "round": 5 } },
			"adds": [
				{
					"before": "door",
					"part": "box",
					"of": "metal",
					"shade": 6,
					"at": [0, 14],
					"size": ["$width-4", 1]
				}
			]
		},
		{
			"id": "camping",
			"name": "Camping stove",
			"sets": { "light": false, "width": 20 },
			"lamp": null,
			"parts": { "back": null }
		}
	]
}
```

**A setting** has an `id` (letters and digits), a `name` people read, a `kind`, what it `starts` as, and maybe a `hint`.

| Kind      | What it holds                                                                                                                       |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `color`   | `"leaf"`, `"leaf+2"`, or `"brick\|cloth"` to throw one                                                                              |
| `texture` | a texture's id, or `"plain"` for none                                                                                               |
| `choice`  | the id of one of its `choices: [{ id, name }]`                                                                                      |
| `switch`  | `true` or `false`, or a number from 0 to 1 for how often it's on                                                                    |
| `number`  | a number from `least` to `most` in steps of `step`, or `[12, 18]` to throw one                                                      |
| `block`   | `"kettle"`, `{ "block": "kettle", "version": "copper", "sets": { "steam": true } }` or `null`; `choices` lists what's offered first |

`picks` are settings too, without being listed. List one under the same `id` to give it a better name.

**Using one.** `"$name"` works wherever a value does. For a number it can be a small sum, worked out from left to right: `"$width/2-3"`, `"-$width/4"`, `"$lid*2+9"` (a switch counts as 1 or 0), `"$width-$bowl"`. There are no parentheses. Place what sits at the edges by the width, and the block can be made wider.

**`when`** is the condition for a part: `"lid"` (on, or not nothing), `"!lid"`, `"tap=arched"`, `"tap=two|bridge"`, `"width>30"`, and several joined by `&`: `"runs & tap=arched"`. A `lamp` takes one too, and can be a list of several.

**A version** says only what's different: `sets` (what its settings start as), `parts` (by `id`: fields to change, `null` for a field to drop it, `null` for the whole part to leave it out), `adds` (more parts, in front of all or `before` one), and any of `outline`, `lamp`, `sways` and the rest. Changing `part` turns it into another kind of part and keeps the fields both have. `from` builds it on another version instead of on the recipe. So a version is a few lines, and it follows when the recipe is improved. Reach for `sets` first, then `parts`, then `adds`. If a version shares nearly nothing with the recipe, it's another block.

**What makes a good version:** told apart at a glance at its own size, by its outline or its one strong color, not by its name. Give the parts a version will want to change an `id` from the start.

**Names are for good.** `kitchen-sink/70s` names a version: the block's id, a slash, the version's id, both lowercase words with hyphens. `kitchen-sink` alone is the recipe itself, whose version is called `plain`. Never rename one: pictures and links hold it.

**`about`** is one plain sentence saying what it looks like, colors in words, for someone who can't see it. Write one for every block and version. `cardOf("kitchen-sink/70s")` in `cards.ts` gives everything about a block as plain JSON: names, sentence, size, versions and settings, all in words, with `isIdle` on a setting that does nothing until another is changed (a tablecloth's color while there's no cloth).

**In a picture** a placed block keeps only what was changed: `{ "block": "kitchen-stove", "version": "50s", "sets": { "left": { "block": "saucepan", "sets": { "pan": "brick" } } } }`. A version, setting or block it doesn't know is kept and passed over, so a picture made with a later library still opens.

`problemsOf(recipe)` in `check.ts` says what's wrong with a recipe and what to write instead, and `problemsOfUse({ block, version, sets })` does it for a placed one.

## Textures

- Brick: brick brick-stacked brick-third brick-english brick-flemish brick-common brick-long brick-tiny brick-soldier brick-herringbone brick-basket brick-pinwheel brick-old brick-mossy brick-mixed brick-snowy brick-pale mud-brick glazed-brick
- Stone: stone-blocks castle ashlar great-blocks rubble dry-stone cobbles river-stones boulders honeycomb-stone flagstones crazy-paving garden-path square-paving checkered-floor marble-tiles marble dark-marble granite sandstone slate canyon cliff cave basalt gravel concrete terrazzo fan-stones pillowed-stone stone-old stone-mossy stone-snowy stone-sandy obsidian lava-rock crystal-wall
- Wood: planks boards old-boards logs parquet wood-squares bark birch shingles bamboo wicker
- Roof: roof-tiles roof-slates roof-ridged thatch copper-roof
- Made: plates corrugated rusty chainmail brushed woven knit striped checked quilted bathroom-tiles scales fur
- Ground: grass meadow dirt dry-mud sand snow leaves ivy autumn-leaves water deep-water ice farmland lava

Or one of your own: `"texture": { "layout": { "kind": "rows", "heights": [3], "widths": [99] }, "joint": 1.2 }`. `src/doc/pixels/paint/textures.ts` has every field.

## What looks good

- **The outline first.** Fill it black in your mind: if it can't be told what it is, change the shape, not the details.
- **Only what it is.** A pan on the stove, flowers on the table and a cat on the sofa go in slots.
- **Few, large parts.** Three tones that read beat ten details that don't. One bright spot is enough.
- **Light from the upper right** is how it's judged, so don't paint light or shadow in by hand: `faces` and round parts do it, and keep doing it when the sun moves.
- **Pixels are large.** A thing 16 across has room for a shape, an edge and one detail. Eyes are one pixel.
- **Sizes agree.** A person is about 22 tall, a door 13, a table 10, a chair 14, a barrel 16, a cottage 30, an oak 45, a pickup item 12 to 16. Nothing over 90 wide or tall.
- **Vary what nature varies** (`[least, most]`, `twigs`, `crown`), hardly at all what's made by hand.
- **Edges that touch need a difference** of at least one shade, or two parts become one.

## Blocks that are built

A block seen from above on its corner isn't drawn by hand but built, in code (`src/doc/pixels/blocks/built/`): its recipe has `solid`, a function that puts solids together, and an empty `parts`.

```ts
solid: (m) => {
	m.box({ size: [40, 30, 20], of: "stone", texture: "castle" });
	m.roof({ at: [0, 0, 20], size: [46, 36, 18], of: "wood" });
	m.lamp([24, 0, 10], 30);
},
```

- `x` runs down to the left, `y` down to the right and `z` up. A place is the middle of a thing's foot.
- `box`, `post`, `slab`, `roof`, `beam`, `ball` and `boulder` are what there is, each with what it's `of`, a `shade`, and a `texture` or a `look` of its own.
- `facing(["x", "-y"], …)` does the same on several sides, and `hole(…)` gives `cuts` for a wall.
- List only settings that change something: a test sets each of the timber house's both ways.
- Fewer solids are drawn sooner: a church of 1,200 takes most of a second. Leave out what can't be seen from any side.
