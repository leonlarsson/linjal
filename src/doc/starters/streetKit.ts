import type { TVec } from "#/lib/math";

import { newId } from "../ids";
import { makeEdge, makePoint, newShape } from "../makers";
import { type TEase, type TTrack } from "../schema/animation";
import { type TGlow, type TStroke } from "../schema/look";
import { type TPaint } from "../schema/paint";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";
import {
	fillByRule,
	type ISubpath,
	networkOfSubpaths,
	parsePathData,
	transformSubpath,
} from "../svg/svgPath";

import { LETTERING } from "./lettering";

/**
 * What the Neon Street starter is drawn with: a street seen in one-point perspective, measured
 * in metres, and the few kinds of shape everything in it is made of (flat-filled outlines, neon
 * tubes, lettering).
 */

export const PAGE_WIDTH = 1280;
export const PAGE_HEIGHT = 720;

/** How far down the page the horizon is: low, so the signs get most of the picture. */
export const HORIZON = 430;
/** Where the street runs off to: straight ahead, at the height of the eye. */
const VANISHING: TVec = [640, HORIZON];
/** How many page units a metre is at the very front of the picture. */
const METRE = 200;
/** The eye's height above the road. */
const EYE_HEIGHT = 1.6;

/** How much smaller things are drawn at a depth: 1 at the front, a half at depth 1. */
export const scaleAt = (depth: number) => 1 / (1 + depth);

/**
 * A spot in the street on the page: `x` metres right of the middle of the road, `y` metres
 * above it, at `depth` (0 is the front of the picture; every 1 is about four metres further).
 */
export const spot = (x: number, y: number, depth: number): TVec => {
	const scale = scaleAt(depth) * METRE;

	return [VANISHING[0] + x * scale, VANISHING[1] - (y - EYE_HEIGHT) * scale];
};

/** How long a metre is on the page at a depth. */
export const metreAt = (depth: number) => scaleAt(depth) * METRE;

// ---------------------------------------------------------------- looks

export const NO_STROKE: TStroke = {
	enabled: false,
	paint: { kind: "solid", color: "#000000" },
	width: 1,
	cap: "round",
	join: "round",
	dashLength: 0,
	dashGap: 0,
	dashOffset: 0,
	trimStart: 0,
	trimEnd: 1,
	widthProfile: [],
};

export const NO_GLOW: TGlow = { enabled: false, color: null, radius: 8, strength: 1 };

export const stroke = (color: string, width: number, rest: Partial<TStroke> = {}): TStroke => ({
	...NO_STROKE,
	enabled: true,
	paint: { kind: "solid", color },
	width,
	...rest,
});

export const solid = (color: string): TPaint => ({ kind: "solid", color });

/** A gradient across the whole shape: from `from` to `to`, top to bottom unless turned. */
export const gradient = (from: string, to: string, angle = 90, middle?: string): TPaint => ({
	kind: "linear",
	stops: middle
		? [
				{ offset: 0, color: from },
				{ offset: 0.5, color: middle },
				{ offset: 1, color: to },
			]
		: [
				{ offset: 0, color: from },
				{ offset: 1, color: to },
			],
	gradientAngle: angle,
	span: "shape",
});

/** Light that fades away from a middle. */
export const radial = (
	from: string,
	to: string,
	center: TVec = [0.5, 0.5],
	radius = 0.6,
): TPaint => ({
	kind: "radial",
	stops: [
		{ offset: 0, color: from },
		{ offset: 1, color: to },
	],
	gradientCenter: center,
	gradientRadius: radius,
	span: "shape",
});

export const glow = (color: string | null, radius: number, strength = 1.6): TGlow => ({
	enabled: true,
	color,
	radius,
	strength,
});

// ---------------------------------------------------------------- shapes

type TLook = Partial<Omit<TShape, "id" | "points" | "edges">>;

const middleOf = (points: TPoint[]): TVec => {
	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;

	for (const point of points) {
		minX = Math.min(minX, point.x);
		minY = Math.min(minY, point.y);
		maxX = Math.max(maxX, point.x);
		maxY = Math.max(maxY, point.y);
	}

	return [(minX + maxX) / 2, (minY + maxY) / 2];
};

/**
 * One shape made of several lines that don't touch: window panes, the tubes of a sign, drops
 * of rain. Closed ones are surfaces, filled when the look has a fill.
 */
export const parts = (name: string, lines: TVec[][], isClosed: boolean, look: TLook): TShape => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (const line of lines) {
		const own = line.map((at) => makePoint(at));
		points.push(...own);

		for (let i = 1; i < own.length; i++) {
			edges.push(makeEdge(own[i - 1].id, own[i].id));
		}

		if (isClosed && own.length > 2) {
			edges.push(makeEdge(own[own.length - 1].id, own[0].id));
		}
	}

	return newShape({ name, points, edges, origin: middleOf(points), stroke: NO_STROKE, ...look });
};

/** A flat-filled outline. */
export const patch = (name: string, outline: TVec[], fill: TPaint, look: TLook = {}): TShape =>
	parts(name, [outline], true, { fill, ...look });

/** Lines that bend smoothly through their points: cables, steam, a cat's tail. */
export const curves = (name: string, lines: TVec[][], look: TLook): TShape => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (const line of lines) {
		const own = line.map((at) => makePoint(at));
		points.push(...own);

		for (let i = 1; i < own.length; i++) {
			const before = line[Math.max(i - 2, 0)];
			const from = line[i - 1];
			const to = line[i];
			const after = line[Math.min(i + 1, line.length - 1)];
			edges.push(
				makeEdge(
					own[i - 1].id,
					own[i].id,
					[(to[0] - before[0]) / 6, (to[1] - before[1]) / 6],
					[(from[0] - after[0]) / 6, (from[1] - after[1]) / 6],
				),
			);
		}
	}

	return newShape({ name, points, edges, origin: middleOf(points), stroke: NO_STROKE, ...look });
};

/** The corners of a box, clockwise from its top left. */
export const box = (left: number, top: number, right: number, bottom: number): TVec[] => [
	[left, top],
	[right, top],
	[right, bottom],
	[left, bottom],
];

/** A rounded outline around a middle: a lantern, a head, a puddle. */
export const oval = (cx: number, cy: number, rx: number, ry: number, count = 16): TVec[] =>
	Array.from({ length: count }, (_, i): TVec => {
		const turn = (i / count) * Math.PI * 2;

		return [cx + Math.cos(turn) * rx, cy + Math.sin(turn) * ry];
	});

/** A patch of a wall that runs along the street: between two depths and two heights. */
export const onWall = (
	x: number,
	nearDepth: number,
	farDepth: number,
	bottom: number,
	top: number,
): TVec[] => [
	spot(x, top, nearDepth),
	spot(x, top, farDepth),
	spot(x, bottom, farDepth),
	spot(x, bottom, nearDepth),
];

/** A patch that faces us, at one depth. */
export const facing = (
	left: number,
	right: number,
	bottom: number,
	top: number,
	depth: number,
): TVec[] => [
	spot(left, top, depth),
	spot(right, top, depth),
	spot(right, bottom, depth),
	spot(left, bottom, depth),
];

/** A patch lying on the road. */
export const onRoad = (
	left: number,
	right: number,
	nearDepth: number,
	farDepth: number,
): TVec[] => [
	spot(left, 0, farDepth),
	spot(right, 0, farDepth),
	spot(right, 0, nearDepth),
	spot(left, 0, nearDepth),
];

// ---------------------------------------------------------------- lettering

type TFontName = keyof typeof LETTERING;

const glyphCache = new Map<string, ISubpath[]>();

const glyphOf = (font: TFontName, character: string) => {
	const key = `${font}:${character}`;
	let known = glyphCache.get(key);

	if (!known) {
		known = parsePathData(LETTERING[font].glyphs[character]?.d ?? "");
		glyphCache.set(key, known);
	}

	return known;
};

interface ILetteringOptions {
	font?: TFontName;
	/** One letter under the other, as on a sign that hangs down a wall. */
	isVertical?: boolean;
	/** Extra room between letters, as a share of their height. */
	tracking?: number;
}

/** The outlines of a word, its middle at `center`, its capitals `height` tall. */
export const letterOutlines = (
	text: string,
	center: TVec,
	height: number,
	{ font = "poster", isVertical = false, tracking = 0.06 }: ILetteringOptions = {},
): ISubpath[] => {
	const baked = LETTERING[font];
	const scale = height / baked.capHeight;
	const characters = [...text];
	const subpaths: ISubpath[] = [];

	if (isVertical) {
		const step = height * (1.16 + tracking);
		const top = center[1] - (step * (characters.length - 1)) / 2;
		characters.forEach((character, i) => {
			const glyph = baked.glyphs[character];

			if (!glyph) {
				return;
			}

			const x = center[0] - (glyph.advance * scale) / 2;
			const baseline = top + i * step + height / 2;

			for (const subpath of glyphOf(font, character)) {
				subpaths.push(transformSubpath(subpath, [scale, 0, 0, scale, x, baseline]));
			}
		});

		return subpaths;
	}

	const gap = height * tracking;
	const widths = characters.map((character) =>
		character === " " ? height * 0.35 : (baked.glyphs[character]?.advance ?? 0) * scale,
	);
	const width = widths.reduce((sum, each) => sum + each, 0) + gap * (characters.length - 1);
	let x = center[0] - width / 2;
	characters.forEach((character, i) => {
		if (baked.glyphs[character]) {
			for (const subpath of glyphOf(font, character)) {
				subpaths.push(transformSubpath(subpath, [scale, 0, 0, scale, x, center[1] + height / 2]));
			}
		}

		x += widths[i] + gap;
	});

	return subpaths;
};

/** A word as one shape: filled, or only its outlines (a sign's tubes) when the look has no fill. */
export const lettering = (
	name: string,
	text: string,
	center: TVec,
	height: number,
	look: TLook,
	options: ILetteringOptions = {},
): TShape => {
	const subpaths = letterOutlines(text, center, height, options);
	const { points, edges } = networkOfSubpaths(subpaths, { closesOpenSubpaths: true });
	const { fill, ...rest } = look;
	const shape = newShape({
		name,
		points,
		edges,
		origin: middleOf(points),
		stroke: NO_STROKE,
		...rest,
	});

	if (fill) {
		fillByRule(shape, subpaths, fill, false);
	}

	return shape;
};

/**
 * Katakana as a sign maker bends them: single strokes in a box 100 wide and 100 tall. Enough
 * of them for a few words a street like this would have up.
 */
const KANA = new Map<string, TVec[][]>([
	[
		"ラ",
		[
			[
				[26, 16],
				[72, 16],
			],
			[
				[14, 42],
				[86, 42],
				[80, 64],
				[64, 82],
				[40, 94],
			],
		],
	],
	[
		"メ",
		[
			[
				[74, 10],
				[64, 38],
				[44, 66],
				[14, 92],
			],
			[
				[26, 34],
				[52, 52],
				[80, 76],
			],
		],
	],
	[
		"ン",
		[
			[
				[16, 20],
				[36, 34],
			],
			[
				[14, 90],
				[46, 78],
				[70, 58],
				[88, 24],
			],
		],
	],
	[
		"ハ",
		[
			[
				[38, 26],
				[30, 58],
				[10, 90],
			],
			[
				[58, 26],
				[72, 58],
				[92, 90],
			],
		],
	],
	[
		"ホ",
		[
			[
				[12, 32],
				[88, 32],
			],
			[
				[50, 8],
				[50, 90],
				[38, 82],
			],
			[
				[28, 52],
				[12, 78],
			],
			[
				[72, 52],
				[88, 78],
			],
		],
	],
	[
		"テ",
		[
			[
				[26, 14],
				[74, 14],
			],
			[
				[10, 42],
				[90, 42],
			],
			[
				[52, 42],
				[48, 68],
				[28, 94],
			],
		],
	],
	[
		"ル",
		[
			[
				[32, 14],
				[32, 56],
				[24, 76],
				[8, 92],
			],
			[
				[60, 10],
				[60, 90],
				[78, 80],
				[94, 58],
			],
		],
	],
	[
		"カ",
		[
			[
				[12, 36],
				[84, 36],
				[80, 72],
				[68, 92],
				[56, 84],
			],
			[
				[46, 8],
				[44, 50],
				[30, 76],
				[10, 94],
			],
		],
	],
	[
		"オ",
		[
			[
				[10, 34],
				[90, 34],
			],
			[
				[58, 8],
				[58, 92],
				[44, 84],
			],
			[
				[58, 34],
				[38, 62],
				[8, 82],
			],
		],
	],
	[
		"ケ",
		[
			[
				[38, 8],
				[28, 34],
				[10, 54],
			],
			[
				[30, 30],
				[92, 30],
			],
			[
				[62, 30],
				[58, 64],
				[38, 92],
			],
		],
	],
]);

/** The characters `kanaStrokes` can write. */
export const KANA_CHARACTERS = [...KANA.keys()];

/** The two ticks that turn ハ into バ. */
const VOICED: TVec[][] = [
	[
		[76, 8],
		[84, 22],
	],
	[
		[90, 2],
		[98, 16],
	],
];

/** The long-vowel mark: a bar, upright on a sign that reads downwards. */
const longMark = (isVertical: boolean): TVec[][] =>
	isVertical
		? [
				[
					[50, 6],
					[50, 94],
				],
			]
		: [
				[
					[8, 50],
					[92, 50],
				],
			];

/** The strokes of a katakana word, each character `size` across, the word's middle at `center`. */
export const kanaStrokes = (
	text: string,
	center: TVec,
	size: number,
	isVertical = false,
): TVec[][] => {
	const characters = [...text];
	const step = size * 1.14;
	const first = -(step * (characters.length - 1)) / 2;

	return characters.flatMap((character, i) => {
		const strokes =
			character === "ー"
				? longMark(isVertical)
				: character === "バ"
					? [...(KANA.get("ハ") ?? []), ...VOICED]
					: (KANA.get(character) ?? []);
		const along = first + i * step;
		const x = center[0] + (isVertical ? 0 : along) - size / 2;
		const y = center[1] + (isVertical ? along : 0) - size / 2;

		return strokes.map((line) =>
			line.map((at): TVec => [x + (at[0] / 100) * size, y + (at[1] / 100) * size]),
		);
	});
};

// ---------------------------------------------------------------- animation

type TKey = [time: number, value: number | string, ease?: TEase];

/** A track of keyframes for one property of a shape. */
export const track = (shape: TShape, property: string, keys: TKey[]): TTrack => ({
	id: newId(),
	shapeId: shape.id,
	property,
	keys: keys.map(([time, value, ease = "easeInOut"]) => ({ id: newId(), time, value, ease })),
});

/**
 * A tube that flickers: lit, except for the moments in `outages` (each a start and a length,
 * in seconds), when it drops to `low`.
 */
export const flicker = (shape: TShape, outages: [number, number][], low = 0.15): TTrack =>
	track(shape, "opacity", [
		[0, 1, "hold"],
		...outages.flatMap(([start, length]): TKey[] => [
			[start, low, "hold"],
			[start + length, 1, "hold"],
		]),
	]);
