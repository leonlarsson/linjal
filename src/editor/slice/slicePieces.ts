import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { type TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { type TPatternSettings } from "#/doc/patterns/patternSchema";
import { cropOf, WHOLE_PATTERN } from "#/doc/patterns/shared/crop";
import { BackgroundSchema } from "#/doc/schema";
import { frameOfLaid, laidPattern } from "#/doc/slice/laidPattern";
import { areaOf, isInOutline, type TSliceSize } from "#/doc/slice/pieceOutlines";
import { type IPlacedSlice, placedTight } from "#/doc/slice/placedSlice";
import {
	FRAME_SIDE,
	SLICE_GAPS,
	SlicePieceSchema,
	type TSlice,
	type TSliceFrame,
	type TSlicePiece,
} from "#/doc/slice/sliceSchema";
import { clamp, distance, dot, seededRandom, sub, type TVec } from "#/lib/math";

import {
	across,
	colorSetIn,
	colorsOfPiece,
	dressed,
	groundOf,
	isLike,
	ORDERS,
	paletteOf,
	recolored,
	type TSliceGround,
	withGround,
} from "./sliceColors";
import { type ISliceWorld, SLICE_WORLDS, settingsOfWorld, type TSliceTexture } from "./sliceWorlds";

/** What a pattern is but for its colors. */
const shapeOf = (pattern: TPatternSettings) =>
	JSON.stringify({ ...pattern, colors: [], colorShares: [], lineColor: null });

/** The one put forward that a pattern is; none for one of the generator's own. */
export const worldIn = (pattern: TPatternSettings | null): ISliceWorld | null => {
	if (!pattern) {
		return null;
	}

	const like = SLICE_WORLDS.filter((one) => isLike(settingsOfWorld(one), pattern));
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

export const textureOf = ({ pattern }: Pick<TSlicePiece, "pattern">): TSliceTexture =>
	pattern ? (worldIn(pattern)?.texture ?? TEXTURES[pattern.kind] ?? "tiles") : "bands";

export const GOES_WITH: Record<TSliceTexture, TSliceTexture[]> = {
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

export const throwerOf = (seed: number) => {
	const random = seededRandom(seed * 2654435761 + 41);
	random();

	return {
		random,
		pick: <T>(from: readonly T[]) => from[Math.floor(random() * from.length)],
		between: (low: number, high: number) => low + random() * (high - low),
	};
};

export type TThrower = ReturnType<typeof throwerOf>;

export const orAll = (worlds: ISliceWorld[], seen: Set<ISliceWorld>) => {
	const others = worlds.filter((one) => !seen.has(one));

	return others.length > 0 ? others : worlds;
};

/** One of these, by what it's made of first, or the many of one kind would crowd out the rest. */
export const pickWorld = ({ random, pick }: TThrower, from: ISliceWorld[]): ISliceWorld => {
	const textures = [...new Set(from.map((one) => one.texture))];
	let left = random() * textures.reduce((sum, one) => sum + WEIGHTS[one], 0);
	const texture =
		textures.find((one) => {
			left -= WEIGHTS[one];

			return left < 0;
		}) ?? textures[0];

	return pick(from.filter((one) => one.texture === texture));
};

const LOOKED = 28;

const MOST_SIDES = 32;

const farFromSide = (at: TVec, from: TVec, to: TVec) => {
	const way = sub(to, from);
	const share = clamp(dot(sub(at, from), way) / Math.max(dot(way, way), 1e-6), 0, 1);

	return distance(at, [from[0] + way[0] * share, from[1] + way[1] * share]);
};

const roomiestIn = (outline: TVec[]): { at: TVec; room: number } => {
	const xs = outline.map(([x]) => x);
	const ys = outline.map(([, y]) => y);
	const [left, top] = [Math.min(...xs), Math.min(...ys)];
	const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
	const every = Math.ceil(outline.length / MOST_SIDES);
	const spots = outline.filter((_, index) => index % every === 0);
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

const SUBJECT_SHARE = 0.86;

const SUBJECT_SCALES = { min: 0.62, max: 1.7 };

/** How a pattern lies best behind a piece: its subject where there's most room. */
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
 * What a cut that starts in a piece opens, whatever its line.
 * So it can be made ahead, and is there as the line is drawn.
 * The same seed gives the same.
 */
export const nextIn = (
	slice: TSlice,
	pieceId: string,
	seed: number,
	chosen: ISliceWorld | null = null,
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
	const isCrowded = beside.length > 1 && beside.every(({ pattern }) => worldIn(pattern)?.isHero);
	const world =
		chosen ??
		worldBeside(thrower, slice, beside, ground, {
			...(isCrowded && { wantsHero: false }),
			seen,
		});

	return pieceWith(world, paletteOf(slice), ground);
};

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
