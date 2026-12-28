import { partOfCurve, type TCurve } from "#/doc/geometry/bezier";
import { newShapeOf } from "#/doc/makers";
import { type IPiece } from "#/doc/patterns/oneLine/lineAmounts";
import type { TStretch } from "#/doc/patterns/oneLine/lineDashes";
import type { TLookAt } from "#/doc/patterns/oneLine/lineLook";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { clamp, lerp, lerpVec, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { middleOf } from "../shared/outlines";
import { numberedIds } from "../shared/outlinesShape";

import { wayAt } from "./lineCarried";
import { A_HAIR } from "./lineDashes";
import { type ILook } from "./lineLook";
import { type IOneLine, roomAt } from "./oneLineCourse";

/** However fast its width changes, a run of it is no shorter, in px. */
const THINNEST_RUN = 0.8;

/** And however fast a pulse comes and goes, a step of its light is no shorter, in px. */
const SHORTEST_STEP = 2.5;

/** How far a line's width may be off between two of its points without showing, in px. */
const widthSlack = (width: number) => clamp(width * 0.02, 0.03, 0.12);

interface IRun {
	piece: IPiece;
	/** Where on its piece it is, from 0 to 1. */
	from: number;
	to: number;
	color: string;
	widths: [number, number];
}

const runsOf = (
	piece: IPiece,
	[start, end]: TStretch,
	{ length }: IOneLine,
	lookAt: TLookAt,
	step: number,
): IRun[] => {
	const lookIn = (t: number) =>
		lookAt(
			(piece.from + t * piece.length) / length,
			lerpVec(piece.places[0], piece.places[1], t),
			roomAt(piece, t),
			wayAt(piece, t),
		);
	const runs: IRun[] = [];
	const lay = (a: number, b: number, atA: ILook, atB: ILook) => {
		const middle = (a + b) / 2;
		const own = lookIn(middle);
		const long = (b - a) * piece.length;
		const off = Math.abs(own.width - (atA.width + atB.width) / 2);
		const isJump = Math.abs(atA.pulse - atB.pulse) > 2 && long > SHORTEST_STEP;

		if (isJump || (off > widthSlack(own.width) && long > THINNEST_RUN)) {
			lay(a, middle, atA, own);
			lay(middle, b, own, atB);

			return;
		}

		const last = runs[runs.length - 1];

		if (last?.color === own.color) {
			const straight = lerp(last.widths[0], atB.width, (last.to - last.from) / (b - last.from));

			if (Math.abs(straight - atA.width) < widthSlack(straight) / 4) {
				last.to = b;
				last.widths[1] = atB.width;

				return;
			}
		}

		runs.push({ piece, from: a, to: b, color: own.color, widths: [atA.width, atB.width] });
	};
	const parts = Math.max(
		Math.ceil(((end - start) * piece.length) / step - A_HAIR),
		piece.startsSharp ? 2 : 1,
	);
	let atStart = lookIn(start);

	for (let part = 0; part < parts; part++) {
		const b = lerp(start, end, (part + 1) / parts);
		const atEnd = lookIn(b);
		lay(lerp(start, end, part / parts), b, atStart, atEnd);
		atStart = atEnd;
	}

	return runs;
};

/** What a line does at a corner that isn't rounded. */
const turnSharply = (before: IRun, runs: IRun[]) => {
	const [first] = runs;
	const [wide, own] = [before.widths[1], first.widths[0]];
	first.color = before.color;

	if (Math.abs(own - wide) > widthSlack(wide)) {
		const share = Math.min(wide / 2 / ((first.to - first.from) * first.piece.length), 0.5);
		const cut = lerp(first.from, first.to, share);
		const width = lerp(own, first.widths[1], share);
		runs.splice(
			0,
			1,
			{ ...first, to: cut, widths: [wide, width] },
			{ ...first, from: cut, widths: [width, first.widths[1]] },
		);
	}
};

export const laidIn = (
	line: IOneLine,
	stretches: TStretch[],
	lookAt: TLookAt,
	step: number,
	isDashed: boolean,
): IRun[][] => {
	const { pieces } = line;
	let index = 0;
	const found = stretches.map(([from, to]) => {
		while (index > 0 && pieces[index].from > from) {
			index--;
		}

		while (index < pieces.length - 1 && pieces[index].from + pieces[index].length <= from) {
			index++;
		}

		const laid: IRun[] = [];

		for (let i = index; i < pieces.length && pieces[i].from < to; i++) {
			const piece = pieces[i];
			const [start, end] = [
				clamp((from - piece.from) / piece.length, 0, 1),
				clamp((to - piece.from) / piece.length, 0, 1),
			];

			if (end - start <= 1e-9) {
				continue;
			}

			const runs = runsOf(piece, [start, end], line, lookAt, step);

			if (laid.length > 0 && piece.startsSharp) {
				turnSharply(laid[laid.length - 1], runs);
			}

			laid.push(...runs);
		}

		if (laid.length > 0 && laid[0].piece.startsSharp && isWholeRing(line, laid)) {
			const color = laid[0].color;
			const closing = laid.splice(0, 1);
			turnSharply(laid[laid.length - 1], closing);
			laid.unshift(...closing.map((run) => ({ ...run, color })));
		}

		return isDashed ? laid.map((run) => ({ ...run, color: laid[0].color })) : laid;
	});

	return found.filter((laid) => laid.length > 0);
};

/** Whether runs are all of a closed line: it has no ends then, and comes back to its first point. */
export const isWholeRing = ({ isClosed, length }: IOneLine, runs: IRun[]) => {
	const [first, last] = [runs[0], runs[runs.length - 1]];

	return (
		isClosed &&
		first.piece.from + first.from * first.piece.length <= 0 &&
		last.piece.from + last.to * last.piece.length >= length - 1e-6
	);
};

export const underRuns = (laid: IRun[], isRing: boolean): IRun[] => {
	const colors: IRun[][] = [];

	for (const run of laid) {
		const last = colors[colors.length - 1];

		if (last && last[0].color === run.color) {
			last.push(run);
		} else {
			colors.push([run]);
		}
	}

	const longOf = ({ piece, from, to }: IRun) => (to - from) * piece.length;
	const inside = (width: number) => width - Math.min(1, width * 0.1);

	return colors.flatMap((runs, index) => {
		const cut = runs.reduce((best, run) => (longOf(run) > longOf(best) + A_HAIR ? run : best));
		const beside = isRing && index === 0 ? colors[colors.length - 1] : colors[index - 1];
		const [before, after] = [beside, colors[index + 1]].map((one) => one?.[0].color);
		let isPast = false;

		return runs.flatMap((run) => {
			const laidAs = (from: number, to: number, isAfter: boolean): IRun => {
				const widthAt = (t: number) =>
					inside(lerp(run.widths[0], run.widths[1], (t - run.from) / (run.to - run.from)));
				const own = index % 2 === 1 ? run.color : isAfter ? after : before;

				return { ...run, from, to, color: own ?? run.color, widths: [widthAt(from), widthAt(to)] };
			};

			if (run !== cut || index % 2 === 1) {
				return [laidAs(run.from, run.to, isPast)];
			}

			isPast = true;
			const middle = (run.from + run.to) / 2;

			return [laidAs(run.from, middle, false), laidAs(middle, run.to, true)];
		});
	});
};

export const drawnParts = (line: IOneLine, stretches: IRun[][]) => {
	const idOf = numberedIds("l");
	const points: (TPoint & { width: number })[] = [];
	const edges: TEdge[] = [];
	const pointAt = ([x, y]: TVec, width: number) => {
		const id = idOf();
		points.push({ id, x: x + 0, y: y + 0, isDot: false, cornerRadius: null, width });

		return id;
	};
	const handle = (from: TVec, to: TVec): TVec => [to[0] - from[0] + 0, to[1] - from[1] + 0];

	for (const runs of stretches) {
		const [first, isRing] = [runs[0], isWholeRing(line, runs)];
		const partOf = ({ piece, from, to }: IRun) =>
			piece.isStraight ? straightPart(piece.curve, from, to) : partOfCurve(piece.curve, from, to);
		const start = pointAt(partOf(first)[0], first.widths[0]);
		let here = start;
		runs.forEach((run, index) => {
			const curve = partOf(run);
			const { isStraight } = run.piece;
			const isEnd = isRing && index === runs.length - 1;
			const next = isEnd ? start : pointAt(curve[3], run.widths[1]);
			edges.push({
				id: idOf(),
				a: here,
				b: next,
				handleA: isStraight ? null : handle(curve[0], curve[1]),
				handleB: isStraight ? null : handle(curve[3], curve[2]),
				color: run.color,
				width: null,
				isHidden: false,
			});
			here = next;
		});
	}

	return { points, edges };
};

type TDrawn = ReturnType<typeof drawnParts>;

const straightPart = (curve: TCurve, from: number, to: number): TCurve => {
	const [a, b] = [lerpVec(curve[0], curve[3], from), lerpVec(curve[0], curve[3], to)];

	return [a, a, b, b];
};

export type TCap = TShape["stroke"]["cap"];

/** A line as a shape: its color and width said once for all of it where it has only one of either. */
export const lineShape = (
	options: TPattern,
	name: string,
	cap: TCap,
	{ points, edges }: TDrawn,
	by = 0,
) => {
	const color = edges[0]?.color ?? "#000000";
	const isOneColor = edges.every((edge) => edge.color === color);
	const widest = points.reduce((most, point) => Math.max(most, point.width), 0) || 1;
	const width = Math.round(widest * 1e4) / 1e4;
	const isEven = points.every((point) => width - point.width < 0.02);

	return newShapeOf({
		name,
		points: points.map(({ width: own, ...point }) => ({
			...point,
			x: point.x + by,
			y: point.y + by,
			...(!isEven && { widthShare: Math.round((own / widest) * 1e5) / 1e5 }),
		})),
		edges: isOneColor ? edges.map((edge) => ({ ...edge, color: null })) : edges,
		origin: middleOf(options.box),
		fill: null,
		stroke: {
			enabled: edges.length > 0,
			paint: { kind: "solid", color },
			width,
			cap,
			join: options.oneLine.roundness === 0 ? "miter" : "round",
			dashLength: 0,
			dashGap: 0,
			dashOffset: 0,
			trimStart: 0,
			trimEnd: 1,
			widthProfile: [],
		},
	} as Partial<TShape>);
};
