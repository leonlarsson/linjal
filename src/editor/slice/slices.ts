import { newId } from "#/doc/ids";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { cropOf, WHOLE_PATTERN } from "#/doc/patterns/shared/crop";
import { BackgroundSchema } from "#/doc/schema";
import {
	areaOf,
	asShares,
	FRAME_SIDE,
	frameOfLaid,
	type ICutPlan,
	type IPlacedSlice,
	isInOutline,
	laidPattern,
	leastOf,
	onPicture,
	placedTight,
	planCut,
	SLICE_GAPS,
	SlicePieceSchema,
	shapeOfBulge,
	type TCutShape,
	type TSlice,
	type TSliceCut,
	type TSliceFrame,
	type TSlicePiece,
	type TSliceSize,
	withCut,
} from "#/doc/slice/slice";
import { courseOf, MOST_BULGE } from "#/doc/slice/sliceCourse";
import { lightnessOf, mixColors } from "#/lib/color";
import {
	add,
	clamp,
	cross,
	distance,
	dot,
	lerpVec,
	scale,
	seededRandom,
	sub,
	type TVec,
} from "#/lib/math";

import { type ISliceWorld, SLICE_WORLDS, settingsOfWorld, type TSliceTexture } from "./sliceWorlds";

/**
 * How slices are composed. A cut opens another world: a pattern unlike what's beside it, on a light
 * ground where that's on a dark one, all of it in one set of four colors, and with its subject in
 * the middle of the piece it's seen through, so no cut takes the sun or the tower.
 */

/** The shorter side of every picture made here, in px. */
export const LOOK_SIDE = FRAME_SIDE;

/** Four colors that go together: a dark one, a deep, a strong and a light one. */
export interface ISliceColors {
	id: string;
	name: string;
	colors: [dark: string, deep: string, strong: string, light: string];
	/** What each is called. */
	called: [string, string, string, string];
}

const colorSet = (
	id: string,
	name: string,
	colors: ISliceColors["colors"],
	called: ISliceColors["called"],
): ISliceColors => ({ id, name, colors, called });

export const SLICE_COLORS: ISliceColors[] = [
	colorSet(
		"dusk",
		"Dusk",
		["#2a0f3d", "#9b2f6f", "#f0745a", "#ffd8a8"],
		["plum", "berry", "coral", "peach"],
	),
	colorSet(
		"coral",
		"Coral",
		["#13293d", "#247ba0", "#ff6b57", "#ffe8d1"],
		["navy", "blue", "coral", "cream"],
	),
	colorSet(
		"neon",
		"Neon",
		["#1d1b4b", "#7a3cff", "#ff3d81", "#ffc53d"],
		["indigo", "violet", "pink", "yellow"],
	),
	colorSet(
		"ink",
		"Red ink",
		["#141414", "#5a5a5a", "#e0402a", "#f3ede0"],
		["black", "gray", "red", "ivory"],
	),
	colorSet(
		"sea",
		"Sea",
		["#04162e", "#0b4f8a", "#19b3c4", "#d6f7ea"],
		["midnight", "blue", "turquoise", "mint"],
	),
	colorSet(
		"gold",
		"Gold",
		["#0f2a2e", "#1f6f6b", "#e6a93b", "#f7ecd2"],
		["pine", "teal", "gold", "cream"],
	),
	colorSet(
		"ice",
		"Ice",
		["#0a1128", "#274690", "#8fb8ed", "#f1f7ff"],
		["midnight", "cobalt", "sky", "white"],
	),
	colorSet(
		"signal",
		"Signal",
		["#16264d", "#1f5fbf", "#e8432e", "#f6efe0"],
		["navy", "blue", "red", "ivory"],
	),
	colorSet(
		"plum",
		"Plum",
		["#1a0b2e", "#5b2a86", "#c964cf", "#ffd6f5"],
		["plum", "violet", "orchid", "blush"],
	),
	colorSet(
		"ember",
		"Ember",
		["#1f0a0a", "#8a1c1c", "#f25c1f", "#ffd36b"],
		["black", "oxblood", "orange", "gold"],
	),
	colorSet(
		"forest",
		"Forest",
		["#0b1f17", "#1f6b47", "#7fc96b", "#f2f0c4"],
		["pine", "green", "leaf", "cream"],
	),
	colorSet(
		"clay",
		"Clay",
		["#2d1e17", "#a4553b", "#e0a76f", "#f6e7cf"],
		["umber", "clay", "sand", "cream"],
	),
];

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

/** Colors in words: "Navy and cream". */
export const nameOfColors = (colors: string[]) => {
	const said = colors.map((color) => {
		const set = SLICE_COLORS.find((one) => one.colors.includes(color));

		return set?.called[set.colors.indexOf(color)] ?? color;
	});
	const words = said.length < 2 ? said[0] : `${said.slice(0, -1).join(", ")} and ${said.at(-1)}`;

	return `${words[0].toUpperCase()}${words.slice(1)}`;
};

/** How dark a picture's darkest color is at the least, and how light its lightest, of 0 to 1. */
const DARKEST = 0.35;
const LIGHTEST = 0.85;

/** What a picture's colors are picked from: its set, or four from dark to light made of its own. */
const paletteOf = (slice: Pick<TSlice, "pieces">): string[] => {
	const set = colorSetIn(slice);

	if (set) {
		return set.colors;
	}

	const own = colorsOfSlice(slice).sort((one, other) => lightnessOf(one) - lightnessOf(other));
	const [first, last] = [own[0], own[own.length - 1]];

	return [
		lightnessOf(first) > DARKEST ? mixColors(first, "#0e1020", 0.75) : first,
		own[Math.floor((own.length - 1) * 0.34)],
		own[Math.ceil((own.length - 1) * 0.67)],
		lightnessOf(last) < LIGHTEST ? mixColors(last, "#ffffff", 0.75) : last,
	];
};

/** A pattern with colors in the places of others. */
const recolored = (pattern: TPatternSettings, from: string[], to: string[]): TPatternSettings => {
	const inPlace = (color: string) => to[from.indexOf(color)] ?? color;

	return {
		...pattern,
		colors: pattern.colors.map(inPlace),
		lineColor: pattern.lineColor && inPlace(pattern.lineColor),
	};
};

export type TSliceGround = "dark" | "light";

const across = (ground: TSliceGround): TSliceGround => (ground === "dark" ? "light" : "dark");

/** Whether a piece lies on a dark ground or a light one. */
export const groundOf = ({
	pattern,
	color,
}: Pick<TSlicePiece, "pattern" | "color">): TSliceGround =>
	lightnessOf(pattern?.colors[0] ?? color) > 0.62 ? "light" : "dark";

/** A world in four colors, on the ground that's asked for where it can be. */
export const dressed = (
	world: ISliceWorld,
	palette: string[],
	ground: TSliceGround,
): TPatternSettings => ({
	...settingsOfWorld(world),
	colors: (world[ground] ?? world.dark ?? world.light ?? []).map((place) => palette[place]),
	colorShares: [],
	lineColor: null,
});

const isLike = (one: TPatternSettings, other: TPatternSettings) =>
	one.kind === other.kind && one.variant === other.variant && one.seed === other.seed;

/** What a pattern is but for its colors. */
const shapeOf = (pattern: TPatternSettings) =>
	JSON.stringify({ ...pattern, colors: [], colorShares: [], lineColor: null });

/** The one put forward that a pattern is; none for one of the generator's own. */
export const worldIn = (pattern: TPatternSettings | null): ISliceWorld | null => {
	if (!pattern) {
		return null;
	}

	const like = SLICE_WORLDS.filter((one) => isLike(settingsOfWorld(one), pattern));
	// Several of the examples are one seed with other settings.
	const own = like.length > 1 ? shapeOf(pattern) : "";

	return like.find((one) => like.length === 1 || shapeOf(settingsOfWorld(one)) === own) ?? null;
};

const TEXTURES: Partial<Record<TPatternKind, TSliceTexture>> = {
	isometricCity: "city",
	pixelLand: "land",
	ridgelines: "land",
	botanical: "flowers",
	engraving: "engraving",
	guilloche: "engraving",
	nuIndustrial: "sign",
	opArt: "illusion",
	sashiko: "cloth",
	weave: "cloth",
	plaid: "cloth",
	flow: "winding",
	oneLine: "winding",
	truchet: "winding",
	heatmap: "winding",
	contours: "bands",
	waves: "bands",
	peaks: "bands",
	steps: "bands",
	stripes: "bands",
	rings: "bands",
	rays: "bands",
	wash: "bands",
};
const textureOf = ({ pattern }: Pick<TSlicePiece, "pattern">): TSliceTexture =>
	pattern ? (worldIn(pattern)?.texture ?? TEXTURES[pattern.kind] ?? "tiles") : "bands";

/** What each looks its best beside: something made of other marks, and of another size. */
const GOES_WITH: Record<TSliceTexture, TSliceTexture[]> = {
	land: ["city", "illusion", "winding", "engraving", "sign"],
	// Never flowers: both are small and busy all over.
	city: ["land", "bands", "engraving", "illusion"],
	flowers: ["engraving", "cloth", "sign", "bands", "illusion"],
	engraving: ["flowers", "sign", "land", "bands", "city", "tiles"],
	sign: ["engraving", "land", "flowers", "winding"],
	illusion: ["land", "city", "flowers"],
	winding: ["land", "flowers", "city", "sign"],
	cloth: ["flowers", "engraving", "bands"],
	bands: ["city", "flowers", "engraving", "cloth", "illusion"],
	tiles: ["engraving", "land", "flowers", "city"],
};

/** How often each is thrown: lands and cities are what make a cut a sight. */
const WEIGHTS: Record<TSliceTexture, number> = {
	land: 3,
	city: 2.6,
	engraving: 2,
	illusion: 1.6,
	flowers: 1.5,
	sign: 1.2,
	cloth: 1,
	winding: 1,
	bands: 0.9,
	tiles: 0.8,
};

export const nameOfPiece = ({ pattern }: Pick<TSlicePiece, "pattern">) =>
	pattern ? (worldIn(pattern)?.name ?? patternKindOf(pattern.kind).name) : "Plain color";

/** What's seen between the pieces: the darkest color there is. */
export const withGround = (slice: TSlice): TSlice => ({
	...slice,
	ground: { color: paletteOf(slice)[0] },
});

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

/** Those of some worlds that weren't seen lately, or where that's none, all of them. */
const orAll = (worlds: ISliceWorld[], seen: Set<ISliceWorld>) => {
	const others = worlds.filter((one) => !seen.has(one));

	return others.length > 0 ? others : worlds;
};

/** One of these, by what it's made of first, or the many of one kind would crowd out the rest. */
const pickWorld = ({ random, pick }: TThrower, from: ISliceWorld[]): ISliceWorld => {
	const textures = [...new Set(from.map((one) => one.texture))];
	let left = random() * textures.reduce((sum, one) => sum + WEIGHTS[one], 0);
	const texture =
		textures.find((one) => {
			left -= WEIGHTS[one];

			return left < 0;
		}) ?? textures[0];

	return pick(from.filter((one) => one.texture === texture));
};

/** How many places are looked at each way for the roomiest in an outline. */
const LOOKED = 28;
const MOST_SIDES = 32;

const farFromSide = (at: TVec, from: TVec, to: TVec) => {
	const way = sub(to, from);
	const share = clamp(dot(sub(at, from), way) / Math.max(dot(way, way), 1e-6), 0, 1);

	return distance(at, [from[0] + way[0] * share, from[1] + way[1] * share]);
};

/** Where there's most room in an outline, and how far it is from there to its nearest side. */
const roomiestIn = (outline: TVec[]): { at: TVec; room: number } => {
	const xs = outline.map(([x]) => x);
	const ys = outline.map(([, y]) => y);
	const [left, top] = [Math.min(...xs), Math.min(...ys)];
	const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
	// An arc has many sides, and a few of them say as well where it is.
	const every = Math.ceil(outline.length / MOST_SIDES);
	const spots = outline.filter((_, index) => index % every === 0);
	// In plain numbers: it's asked for as a cut is drawn, at every move of the hand.
	const sides = spots.map(([ax, ay], index) => {
		const [bx, by] = spots[(index + 1) % spots.length];
		const [wayX, wayY] = [bx - ax, by - ay];

		return { ax, ay, wayX, wayY, long: Math.max(wayX * wayX + wayY * wayY, 1e-6) };
	});
	let best = { at: [left + wide / 2, top + high / 2] as TVec, room: 0 };
	let mostSum = 0;

	for (let index = 0; index < LOOKED * LOOKED; index++) {
		const x = left + (((index % LOOKED) + 0.5) / LOOKED) * wide;
		const y = top + ((Math.floor(index / LOOKED) + 0.5) / LOOKED) * high;
		// How far it is to the three nearest sides, for as long as that may still be the most.
		let first = Number.POSITIVE_INFINITY;
		let second = Number.POSITIVE_INFINITY;
		let third = Number.POSITIVE_INFINITY;
		let sum = Number.POSITIVE_INFINITY;

		for (const { ax, ay, wayX, wayY, long } of sides) {
			const share = Math.min(Math.max(((x - ax) * wayX + (y - ay) * wayY) / long, 0), 1);
			const offX = x - (ax + wayX * share);
			const offY = y - (ay + wayY * share);
			const far = Math.sqrt(offX * offX + offY * offY);

			if (far >= third) {
				continue;
			}

			third = Math.max(far, second);

			if (far < first) {
				second = first;
				first = far;
			} else if (far < second) {
				second = far;
			}

			// Along a band it's as roomy anywhere: the middle of it is where every side is far.
			sum = first * 3 + second + third * 0.5;

			if (sum <= mostSum) {
				break;
			}
		}

		if (sum > mostSum && isInOutline(spots, [x, y])) {
			mostSum = sum;
			best = { at: [x, y], room: first };
		}
	}

	return best;
};

/** How much of the room in a piece its subject takes, and how much larger or smaller that makes it. */
const SUBJECT_SHARE = 0.86;
const SUBJECT_SCALES = { min: 0.62, max: 1.7 };

/**
 * How a pattern lies best behind a piece: its subject where there's most room, as large as that
 * holds, and one that's alike all over just as large as it looks its best.
 */
export const framedIn = (
	piece: Pick<TSlicePiece, "pattern" | "patternSize">,
	outline: TVec[],
	size: TSliceSize,
	by = 1,
): TSliceFrame | null => {
	const world = worldIn(piece.pattern);

	if (!world || outline.length < 3) {
		return null;
	}

	const { width, height } = piece.patternSize;
	const unit = Math.min(size.width, size.height) / FRAME_SIDE;
	const { at, room } = roomiestIn(outline);
	const { subject } = world;
	const reach = (subject?.reach ?? 0) * Math.min(width, height) * unit;
	const { min, max } = SUBJECT_SCALES;
	const scale = (reach > 0 ? clamp((room * SUBJECT_SHARE) / reach, min, max) : world.scale) * by;
	/** With the subject there at that size, or as near to it as the pattern reaches. */
	const laidAt = (large: number) => {
		const [x, y] = subject?.at ?? [0.5, 0.5];
		const wanted = {
			x: (at[0] + (0.5 - x) * width * large * unit) / size.width,
			y: (at[1] + (0.5 - y) * height * large * unit) / size.height,
			scale: large,
		};
		const laid = laidPattern({ ...piece, frame: wanted }, outline, size);
		const off = subject
			? distance([laid.x + x * width * laid.scale, laid.y + y * height * laid.scale], at)
			: 0;

		return { laid, off };
	};
	// Where the pattern ends too near its subject a little larger brings that into the piece.
	const sizes = subject ? [1, 1.12, 1.25, 1.4] : [1];
	const tried = sizes.map((larger) => laidAt(scale * larger));
	const best =
		tried.find(({ off }) => off < room * 0.35) ??
		tried.reduce((one, other) => (other.off < one.off - room * 0.1 ? other : one));

	return frameOfLaid(best.laid, piece, size);
};

const PIECE = SlicePieceSchema.omit({ id: true, pattern: true, color: true }).parse({});

/** A world as a piece, not framed yet. */
export const pieceWith = (
	world: ISliceWorld,
	palette: string[],
	ground: TSliceGround,
): Omit<TSlicePiece, "id"> => {
	const pattern = dressed(world, palette, ground);

	return { ...PIECE, color: pattern.colors[0], pattern };
};

const piecesIn = new Map<string, Omit<TSlicePiece, "id">>();
const MOST_PIECES_IN = 400;

/** A world as a piece in a picture's colors, the same one each time while they're the same. */
export const pieceIn = (
	slice: Pick<TSlice, "pieces">,
	world: ISliceWorld,
	ground: TSliceGround,
) => {
	const palette = paletteOf(slice);
	const key = [world.id, ground, ...palette].join();
	const known = piecesIn.get(key);

	if (known) {
		return known;
	}

	if (piecesIn.size >= MOST_PIECES_IN) {
		piecesIn.clear();
	}

	const piece = pieceWith(world, palette, ground);
	piecesIn.set(key, piece);

	return piece;
};

/** Which outlines meet a piece's, near enough, along more than a corner, or lie round it. */
const neighborsOf = ({ pieces, cuts }: IPlacedSlice, pieceId: string) => {
	const outline = pieces.find(({ piece }) => piece.id === pieceId)?.outline ?? [];
	const windows = cuts
		.filter(({ cut }) => cut.shape.kind === "round")
		.flatMap(({ cut }) => cut.parts)
		.flatMap(({ of, into }) => (of === pieceId ? [into] : into === pieceId ? [of] : []));

	return pieces.filter(
		(other) =>
			windows.includes(other.piece.id) ||
			(other.outline !== outline &&
				other.outline.filter((at) =>
					outline.some(
						(from, index) => farFromSide(at, from, outline[(index + 1) % outline.length]) < 2,
					),
				).length +
					outline.filter((at) =>
						other.outline.some(
							(from, index) =>
								farFromSide(at, from, other.outline[(index + 1) % other.outline.length]) < 2,
						),
					).length >
					1),
	);
};

/** Whether a world looks its best in a picture's colors. */
export const isFor = (world: ISliceWorld, slice: Pick<TSlice, "pieces">) =>
	!world.sets || world.sets.includes(colorSetIn(slice)?.id ?? "");

/**
 * A world to put beside others: none that's in the picture, nothing like its neighbors, and one the
 * largest of them looks its best beside.
 */
const worldBeside = (
	thrower: TThrower,
	slice: TSlice,
	beside: Pick<TSlicePiece, "pattern" | "color">[],
	ground: TSliceGround,
	{
		wantsHero = thrower.random() < 0.55,
		seen = new Set(),
	}: { wantsHero?: boolean; seen?: Set<ISliceWorld> } = {},
): ISliceWorld => {
	const there = slice.pieces.map(({ pattern }) => worldIn(pattern));
	const textures = beside.map(textureOf);
	const all = SLICE_WORLDS.filter(
		(one) =>
			!there.includes(one) &&
			isFor(one, slice) &&
			one[ground] &&
			!textures.includes(one.texture) &&
			!(one.texture === "city" && there.some((other) => other?.isBusy)) &&
			!(one.isBusy && textures.includes("city")),
	);
	const fitsIn = (free: ISliceWorld[]) => {
		const goesWith = (some: TSliceTexture[]) =>
			free.filter((one) => some.every((texture) => GOES_WITH[texture].includes(one.texture)));
		const withAll = goesWith(textures);

		return withAll.length > 0 ? withAll : goesWith(textures.slice(0, 1));
	};
	const unseen = fitsIn(all.filter((one) => !seen.has(one)));
	// Better one that's been seen than one that doesn't go with the rest.
	const fits = unseen.length > 0 ? unseen : fitsIn(all);
	const best = fits.filter((one) => one.isHero === wantsHero);
	const from = [best, fits, all, SLICE_WORLDS].find((ones) => ones.length > 0) ?? SLICE_WORLDS;

	return pickWorld(thrower, from);
};

/** How often the other side is the same pattern still, in other colors, where it's one that's flat and bold. */
const SAME_SHARE = 0.1;
const BOLD = new Set<TSliceTexture>(["bands", "tiles", "illusion"]);

/** The pattern a piece has, on the other ground, laid as it is so it goes on over the cut. */
const sameAcross = (slice: TSlice, piece: TSlicePiece): Omit<TSlicePiece, "id"> => {
	const from = colorsOfPiece(piece);
	const world = worldIn(piece.pattern);
	const pattern = world
		? dressed(world, paletteOf(slice), across(groundOf(piece)))
		: piece.pattern && recolored(piece.pattern, from, [...from].reverse());

	return { ...piece, pattern };
};

/**
 * What a cut that starts in a piece opens, whatever its line: so it can be made ahead, and is there
 * as the line is drawn. The same seed gives the same.
 */
export const nextIn = (
	slice: TSlice,
	pieceId: string,
	seed: number,
	chosen: ISliceWorld | null = null,
	/** Those it passes over while there are others. */
	seen = new Set<ISliceWorld>(),
): Omit<TSlicePiece, "id"> => {
	const thrower = throwerOf(seed);
	const chance = thrower.random();
	const piece = slice.pieces.find(({ id }) => id === pieceId) ?? slice.pieces[0];

	if (!chosen && piece.pattern && chance < SAME_SHARE && BOLD.has(textureOf(piece))) {
		return sameAcross(slice, piece);
	}

	if (chosen && chosen === worldIn(piece.pattern)) {
		return sameAcross(slice, piece);
	}

	const ground = across(groundOf(piece));
	const others = slice.pieces.filter(({ id }) => id !== piece.id);
	const beside = [piece, ...others.slice(-1)];
	// Of three together, one at least is quiet.
	const isCrowded = beside.length > 1 && beside.every(({ pattern }) => worldIn(pattern)?.isHero);
	const world =
		chosen ??
		worldBeside(thrower, slice, beside, ground, {
			...(isCrowded && { wantsHero: false }),
			seen,
		});

	return pieceWith(world, paletteOf(slice), ground);
};

/** The picture with a cut through it, and what the seed, or whoever chose it, opens on its other side. */
export const cutThrough = (
	slice: TSlice,
	plan: ICutPlan,
	seed: number,
	{
		idOf = newId,
		next = nextIn(slice, plan.of[0], seed),
	}: {
		idOf?: (at: number) => string;
		next?: Omit<TSlicePiece, "id">;
	} = {},
): TSlice => {
	// Through several pieces it's the same behind each, so the cut opens one place and not several.
	const others = plan.of.map((_, at) => ({ ...next, id: idOf(at) }));
	const cut = withCut(slice, idOf(-1), plan, others);
	const made = new Set(others.map(({ id }) => id));
	const opened = placedTight(cut).pieces.filter(({ piece }) => made.has(piece.id));
	const largest = opened.reduce((one, other) =>
		areaOf(other.outline) > areaOf(one.outline) ? other : one,
	);
	// What goes on over the cut lies as it did.
	const frame = next.frame ?? framedIn(largest.piece, largest.outline, slice);

	return withGround({
		...cut,
		pieces: cut.pieces.map((piece) => (made.has(piece.id) ? { ...piece, frame } : piece)),
	});
};

/** How often one made by hand comes up among the random. */
const COMPOSED_SHARE = 0.1;

/** How a random picture is cut: each line from one place to another, in shares, for one that's wide. */
const LAYOUTS: {
	share: number;
	isForWide?: boolean;
	hasWindow?: boolean;
	linesOf: (thrower: TThrower) => [TVec, TVec, TCutShape?][];
}[] = [
	{
		share: 0.5,
		linesOf: ({ between }) => {
			const [middle, lean] = [between(0.44, 0.58), between(0.1, 0.19)];

			return [
				[
					[middle + lean, 0],
					[middle - lean, 1],
				],
			];
		},
	},
	{
		// Along it, which leaves two long strips of a tall one.
		share: 0.12,
		isForWide: true,
		linesOf: ({ between }) => {
			const [middle, lean] = [between(0.46, 0.56), between(0.1, 0.18)];

			return [
				[
					[0, middle + lean],
					[1, middle - lean],
				],
			];
		},
	},
	{
		// One up against another.
		share: 0.26,
		linesOf: ({ between }) => {
			const [top, foot] = [between(0.55, 0.66), between(0.38, 0.48)];
			const at = between(0.42, 0.58);

			return [
				[
					[top, 0],
					[foot, 1],
				],
				[
					[top + (foot - top) * at, at],
					[1, at + between(-0.18, 0.18)],
				],
			];
		},
	},
	{
		// One long bow from side to side.
		share: 0.2,
		linesOf: ({ between, random }) => {
			const [middle, lean] = [between(0.44, 0.56), between(0.02, 0.16)];
			const bulge = between(0.12, 0.24) * (random() < 0.5 ? -1 : 1);

			return [
				[
					[middle + lean - bulge * 0.35, 0],
					[middle - lean - bulge * 0.35, 1],
					{ kind: "bent", bulge },
				],
			];
		},
	},
	{
		// A round window in the middle of it, or nearly.
		share: 0.18,
		hasWindow: true,
		linesOf: ({ between }) => {
			const [x, y, radius] = [between(0.42, 0.62), between(0.47, 0.53), between(0.3, 0.4)];

			return [[[x, y], [x, y - radius], { kind: "round" }]];
		},
	},
	{
		// A band across it.
		share: 0.12,
		linesOf: ({ between }) => {
			const lean = between(0.07, 0.13);
			const [left, right] = [between(0.31, 0.37), between(0.65, 0.71)];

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
];

/** A place given for a wide picture, in one of any shape: a tall one is the same lying down. */
const placeIn =
	({ width, height }: TSliceSize, [flipsX, flipsY] = [false, false]) =>
	([x, y]: TVec): TVec => {
		const [along, down]: TVec = [flipsX ? 1 - x : x, flipsY ? 1 - y : y];

		return height > width ? [down * width, along * height] : [along * width, down * height];
	};

const idFrom = (slice: TSlice) => (at: number) =>
	at < 0 ? `cut-${slice.cuts.length + 1}` : `piece-${slice.pieces.length + at + 1}`;

/** The pieces framed anew, each for the outline it has now. */
const framedAll = (slice: TSlice): TSlice => {
	const outlines = new Map(
		placedTight(slice).pieces.map(({ piece, outline }) => [piece.id, outline]),
	);

	return {
		...slice,
		pieces: slice.pieces.map((piece) => ({
			...piece,
			frame: framedIn(piece, outlines.get(piece.id) ?? [], slice),
		})),
	};
};

/** Whether nothing's lost where a window lies over the middle of a world. */
const isAlikeAllOver = ({ subject, texture }: ISliceWorld) => !subject || texture === "flowers";

/** What's seen through a window in the middle of a picture: a world with something in the middle of it. */
const inWindow = (slice: TSlice, seed: number, lately: Set<ISliceWorld>) => {
	const [round] = slice.pieces;
	const ground = across(groundOf(round));
	const seen = SLICE_WORLDS.filter(
		(one) =>
			!isAlikeAllOver(one) &&
			isFor(one, slice) &&
			one[ground] &&
			GOES_WITH[textureOf(round)].includes(one.texture),
	);

	return pieceWith(pickWorld(throwerOf(seed), orAll(seen, lately)), paletteOf(slice), ground);
};

/** One throw: a hero, cut once or twice, or null where a cut spoils it. */
const thrownSlice = (
	thrower: TThrower,
	size: TSliceSize,
	gap: number,
	seen: Set<ISliceWorld>,
): TSlice | null => {
	const { random, pick } = thrower;
	const set = pick(SLICE_COLORS);
	const layouts = LAYOUTS.filter(({ isForWide }) => !isForWide || size.width > size.height);
	let left = random() * layouts.reduce((sum, { share }) => sum + share, 0);
	const layout =
		layouts.find(({ share }) => {
			left -= share;

			return left < 0;
		}) ?? layouts[0];
	const heroes = SLICE_WORLDS.filter(
		(one) =>
			(layout.hasWindow ? isAlikeAllOver(one) : one.isHero) &&
			(!one.sets || one.sets.includes(set.id)),
	);
	const hero = pickWorld(thrower, orAll(heroes, seen));
	const ground: TSliceGround = hero.light && random() < 0.35 ? "light" : "dark";
	let slice: TSlice = {
		...size,
		gap,
		ground: { color: set.colors[0] },
		cuts: [],
		pieces: [{ ...pieceWith(hero, set.colors, ground), id: "piece-1" }],
	};
	const placeOf = placeIn(size, [random() < 0.5, random() < 0.5]);

	for (const [one, other, shape] of layout.linesOf(thrower)) {
		const [from, to] = [placeOf(one), placeOf(other)];
		// A window is given by its middle and how far it reaches.
		const start = shape?.kind === "round" ? sub(scale(from, 2), to) : from;
		const plan = planCut(slice, start, to, { isStrict: true, shape });
		const seed = Math.floor(random() * 1e6);

		if (!plan) {
			return null;
		}

		const next = layout.hasWindow
			? inWindow(slice, seed, seen)
			: nextIn(slice, plan.of[0], seed, null, seen);
		slice = cutThrough(slice, plan, seed, { idOf: idFrom(slice), next });
	}

	return framedAll(slice);
};

/** Enough that one of them comes out right for any seed. */
const MOST_THROWS = 60;

/** Each two worlds that are in a picture together. */
const pairsIn = ({ pieces }: TSlice) => {
	const ids = pieces.map(({ pattern }) => worldIn(pattern)?.id ?? "").sort();

	return ids.flatMap((one, at) => ids.slice(at + 1).map((other) => `${one}+${other}`));
};

/** A world that's been seen is in none of the next so many pictures, as long as there are others. */
export const RESTS = 5;

const seenIn = (lately: TSlice[]) =>
	new Set(
		lately
			.slice(-RESTS)
			.flatMap(({ pieces }) =>
				pieces.map(({ pattern }) => worldIn(pattern)).filter((world) => world !== null),
			),
	);

/**
 * How much of a picture was seen in one of `lately` (the last of them last): the share of it that's a
 * world of the last few, and a little for each two that were together in any of them. 0 for none.
 */
export const seenAgain = (lately: TSlice[]) => {
	const pairs = new Set(lately.flatMap(pairsIn));
	const seen = seenIn(lately);

	return (slice: TSlice) => {
		const again = placedTight(slice).pieces.reduce((sum, { piece, outline }) => {
			const world = worldIn(piece.pattern);

			return world && seen.has(world) ? sum + areaOf(outline) : sum;
		}, 0);

		return (
			again / (slice.width * slice.height) +
			pairsIn(slice).filter((one) => pairs.has(one)).length * 0.01
		);
	};
};

/**
 * A whole picture at random: the first throw whose cuts leave no slivers, with nothing in it that
 * was seen in the last few of `lately`, and no two worlds together that any of it had. Where there's
 * no such picture, the one where the least is seen again.
 */
export const randomSlice = (
	seed: number,
	{
		size,
		gap = SLICE_GAPS.thin,
		lately = [],
	}: { size: TSliceSize; gap?: number; lately?: TSlice[] },
): TSlice => {
	const thrower = throwerOf(seed);
	const { random } = thrower;
	const again = seenAgain(lately);
	const seen = seenIn(lately);
	const isComposed = random() < COMPOSED_SHARE;
	let best: { slice: TSlice; again: number } | null = null;

	for (let at = 0; at < MOST_THROWS; at++) {
		const thrown =
			isComposed && at < COMPOSED.length
				? composedSlice(Math.floor(random() * COMPOSED.length), size, {
						gap,
						flips: [random() < 0.5, random() < 0.5],
					})
				: thrownSlice(thrower, size, gap, seen);

		if (!thrown) {
			continue;
		}

		const share = again(thrown);

		if (share === 0) {
			return thrown;
		}

		if (!best || share < best.again) {
			best = { slice: thrown, again: share };
		}
	}

	return best?.slice ?? composedSlice(0, size, { gap });
};

/** A picture made by hand: what's in its pieces, each on which ground, and its cuts as a wide picture has them. */
interface IComposed {
	set: string;
	pieces: [world: string, ground: TSliceGround][];
	/** Each through one piece, whose right becomes the next. */
	cuts: { of: number; line: [number, number, number, number]; shape: TCutShape }[];
}

const composed = (
	set: string,
	pieces: IComposed["pieces"],
	...cuts: [number, number, number, number, TCutShape?][]
): IComposed => ({
	set,
	pieces,
	cuts: cuts.map(([a, b, c, d, shape = { kind: "straight" }]) => ({
		of: 0,
		line: [a, b, c, d],
		shape,
	})),
});

export const COMPOSED: IComposed[] = [
	composed(
		"dusk",
		[
			["downtown", "dark"],
			["sundown", "dark"],
		],
		[0.68, 0, 0.34, 1],
	),
	composed(
		"coral",
		[
			["chain", "light"],
			["vine", "dark"],
		],
		[0.4, 0, 0.66, 1],
	),
	composed(
		"ink",
		[
			["shell", "light"],
			["star", "dark"],
		],
		[0.6, 0, 0.42, 1],
	),
	composed(
		"neon",
		[
			["highlands", "dark"],
			["maze", "dark"],
		],
		[0, 0.7, 1, 0.38],
	),
	composed(
		"sea",
		[
			["lake", "dark"],
			["drapes", "light"],
		],
		[0.3, 0, 0.62, 1],
	),
	composed(
		"gold",
		[
			["ribbons", "dark"],
			["wildflowers", "light"],
			["sun", "dark"],
		],
		[0.62, 0, 0.46, 1],
		[0.55, 0.45, 1, 0.62],
	),
	composed(
		"neon",
		[
			["towers", "dark"],
			["whirl", "light"],
		],
		[0.36, 0, 0.6, 1],
	),
	composed(
		"ice",
		[
			["clouds", "light"],
			["grid", "dark"],
		],
		[0, 0.36, 1, 0.66],
	),
	composed(
		"signal",
		[
			["geode", "dark"],
			["blocks", "dark"],
			["swell", "light"],
		],
		[0.64, 0, 0.38, 1],
		[0.5, 0.5, 1, 0.36],
	),
	composed(
		"plum",
		[
			["rosette", "dark"],
			["patchwork", "dark"],
		],
		[0.66, 0, 0.44, 1],
	),
	composed(
		"ember",
		[
			["ranges", "dark"],
			["timepiece", "light"],
		],
		[0.28, 0, 0.5, 1],
	),
	composed(
		"forest",
		[
			["moon", "dark"],
			["shell", "light"],
		],
		[0.7, 0, 0.4, 1],
	),
	composed(
		"coral",
		[
			["drapes", "dark"],
			["sundown", "light"],
		],
		[0.27, 0.5, 0.73, 0.5, { kind: "round" }],
	),
	composed(
		"signal",
		[
			["towers", "dark"],
			["clouds", "light"],
		],
		[0.64, 0, 0.46, 1, { kind: "bent", bulge: 0.2 }],
	),
	composed(
		"gold",
		[
			["patchwork", "dark"],
			["planets", "light"],
		],
		[0.27, 0.5, 0.73, 0.5, { kind: "round" }],
	),
	composed(
		"plum",
		[
			["highlands", "dark"],
			["whirl", "light"],
		],
		[0, 0.62, 1, 0.52, { kind: "bent", bulge: 0.14 }],
	),
	composed(
		"neon",
		[
			["rush", "dark"],
			["whirl", "light"],
			["moon", "dark"],
		],
		[0.62, 0, 0.4, 1],
		[0.3, 0.5, 0.7, 0.5, { kind: "round" }],
	),
	composed(
		"dusk",
		[
			["vine", "dark"],
			["shell", "light"],
		],
		[0.28, 0.5, 0.72, 0.5, { kind: "round" }],
	),
];

/** One of the pictures made by hand, in a picture of any shape, or as a mirror has it. */
export const composedSlice = (
	which: number,
	size: TSliceSize,
	{
		gap = SLICE_GAPS.thin,
		flips = [false, false],
	}: { gap?: number; flips?: [boolean, boolean] } = {},
): TSlice => {
	const { set, pieces, cuts } = COMPOSED[which % COMPOSED.length];
	const { colors } = SLICE_COLORS.find(({ id }) => id === set) ?? SLICE_COLORS[0];
	const placeOf = placeIn(size, flips);
	const isTurned = size.height > size.width !== (flips[0] !== flips[1]);

	return framedAll({
		width: size.width,
		height: size.height,
		gap,
		ground: { color: colors[0] },
		pieces: pieces.map(([id, ground], at) => ({
			...pieceWith(SLICE_WORLDS.find((one) => one.id === id) ?? SLICE_WORLDS[0], colors, ground),
			id: `piece-${at + 1}`,
		})),
		cuts: cuts.map(({ of, line: [a, b, c, d], shape }, at) => {
			const line = [placeOf([a, b]), placeOf([c, d])];
			// Lying down or in a mirror, a line's right is its left.
			const [from, to] = isTurned ? [line[1], line[0]] : line;

			return {
				id: `cut-${at + 1}`,
				shape,
				from: asShares(from, size),
				to: asShares(to, size),
				parts: [{ of: `piece-${of + 1}`, into: `piece-${at + 2}` }],
			};
		}),
	});
};

/**
 * A cut in a picture of another shape: an arc bows through the same places as far as it can, and a
 * window stays as large beside its shorter side. `by` is how much of either is kept.
 */
const cutInSize = (
	cut: TSliceCut,
	before: TSliceSize,
	size: TSliceSize,
	by = 1,
	aside: TVec = [0, 0],
	/** For an arc that can't bow as far, how much of that it's moved instead, so its top stays put. */
	along = 0,
): TSliceCut => {
	const [from, to] = [onPicture(cut.from, before), onPicture(cut.to, before)];
	const middle = onPicture(lerpVec(cut.from, cut.to, 0.5), size);

	if (cut.shape.kind === "straight") {
		return cut;
	}

	if (cut.shape.kind === "bent") {
		const top = courseOf([from, to], cut.shape.bulge).at(distance(from, to) / 2);
		const [start, end] = [onPicture(cut.from, size), onPicture(cut.to, size)];
		const way = sub(end, start);
		const high = cross(way, sub(onPicture(asShares(top, before), size), start)) / dot(way, way);
		const kept = clamp(high * by, -MOST_BULGE, MOST_BULGE);
		const shift = scale([-way[1], way[0]], (high - kept) * along);

		return {
			...cut,
			from: asShares(add(start, shift), size),
			to: asShares(add(end, shift), size),
			shape: shapeOfBulge(kept),
		};
	}

	const short = Math.min(size.width, size.height);
	const radius = ((distance(from, to) / 2) * short * by) / Math.min(before.width, before.height);
	const [x, y] = add(middle, scale(aside, short));
	const [atX, atY] = [
		clamp(x, radius, size.width - radius),
		clamp(y, radius, size.height - radius),
	];

	return {
		...cut,
		from: asShares([atX - radius, atY], size),
		to: asShares([atX + radius, atY], size),
	};
};

/** How much of what an arc's bow loses it's moved by, first the least. */
const MOVED_ARCS = [0, 1, 0.5];
/** How much of the arcs' bow and of the windows' size is kept in another shape, where all of it loses a piece. */
const BOWS = [1, 0.75, 0.5, 0.25, 0];
const WINDOWS = [1, 0.8, 0.6, 0.45];
/** Where else a window goes if that isn't enough, as shares of the picture's shorter side. */
const ASIDE: TVec[] = [0.08, 0.16, 0.26].flatMap((far) =>
	Array.from({ length: 8 }, (_, at): TVec => {
		const angle = (at * Math.PI) / 4;

		return [Math.cos(angle) * far, Math.sin(angle) * far];
	}),
);
/** What's large enough of a piece in a picture of another shape, beside the least one that's cut. */
const ENOUGH_IN_SIZE = 0.5;
/** Less than this of one and it's as good as gone. */
const GONE = 0.05;

/** The cuts in a picture of another shape, as they were, or as near to it as leaves every piece there. */
const cutsInSize = (slice: TSlice, size: TSliceSize): TSliceCut[] => {
	const enough = Math.min(ENOUGH_IN_SIZE, leastOf(slice));
	const has = (kind: TCutShape["kind"]) => slice.cuts.some(({ shape }) => shape.kind === kind);
	const windows = has("round") ? WINDOWS : [1];
	const ways = (has("bent") ? BOWS : [1]).flatMap((bow) =>
		(has("bent") ? MOVED_ARCS : [0]).flatMap((along) =>
			windows.map((wide) => ({ bow, along, wide, aside: [0, 0] as TVec })),
		),
	);
	const others = has("round")
		? [0.8, 0.45].flatMap((wide) => ASIDE.map((aside) => ({ bow: 1, along: 1, wide, aside })))
		: [];
	let best = { least: -1, cuts: slice.cuts };

	for (const [at, { bow, along, wide, aside }] of [...ways, ...others].entries()) {
		if (at >= ways.length && best.least > GONE) {
			break;
		}

		const cuts = slice.cuts.map((cut) =>
			cutInSize(cut, slice, size, cut.shape.kind === "round" ? wide : bow, aside, along),
		);
		const least = leastOf({ ...slice, ...size, cuts });

		if (least > best.least) {
			best = { least, cuts };
		}

		if (least >= enough) {
			break;
		}
	}

	return best.cuts;
};

/** Each pattern as it lies by itself for the outline it has now, but for those moved by hand. */
export const inSize = (slice: TSlice, { width, height }: TSliceSize): TSlice => {
	const own = framedAll(slice);
	const sized = {
		...slice,
		width,
		height,
		cuts: cutsInSize(slice, { width, height }),
	};
	const framed = framedAll(sized);

	return {
		...sized,
		pieces: slice.pieces.map((piece, at) =>
			JSON.stringify(piece.frame) === JSON.stringify(own.pieces[at].frame)
				? framed.pieces[at]
				: piece,
		),
	};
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

/** The orders four colors can be given to any pattern in, by their places from dark to light. */
const ORDERS = [
	[0, 1, 2, 3],
	[3, 2, 1, 0],
	[3, 1, 2, 0],
	[0, 3],
	[3, 0],
	[0, 2, 3],
	[3, 2, 0],
	[2, 3],
	[3, 2],
	[1, 3],
	[3, 1],
	[0, 2],
	[2, 0],
	[1, 2],
];

/** The colors a piece can take: its own pattern's looks first, then others of the picture's set. */
export const colorChoicesOf = (slice: TSlice, piece: TSlicePiece): string[][] => {
	const palette = paletteOf(slice);

	if (!piece.pattern) {
		return palette.map((color) => [color]);
	}

	const world = worldIn(piece.pattern);
	const orders = [world?.dark, world?.light, ...ORDERS].filter((order) => order !== undefined);
	const chosen = new Map(orders.map((order) => [order.join(), order.map((at) => palette[at])]));

	return [...chosen.values()];
};

export const withPiece = (slice: TSlice, piece: TSlicePiece): TSlice => ({
	...slice,
	pieces: slice.pieces.map((one) => (one.id === piece.id ? piece : one)),
});

/** A piece in other colors of the set. */
export const inColors = (piece: TSlicePiece, colors: string[]): TSlicePiece =>
	piece.pattern
		? {
				...piece,
				color: colors[0],
				pattern: { ...piece.pattern, colors, colorShares: [], lineColor: null },
			}
		: { ...piece, color: colors[0] };

/** The outline a piece has with no gap. */
const outlineOf = (slice: TSlice, pieceId: string) =>
	placedTight(slice).pieces.find(({ piece }) => piece.id === pieceId)?.outline ?? [];

/** A piece with another world behind it, framed for its outline, or none for a plain color. */
export const withWorld = (
	slice: TSlice,
	piece: TSlicePiece,
	world: ISliceWorld | null,
	ground: TSliceGround = groundOf(piece),
): TSlicePiece => {
	if (!world) {
		return { ...piece, pattern: null, color: colorsOfPiece(piece)[0], frame: null };
	}

	const next = { ...pieceWith(world, paletteOf(slice), ground), id: piece.id };

	return { ...next, frame: framedIn(next, outlineOf(slice, piece.id), slice) };
};

/** A piece with the pattern of the one it was cut from, in other colors, going on over the cut. */
export const matchedPiece = (slice: TSlice, piece: TSlicePiece): TSlicePiece | null => {
	const placed = placedTight(slice);
	const beside = neighborsOf(placed, piece.id).find(
		(one) => one.piece.id !== piece.id && one.piece.pattern,
	);

	return beside ? { ...sameAcross(slice, beside.piece), id: piece.id } : null;
};

/** Another world behind a piece, that goes with what's round it. */
export const anotherPiece = (slice: TSlice, piece: TSlicePiece, seed: number): TSlicePiece => {
	const thrower = throwerOf(seed);
	const placed = placedTight(slice);
	const round = neighborsOf(placed, piece.id)
		.sort((one, other) => areaOf(other.outline) - areaOf(one.outline))
		.map((one) => one.piece);
	const ground = round.length > 0 ? across(groundOf(round[0])) : groundOf(piece);

	return withWorld(slice, piece, worldBeside(thrower, slice, round, ground), ground);
};

/** A pattern of someone's own, uncut, in a picture of its size. */
export const uncut = (pattern: TPatternSettings, size: TSliceSize): TSlice =>
	withGround({
		...size,
		gap: SLICE_GAPS.thin,
		ground: { color: "#0e0e0f" },
		cuts: [],
		pieces: [
			{
				...PIECE,
				id: "piece-1",
				// A tile that repeats has no crop, whatever it was cropped to before it did.
				pattern: { ...pattern, crop: cropOf(pattern) ?? WHOLE_PATTERN },
				patternSize: { width: size.width, height: size.height },
				// As the generator shows it, where it leaves its ground bare.
				color: BackgroundSchema.parse({}).color,
			},
		],
	});

export const nameOfSlice = ({ pieces }: Pick<TSlice, "pieces">) => {
	const names = [...new Set(pieces.map(nameOfPiece))];

	return names.length === 1 ? `${names[0]}, cut` : names.slice(0, 3).join(" and ");
};
