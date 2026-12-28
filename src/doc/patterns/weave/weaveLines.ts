import { newId } from "#/doc/ids";
import { newShape } from "#/doc/makers";
import { type TStroke } from "#/doc/schema/look";
import { type TGradientStop } from "#/doc/schema/paint";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { add, boundsOf, dot, type IBounds, scale, type TVec, thousandths } from "#/lib/math";

import { QUARTER } from "../shared/markShapes";
import { numberedIds } from "../shared/outlinesShape";

import { type ILay, type IRun } from "./weaveParts";
import { desktopPxOf } from "./weavePitch";

/**
 * Strands going over and under each other.
 * Nothing is cut out of anything: every strand is drawn whole, one lay over the next.
 * And then the floats of the lay that went first are drawn once more, over what was drawn on them.
 */

/** The most a stroke's width and dashes may be in a document (`StrokeSchema`). */
export const WIDEST_LINE = 200;

const LONGEST_DASH = 1000;

/** A corner no rounder than this on a desktop looks square, and drawn square it takes a third of the lines. */
const ROUNDEST_UNSEEN = 1.25;

interface ILine {
	a: TVec;
	b: TVec;
	width: number;
	color: string;
	dash: [number, number] | null;
	isRound: boolean;
}

type TRepeated = Pick<ILine, "dash"> & { from: number; to: number };

/**
 * A stretch along a strand that comes again every `period` px, `count` times or all the way.
 * One dashed line, or a line each where they're few or long.
 */
const repeated = ({ from, length, period, count }: IRun, lo: number, hi: number) => {
	const gap = period - length;
	const lines: TRepeated[] = [];
	const isShort = length <= LONGEST_DASH && gap <= LONGEST_DASH;

	if (Number.isFinite(count)) {
		return count > 2 && isShort
			? [{ from, to: from + (count - 1) * period + length, dash: [length, gap] } as TRepeated]
			: Array.from({ length: count }, (_, n): TRepeated => {
					const at = n === 0 ? from : from + n * period;

					return { from: at, to: at + length, dash: null };
				});
	}

	const hasDashes = (hi - lo) / period > 2.5 && isShort;

	for (
		let n = Math.floor((lo - from) / period);
		from + n * period < hi - Math.min(0.01, length / 2);
		n++
	) {
		const at = from + n * period;

		if (at >= lo && hasDashes) {
			lines.push({ from: at, to: hi, dash: [length, gap] });
			break;
		}

		if (at + length > lo + Math.min(0.01, length / 2)) {
			lines.push({ from: Math.max(at, lo), to: Math.min(at + length, hi), dash: null });
		}
	}

	return lines;
};

export interface IPiece extends IRun {
	offset: number;
	width: number;
	radius: number;
	color: string;
}

export const placeOn = (lay: ILay, middle: TVec, along: number, across: number): TVec => {
	const [x, y] = add(middle, add(scale(lay.along, along), scale(lay.across, across)));

	return [thousandths(x), thousandths(y)];
};

export const looksSquare = (lay: ILay, { radius }: IPiece) =>
	radius < ROUNDEST_UNSEEN * lay.desktopPx;

export const linesOfPiece = (lay: ILay, middle: TVec, piece: IPiece): ILine[] => {
	const { offset, from, length, width, color } = piece;
	const line = (aside: number, inset: number, wide: number, isRound: boolean) => {
		// A dash of no length still shows its round ends.
		const long = Math.max(length - inset * 2, 0.01);
		const runs = repeated({ ...piece, from: from + inset, length: long }, lay.from, lay.to);

		return runs.map(
			(run): ILine => ({
				a: placeOn(lay, middle, run.from, offset + aside),
				b: placeOn(lay, middle, run.to, offset + aside),
				width: thousandths(wide),
				color,
				dash: run.dash,
				isRound,
			}),
		);
	};
	const radius = looksSquare(lay, piece) ? 0 : Math.min(piece.radius, WIDEST_LINE / 2);
	const body = width - radius * 2;

	if (radius > 0 && body < 0.05) {
		return line(0, radius, width, true);
	}

	const lanes = Math.ceil(body / WIDEST_LINE);
	const wide = lanes === 1 ? body : body / lanes + 1;

	return [
		...Array.from({ length: lanes }, (_, lane) =>
			line(lanes === 1 ? 0 : (lane / (lanes - 1) - 0.5) * (body - wide), 0, wide, false),
		).flat(),
		...(radius > 0
			? [-1, 1].flatMap((side) => line((side * body) / 2, radius, radius * 2, true))
			: []),
	];
};

export const partsOfLines = (
	lines: { a: TVec; b: TVec; color?: string | null; width?: number | null }[],
) => {
	const idOf = numberedIds("w");
	const points: TPoint[] = [];
	const edges = lines.map(({ a, b, color = null, width = null }): TEdge => {
		const [from, to] = [a, b].map(
			([x, y]): TPoint => ({ id: idOf(), x, y, isDot: false, cornerRadius: null }),
		);
		points.push(from, to);

		return {
			id: idOf(),
			a: from.id,
			b: to.id,
			handleA: null,
			handleB: null,
			color,
			width,
			isHidden: false,
		};
	});

	return { points, edges };
};

let plainShape: TShape | null = null;

/**
 * Everything about a shape that's the same for all of a weave's.
 * Read through the schema once, since there can be hundreds.
 */
const plainShapeOf = () => {
	plainShape ??= newShape({ fill: null });

	return plainShape;
};

export const lineShape = (
	name: string,
	parts: Pick<TShape, "points" | "edges">,
	at: IPlace,
	stroke: Partial<TStroke>,
): TShape => ({
	...plainShapeOf(),
	id: newId(),
	name,
	groupId: at.groupId,
	...parts,
	origin: at.middle,
	stroke: { ...plainShapeOf().stroke, enabled: true, join: "round", ...stroke },
});

/** What a strand's lines are painted with, for the box they take up: null for each line's own color. */
export type TPaintFor = ((color: string, bounds: IBounds) => TStroke["paint"]) | null;

export interface IPlace {
	groupId: string;
	box: IBounds;
	middle: TVec;
}

const isSeen = ({ a, b, width }: ILine, { minX, minY, maxX, maxY }: IBounds) => {
	const out = width / 2;

	return (
		Math.max(a[0], b[0]) + out > minX &&
		Math.min(a[0], b[0]) - out < maxX &&
		Math.max(a[1], b[1]) + out > minY &&
		Math.min(a[1], b[1]) - out < maxY
	);
};

export const shapesOfLines = (
	name: string,
	lines: ILine[],
	at: IPlace,
	paintFor: TPaintFor = null,
): TShape[] => {
	const desktopPx = desktopPxOf(at.box);
	const byLook = new Map<string, ILine[]>();

	for (const line of lines) {
		if (!isSeen(line, at.box)) {
			continue;
		}

		// Dashes a hundredth of a px longer look alike, but how far apart they come adds up along a strand.
		const [dash, gap] = (line.dash ?? [0, 0]).map((n) => n / desktopPx);
		const dashes = line.dash ? `${dash.toFixed(2)} of ${(dash + gap).toFixed(4)}` : "";
		const key = `${dashes}|${line.isRound}|${paintFor ? line.color : ""}`;
		const known = byLook.get(key);

		if (known) {
			known.push(line);
		} else {
			byLook.set(key, [line]);
		}
	}

	return [...byLook.values()].map((alike) => {
		const [first] = alike;
		const parts = partsOfLines(
			alike.map((line) => ({
				...line,
				color: line.color === first.color ? null : line.color,
				width: line.width === first.width ? null : line.width,
			})),
		);

		return lineShape(name, parts, at, {
			paint: paintFor
				? paintFor(first.color, boundsOf(parts.points.map(({ x, y }): TVec => [x, y])))
				: { kind: "solid", color: first.color },
			width: first.width,
			cap: first.isRound ? "round" : "butt",
			dashLength: first.dash?.[0] ?? 0,
			dashGap: first.dash?.[1] ?? 0,
		});
	});
};

/** A gradient from one place on the page to another, for lines that take up `bounds`. */
export const gradientBetween = (
	from: TVec,
	to: TVec,
	stops: TGradientStop[],
	bounds: IBounds,
): TStroke["paint"] => {
	const way: TVec = [to[0] - from[0], to[1] - from[1]];
	const [width, height] = [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY];
	// Lines all along one another take up no room one way.
	// So the gradient is laid along them: where it's at each end's share of its way.
	const shareAt = (t: number): TVec => {
		if (width < 1e-3) {
			const across = (bounds.minX - from[0]) * way[0];
			const y = Math.abs(way[1]) < 1e-6 ? 0 : (t * dot(way, way) - across) / way[1];

			return [0, (from[1] + y - bounds.minY) / Math.max(height, 1e-3)];
		}

		if (height < 1e-3) {
			const across = (bounds.minY - from[1]) * way[1];
			const x = Math.abs(way[0]) < 1e-6 ? 0 : (t * dot(way, way) - across) / way[0];

			return [(from[0] + x - bounds.minX) / width, 0];
		}

		return [
			(from[0] + way[0] * t - bounds.minX) / width,
			(from[1] + way[1] * t - bounds.minY) / height,
		];
	};

	return {
		kind: "linear",
		stops,
		gradientAngle: 0,
		gradientLine: [shareAt(0), shareAt(1)],
		span: "shape",
	} as TStroke["paint"];
};

export const partsOfLoops = (lay: ILay, middle: TVec, pieces: IPiece[]) => {
	const idOf = numberedIds("w");
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (const { offset, from, length, width, radius } of pieces) {
		const [side, end, bend] = [width / 2, length / 2, radius * QUARTER];
		const pointAt = (along: number, across: number) => {
			const [x, y] = placeOn(lay, middle, from + end + along, offset + across);
			const id = idOf();
			points.push({ id, x, y, isDot: false, cornerRadius: null });

			return id;
		};
		const handle = (along: number, across: number): TVec => {
			const [x, y] = add(scale(lay.along, along), scale(lay.across, across));

			return [thousandths(x), thousandths(y)];
		};
		const edgeTo = (a: string, b: string, handleA: TVec | null, handleB: TVec | null) => {
			edges.push({ id: idOf(), a, b, handleA, handleB, color: null, width: null, isHidden: false });

			return b;
		};
		let last = pointAt(0, -side);

		for (const [s, t] of [
			[1, -1],
			[1, 1],
			[-1, 1],
			[-1, -1],
		]) {
			const isAlong = s === -t;
			const before: TVec = isAlong
				? [s * (end - radius), t * side]
				: [s * end, t * (side - radius)];
			last = edgeTo(last, pointAt(...before), null, null);

			if (radius > 0) {
				const after: TVec = isAlong
					? [s * end, t * (side - radius)]
					: [s * (end - radius), t * side];
				const [out, back] = [handle(s * bend, 0), handle(0, t * bend)];
				last = edgeTo(last, pointAt(...after), isAlong ? out : back, isAlong ? back : out);
			}
		}

		edgeTo(last, pointAt(0, -side), null, null);
	}

	return { points, edges };
};
