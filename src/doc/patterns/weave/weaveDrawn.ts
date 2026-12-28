import { type TStroke } from "#/doc/schema/look";
import { type TShape } from "#/doc/schema/shape";
import { mixColors, parseColor, toHex } from "#/lib/color";

import { type TPattern } from "../patternSchema";
import { ownLinePaint, patternStrokeOf } from "../shared/linePaint";

import { type ILay, type IStrand, runsOn } from "./weaveLays";
import {
	fibersOf,
	type IColorStop,
	type ISheen,
	litBy,
	paintOfSheen,
	sheenShadesOf,
	strengthOfLevels,
} from "./weaveLight";
import {
	gradientBetween,
	type IPiece,
	type IPlace,
	lineShape,
	linesOfPiece,
	looksSquare,
	partsOfLines,
	partsOfLoops,
	placeOn,
	shapesOfLines,
} from "./weaveLines";
import { colorAt, type IShade, shadeCountsOf, shadesOf, UNDER_TONE } from "./weaveShades";

const eachOf = (lay: ILay, piece: IPiece): IPiece[] => {
	const { from, period } = piece;
	const isEndless = !Number.isFinite(piece.count);
	const first = isEndless ? Math.floor((lay.from - from) / period) : 0;
	const count = isEndless ? Math.ceil((lay.to - lay.from) / period) + 1 : piece.count;

	return Array.from({ length: count }, (_, n) => ({
		...piece,
		from: first + n === 0 ? from : from + (first + n) * period,
		count: 1,
	}));
};

/** What lines round strands are drawn with: the pattern's own line, no wider than leaves some of a strand. */
const edgeStrokeOf = (options: TPattern, pieces: IPiece[]): TStroke => {
	const auto = { kind: "solid", color: mixColors(options.colors[0], "#000000", 0.55) } as const;
	const width = pieces.reduce((least, one) => Math.min(least, one.width * 0.45), options.lineWidth);

	return patternStrokeOf({ ...options, lineWidth: width }, ownLinePaint(options, auto));
};

const edgeLinesOf = (
	options: TPattern,
	lay: ILay,
	pieces: IPiece[],
	areClosed: boolean,
	at: IPlace,
): TShape[] => {
	const stroke = edgeStrokeOf(options, pieces);
	const { width, paint } = stroke;
	const inside = pieces.map((piece) => ({ ...piece, width: piece.width - width }));

	if (areClosed) {
		const loops = inside
			.flatMap((piece) => eachOf(lay, piece))
			.map((piece) => ({
				...piece,
				from: piece.from + width / 2,
				length: piece.length - width,
				radius: Math.max(piece.radius - width / 2, 0),
			}))
			.filter((piece) => piece.length > 0);

		return [lineShape(`${lay.name} lines`, partsOfLoops(lay, at.middle, loops), at, stroke)];
	}

	const sides = inside.flatMap((piece) =>
		[-1, 1].map((side) => ({
			...piece,
			offset: piece.offset + (side * piece.width) / 2,
			width,
			radius: 0,
		})),
	);

	if (options.lineStyle === "solid" && paint.kind === "solid") {
		const lines = sides.flatMap((side) =>
			linesOfPiece(lay, at.middle, { ...side, color: paint.color }),
		);

		return shapesOfLines(
			`${lay.name} lines`,
			lines.map((line) => ({ ...line, isRound: options.lineEnds === "round" })),
			at,
		);
	}

	// Dashes of its own: each stretch is a line by itself, since a stroke has one set of them.
	const lines = sides
		.flatMap((side) => eachOf(lay, side))
		.map((side) => ({
			a: placeOn(lay, at.middle, side.from, side.offset),
			b: placeOn(lay, at.middle, side.from + side.length, side.offset),
		}));

	return [lineShape(`${lay.name} lines`, partsOfLines(lines), at, stroke)];
};

/** A lay's strands `line` px smaller all round, for lines that go all the way round each float. */
const inset = (lay: ILay, line: number): ILay => ({
	...lay,
	strands: lay.strands.map((strand) => ({
		...strand,
		width: strand.width - line * 2,
		floats: strand.floats.map((float) =>
			runsOn(float)
				? float
				: { ...float, from: float.from + line, length: Math.max(float.length - line * 2, 0.01) },
		),
	})),
});

export interface IColoredLay {
	lay: ILay;
	layIndex: number;
	sheens: ISheen[];
	/** Each strand's colors along itself, or null for those of one color. */
	colors: (IColorStop[] | null)[];
}

const drawingOf = (options: TPattern, colored: IColoredLay, at: IPlace) => {
	const { weave, seed } = options;
	const { lay, sheens, colors } = colored;
	const { middle } = at;
	type TPiecesOf = (strand: IStrand) => IPiece[];
	const plain = (from: ILay, piecesOf: TPiecesOf, colorFor: (own: string) => string) =>
		from.strands
			.filter((_, i) => !colors[i])
			.flatMap(piecesOf)
			.flatMap((piece) => linesOfPiece(lay, middle, { ...piece, color: colorFor(piece.color) }));

	return {
		/** The strands' pieces at one tone, with so many of all the goes of the light on those painted along. */
		level: (from: ILay, tone: number, lit: [number, number], piecesOf: TPiecesOf): TShape[] => [
			...shapesOfLines(
				lay.name,
				plain(from, piecesOf, (own) => colorAt(own, tone, weave.depth)),
				at,
			),
			...from.strands.flatMap((strand, i) => {
				const stops = colors[i]?.map(({ offset, color, light }) => ({
					offset,
					color: litBy(colorAt(color, tone, weave.depth), strengthOfLevels(light, ...lit)),
				}));

				if (!stops) {
					return [];
				}

				const [start, end] = [lay.from, lay.to].map((s) => placeOn(lay, middle, s, strand.offset));

				return shapesOfLines(
					`${lay.name}, colored along`,
					piecesOf(strand).flatMap((piece) => linesOfPiece(lay, middle, piece)),
					at,
					(_, bounds) => gradientBetween(start, end, stops, bounds),
				);
			}),
		],
		/** Each light over the strands' pieces, `goes` times as strongly as it is in all. */
		light: (from: ILay, goes: number, piecesOf: TPiecesOf) =>
			sheens.flatMap((sheen) =>
				shapesOfLines(
					`${lay.name} light`,
					plain(
						from,
						(strand) => piecesOf(strand).map((piece) => inOneLine(lay, piece)),
						(own) => own,
					),
					at,
					paintOfSheen(sheen, middle, goes),
				),
			),
		fibers: (from: ILay, piecesOf: TPiecesOf) =>
			weave.fiberCount === 0
				? []
				: shapesOfLines(
						`${lay.name} fibers`,
						from.strands
							.flatMap((strand) =>
								piecesOf(strand).flatMap((piece) => fibersOf(weave, seed, colored, strand, piece)),
							)
							.flatMap((piece) => linesOfPiece(lay, middle, piece)),
						at,
					),
	};
};

/**
 * A piece a single line can draw, near enough.
 * So it's round all the way, or square and a little shorter to stay inside the corners.
 */
const inOneLine = (lay: ILay, piece: IPiece): IPiece => {
	const most = Math.min(piece.width, piece.length) / 2;

	if (looksSquare(lay, piece)) {
		return piece;
	}

	if (piece.radius >= most / 2) {
		return { ...piece, radius: most };
	}

	const by = piece.radius * 0.6;

	return { ...piece, radius: 0, from: piece.from + by, length: piece.length - by * 2 };
};

const wholeOf =
	(lay: ILay) =>
	(strand: IStrand): IPiece[] => [
		{
			offset: strand.offset,
			from: lay.from,
			length: lay.to - lay.from,
			period: Number.POSITIVE_INFINITY,
			count: 1,
			width: strand.width,
			radius: 0,
			color: strand.color,
		},
	];

/** Shade `k` of each float of a strand, by what gives the shades of a float. */
const floatsAt =
	(lay: ILay, k: number, shadesFor: (length: number) => IShade[]) =>
	(strand: IStrand): IPiece[] =>
		strand.floats.map((float) => {
			const { start, end, widthShare, aside, corner } = shadesFor(float.length)[k];
			const width = strand.width * widthShare;
			const offset = strand.offset + aside * strand.width;

			if (runsOn(float)) {
				// It never goes under, so it never dips.
				return { ...wholeOf(lay)(strand)[0], offset, width };
			}

			const length = Math.max(float.length - start - end, 0.01);

			return {
				offset,
				from: float.from + start,
				length,
				period: float.period,
				count: float.count,
				width,
				radius: (corner * Math.min(width, length)) / 2,
				color: strand.color,
			};
		});

export const floatsDrawn = (options: TPattern, colored: IColoredLay, at: IPlace): TShape[] => {
	const { weave, hasLines, lineStyle } = options;
	const { lay } = colored;
	const drawing = drawingOf(options, colored, at);
	const counts = shadeCountsOf(weave, lay);
	const made = new Map<number, IShade[]>();
	const shadesFor = (length: number) => {
		const shades = made.get(length) ?? shadesOf(weave, counts, length, lay);
		made.set(length, shades);

		return shades;
	};
	const outer = floatsAt(lay, 0, shadesFor);
	const areClosed = !weave.tucksUnder || weave.endRoundness > 0;
	const stroke = hasLines ? edgeStrokeOf(options, lay.strands.flatMap(outer)) : null;
	const lineColor =
		areClosed && lineStyle === "solid" && stroke?.paint.kind === "solid"
			? stroke.paint.color
			: null;
	const inside = lineColor && stroke ? inset(lay, stroke.width) : lay;
	const lights = sheenShadesOf(counts.darks);
	const lined = (color: string) => {
		const { a, ...rgb } = parseColor(lineColor ?? color);

		return a < 1 ? mixColors(color, toHex({ ...rgb, a: 1 }), a) : toHex({ ...rgb, a });
	};

	return [
		...(lineColor
			? shapesOfLines(
					`${lay.name} lines`,
					lay.strands
						.flatMap(outer)
						.flatMap((piece) =>
							linesOfPiece(lay, at.middle, { ...piece, color: lined(piece.color) }),
						),
					at,
				)
			: []),
		...shadesFor(lay.step).flatMap(({ tone }, k) =>
			drawing.level(
				inside,
				tone,
				[lights.filter((shadeAt) => shadeAt <= k).length, lights.length],
				floatsAt(lay, k, shadesFor),
			),
		),
		...drawing.fibers(inside, outer),
		...lights.flatMap((k) => drawing.light(inside, lights.length, floatsAt(lay, k, shadesFor))),
		...(hasLines && !lineColor
			? edgeLinesOf(options, lay, lay.strands.flatMap(outer), areClosed, at)
			: []),
	];
};

export const strandsDrawn = (options: TPattern, colored: IColoredLay, at: IPlace): TShape[] => {
	const { lay } = colored;
	const drawing = drawingOf(options, colored, at);
	const whole = wholeOf(lay);

	return [
		...drawing.level(lay, UNDER_TONE, [0, 1], whole),
		...drawing.fibers(lay, whole),
		...(options.hasLines ? edgeLinesOf(options, lay, lay.strands.flatMap(whole), false, at) : []),
	];
};

export const byFinish = (options: TPattern, colored: IColoredLay) => {
	const { strands } = colored.lay;
	const kindOf = ({ finish }: IStrand) => (finish ? Object.values(finish).join() : "");
	const kinds = strands.map(kindOf);

	return [...new Set(kinds)].map((kind) => {
		const isOfIt = (_: unknown, i: number) => kinds[i] === kind;
		const { finish } = strands[kinds.indexOf(kind)];

		return {
			options: finish ? { ...options, weave: { ...options.weave, ...finish } } : options,
			colored: {
				...colored,
				lay: { ...colored.lay, strands: strands.filter(isOfIt) },
				colors: colored.colors.filter(isOfIt),
			},
		};
	});
};
