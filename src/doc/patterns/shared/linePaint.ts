import { makeGroup, newShapeOf } from "#/doc/makers";
import { type TGroup } from "#/doc/schema";
import { type TStroke } from "#/doc/schema/look";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { parseColor, toHex } from "#/lib/color";
import { pairTable } from "#/lib/maps";

import { type TPattern } from "../patternSchema";

import { type ILineAcross, isLoop, lengthOfLine, linesShown } from "./across/linesAcross";
import { middleOf } from "./outlines";
import { withWholeDashes } from "./repeats/stripeRepeats";
import { type IWrap } from "./wrap";

/**
 * The patterns that aren't a mesh of cells.
 * Each is a group of shapes over a backdrop of the first colour, the rest of the colours drawn on it.
 */

const isSameHandle = (one: TEdge["handleA"], other: TEdge["handleA"]) =>
	one && other ? one[0] === other[0] && one[1] === other[1] : one === other;

export const gathered = (parts: { points: TPoint[]; edges: TEdge[] }[], joinsShared = false) => {
	const points: TPoint[] = [];
	const pointIn = pairTable();
	const numberOf = new Map<string, number>();

	for (const part of parts) {
		for (const point of part.points) {
			const x = Math.round(point.x * 100);
			const y = Math.round(point.y * 100);
			let number = pointIn.get(x, y);

			if (number === -1) {
				number = points.length;
				pointIn.set(x, y, number);
				points.push(point);
			}

			numberOf.set(point.id, number);
		}
	}

	const edges: TEdge[] = [];
	// With `joinsShared`, a straight side two pieces both have lies inside them once joined: it's left out.
	// So they're one outline and draw as one, with no seam between them.
	const isShared: boolean[] = [];
	const straightOf = pairTable();
	const curvedOf = pairTable();
	const nextOf: number[] = [];
	const isUsed = new Uint8Array(points.length);
	/** The edge there already between two points by the same curve, if any. */
	const knownOf = (edge: TEdge, a: number, b: number, isStraight: boolean) => {
		if (isStraight) {
			return a < b ? straightOf.get(a, b) : straightOf.get(b, a);
		}

		let known = curvedOf.get(a, b);

		while (
			known !== -1 &&
			!(
				isSameHandle(edges[known].handleA, edge.handleA) &&
				isSameHandle(edges[known].handleB, edge.handleB)
			)
		) {
			known = nextOf[known];
		}

		return known;
	};

	for (const part of parts) {
		for (const edge of part.edges) {
			const a = numberOf.get(edge.a);
			const b = numberOf.get(edge.b);

			if (a === undefined || b === undefined || a === b) {
				continue;
			}

			const isStraight = !edge.handleA && !edge.handleB;
			const known = knownOf(edge, a, b, isStraight);

			if (known !== -1) {
				isShared[known] ||= isStraight && joinsShared;
				continue;
			}

			const number = edges.length;

			if (isStraight) {
				straightOf.set(Math.min(a, b), Math.max(a, b), number);
				nextOf.push(-1);
			} else {
				nextOf.push(curvedOf.get(a, b));
				curvedOf.set(a, b, number);
			}

			isShared.push(false);
			const [from, to] = [points[a].id, points[b].id];
			edges.push(edge.a === from && edge.b === to ? edge : { ...edge, a: from, b: to });
		}
	}

	const kept = edges.filter((edge, i) => {
		if (isShared[i]) {
			return false;
		}

		isUsed[numberOf.get(edge.a) ?? 0] = 1;
		isUsed[numberOf.get(edge.b) ?? 0] = 1;

		return true;
	});

	return { points: points.filter((_, i) => isUsed[i] === 1), edges: kept };
};

export const strokePaintOf = (colors: string[], angle: number): TStroke["paint"] =>
	colors.length === 1
		? { kind: "solid", color: colors[0] }
		: {
				kind: "linear",
				stops: colors.map((color, i) => ({ offset: i / (colors.length - 1), color })),
				gradientAngle: angle,
				span: "shape",
			};

/** The paint of lines a pattern draws of its own. */
export const ownLinePaint = (
	options: Pick<TPattern, "lineColor">,
	auto: TStroke["paint"],
): TStroke["paint"] => (options.lineColor ? { kind: "solid", color: options.lineColor } : auto);

/** A paint made more see-through by `opacity`, every colour in it alike. */
const fadedPaint = (paint: TStroke["paint"], opacity: number): TStroke["paint"] => {
	if (opacity >= 1) {
		return paint;
	}

	const faded = (color: string) => {
		const rgba = parseColor(color);

		return toHex({ ...rgba, a: rgba.a * Math.max(opacity, 0) });
	};

	return paint.kind === "solid"
		? { ...paint, color: faded(paint.color) }
		: { ...paint, stops: paint.stops.map((stop) => ({ ...stop, color: faded(stop.color) })) };
};

/** A line of the pattern's own line width, style and opacity, in a paint. */
export const patternStrokeOf = (
	options: Pick<TPattern, "lineWidth" | "lineStyle"> &
		Partial<
			Pick<
				TPattern,
				"lineOpacity" | "lineEnds" | "lineGapScale" | "lineDashScale" | "lineDashOffset"
			>
		>,
	paint: TStroke["paint"],
	widthProfile: TStroke["widthProfile"] = [],
): TStroke => {
	const width = options.lineWidth;
	const gap = options.lineGapScale ?? 1;
	const length = options.lineDashScale ?? 1;
	const dashes = {
		solid: { cap: "round", dashLength: 0, dashGap: 0 },
		dashed: { cap: "butt", dashLength: width * 4 * length, dashGap: width * 3 * gap },
		dotted: { cap: "round", dashLength: 0.01, dashGap: width * 2.5 * gap },
	}[options.lineStyle] as Pick<TStroke, "cap" | "dashLength" | "dashGap">;
	// Ends chosen apply to lines and dashes; a dot is a round end, so dots keep it.
	const ends = options.lineEnds ?? "auto";

	if (ends !== "auto" && options.lineStyle !== "dotted") {
		dashes.cap = ends === "flat" ? "butt" : ends;
	}

	return {
		enabled: true,
		paint: fadedPaint(paint, options.lineOpacity ?? 1),
		width,
		join: "round",
		// Marching: a whole dash and gap on per 1, along the way the line runs.
		dashOffset: options.lineDashOffset
			? -options.lineDashOffset * (dashes.dashLength + dashes.dashGap)
			: 0,
		trimStart: 0,
		trimEnd: 1,
		widthProfile,
		...dashes,
	};
};

/** What a line set to one side of its edge is drawn as: shapes under the area, over it, and groups. */
export interface IPlacedLine {
	under: TShape[];
	over: TShape[];
	groups: TGroup[];
}

/**
 * A line that runs along the edge of `area`, put where `position` says.
 * Centred on the edge as it's given.
 * Outside, twice as wide and under the area, which covers its inner half.
 */
export const placedLine = (
	area: TShape,
	line: TShape,
	position: TPattern["linePosition"],
): IPlacedLine => {
	if (position === "center") {
		return { under: [], over: [line], groups: [] };
	}

	const wide = { ...line, stroke: { ...line.stroke, width: line.stroke.width * 2 } };

	if (position === "outside") {
		return { under: [wide], over: [], groups: [] };
	}

	const group = makeGroup(`${line.name} inside`, { parentId: line.groupId, isClipped: true });
	const mask: TShape = {
		...area,
		id: `${line.id}-edge`,
		name: "Line edge",
		groupId: group.id,
		fill: null,
		stroke: { ...area.stroke, enabled: false },
		glow: { ...area.glow, enabled: false },
		effects: [],
	};

	return { under: [], over: [mask, { ...wide, groupId: group.id }], groups: [group] };
};

export interface ILines {
	points: TPoint[];
	edges: TEdge[];
}

/** A shape of lines only: nothing filled, drawn by a stroke. */
export const linesShape = (
	name: string,
	groupId: string,
	parts: ILines,
	stroke: TStroke,
	options: TPattern,
) =>
	newShapeOf({
		name,
		groupId,
		...parts,
		origin: middleOf(options.box),
		fill: null,
		stroke,
	} as Partial<TShape>);

export const together = (parts: ILines[]): ILines => ({
	points: parts.flatMap(({ points }) => points),
	edges: parts.flatMap(({ edges }) => edges),
});

export const linesAcross = (
	wrap: IWrap,
	name: string,
	groupId: string,
	lines: ILineAcross[],
	stroke: TStroke,
	options: TPattern,
): TShape[] => {
	const shownOf = (some: ILineAcross[]) =>
		together(some.flatMap((line) => linesShown(wrap, line, stroke.width * 2)));
	const hasOwn = (line: ILineAcross) => stroke.dashLength > 0 && line.way !== null && !isLoop(line);
	const rest = lines.filter((line) => !hasOwn(line));

	return [
		...(rest.length > 0 ? [linesShape(name, groupId, shownOf(rest), stroke, options)] : []),
		...lines
			.filter(hasOwn)
			.map((line) =>
				linesShape(
					name,
					groupId,
					shownOf([line]),
					withWholeDashes(stroke, lengthOfLine(line)),
					options,
				),
			),
	];
};
