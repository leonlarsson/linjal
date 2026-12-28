import { asShares, type TSliceSize } from "#/doc/slice/pieceOutlines";
import { placedTight } from "#/doc/slice/placedSlice";
import { SLICE_GAPS, type TCutShape, type TSlice } from "#/doc/slice/sliceSchema";
import { type TVec } from "#/lib/math";

import { SLICE_COLORS, type TSliceGround } from "./sliceColors";
import { framedIn, pieceWith } from "./slicePieces";
import { SLICE_WORLDS } from "./sliceWorlds";

export const placeIn =
	({ width, height }: TSliceSize, [flipsX, flipsY] = [false, false]) =>
	([x, y]: TVec): TVec => {
		const [along, down]: TVec = [flipsX ? 1 - x : x, flipsY ? 1 - y : y];

		return height > width ? [down * width, along * height] : [along * width, down * height];
	};

export const framedAll = (slice: TSlice): TSlice => {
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

interface IComposed {
	set: string;
	pieces: [world: string, ground: TSliceGround][];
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
