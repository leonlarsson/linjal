import { areaOf, type TSliceSize } from "#/doc/slice/pieceOutlines";
import { placedTight } from "#/doc/slice/placedSlice";
import { planCut } from "#/doc/slice/planningCut";
import { SLICE_GAPS, type TCutShape, type TSlice } from "#/doc/slice/sliceSchema";
import { scale, sub, type TVec } from "#/lib/math";

import { cutThrough } from "./cutThrough";
import { across, groundOf, paletteOf, SLICE_COLORS, type TSliceGround } from "./sliceColors";
import {
	GOES_WITH,
	isFor,
	nextIn,
	orAll,
	pickWorld,
	pieceWith,
	type TThrower,
	textureOf,
	throwerOf,
	worldIn,
} from "./slicePieces";
import { COMPOSED, composedSlice, framedAll, placeIn } from "./slicesComposed";
import { type ISliceWorld, SLICE_WORLDS } from "./sliceWorlds";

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
		share: 0.18,
		hasWindow: true,
		linesOf: ({ between }) => {
			const [x, y, radius] = [between(0.42, 0.62), between(0.47, 0.53), between(0.3, 0.4)];

			return [[[x, y], [x, y - radius], { kind: "round" }]];
		},
	},
	{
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

const idFrom = (slice: TSlice) => (at: number) =>
	at < 0 ? `cut-${slice.cuts.length + 1}` : `piece-${slice.pieces.length + at + 1}`;

/** Whether nothing's lost where a window lies over the middle of a world. */
const isAlikeAllOver = ({ subject, texture }: ISliceWorld) => !subject || texture === "flowers";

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

const MOST_THROWS = 60;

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
 * How much of a picture was seen in one of `lately`.
 * 0 for none.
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
 * A whole picture at random.
 * Where there's no such picture, the one where the least is seen again.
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
