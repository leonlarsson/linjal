import { newShapeOf, rectShape } from "#/doc/makers";
import { type TPoint, type TShape } from "#/doc/schema/shape";
import { lightnessOf, shade, withAlpha } from "#/lib/color";
import { addTo } from "#/lib/maps";
import { clamp, distance, lerpVec, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { middleOf, withinBox } from "../shared/outlines";
import { NO_STROKE, numberedIds } from "../shared/outlinesShape";
import { throwOfId } from "../shared/shares";

import { gatherLines, type ILines, linesShape } from "./clothLines";
import {
	boxOf,
	insideBox,
	insideOf,
	middleOfOutline,
	noiseOf,
	sidesOf,
	type TBox,
} from "./clothOutlines";
import { type IPiece, THROWS_APART } from "./clothPieces";

const isDarkCloth = (color: string) => lightnessOf(color) < 0.6;

const clothColorOf = (piece: IPiece, { colors, sashiko }: TPattern) => {
	const color = colors[piece.clothColor];
	const amount = piece.shadeStep * sashiko.shadeVariation;

	return amount === 0 ? color : shade(color, amount * (isDarkCloth(color) ? 0.055 : -0.032));
};

/** How the cloth's own threads lie, in px: from one to the next. */
const weavePitchOf = (size: number) => clamp(size * 0.022, 2, 8);

/** What's drawn of the cloth, in order: its pieces, what shows on them, and what covers it all. */
export const clothShapes = (
	options: TPattern,
	pieces: IPiece[],
	{ size, thread }: { size: number; thread: number },
	groupId: string,
): TShape[] => {
	const { box, sashiko } = options;
	const patches = pieces.filter((piece) => !piece.isMend);
	const lots = sashiko.mends.map((_, i) => pieces.filter((piece) => piece.layer === i + 1));

	return [
		...(patches.length > 1
			? [
					...colorsOfCloth(patches, "Cloth", options, groupId),
					...stripesOf(patches, size, options, groupId),
					...seamShades(patches, "Seams", thread, options, groupId),
				]
			: []),
		...lots.flatMap((mends) => [
			...seamShades(mends, "Mends' shade", thread, options, groupId),
			...frayOf(mends, size, options, groupId),
			...colorsOfCloth(mends, "Mends", options, groupId),
			...stripesOf(mends, size, options, groupId),
		]),
		...(sashiko.weaveStrength > 0 ? weaveOf(size, options, groupId) : []),
		...(sashiko.fadeStrength > 0 ? [fadeOf(box, options, groupId)] : []),
	];
};

/** Outlines as one shape, each with points of its own even where they touch. */
const outlinesApart = (
	name: string,
	groupId: string,
	outlines: TVec[][],
	box: TBox,
	look: Pick<Partial<TShape>, "fill"> & { stroke: object },
): TShape => {
	const idOf = numberedIds("c");
	const rings = outlines.map((outline) =>
		outline.map(([x, y]): TPoint => ({ id: idOf(), x, y, isDot: false, cornerRadius: null })),
	);

	return newShapeOf({
		name,
		groupId,
		origin: middleOf(box),
		points: rings.flat(),
		edges: rings.flatMap((ring) =>
			ring.map((point, i) => ({ id: idOf(), a: point.id, b: ring[(i + 1) % ring.length].id })),
		),
		...look,
	} as Partial<TShape>);
};

/**
 * An outline a hair smaller, so it has no place in common with the one beside it.
 * A corner inside that one would make it a hole there, and the piece would be missing.
 */
const pulledIn = (outline: TVec[]): TVec[] => {
	const middle = middleOfOutline(outline);

	return outline.map((at) => {
		const away = distance(at, middle);

		return away < 0.1 ? at : lerpVec(at, middle, 0.04 / away);
	});
};

const colorsOfCloth = (
	pieces: IPiece[],
	name: string,
	options: TPattern,
	groupId: string,
): TShape[] => {
	const byColor = new Map<string, TVec[][]>();

	for (const piece of pieces) {
		const outline = withinBox(piece.outline, options.box);

		if (outline.length >= 3) {
			addTo(byColor, clothColorOf(piece, options), pulledIn(outline));
		}
	}

	return [...byColor].map(([color, outlines]) =>
		outlinesApart(name, groupId, outlines, options.box, {
			fill: { kind: "solid", color },
			// Over the hair between two pieces, where the cloth under them would show as a line.
			stroke: { enabled: true, paint: { kind: "solid", color }, width: 0.8, join: "miter" },
		}),
	);
};

const seamShades = (
	pieces: IPiece[],
	name: string,
	thread: number,
	{ box, sashiko }: TPattern,
	groupId: string,
): TShape[] => {
	const outlines = pieces
		.map((piece) => withinBox(piece.outline, box))
		.filter((outline) => outline.length >= 3);

	if (outlines.length === 0 || sashiko.relief === 0) {
		return [];
	}

	return [
		{ width: thread * 2.6, strength: 0.12 },
		{ width: thread * 0.7, strength: 0.34 },
	].map(({ width, strength }) =>
		outlinesApart(name, groupId, outlines, box, {
			fill: null,
			stroke: {
				enabled: true,
				paint: {
					kind: "solid",
					color: withAlpha("#000000", strength * (0.35 + sashiko.relief * 0.65)),
				},
				width,
				join: "round",
			},
		}),
	);
};

const stripesOf = (pieces: IPiece[], size: number, options: TPattern, groupId: string): TShape[] =>
	pieces
		.flatMap((piece) => piece.stripes.map((own) => ({ piece, own })))
		.flatMap(({ piece, own: { id, direction, spacing, thickness } }) => {
			const cloth = clothColorOf(piece, options);
			const own = throwOfId(id) * THROWS_APART;
			const throwOf = (what: number) => noiseOf(options.seed, piece.index, own + what, 31);
			const isUpright = direction === "mixed" ? throwOf(1) < 0.7 : direction === "upright";
			const step = size * (0.09 + throwOf(2) * 0.13) * spacing;
			const [low, high] = boxOf(piece.outline);
			const [from, to] = isUpright ? [low[0], high[0]] : [low[1], high[1]];
			const [start, end] = isUpright ? [low[1] - 1, high[1] + 1] : [low[0] - 1, high[0] + 1];
			const sides = sidesOf(piece.outline, () => 0);
			const lines = gatherLines(numberedIds("l"));

			for (let at = from + step / 2; at < to; at += step) {
				const [a, b]: TVec[] = isUpright
					? [
							[at, start],
							[at, end],
						]
					: [
							[start, at],
							[end, at],
						];
				const kept = insideOf(a, b, sides);
				const seen = kept && insideBox(lerpVec(a, b, kept[0]), lerpVec(a, b, kept[1]), options.box);

				if (seen) {
					lines.add(...seen);
				}
			}

			return lines.edges.length === 0
				? []
				: [
						linesShape("Stripes", groupId, lines, options.box, {
							enabled: true,
							paint: { kind: "solid", color: shade(cloth, isDarkCloth(cloth) ? 0.075 : -0.07) },
							// Never so thick that they close up.
							width: step * Math.min((0.18 + throwOf(3) * 0.3) * thickness, 0.85),
							cap: "butt",
						}),
					];
		});

const frayOf = (mends: IPiece[], size: number, options: TPattern, groupId: string): TShape[] => {
	const { box, seed } = options;
	const pitch = weavePitchOf(size) * 1.1;
	const byColor = new Map<string, ILines>();
	const idOf = numberedIds("f");

	for (const mend of mends.filter((one) => one.frayLength > 0)) {
		const color = clothColorOf(mend, options);
		const lines = byColor.get(color) ?? gatherLines(idOf);
		byColor.set(color, lines);
		const sides = sidesOf(mend.outline, () => 0);
		mend.outline.forEach((from, side) => {
			const to = mend.outline[(side + 1) % mend.outline.length];
			const length = distance(from, to);
			const { inward } = sides[side];
			const along: TVec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];

			for (let i = 0; i < Math.floor(length / pitch); i++) {
				const throwOf = (what: number) => noiseOf(seed, mend.index * 8 + side, i, 60 + what);
				const at = lerpVec(from, to, ((i + 0.5) * pitch) / length);
				const reach = size * 0.1 * mend.frayLength * (0.25 + throwOf(1) ** 3);
				const lean = (throwOf(2) - 0.5) * reach * 0.7;
				const seen = insideBox(
					[at[0] + inward[0], at[1] + inward[1]],
					[
						at[0] - inward[0] * reach + along[0] * lean,
						at[1] - inward[1] * reach + along[1] * lean,
					],
					box,
				);

				if (seen) {
					lines.add(...seen);
				}
			}
		});
	}

	return [...byColor].map(([color, lines]) =>
		linesShape("Frayed threads", groupId, lines, box, {
			enabled: true,
			paint: { kind: "solid", color: shade(color, isDarkCloth(color) ? 0.12 : -0.04) },
			width: pitch * 0.4,
			cap: "round",
		}),
	);
};

const weaveOf = (size: number, options: TPattern, groupId: string): TShape[] => {
	const { box, colors, sashiko, seed } = options;
	const pitch = weavePitchOf(size);
	const isDark = isDarkCloth(colors[0]);
	const looks = [
		{ ink: "#ffffff", alpha: isDark ? 0.1 : 0.4, width: 0.42, upTo: 0.45 },
		{ ink: "#ffffff", alpha: isDark ? 0.07 : 0.3, width: 0.7, upTo: 0.6 },
		{ ink: "#000000", alpha: isDark ? 0.17 : 0.09, width: 0.45, upTo: 1 },
	];

	return [true, false].flatMap((isAcross) => {
		const throwOf = (i: number, what: number) => noiseOf(seed, i, what + (isAcross ? 0 : 2), 53);
		const [low, high] = isAcross ? [box.minY, box.maxY] : [box.minX, box.maxX];
		const byLook = looks.map(() => gatherLines(numberedIds("w")));

		for (let i = 0; i < Math.floor((high - low) / pitch); i++) {
			const at = low + (i + 0.5 + (throwOf(i, 2) - 0.5) * 0.5) * pitch;
			const lines = byLook[looks.findIndex(({ upTo }) => throwOf(i, 1) < upTo)];

			if (isAcross) {
				lines.add([box.minX, at], [box.maxX, at]);
			} else {
				lines.add([at, box.minY], [at, box.maxY]);
			}
		}

		return byLook.flatMap((lines, i) =>
			lines.edges.length === 0
				? []
				: [
						linesShape(isAcross ? "Weft" : "Warp", groupId, lines, box, {
							enabled: true,
							paint: {
								kind: "solid",
								color: withAlpha(looks[i].ink, looks[i].alpha * sashiko.weaveStrength),
							},
							width: pitch * looks[i].width,
							cap: "butt",
						}),
					],
		);
	});
};

const fadeOf = (box: TBox, { colors, sashiko, seed }: TPattern, groupId: string): TShape => {
	const isDark = isDarkCloth(colors[0]);
	const strong = sashiko.fadeStrength;

	return rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Fade",
		groupId,
		fill: {
			kind: "radial",
			stops: [
				{ offset: 0, color: withAlpha("#ffffff", (isDark ? 0.16 : 0.3) * strong) },
				{ offset: 0.5, color: withAlpha("#ffffff", 0) },
				{ offset: 0.5, color: withAlpha("#000000", 0) },
				{ offset: 1, color: withAlpha("#000000", (isDark ? 0.42 : 0.16) * strong) },
			],
			gradientCenter: [0.2 + noiseOf(seed, 1, 1, 9) * 0.6, 0.15 + noiseOf(seed, 1, 2, 9) * 0.5],
			gradientRadius: 0.95,
			span: "shape",
		},
		stroke: NO_STROKE,
	} as Partial<TShape>);
};
