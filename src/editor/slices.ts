import { newId } from "#/doc/ids";
import { DEFAULT_PATTERN, patternKindOf, type TPatternKind } from "#/doc/patterns";
import {
	type ICutPlan,
	planCut,
	SLICE_GAPS,
	type TSlice,
	type TSlicePiece,
	type TSliceSize,
	withCut,
} from "#/doc/slice";
import { labOf } from "#/lib/color";
import { clamp, cross, distance, normalize, seededRandom, sub, type TVec } from "#/lib/math";

import type { TPatternSettings } from "./patterns";

/**
 * What slices are made of, and what comes on the other side of a cut. A picture stays one thing
 * with breaks in it: the other side is the same pattern in other colors, turned, larger or slid
 * along the cut, or now and then a plain color. A color carries on over every cut, and all of them
 * are of one small set.
 */

/** What can come on the other side. */
type TBreak = "colors" | "turned" | "larger" | "slid" | "plain";

export interface ISliceLook {
	id: string;
	name: string;
	/** How many colors it has, and which of them each of the pattern's own is. */
	colorCount: 2 | 3;
	places: number[];
	/** What looks good across a cut, beside other colors and a plain one, which always do. */
	breaks: TBreak[];
	/** Much goes on in it already: a random picture of it is cut once, more often with a plain side. */
	isBusy: boolean;
	/** Made for a picture whose shorter side is `LOOK_SIDE`. */
	settings: TPatternSettings;
}

/** The shorter side of every picture made here, in px. */
export const LOOK_SIDE = 1000;

const inTurn = (length: number, colorCount: number) =>
	Array.from({ length }, (_, at) => at % colorCount);

const BUSY = new Set(["arcs", "domes"]);

const look = (
	id: string,
	name: string,
	colorCount: 2 | 3,
	settings: Partial<TPatternSettings> & { kind: TPatternKind },
	breaks: TBreak[] = [],
	places = inTurn(colorCount, colorCount),
): ISliceLook => ({
	id,
	name,
	colorCount,
	places,
	breaks,
	isBusy: BUSY.has(id),
	settings: {
		...DEFAULT_PATTERN,
		hasLines: false,
		stray: 0,
		angle: 0,
		coloring: "tiled",
		seed: 7,
		...settings,
	},
});

/** The patterns put forward: large and flat, each clear from afar in two or three colors. */
export const SLICE_LOOKS: ISliceLook[] = [
	look("stripes", "Stripes", 2, { kind: "stripes", size: 125, angle: 90 }, ["turned", "larger"]),
	look("slant", "Slant", 2, { kind: "stripes", size: 110, angle: 45 }, ["turned", "larger"]),
	look("deck", "Deck chair", 3, { kind: "stripes", size: 125 }, ["turned"]),
	look(
		"rings",
		"Rings",
		2,
		{ kind: "rings", count: 9, center: [0.42, 0.55], markShape: "circle" },
		["slid"],
		inTurn(9, 2),
	),
	look(
		"corner",
		"Corner",
		2,
		{ kind: "rings", count: 10, center: [0, 1], markShape: "circle" },
		["slid"],
		inTurn(10, 2),
	),
	look(
		"target",
		"Target",
		3,
		{ kind: "rings", count: 7, center: [0.6, 0.5], markShape: "circle" },
		["slid"],
		inTurn(7, 3),
	),
	look(
		"disc",
		"Disc",
		2,
		{ kind: "rings", count: 5, center: [0.5, 0.5], markShape: "circle" },
		["slid"],
		[0, 0, 0, 1, 1],
	),
	look("rays", "Rays", 2, { kind: "rays", count: 28, center: [0.5, 0.5] }),
	look("sunrise", "Sunrise", 2, { kind: "rays", count: 36, center: [0.3, 1] }),
	look("whirl", "Whirl", 2, { kind: "rays", count: 20, twist: 0.35, center: [0.45, 0.5] }),
	look(
		"hills",
		"Hills",
		2,
		{ kind: "contours", variant: "bands", count: 6, size: 620 },
		[],
		inTurn(7, 2),
	),
	look("waves", "Waves", 3, { kind: "waves", count: 6, size: 420, height: 0.6 }, [], inTurn(7, 3)),
	look("quarters", "Quarters", 2, { kind: "arches", variant: "corners", size: 250, count: 1 }, [
		"larger",
	]),
	look("arcs", "Arcs", 3, { kind: "arches", variant: "corners", size: 334, count: 4 }),
	look("dots", "Dots", 2, { kind: "arches", variant: "rings", size: 250, count: 1 }, ["larger"]),
	look("domes", "Domes", 3, { kind: "arches", variant: "rainbows", size: 500, count: 4 }),
	look("scales", "Scales", 3, { kind: "scales", size: 300, count: 3 }, ["larger"]),
	look("swell", "Swell", 2, { kind: "opArt", variant: "stripes", size: 70 }),
	look("checks", "Checks", 2, { kind: "squares", size: 200 }, ["larger"]),
	look("chevrons", "Chevrons", 3, { kind: "chevrons", variant: "up", size: 140, count: 3 }),
	look("zigzag", "Zigzag", 2, { kind: "chevrons", variant: "up", size: 120, count: 4 }, ["larger"]),
	look("patchwork", "Patchwork", 2, { kind: "quilt", size: 334 }),
	look("peaks", "Peaks", 3, { kind: "peaks", count: 5, size: 380, height: 0.7 }, [], inTurn(6, 3)),
];

/** The one put forward that a pattern is, or was before it was turned; none for one of the generator's own. */
export const lookIn = (pattern: TPatternSettings) => {
	const alikeIn = ({ settings }: ISliceLook) =>
		(["count", "twist", "angle", "size"] as const).filter(
			(setting) => settings[setting] === pattern[setting],
		).length;
	return SLICE_LOOKS.filter(
		({ settings: { kind, variant, count } }) =>
			kind === pattern.kind &&
			variant === pattern.variant &&
			(count === pattern.count || kind !== "rings"),
	).sort((one, other) => alikeIn(other) - alikeIn(one))[0];
};

export const nameOfPiece = ({ pattern }: Pick<TSlicePiece, "pattern">) =>
	pattern ? (lookIn(pattern)?.name ?? patternKindOf(pattern.kind).name) : "Plain color";

/** Four colors that go together: a light one, a dark one and two between. */
export interface ISliceColors {
	id: string;
	name: string;
	colors: [light: string, dark: string, strong: string, soft: string];
	/** What each is called. */
	called: [string, string, string, string];
}

export const SLICE_COLORS: ISliceColors[] = [
	{
		id: "bone",
		name: "Bone",
		colors: ["#efe6d6", "#22303c", "#c8553d", "#e3a857"],
		called: ["cream", "slate", "rust", "ocher"],
	},
	{
		id: "cobalt",
		name: "Cobalt",
		colors: ["#f4f0e8", "#1d2bb0", "#ff5a3c", "#f7b5c4"],
		called: ["ivory", "cobalt", "orange", "pink"],
	},
	{
		id: "harbor",
		name: "Harbor",
		colors: ["#f1ece0", "#1c3557", "#3f7cac", "#e2725b"],
		called: ["ivory", "navy", "blue", "coral"],
	},
	{
		id: "moss",
		name: "Moss",
		colors: ["#f0ead8", "#26403a", "#7a9b76", "#e0a43a"],
		called: ["cream", "pine", "sage", "gold"],
	},
	{
		id: "plum",
		name: "Plum",
		colors: ["#f3e4dc", "#3a1f3d", "#b4506b", "#f0a88c"],
		called: ["blush", "plum", "rose", "peach"],
	},
	{
		id: "night",
		name: "Night",
		colors: ["#e9e3d5", "#14171f", "#41495a", "#d8a24a"],
		called: ["bone", "black", "slate", "brass"],
	},
	{
		id: "poster",
		name: "Poster",
		colors: ["#f3efe6", "#1d1d20", "#d9482b", "#e8bfae"],
		called: ["ivory", "black", "red", "powder"],
	},
	{
		id: "apricot",
		name: "Apricot",
		colors: ["#fbeadb", "#2d3a66", "#ef8354", "#f6c7a6"],
		called: ["cream", "indigo", "apricot", "sand"],
	},
];

/** Two colors less alike than this would be one shape side by side. */
const LEAST_APART = 0.2;
const areApart = (one: string, other: string) => {
	const [a, b] = [labOf(one), labOf(other)];
	return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) >= LEAST_APART;
};

/** A piece's colors, each once, in the order its pattern takes them. */
export const colorsOfPiece = ({ pattern, color }: Pick<TSlicePiece, "pattern" | "color">) =>
	pattern ? [...new Set(pattern.colors)] : [color];

export const colorsOfSlice = ({ pieces }: Pick<TSlice, "pieces">) => [
	...new Set(pieces.flatMap(colorsOfPiece)),
];

/** The set a picture's colors are all of, or none. */
export const colorSetIn = (slice: Pick<TSlice, "pieces">) => {
	const colors = colorsOfSlice(slice);
	return SLICE_COLORS.find((set) =>
		colors.every((color) => (set.colors as string[]).includes(color)),
	);
};

/** Colors in words: "Ivory and cobalt". */
export const nameOfColors = (colors: string[]) => {
	const said = colors.map((color) => {
		const set = SLICE_COLORS.find((one) => one.colors.includes(color));
		return set?.called[set.colors.indexOf(color)] ?? color;
	});
	const words = said.length < 2 ? said[0] : `${said.slice(0, -1).join(", ")} and ${said.at(-1)}`;
	return `${words[0].toUpperCase()}${words.slice(1)}`;
};

/** What a picture's colors are picked from: its set, or else its own. */
const paletteOf = (slice: Pick<TSlice, "pieces">): string[] =>
	colorSetIn(slice)?.colors ?? colorsOfSlice(slice);

/** A pattern with colors in the places of others. */
const recolored = (pattern: TPatternSettings, from: string[], to: string[]): TPatternSettings => {
	const inPlace = (color: string) => to[from.indexOf(color)] ?? color;
	return {
		...pattern,
		colors: pattern.colors.map(inPlace),
		lineColor: pattern.lineColor && inPlace(pattern.lineColor),
	};
};

/** One of the patterns put forward, in colors. */
export const dressed = ({ settings, places }: ISliceLook, colors: string[]): TPatternSettings => ({
	...settings,
	colors: places.map((place) => colors[place % colors.length]),
});

/** What's seen between the pieces: the set's light color or its dark one, whichever they have less of. */
export const withGround = (slice: TSlice): TSlice => {
	const [light, dark] = colorSetIn(slice)?.colors ?? ["#f4f0e8", "#1d1d20"];
	const colors = colorsOfSlice(slice);
	return {
		...slice,
		ground: { color: colors.includes(light) && !colors.includes(dark) ? dark : light },
	};
};

/** A picture in another set, each color of it in the same one's place. */
export const inColorSet = (slice: TSlice, { colors }: ISliceColors): TSlice => {
	const from = paletteOf(slice);
	return withGround({
		...slice,
		pieces: slice.pieces.map((piece) => ({
			...piece,
			color: colors[from.indexOf(piece.color)] ?? piece.color,
			pattern: piece.pattern && recolored(piece.pattern, from, colors),
		})),
	});
};

const throwerOf = (seed: number) => {
	const random = seededRandom(seed * 2654435761 + 41);
	// The first numbers of seeds beside each other are much alike.
	random();
	return {
		random,
		pick: <T>(from: readonly T[]) => from[Math.floor(random() * from.length)],
		between: (low: number, high: number) => low + random() * (high - low),
	};
};
type TThrower = ReturnType<typeof throwerOf>;

/** How many colors a picture has before no more come. */
const MOST_COLORS = 3;

/** Colors for the other side: these the other way round, or one of them with one that's new. */
const colorsAcross = ({ random, pick }: TThrower, slice: TSlice, from: string[]): string[] => {
	const [first, ...rest] = from;
	const turned = [...rest, first];
	const fresh = paletteOf(slice).filter((color) => !from.includes(color));
	if (from.length > 3 || colorsOfSlice(slice).length >= MOST_COLORS || random() > 0.55) {
		return turned;
	}
	const next = fresh.length > 0 ? pick(fresh) : null;
	const ways = next
		? from.length === 2
			? [
					[from[1], next],
					[next, from[0]],
				]
			: [[from[1], next, from[0]]]
		: [];
	const clear = ways.filter((way) =>
		way.every((one, at) => at === 0 || areApart(way[at - 1], one)),
	);
	return clear.length > 0 ? pick(clear) : turned;
};

/** How far rings go along a cut, as a share of the shorter side. */
const SLIDE = 0.3;

const brokenBy = (
	kind: TBreak,
	pattern: TPatternSettings,
	{ line: [from, to] }: Pick<ICutPlan, "line">,
	size: TSliceSize,
	isBack: boolean,
): TPatternSettings => {
	if (kind === "turned") {
		return { ...pattern, angle: (pattern.angle + 90) % 180 };
	}
	if (kind === "larger") {
		return { ...pattern, size: pattern.size * 2 };
	}
	if (kind === "slid") {
		const by = Math.min(size.width, size.height) * SLIDE * (isBack ? -1 : 1);
		const [x, y] = normalize(sub(to, from));
		const [cx, cy] = pattern.center;
		return {
			...pattern,
			center: [clamp(cx + (x * by) / size.width, 0, 1), clamp(cy + (y * by) / size.height, 0, 1)],
		};
	}
	return pattern;
};

/** So close to the way a pattern's own edges run, in radians, a cut leaves long splinters of it. */
const LEAST_ACROSS = Math.PI / 9;
/** The same for a row of tiles or a band, which a cut is out of sooner. */
const LEAST_OFF_ROW = Math.PI / 16;
const IN_ROWS = new Set<TPatternKind>(["chevrons", "waves", "peaks", "opArt", "scales"]);
const IN_SQUARES = new Set<TPatternKind>(["squares", "arches", "quilt"]);
/** And so close to where rays meet, as a share of the shorter side. */
const LEAST_OFF_CENTER = 0.12;

/** Whether a cut runs along a pattern's own edges, near enough to leave splinters. */
const runsAlong = (
	{ kind, angle, center }: TPatternSettings,
	[from, to]: [TVec, TVec],
	{ width, height }: TSliceSize,
) => {
	const way = normalize(sub(to, from));
	if (kind === "stripes") {
		const turn = (angle * Math.PI) / 180;
		return Math.abs(cross(way, [Math.cos(turn), Math.sin(turn)])) < Math.sin(LEAST_ACROSS);
	}
	const [across, down] = way.map(Math.abs);
	const least = Math.sin(LEAST_OFF_ROW);
	if (IN_ROWS.has(kind)) {
		return down < least;
	}
	if (IN_SQUARES.has(kind)) {
		return down < least || across < least;
	}
	const middle: TVec = [center[0] * width, center[1] * height];
	return (
		kind === "rays" &&
		Math.abs(cross(way, sub(middle, from))) < LEAST_OFF_CENTER * Math.min(width, height)
	);
};

/**
 * What comes on the other side of a cut through a piece. The same seed gives the same, whichever
 * way the cut goes, so it can be shown while someone's still drawing it.
 */
export const otherSideOf = (
	slice: TSlice,
	pieceId: string,
	plan: ICutPlan,
	seed: number,
): Omit<TSlicePiece, "id"> => {
	const thrower = throwerOf(seed);
	const { random, pick } = thrower;
	const piece = slice.pieces.find(({ id }) => id === pieceId) ?? slice.pieces[0];
	const [chance, isBack] = [random(), random() < 0.5];
	if (!piece.pattern) {
		// Across a plain piece the picture goes on, in colors the plain one is among.
		const patterned = slice.pieces.filter(({ pattern }) => pattern);
		const other = patterned.length > 0 ? pick(patterned) : null;
		if (other?.pattern) {
			const from = colorsOfPiece(other);
			const across = from.includes(piece.color) ? [...from.slice(1), from[0]] : from;
			return { color: piece.color, pattern: recolored(other.pattern, from, across) };
		}
		const apart = paletteOf(slice).filter((color) => areApart(color, piece.color));
		return { pattern: null, color: apart.length > 0 ? pick(apart) : piece.color };
	}
	const { pattern } = piece;
	const from = colorsOfPiece(piece);
	// Through several pieces at once each only changes its colors, so the line reads as one.
	const isAlone = plan.of.length === 1;
	const known = lookIn(pattern);
	const plainShare = known?.isBusy ? 0.45 : 0.2;
	const plainCount = slice.pieces.filter((one) => !one.pattern).length;
	if (isAlone && chance < plainShare && plainCount * 3 < slice.pieces.length) {
		return { pattern: null, color: pick(from.slice(0, 3)) };
	}
	const colors = colorsAcross(thrower, slice, from);
	const breaks = isAlone ? (known?.breaks ?? []) : [];
	const kind = breaks.length > 0 && chance > 0.55 ? pick(breaks) : "colors";
	const isLargest = known && kind === "larger" && pattern.size > known.settings.size;
	const asked = brokenBy(isLargest ? "colors" : kind, pattern, plan, slice, isBack);
	const isBroken =
		(kind !== "turned" || !runsAlong(asked, plan.line, slice)) &&
		// Out of a corner there's nowhere to slide one way: then it's the same pattern still.
		(kind !== "slid" || distance(asked.center, pattern.center) > SLIDE / 4);
	const broken = isBroken ? asked : pattern;
	// Slid or turned, it's another side without other colors too.
	const keepsColors = (kind === "slid" || kind === "turned") && isBroken && random() < 0.4;
	return {
		color: piece.color,
		pattern: keepsColors ? broken : recolored(broken, from, colors),
	};
};

/** The picture with a cut through it, and what the seed gives on its other side. */
export const cutThrough = (
	slice: TSlice,
	plan: ICutPlan,
	seed: number,
	idOf: (at: number) => string = newId,
): TSlice => {
	const made = plan.of.reduce<TSlicePiece[]>((sofar, of, at) => {
		// Each knows of those before it, or two could both bring a new color.
		const known = { ...slice, pieces: [...slice.pieces, ...sofar] };
		return [...sofar, { id: idOf(at), ...otherSideOf(known, of, plan, seed + at) }];
	}, []);
	return withGround(withCut(slice, idOf(-1), plan, made));
};

/** The places a picture's two or three colors take in a set. */
const TWO: [number, number][] = [
	[0, 1],
	[1, 0],
	[0, 2],
	[2, 0],
	[1, 2],
	[1, 3],
	[3, 1],
	[2, 3],
];
const THREE: [number, number, number][] = [
	[0, 1, 2],
	[1, 2, 0],
	[2, 1, 0],
	[0, 2, 3],
	[1, 0, 3],
	[0, 1, 3],
];

/** How a random picture is cut: each line from one place to another, in shares. */
const LAYOUTS: { share: number; linesOf: (thrower: TThrower) => [TVec, TVec][] }[] = [
	{
		share: 0.3,
		linesOf: ({ between }) => [
			[
				[between(0.5, 0.78), 0],
				[between(0.24, 0.46), 1],
			],
		],
	},
	{
		share: 0.16,
		linesOf: ({ between }) => [
			[
				[0, between(0.55, 0.78)],
				[1, between(0.28, 0.52)],
			],
		],
	},
	{
		// A band across it.
		share: 0.16,
		linesOf: ({ between }) => {
			const lean = between(-0.14, 0.14);
			const [left, right] = [between(0.28, 0.4), between(0.62, 0.74)];
			return [
				[
					[left + lean, 0],
					[left - lean, 1],
				],
				[
					[right + lean, 0],
					[right - lean, 1],
				],
			];
		},
	},
	{
		// One up against another.
		share: 0.18,
		linesOf: ({ between }) => {
			const [top, foot] = [between(0.55, 0.7), between(0.36, 0.5)];
			const at = between(0.35, 0.65);
			return [
				[
					[top, 0],
					[foot, 1],
				],
				[
					[top + (foot - top) * at, at],
					[1, at + between(-0.2, 0.2)],
				],
			];
		},
	},
	{
		// A wedge, wide at one end.
		share: 0.1,
		linesOf: ({ between }) => {
			const [wide, narrow] = [between(0.24, 0.34), between(0.08, 0.14)];
			const middle = between(0.46, 0.6);
			return [
				[
					[middle - wide, 1],
					[middle - narrow, 0],
				],
				[
					[middle + wide, 1],
					[middle + narrow, 0],
				],
			];
		},
	},
	{
		// Right across each other.
		share: 0.1,
		linesOf: ({ between }) => [
			[
				[0, between(0.55, 0.75)],
				[1, between(0.3, 0.5)],
			],
			[
				[between(0.5, 0.72), 0],
				[between(0.34, 0.6), 1],
			],
		],
	},
];

/** One throw: a picture uncut and then cut once or twice, or null where a cut spoils it. */
const thrownSlice = (thrower: TThrower, size: TSliceSize, gap: number): TSlice | null => {
	const { random, pick } = thrower;
	const set = pick(SLICE_COLORS).colors;
	const shown = pick(SLICE_LOOKS);
	const start: number[] = pick<number[]>(shown.colorCount === 2 ? TWO : THREE);
	const colors = start.map((at) => set[at]);
	let slice: TSlice = {
		...size,
		gap,
		ground: { color: set[0] },
		cuts: [],
		pieces: [{ id: "piece-1", pattern: dressed(shown, colors), color: set[0] }],
	};
	let left = random();
	const layout =
		LAYOUTS.find(({ share }) => {
			left -= share;
			return left < 0;
		}) ?? LAYOUTS[0];
	const [flipsX, flipsY] = [random() < 0.5, random() < 0.5];
	const isUpright = size.height > size.width;
	const placeOf = ([x, y]: TVec): TVec => {
		const [across, down]: TVec = [flipsX ? 1 - x : x, flipsY ? 1 - y : y];
		return isUpright
			? [down * size.width, across * size.height]
			: [across * size.width, down * size.height];
	};
	const lines = layout.linesOf(thrower);
	for (const [from, to] of shown.isBusy ? lines.slice(0, 1) : lines) {
		const plan = planCut(slice, placeOf(from), placeOf(to), { isStrict: true });
		const throwSeed = Math.floor(random() * 1e6);
		if (!plan) {
			return null;
		}
		const made = slice.pieces.length;
		slice = cutThrough(slice, plan, throwSeed, (at) =>
			at < 0 ? `cut-${slice.cuts.length + 1}` : `piece-${made + at + 1}`,
		);
		const touched = [...plan.of, ...slice.pieces.slice(made).map(({ id }) => id)];
		const isSplintered = slice.pieces.some(
			({ id, pattern }) => touched.includes(id) && pattern && runsAlong(pattern, plan.line, size),
		);
		if (isSplintered) {
			return null;
		}
	}
	return slice;
};

/** Enough that one of them comes out right for any seed. */
const MOST_THROWS = 60;

/** A whole picture at random, cut once or twice: the first throw that leaves no splinters. */
export const randomSlice = (
	seed: number,
	{ size, gap = SLICE_GAPS.none }: { size: TSliceSize; gap?: number },
): TSlice => {
	const thrower = throwerOf(seed);
	for (let at = 0; at < MOST_THROWS; at++) {
		const thrown = thrownSlice(thrower, size, gap);
		if (thrown) {
			return thrown;
		}
	}
	return firstSlice(size);
};

/** How much longer than wide a picture is made at the most, or wider than long. */
const MOST_LONG = 3;
/** The size of a picture that fills a room of this shape. */
export const sizeFor = (width: number, height: number): TSliceSize => {
	const ratio = clamp(width / Math.max(height, 1), 1 / MOST_LONG, MOST_LONG);
	return ratio >= 1
		? { width: Math.round(LOOK_SIDE * ratio), height: LOOK_SIDE }
		: { width: LOOK_SIDE, height: Math.round(LOOK_SIDE / ratio) };
};

/** The colors a piece can take: those it has the other ways round, and others of the picture's set. */
export const colorChoicesOf = (slice: TSlice, piece: TSlicePiece): string[][] => {
	const palette = paletteOf(slice);
	const count = colorsOfPiece(piece).length;
	if (count > 3) {
		const from = colorsOfPiece(piece);
		return from.map((_, at) => [...from.slice(at), ...from.slice(0, at)]);
	}
	const chosen: string[][] = [];
	const add = (colors: string[]) => {
		if (colors.length === count) {
			chosen.push(colors);
			return;
		}
		for (const color of palette) {
			const last = colors.at(-1);
			if (!colors.includes(color) && (!last || areApart(last, color))) {
				add([...colors, color]);
			}
		}
	};
	add([]);
	return chosen;
};

export const withPiece = (slice: TSlice, piece: TSlicePiece): TSlice =>
	withGround({
		...slice,
		pieces: slice.pieces.map((one) => (one.id === piece.id ? piece : one)),
	});

/** A piece in other colors, as many as it has. */
export const inColors = (piece: TSlicePiece, colors: string[]): TSlicePiece =>
	piece.pattern
		? { ...piece, pattern: recolored(piece.pattern, colorsOfPiece(piece), colors) }
		: { ...piece, color: colors[0] };

/** A piece with one of the patterns put forward, or none for a plain one, in the colors it has. */
export const withLook = (
	slice: TSlice,
	piece: TSlicePiece,
	shown: ISliceLook | null,
): TSlicePiece => {
	const has = colorsOfPiece(piece);
	if (!shown) {
		return { ...piece, pattern: null, color: has[0] };
	}
	const colors = [...has, ...paletteOf(slice).filter((color) => !has.includes(color))];
	return {
		...piece,
		color: has[0],
		pattern: dressed(shown, colors.slice(0, shown.colorCount)),
	};
};

/** Another piece in one's place, that goes with the rest: one of the patterns there already, or a new one. */
export const anotherPiece = (slice: TSlice, piece: TSlicePiece, seed: number): TSlicePiece => {
	const thrower = throwerOf(seed);
	const now = piece.pattern && lookIn(piece.pattern);
	const calm = SLICE_LOOKS.filter((one) => one !== now && !one.isBusy);
	const shown = thrower.random() < 0.12 && piece.pattern ? null : thrower.pick(calm);
	const next = withLook(slice, piece, shown);
	const choices = colorChoicesOf(slice, next);
	return choices.length > 0 ? inColors(next, thrower.pick(choices)) : next;
};

/** A pattern of someone's own, uncut, in a picture of a size. */
export const uncut = (pattern: TPatternSettings, size: TSliceSize): TSlice =>
	withGround({
		...size,
		gap: SLICE_GAPS.none,
		ground: { color: "#f4f0e8" },
		cuts: [],
		pieces: [{ id: "piece-1", pattern, color: pattern.colors[0] }],
	});

export const nameOfSlice = ({ pieces }: Pick<TSlice, "pieces">) => {
	const names = [...new Set(pieces.filter(({ pattern }) => pattern).map(nameOfPiece))];
	return `${names[0] ?? "Plain color"}, ${pieces.length === 1 ? "uncut" : "cut"}`;
};

/**
 * What a newcomer sees: rays out of the middle of the foot, cut by a line. Everything in it is placed
 * from there, so it's the same picture in a room of any shape, only with more or less round it: the
 * server sends it ready-made, and nothing moves when the page draws its own.
 */
export const firstSlice = (size: TSliceSize): TSlice => {
	const [light, dark, strong] = SLICE_COLORS[1].colors;
	const sunrise = SLICE_LOOKS.find(({ id }) => id === "sunrise") ?? SLICE_LOOKS[0];
	const raysIn = (colors: string[]) => ({
		...dressed(sunrise, colors),
		center: [0.5, 1] as [number, number],
	});
	const placeOf = ([x, y]: TVec): TVec => [size.width / 2 + x, size.height + y];
	const far = 4 * Math.max(size.width, size.height);
	/** A line through two places, on past the edges. */
	const through = (from: TVec, to: TVec): [TVec, TVec] => {
		const way = normalize(sub(to, from));
		const at = (by: number) => placeOf([from[0] + way[0] * by, from[1] + way[1] * by]);
		return [at(-far), at(far)];
	};
	const plain: TSlice = uncut(raysIn([light, dark]), size);
	const once = withCut(
		plain,
		"cut-1",
		{ line: through([-300, -330], [420, -520]), of: ["piece-1"] },
		[{ id: "piece-2", color: light, pattern: raysIn([dark, strong]) }],
	);
	return withGround(once);
};
