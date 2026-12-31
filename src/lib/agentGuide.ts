import guide from "../../docs/drawing-documents.md?raw";
import pixelGuide from "../../docs/pixel-art.md?raw";

import { AGENT_PATHS } from "./agentAnswers";
import { APP_NAME, APP_TAGLINE_OUTSIDE } from "./app";

/** What follows `/patterns#` in a link to the patterns page: the JSON, in base64url. */
const patternLinkOf = (picture: object) => {
	const bytes = new TextEncoder().encode(JSON.stringify(picture));

	return btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
};

/** The pattern the index shows as its example: one large V in three colours. */
export const EXAMPLE_PATTERN = {
	// The generator's version, `PATTERN_LINK_VERSION` (a test keeps them the same).
	v: 36,
	pattern: {
		kind: "chevrons",
		variant: "down",
		count: 1,
		size: 500,
		height: 0.2,
		coloring: "tiled",
		colors: ["#d90a26", "#bfbdbb", "#1d1e21"],
		colorShares: [1.35, 0.45, 1.2],
	},
	width: 1920,
	height: 1080,
};

/** And of the overprint page: a flower in blue over a yellow and a red disc, on cream paper. */
export const EXAMPLE_OVERPRINT = {
	// `OVERPRINT_LINK_VERSION`, and in each ink the generator's version its pattern is written for.
	v: 1,
	paper: { color: "#f6ecd6" },
	inks: [
		{
			id: "sun",
			color: "#ffc928",
			x: -0.1,
			y: -0.16,
			scale: 0.8,
			patternV: EXAMPLE_PATTERN.v,
			pattern: { kind: "rings", count: 2, center: [0.5, 0.5], colors: ["#ffffff", "#000000"] },
		},
		{
			id: "moon",
			color: "#f4503a",
			x: 0.14,
			y: 0.09,
			scale: 0.5,
			patternV: EXAMPLE_PATTERN.v,
			pattern: { kind: "rings", count: 2, center: [0.5, 0.5], colors: ["#ffffff", "#000000"] },
		},
		{
			id: "flower",
			color: "#3563cf",
			patternV: EXAMPLE_PATTERN.v,
			pattern: {
				kind: "botanical",
				variant: "pressed",
				size: 340,
				seed: 23,
				hasLines: false,
				colors: ["#ffffff", "#000000"],
				botanical: { shadows: [] },
			},
		},
	],
};

/** And of the slice page: a city, cut by a line with a sun over hills beyond it. */
export const EXAMPLE_SLICE = {
	// `SLICE_LINK_VERSION`, and in each piece the generator's version its pattern is written for.
	v: 1,
	width: 1600,
	height: 1000,
	gap: 0.008,
	ground: { color: "#2a0f3d" },
	cuts: [{ id: "cut", from: [0.68, 0], to: [0.34, 1], parts: [{ of: "city", into: "hills" }] }],
	pieces: [
		{
			id: "city",
			color: "#2a0f3d",
			patternV: EXAMPLE_PATTERN.v,
			pattern: {
				kind: "isometricCity",
				variant: "metropolis",
				seed: 4,
				size: 62,
				height: 0.6,
				colors: ["#2a0f3d", "#9b2f6f", "#f0745a", "#ffd8a8"],
			},
		},
		{
			id: "hills",
			color: "#2a0f3d",
			frame: { x: 0.32, y: 0.5, scale: 1 },
			patternV: EXAMPLE_PATTERN.v,
			pattern: {
				kind: "ridgelines",
				variant: "range",
				seed: 11,
				count: 40,
				size: 300,
				colors: ["#2a0f3d", "#9b2f6f", "#f0745a", "#ffd8a8"],
				ridgelines: {
					landFill: "flat",
					roomAbove: 0.46,
					orbs: [{ id: "sun", size: 0.5, x: 0.45, y: 0.33, shine: 0 }],
				},
			},
		},
	],
};

/** A gradient as a link holds it. */
export const EXAMPLE_GRADIENT = {
	v: 1,
	width: 1920,
	height: 1200,
	shape: "drape",
	seed: 7,
	colors: [
		{ id: "a", color: "#07060f", at: 0 },
		{ id: "b", color: "#3b1d8f", at: 0.4 },
		{ id: "c", color: "#ff6b8b", at: 0.75 },
		{ id: "d", color: "#ffe9c9", at: 1 },
	],
	folds: 0.7,
	light: 0.8,
};

interface IGradientWords {
	shapes: readonly string[];
	effects: readonly string[];
}

const gradientsPart = (
	origin: string,
	gradients: IGradientWords,
) => `## To make a gradient (flowing color, still or moving)

Link to ${origin}/gradients for one to pull into shape by hand, or put one after \`${origin}/gradients/editor#\`, as JSON in base64url like a pattern's: \`v\` (${EXAMPLE_GRADIENT.v}), \`width\` and \`height\` in px, \`shape\` (${gradients.shapes.join(", ")}), \`seed\`, and \`colors\`, two to eight from dark to light, each with an \`id\`, a \`color\` and \`at\`, its place from 0 to 1. The rest needn't be given: \`size\` (0.25 to 4), \`turn\` in degrees, \`softness\`, \`folds\`, \`detail\`, \`light\`, \`film\` (a rainbow in the highlights) and \`grain\`, each 0 to 1, \`zoom\` (-1 to 1, how far it goes into itself as it plays, or out), \`loopSeconds\` (2 to 60), and \`effects\`, a list such as \`[{ "id": "a", "kind": "flutes", "amount": 0.6, "size": 0.5 }]\`, the kind one of ${gradients.effects.join(", ")}; \`pattern\` also takes a \`pattern\`, a kind of pattern such as "hexagons", "arches" or "isometricCity", or the end of a pattern's link, and \`lamps\` a list of up to four \`lamps\`, each with an \`id\`, \`x\` and \`y\` from the picture's middle and up, a \`color\`, \`brightness\` (0 to 1) and \`reach\` (0.1 to 3); \`focus\`, \`ripples\` and \`rays\` take \`places\`, each with an \`id\`, \`x\` and \`y\`: one, or up to five for \`ripples\`. A \`mesh\` can have its colors put where you want them with \`spots\`, a list of up to 40, each with an \`id\`, \`x\` and \`y\` from the picture's middle and up (1 is about a third of its width), \`tone\` (which color, from 0 for the first to 1 for the last) and \`reach\` (how far it goes, 0.6 unless given). A second shape comes into it with \`moreShapes\`, a list of one, with an \`id\`, a \`shape\`, \`seed\`, \`size\` and \`turn\` (both against the first), \`amount\` (0 to 1) and \`meets\`: "over" for lying over the first, "under" for a form under it as under cloth, "light" for its light on it, "melt" for one becoming the other. Shining cloth is laid over any of them with \`ribbons\`, a list of up to eight, each with an \`id\`, a \`path\` of 2 to 120 places \`[x, y]\` from the picture's middle and up, a \`width\` (0.03 to 1, 0.17 unless given), \`tone\` (which color, as for spots), \`twist\` (0 to 1), \`isClosed\` for one without ends and \`text\`, up to 40 letters it writes along its path in place of lying there plain (joined small letters, figures and ! ? . , - ' & ♥); where they cross they go over and under in turn, and with \`rewind\` at 1 they draw themselves as the loop plays. A loop goes on through more of them with \`others\`, a list of up to five more gradients, each with an \`id\` and settings as above but no size or \`loopSeconds\`. For example:

\`\`\`json
${JSON.stringify(EXAMPLE_GRADIENT, null, 2)}
\`\`\`

is ${origin}/gradients/editor#${patternLinkOf(EXAMPLE_GRADIENT)}

`;

/** The short index a language model reads first: what the app is and where the rest is. */
export const agentIndex = (
	origin: string,
	starterIds: string[],
	kindSlugs: string[],
	finishSlugs: string[],
	gradients: IGradientWords | null,
) =>
	`# ${APP_NAME}

> ${APP_TAGLINE_OUTSIDE}

${APP_NAME} is an editor for vector art and pixel art in the browser. A drawing is one JSON document: shapes made of points and edges, fills for the surfaces they close, effects and keyframes. A document you write opens in the editor with File → Open, by dropping the file on the canvas, or from the start page.

## To draw something

1. Read the guide, all of it: ${origin}${AGENT_PATHS.guide}
2. Write the document as JSON. The exact format is ${origin}${AGENT_PATHS.schema} (JSON Schema).
3. Check it: POST the document to ${origin}${AGENT_PATHS.check}. The answer says whether it opens and names what would be dropped or never drawn.
4. Hand it over: POST it to ${origin}${AGENT_PATHS.share}?expiresIn=86400 and give the person the \`url\` in the answer, which opens it in the editor (it's public to anyone with the link until it expires). GET ${origin}${AGENT_PATHS.share}/<id> (the 22 characters after \`/d/\`) reads it back as JSON, with the same 404 and 400 answers as a pattern's. Or give them the JSON as a file named \`<name>.linjal.json\`.

## To make pixel art (a scene, a sprite, an icon, an animation)

It has a guide of its own, which is all you need for it: ${origin}${AGENT_PATHS.pixelGuide}. You write one JSON document out of your own pixels and over 600 ready-made things (${origin}${AGENT_PATHS.pixelBlocks}); the site draws it for you as a PNG to look at, without a browser (POST ${origin}${AGENT_PATHS.pixelPicture}), and keeps it as a link the person opens, plays, exports and edits. A person draws at ${origin}/editor/pixels.

## To make a pattern (a background, a wallpaper)

The patterns page makes one picture from a pattern's settings, at any size, and saves it (as what, see below) or opens it in the editor. A link to it holds the whole pattern, so you can make one without any request:

1. Write the picture as JSON: \`{ "v": ${EXAMPLE_PATTERN.v}, "pattern": { ... }, "width": 1920, "height": 1080 }\`. \`v\` is the version of the generator the settings are written for; give it, so that when the generator changes later, the link still draws what it drew. \`pattern\` takes the settings a pattern group carries in the document (\`pattern\` on a group in ${origin}${AGENT_PATHS.schema}; leave out \`box\`), and what each kind does and which settings it reads is in the guide, under "A patterned backdrop needs no hand-written loops". Anything left out takes its default. Colors are hex; a pattern's link also takes \`#fff\`, a CSS name or \`rgb()\`, which a document doesn't. \`width\` and \`height\` are in pixels, 16 to 8192.
   To make it move, add \`"motion": { "duration": 4, "tracks": [ { "property": "lineDashOffset", "keys": [ { "id": "a", "time": 0, "value": 0, "ease": "linear" }, { "id": "b", "time": 4, "value": 1, "ease": "linear" } ] } ] }\`: the loop's length in seconds and keyframes of the settings by their path in \`pattern\` (\`size\`, \`angle\`, \`lineWidth\`, \`colors.2\`; numbers and colours only), each easing as a document's keyframes do. Made for motion, each still at 0: \`lineDashOffset\` (dashes along their lines; 0 to 1 is one dash and gap, so it loops), \`colorOffset\` (the colours turned through each other; 0 to 1 is all the way round) \`flowShift\` (what runs through a heat map, a dither, Nu Industrial, Sashiko, a weave, One line, the flight over Ridgelines or the waves along its lines, and the water, clouds, stars, birds and weather of Pixel land; loops at every whole turn), \`pixelLand.dayShift\` (Pixel land's hour, gone on through a day and a night; loops at every whole day) and \`fieldShift\` (the noise under contours, flow, a heat map, a dither, Ridgelines and One line's sway; back where it was at 1, how far it strays set by \`fieldShiftReach\`, 0.25 unless set). End each track where it starts, or a whole turn on, so it loops without a jump. A link without \`motion\` is still. What to move for each kind, and what has looked good, is in the guide under "Patterns that move".
   For a tile that repeats without a seam (fabric, wallpaper, a web page's background), add \`"repeats": true\` to \`pattern\`: \`width\` and \`height\` are then the tile's own size (512 by 512 is a good one), and \`repeatLayout\` lays its copies \`straight\`, \`halfDrop\` or \`brick\`. The page shows the tile with its copies round it, and its Export menu saves the one tile or copies it as a CSS \`background\`. Most kinds can; which ones, and what works, is in the guide under "A tile that repeats".
   To make it look printed, lit, worn, shown on a screen, made of pixels, dithered, typed in characters or seen through glass, add \`finishes\` to \`pattern\`, a list such as \`[{ "id": "g1", "kind": "grain" }, { "id": "l1", "kind": "light", "lamps": [{ "id": "a", "shape": "window" }] }]\`; the kinds are \`grain\`, \`ink\`, \`misprint\`, \`glow\`, \`light\`, \`wear\`, \`folds\`, \`split\`, \`pixels\`, \`dither\`, \`ascii\`, \`screen\` and \`glass\`, and the guide says what each is good for.
2. Encode it as base64url (UTF-8 bytes, \`+\` as \`-\`, \`/\` as \`_\`, no \`=\` padding) and put it after \`${origin}/patterns#\`.
3. Give the person that link. Opening it shows the pattern, which their browser then keeps. For a short link instead, POST \`{ "link": "<what follows /patterns#>" }\` to ${origin}${AGENT_PATHS.sharePattern} (\`?expiresIn=0\` keeps it permanently, the default; or 3600, 86400, 604800, 2592000 seconds) and give them the \`url\` in the answer, a \`/p/<id>\` address that shows the same pattern to look at and export, with Edit a copy to change it; it's public to anyone with the link. To read a short link back, GET ${origin}${AGENT_PATHS.sharePattern}/<id> (the id is the 12 base64url characters after \`/p/\`): it answers with what follows \`/patterns#\` as plain text, and an \`X-Share-Expires\` header with when it goes unless it's permanent; 404 when it's gone (expired or deleted, which can't be told apart) or was shared under a minute ago elsewhere in the world, 400 when the id can't be one.

To send someone to make a pattern of their own, with none in particular, link to ${origin}/patterns. To send them to a kind of pattern and no pattern in particular, link to its page, which shows what it can be, with patterns to start from: ${origin}/patterns/<kind>, where <kind> is one of ${kindSlugs.join(", ")}.

To show someone what a finish does, link to its page: ${origin}/patterns/finishes/<finish>, where <finish> is one of ${finishSlugs.join(", ")}.

To send someone to look for a pattern they like, rather than to set one up, link to ${origin}/patterns/explore: a wall of patterns to go into, each with others like it round it. To start them from one of yours, put what follows \`/patterns#\` after \`${origin}/patterns/explore#\` instead.

To send someone one ready-made pattern, link to an example's page, which shows it alone to look at, export, or open in the generator, and is previewed with its own picture: ${origin}/patterns/<kind>/<id>, such as ${origin}/patterns/ridgelines/canyon. ${origin}/sitemap.xml lists them all. The ids are for good.

For example, one large V of red over a thinner grey stripe and black:

\`\`\`json
${JSON.stringify(EXAMPLE_PATTERN, null, 2)}
\`\`\`

is ${origin}/patterns#${patternLinkOf(EXAMPLE_PATTERN)}

A grid of random patterns instead of one: add \`"grid": { "enabled": true, "columns": 4, "rows": 3, "gap": 16, "seed": 1 }\`.

## To make a print (patterns over each other in see-through inks)

A poster of two to four patterns, each in one ink, with new colors where they cross. Link to ${origin}/patterns/overprint for one to play with, or put a print after \`${origin}/patterns/overprint#\`, as JSON in base64url like a pattern's: \`v\` (${EXAMPLE_OVERPRINT.v}), \`paper\` (\`{ "color" }\`), \`width\` and \`height\` (1200 by 1600 unless given, neither more than four times the other), \`margin\` (the bare edge, a share of the shorter side), \`clipsToMargin\` (true unless given: the inks stop at the margin; false, they run out to the sheet's edge), \`texture\` (0 to 1, how unevenly the ink lies), \`frames\` (none unless given: frames it's saved in, from the sheet outward, such as \`[{ "id": "a", "color": "#1b1a18", "width": 0.025 }]\`, the width a share of the shorter side and outside the sheet) and \`inks\`. An ink has an \`id\`, a \`color\`, a \`strength\` (0 to 1), \`x\` and \`y\` (how far it's slid, as shares of the sheet), \`turn\` in degrees, \`scale\`, \`prints\` (\`auto\`, or which parts of the pattern take the ink, \`dark\` or \`light\`), \`pattern\` (settings as above, sizes in the sheet's own pixels), a \`clipsToMargin\` of its own (null goes by the sheet's) and \`patternV\`, the version they're written for (${EXAMPLE_PATTERN.v}). Only \`pattern\` must be there.

Give patterns two colors, white and black: black takes the ink. Keep it calm: one or two large plain shapes in light inks and one thing drawn over them in the darkest. For example, a flower over two discs:

\`\`\`json
${JSON.stringify(EXAMPLE_OVERPRINT, null, 2)}
\`\`\`

is ${origin}/patterns/overprint#${patternLinkOf(EXAMPLE_OVERPRINT)}

## To cut a pattern in two (a line drawn across it, and something else on its other side)

Link to ${origin}/patterns/slice for one to cut by hand, or put a picture after \`${origin}/patterns/slice#\`, as JSON in base64url like a pattern's: \`v\` (${EXAMPLE_SLICE.v}), \`width\` and \`height\` in px (1600 by 1000 unless given), \`gap\` (how far apart the pieces are, a share of the shorter side: 0, or 0.008 for a thin line and 0.032 for a wide one), \`ground\` (\`{ "color" }\`, what's seen in the gap), \`pieces\` and \`cuts\`. A piece has an \`id\`, a \`pattern\` (settings as above) with \`patternV\`, the version they're written for (${EXAMPLE_PATTERN.v}), and a \`color\`, which is what's under it where it leaves its ground bare and all there is of a plain one. A pattern is made \`patternSize\` large (as large as the picture unless given, or 1600 by 1000 with a \`frame\`) and lies across the whole picture, or where \`frame\` says: its middle at \`x\` and \`y\` (shares of the picture), \`scale\` times its size where the picture's shorter side is 1000; its piece is seen of it, and it's brought in so far that it fills that. The first piece is the picture before it's cut. Then each cut, in order, is a line \`from\` one place \`to\` another (shares of the width and height; it goes on past them), and \`parts\` says which pieces it goes through: what's to its right, seen along it from \`from\`, comes off the piece \`of\` and is the piece \`into\`. Each piece but the first comes off once. A cut is straight unless its \`shape\` says: \`{ "kind": "bent", "bulge": 0.2 }\` is an arc from \`from\` to \`to\` that bows to its right by that share of the way (to its left below 0, 0.4 at the most), and \`{ "kind": "round" }\` a round window over all that's there, as wide as from \`from\` to \`to\` in px, whose inside is the piece \`into\`: put something with a middle in it, over a pattern that's alike all over.

A cut opens another world: put two patterns side by side that are nothing like each other (a city and a range of hills, an engraving and flowers, op art and a map), one of them the hero and the other calmer, in the same four colors from dark to light, one on a dark ground and the other on a light one where that shows the cut. Keep the sun, the tower or the flower whole, well inside its piece, with \`frame\`. One or two cuts are enough. For example, a city cut by a sun over hills:

\`\`\`json
${JSON.stringify(EXAMPLE_SLICE, null, 2)}
\`\`\`

is ${origin}/patterns/slice#${patternLinkOf(EXAMPLE_SLICE)}

${gradients ? gradientsPart(origin, gradients) : ""}## What it can be saved as

You write the drawing or the link; the person saves the file, from Export in the editor's File menu or on the patterns page. Tell them which fits what it's for:

- PNG, a still at any of several sizes, for a screen or a chat (Copy as PNG puts it straight on the clipboard). SVG, a still that scales to any size, and can say how wide it is in mm, cm or inches.
- PDF, on paper of any size, for a printer or a print shop, with bleed and crop marks or as a poster over several sheets: Print… (Ctrl+P). Let what touches the picture's edge reach past it, so there's something to trim.
- GIF, Video (MP4 or WebM), Animated SVG (vectors that play in a browser) and Sprite sheet (every frame in one PNG, for a game) hold the loop, so they're for what moves.
- On the patterns page also Copy as CSS: the pattern as a \`background\` rule, a still.

## Worked examples

Each built-in template as a document: ${origin}${AGENT_PATHS.starters}/<id>, where <id> is one of ${starterIds.join(", ")}. Start with prism, which is small.

## Source

https://github.com/leonlarsson/linjal
`;

/** The drawing guide as served: the repo's own, under a note for a reader without the repo. */
export const agentGuide = (origin: string) =>
	`> You are reading this at ${origin}${AGENT_PATHS.guide}. The guide below was written for someone with the source code at hand, so it names commands (\`pnpm doc:check\`, \`pnpm doc:build\`, \`pnpm doc:render\`) and files (\`src/…\`, \`docs/…\`). Without the code:
> - **Check** by POSTing your document as JSON to ${origin}${AGENT_PATHS.check}. It answers \`{ opens, errors, warnings, notes, summary }\`, the same as \`pnpm doc:check\`.
> - **The format**, with every default, is ${origin}${AGENT_PATHS.schema}. Fields with a default may be left out.
> - **Worked examples** are the templates as documents: ${origin}${AGENT_PATHS.starters} lists them.
> - **Pixel art** has a guide of its own, which is all you need for it: ${origin}${AGENT_PATHS.pixelGuide}
> - **Rendering** needs the app (pixel art doesn't: its guide says how it's drawn for you). If you can't run it, say so when you hand the document over, and ask the person to open it and tell you what they see.
> - The source, with the builders the guide mentions, is at https://github.com/leonlarsson/linjal.

${guide}`;

/** The pixel art guide as served, its addresses whole. */
export const agentPixelGuide = (origin: string) =>
	pixelGuide.replaceAll("https://linjal.app", origin);
