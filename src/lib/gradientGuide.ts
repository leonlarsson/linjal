import { AGENT_PATHS } from "./agentAnswers";

/** A gradient as a link holds it. */
export const EXAMPLE_GRADIENT = {
	// `GRADIENT_LINK_VERSION` (a test keeps them the same).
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

/** What there is to make a gradient of, and what's ready-made, for a language model to choose from. */
export interface IGradientWords {
	shapes: readonly { id: string; line: string; ready: { id: string; colors: string[] }[] }[];
	effects: readonly {
		id: string;
		line: string;
		amount: string;
		size: string | null;
		trait?: string;
		hasAngle?: boolean;
		hasSpeed?: boolean;
		starts: { amount: number; size: number };
	}[];
	/** The patterns an effect can show it through. */
	patterns: readonly { id: string }[];
	loops: readonly { id: string; name: string }[];
}

const shapeLine = ({ id, line, ready }: IGradientWords["shapes"][number]) =>
	`- \`${id}\`: ${line.toLowerCase()}.${ready.length > 0 ? ` Ready-made: ${ready.map(({ id, colors }) => `${id} (${colors.join(", ")})`).join("; ")}` : ""}`;

const effectLine = ({
	id,
	line,
	amount,
	size,
	trait,
	hasAngle,
	hasSpeed,
	starts,
}: IGradientWords["effects"][number]) => {
	const settings = [
		`\`amount\` ${starts.amount} (${amount.toLowerCase()})`,
		size && `\`size\` ${starts.size} (${size.toLowerCase()})`,
		trait && `\`trait\` (${trait.toLowerCase()}, 0 to 1)`,
		hasAngle && "`angle`",
		hasSpeed && "`speed`",
	].filter(Boolean);

	return `- \`${id}\`: ${line.toLowerCase()}. ${settings.join(", ")}`;
};

/** How to make a gradient, for the index a language model reads; `link` is the example's. */
export const gradientsPart = (
	origin: string,
	{ shapes, effects, patterns, loops }: IGradientWords,
	link: string,
) => `## To make a gradient (flowing color, still or moving)

A gradient here is a picture of flowing color: silk, clouds, liquid metal, northern lights. It can move in a loop, and a person can pull it into shape by hand. It isn't a CSS gradient, and it has no SVG: it's drawn by the graphics card in the person's browser. So nothing here can draw it for you to look at. Say so, and that they'll see it when they open the link.

Pick the way that fits:

- **They want one to use, or to look around:** link to ${origin}/gradients, or to ${origin}/gradients/examples for all of the ready-made ones.
- **A ready-made one would do:** link to its page, ${origin}/gradients/<id>, such as ${origin}/gradients/taxi-home. It was picked by eye, so it's the safest choice. To have it open in the editor instead, link to ${origin}/gradients/editor#<id>. The ids are for good. A few are named under the shapes below; ${origin}${AGENT_PATHS.gradients} has them all, by shape, each with its colors, so look there when they asked for a color or a thing.
- **They want a loop through several:** the same, with one of ${loops.map(({ id }) => id).join(", ")}.
- **They named colors or a look of their own:** write one, as follows.

1. Write it as JSON, like the example. Needed: \`colors\`, two to eight, each with an \`id\` of its own, a \`color\` (hex) and \`at\`, its place from 0 to 1. Give \`v\` (${EXAMPLE_GRADIENT.v}, the version it's written for), \`shape\`, \`seed\` (any whole number: another gives another picture of the same kind), \`width\` and \`height\` in px too (16 to 16384, any proportions; 1920 by 1200 unless given).
2. Encode it as base64url (UTF-8 bytes, \`+\` as \`-\`, \`/\` as \`_\`, no \`=\` padding). Run code for this; don't work it out in your head.
3. Give the person ${origin}/gradients/editor#<that>. The link holds the whole gradient and nothing is uploaded. There are no short links for gradients.

A number past its range goes to the end of it. With a \`shape\` or \`kind\` that doesn't exist, or a color without its hex or its \`at\`, the link isn't read.

**Colors make or break it.** \`at\` runs from the picture's shadows at 0 to its highlights at 1, so go from dark to light: near black first, one or two strong colors between, something close to white last. Four to six is a good number. For a pale one, the darkest color (still at 0) is a middle tone in place of black. Keep to neighboring hues with one that stands out.

If they gave exact colors, put those in, the darker one nearer 0 and the lighter nearer 1, and between two that would blend to gray put a near white, or the color between them. Light and shade change them some; \`fade\`, \`mesh\` and \`bloom\` with \`light\` and \`grain\` at 0 keep them closest.

For example, violet and pink silk:

\`\`\`json
${JSON.stringify(EXAMPLE_GRADIENT, null, 2)}
\`\`\`

is ${origin}/gradients/editor#${link}

### Shapes

What \`shape\` can be:

${shapes.map(shapeLine).join("\n")}

### Settings

All can be left out. From 0 to 1 unless it says otherwise:

- \`softness\` (0.4), \`folds\` (0.5, how much it curls), \`detail\` (0.4), \`light\` (0.6, how strong its highlights are), \`film\` (0, a rainbow in the highlights), \`grain\` (0.2).
- \`size\` (1; 0.25 to 4), \`turn\` (0; -180 to 180 degrees).
- \`exposure\`, \`contrast\`, \`saturation\` (0; -1 to 1), \`hue\` (0; -180 to 180 degrees).
- \`blend\`: how one color becomes the next. \`even\` unless given, \`light\` as light mixes, \`crisp\` with hardly a blend, \`rich\` through the hues between, so far ones never go gray: the one for blue to yellow or red to green.
- How it moves: \`loopSeconds\` (12; 2 to 240), \`speed\` (1; 0.1 to 4), \`sway\` (0.5), \`zoom\` (0; -1 to 1, into itself as it plays, or out). It always ends where it began, effects too.

### Effects

\`effects\` is a list of what lies over it, each kind once, each with an \`id\`: \`"effects": [{ "id": "e1", "kind": "rain", "amount": 0.6, "size": 0.45 }]\`. One is usually enough. The numbers are good ones to start from; \`angle\` is in degrees and \`speed\` 0.25 to 4:

${effects.map(effectLine).join("\n")}

Three take more:

- \`pattern\` needs a \`pattern\`: one of ${patterns.map(({ id }) => `"${id}"`).join(", ")}, written just so, or what follows the \`#\` in a pattern's link.
- \`lamps\` needs \`lamps\`, up to four, each \`{ "id", "x", "y", "color", "brightness", "reach", "swing" }\` (\`brightness\` 0 to 1, \`reach\` 0.1 to 3). \`swing\` is how far it goes from side to side as it plays, 0 to 1 (0.4).
- \`focus\` and \`rays\` can have \`places\`, a list of one \`{ "id", "x", "y" }\`: what's sharp, or where the rays come from.

Places are counted from the picture's middle, \`x\` to the right and \`y\` up. The edges are at 1.3 × √(width / height) to the sides and 1.3 × √(height / width) up and down: about 1.6 and 1 at 1920 by 1200.

### Going further

- **Colors where you want them:** the shape \`mesh\` with \`spots\`, up to 40 of \`{ "id", "x", "y", "tone", "reach" }\`. \`tone\` is which color: the \`at\` of the one you mean. \`reach\` is how far it goes, measured as places are (0.6; 0.03 to 3). A handful is enough, spread over the whole picture; \`softness\` near 1 melts them into each other, and low leaves edges; \`sway\` near 0 keeps them where you put them as it plays.
- **Two shapes in one:** \`moreShapes\`, a list of one \`{ "id", "shape", "seed", "size", "turn", "amount", "meets" }\`. \`meets\` is \`over\` (lies over the first), \`under\` (a form under it, as under cloth), \`light\` (throws its light on it) or \`melt\` (one becomes the other). \`amount\` is 0 to 1 (0.6), \`size\` 0.25 to 4 and \`turn\` in degrees, both against the first.
- **Ribbons of silk over it:** \`ribbons\`, up to eight of \`{ "id", "path", "width", "tone", "twist", "isClosed" }\`. \`path\` is 2 to 120 places \`[x, y]\` it goes smoothly through, \`tone\` its color, as a spot's is (so it has to be one of \`colors\`), \`width\` 0.03 to 1 (0.17), \`twist\` 0 to 1. Let the ends go past the picture's edges.
- **A loop through several:** \`others\`, up to five more gradients, each with an \`id\` and settings as above, effects and all, but no \`width\`, \`height\` or \`loopSeconds\` (nor \`v\`). The gradient itself is the first; it goes through \`others\` in turn, each becoming the next, and back to the first. Give the whole at least 9 seconds for each. Blue to red and back: \`{ "v": 1, "shape": "aurora", "loopSeconds": 20, "colors": [blues], "others": [{ "id": "o1", "shape": "aurora", "colors": [reds] }] }\`.

The person saves it from Export in the editor: PNG, JPG or WebP, a video, a GIF, or a web page that plays it and can be stirred with the cursor.

`;
