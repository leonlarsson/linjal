import { makeGroup } from "#/doc/makers";
import { lightnessOf, withAlpha } from "#/lib/color";
import { degToRad, lerp, mod, smooth, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { backdropOf, type IPatternMade, numberedIds } from "../shared/parts";

import {
	clothShapes,
	gatherLines,
	type ILines,
	type IPiece,
	linesShape,
	middleOfOutline,
	noiseOf,
	piecesOf,
	sidesOf,
} from "./cloth";
import { motifOf } from "./motifs";
import { hemLinesOf, insideHems, isOpen, longerFor, seamLinesOf, sewEdges } from "./sashikoSeams";
import {
	finerFor,
	finestSewn,
	type ILaidLine,
	type ISewing,
	type ISizedMotif,
	laidLinesOf,
	mark,
	orderIn,
	placeOn,
	sewer,
	sewingOf,
	sewnIn,
	type TSewer,
	threadLooksIn,
} from "./sashikoSewing";
import { threadShapes } from "./sashikoThreads";

export interface IWork {
	options: TPattern;
	sewing: ISewing;
	sewer: TSewer;
	orderOf: ReturnType<typeof orderIn>;
	sewnOf: ReturnType<typeof sewnIn>;
	lookOf: ReturnType<typeof threadLooksIn>;
	/** The motifs' own lines, as marked on the cloth before it was sewn. */
	marked: ILines;
}

interface ILaidMotif extends ISizedMotif {
	lines: ILaidLine[];
	sewing: ISewing;
}

/** How far in from a piece's edges its motif stops, so that it's clear of every seam. */
const roomInsideSeams = ({ sashiko }: TPattern, { size, stitch, gap, thread }: ISewing) => {
	const rooms = sashiko.seams.flatMap(({ style, inset, stitchScale }) => {
		const long = stitch * stitchScale;

		switch (style) {
			case "running":
				return stitch * 0.95 + thread + inset * size;
			case "whip":
				return long * 0.75 + thread * 0.6;
			case "cross":
				return long * 0.65 + thread * 0.6;
			default:
				return [];
		}
	});

	return rooms.length > 0 ? Math.max(...rooms) : thread * 0.7 + gap * 0.3;
};

const sewMotif = (
	piece: IPiece,
	{ motif, scale, lines, sewing }: ILaidMotif,
	isPieced: boolean,
	work: IWork,
) => {
	const {
		options,
		sewer: { sew },
		orderOf,
		sewnOf,
		lookOf,
	} = work;
	const { box, angle, lineDashOffset, sashiko, seed } = options;
	const { size, stitch, thread } = sewing;
	const march = mod(lineDashOffset, 1);
	const roomInside = roomInsideSeams(options, work.sewing);
	const hem = insideHems(options, work.sewing);
	const sides = sidesOf(piece.outline, (from, to) =>
		!piece.isMend && isOpen(from, to, box) ? hem || -size * 2 : isPieced ? roomInside : -size * 2,
	);
	const middle = middleOfOutline(piece.outline);
	const turn = degToRad(angle + piece.motifTurn);
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const step = size * scale;
	const [u, v] = motif.repeat.map((at): TVec => [at[0] * step, at[1] * step]);
	const whole = u[0] * v[1] - u[1] * v[0];
	const corners = piece.outline.map((at): TVec => {
		const [dx, dy] = [at[0] - middle[0], at[1] - middle[1]];
		const [x, y] = [dx * cos + dy * sin, dy * cos - dx * sin];

		return [(x * v[1] - y * v[0]) / whole, (y * u[0] - x * u[1]) / whole];
	});
	const reachOf = (axis: 0 | 1) => [
		Math.floor(Math.min(...corners.map((at) => at[axis]))) - 2,
		Math.ceil(Math.max(...corners.map((at) => at[axis]))) + 2,
	];
	const [[lowI, highI], [lowJ, highJ]] = [reachOf(0), reachOf(1)];
	const isNear = (at: TVec, reach: number) =>
		sides.every(
			({ on, inward, room }) =>
				(at[0] - on[0]) * inward[0] + (at[1] - on[1]) * inward[1] > room - reach,
		);

	const sewLine = (one: ILaidLine, onPage: (at: TVec) => TVec, row: number, own: number) => {
		const lineMiddle = onPage(one.middle);

		if (!isNear(lineMiddle, one.reach + stitch)) {
			return;
		}

		if (sashiko.chalkStrength > 0) {
			// A curve in half as many pieces is as good for so fine a line.
			const spots = one.spots.filter((_, i) => i % 2 === 0 || i === one.spots.length - 1);
			spots.slice(1).forEach((spot, i) => {
				mark(onPage(spots[i]), onPage(spot), piece, sides, work);
			});
		}

		const lineThrow = noiseOf(seed, row, own, 71);

		for (let slot = march > 0 ? -1 : 0; slot < one.count; slot++) {
			// Moved on by a whole stitch it looks as the next one did, so a loop has no seam.
			const throwOf = (what: number) => {
				const now = noiseOf(seed ^ (what * 7919), row, own, slot);

				return march === 0
					? now
					: lerp(now, noiseOf(seed ^ (what * 7919), row, own, slot + 1), smooth(march));
			};
			const start = one.from + (slot + march) * one.pitch;
			const uneven = sashiko.lengthVariation * one.stitch * 0.42;
			const low = Math.max(start + (throwOf(4) - 0.5) * uneven, one.from);
			const high = Math.min(start + one.stitch + (throwOf(5) - 0.5) * uneven, one.to);

			if (high <= low) {
				continue;
			}

			const from = onPage(placeOn(one.spots, one.along, low));
			const to = onPage(placeOn(one.spots, one.along, high));
			const order = orderOf([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], lineThrow);
			sew({
				from,
				to,
				whole: one.stitch,
				sides,
				layer: piece.layer,
				thread,
				look: lookOf(piece, one.part, lineMiddle, order),
				sewn: sewnOf(order),
				throwOf,
			});
		}
	};

	for (let i = lowI; i <= highI; i++) {
		for (let j = lowJ; j <= highJ; j++) {
			const [left, top] = [u[0] * i + v[0] * j, u[1] * i + v[1] * j];
			const onPage = (at: TVec): TVec => {
				const [x, y] = [at[0] + left, at[1] + top];

				return [middle[0] + x * cos - y * sin, middle[1] + x * sin + y * cos];
			};
			const row = Math.imul(i, 4099) ^ Math.imul(j, 65537);
			lines.forEach((one, which) => {
				sewLine(one, onPage, row, Math.imul(piece.index, 1009) + which);
			});
		}
	}
};

const sizedKeyOf = ({ motif, motifScale }: IPiece) => `${motif} ${motifScale}`;

const sizedMotifsOf = (pieces: IPiece[], seed: number) =>
	new Map(
		pieces.map((piece): [string, ISizedMotif] => [
			sizedKeyOf(piece),
			{ motif: motifOf(piece.motif, seed), scale: piece.motifScale },
		]),
	);

/** The smallest size that still makes the motifs smaller in this box. */
export const finestSashiko = (options: TPattern) =>
	finestSewn(options, [...sizedMotifsOf(piecesOf(options).pieces, options.seed).values()]);

export const sashikoIn = (options: TPattern): IPatternMade => {
	const { box, colors, sashiko, seed } = options;
	const group = makeGroup("Sashiko");
	const { pieces, seams } = piecesOf(options);
	const isPieced = pieces.length > 1;
	const sized = sizedMotifsOf(pieces, seed);
	const sewing = sewingOf(options, [...sized.values()]);
	const laid = new Map(
		[...sized].map(([key, one]): [string, ILaidMotif] => {
			const own = finerFor(one, sewing, sashiko);

			return [key, { ...one, lines: laidLinesOf(one, own, options), sewing: own }];
		}),
	);
	const work: IWork = {
		options,
		sewing,
		sewer: sewer(options, sewing, pieces),
		orderOf: orderIn(options),
		sewnOf: sewnIn(options),
		lookOf: threadLooksIn(options),
		marked: gatherLines(numberedIds("m")),
	};
	const edges = pieces.map((piece, place) => [
		...(isPieced ? seamLinesOf(piece, place, seams, work) : []),
		...hemLinesOf(piece, isPieced, work),
	]);
	const longer = longerFor(edges.flat(), sewing, options);
	pieces.forEach((piece, place) => {
		const motif = laid.get(sizedKeyOf(piece));

		if (motif) {
			sewMotif(piece, motif, isPieced, work);
		}

		sewEdges(piece, edges[place], longer, work);
	});
	const chalk = lightnessOf(colors[0]) < 0.6 ? "#ffffff" : "#4a5568";

	return {
		shapes: [
			backdropOf(options, group.id),
			...clothShapes(options, pieces, sewing, group.id),
			...(work.marked.edges.length > 0
				? [
						linesShape("Marked lines", group.id, work.marked, box, {
							enabled: true,
							paint: { kind: "solid", color: withAlpha(chalk, 0.55 * sashiko.chalkStrength) },
							width: Math.max(sewing.thread * 0.32, 0.5),
							cap: "round",
						}),
					]
				: []),
			...threadShapes(work.sewer.threads(), sewing, options, group.id),
		],
		groups: [group],
	};
};
