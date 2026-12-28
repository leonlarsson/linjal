import { surfaceKeyOf } from "#/doc/geometry/topology";
import { makeEdge, makeGroup, makePoint, newShapeOf } from "#/doc/makers";
import { type TGroup } from "#/doc/schema";
import { type TStroke } from "#/doc/schema/look";
import { type TPaint } from "#/doc/schema/paint";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { mixColors, parseColor, toHex } from "#/lib/color";
import { pairTable } from "#/lib/maps";
import { boundsOf, degToRad, type IBounds, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import {
	crossingsOf,
	type ILineAcross,
	isLoop,
	landAcross,
	lengthOfLine,
	linesOverCells,
	linesShown,
	paintAcross,
	type TCellSide,
} from "./across";
import {
	areaOf,
	backdropOf,
	backOf,
	circlesOf,
	type IPatternMade,
	markColorsOf,
	markOutline,
	middleOf,
	NO_STROKE,
	noiseField,
	outlinesParts,
	QUARTER,
	rampOf,
	regularOutline,
	simplified,
	smoothLineParts,
	type TPatternOptions,
	withGapsEmpty,
	withinBox,
} from "./parts";
import { gridAcross, withWholeDashes } from "./repeats";
import {
	copiesShown,
	distanceAcross,
	fittedGrid,
	gridCell,
	gridShown,
	type IWrap,
	movedBy,
	nearestCopy,
	plainPeriods,
	roomShown,
	roundsShown,
	wayIntoTile,
	waysToShown,
} from "./wrap";

/**
 * The patterns that aren't a mesh of cells: plaid, contour maps, arches, fish scales,
 * confetti, Truchet tiles and lines that flow. Each is a group of shapes over a backdrop of
 * the first colour, the rest of the colours drawn on it.
 */

/** Whether two edges leave a point by the same handle. */
const isSameHandle = (one: TEdge["handleA"], other: TEdge["handleA"]) =>
	one && other ? one[0] === other[0] && one[1] === other[1] : one === other;

/**
 * Points and edges gathered from several makers into one shape's: points in the same place
 * made one, and edges between the same points the same way made one, so marks that touch
 * share their sides instead of lying on top of each other.
 */
const gathered = (parts: { points: TPoint[]; edges: TEdge[] }[], joinsShared = false) => {
	/** The first point in each place, and by its id the number of the one each point became. */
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
	// With `joinsShared`, a straight side two pieces both have lies inside them once joined:
	// it's left out, so they're one outline and draw as one, with no seam between them.
	const isShared: boolean[] = [];
	// By the points they join, straight ones whichever way they go, curved ones the first of them
	// and by that the next.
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

/** The colours laid as a gradient along an angle, for a stroke; one colour is a plain one. */
const strokePaintOf = (colors: string[], angle: number): TStroke["paint"] =>
	colors.length === 1
		? { kind: "solid", color: colors[0] }
		: {
				kind: "linear",
				stops: colors.map((color, i) => ({ offset: i / (colors.length - 1), color })),
				gradientAngle: angle,
				span: "shape",
			};

/**
 * The paint of lines a pattern draws of its own: its Line color when one is chosen, else the
 * kind's own colours for them (Auto).
 */
export const ownLinePaint = (
	options: Pick<TPatternOptions, "lineColor">,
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
	options: Pick<TPatternOptions, "lineWidth" | "lineStyle"> &
		Partial<
			Pick<
				TPatternOptions,
				"lineOpacity" | "lineEnds" | "lineGapScale" | "lineDashScale" | "lineDashOffset"
			>
		>,
	paint: TStroke["paint"],
	widthProfile: TStroke["widthProfile"] = [],
): TStroke => {
	const width = options.lineWidth;
	// Each style's own spacing, grown with the width, then by the pattern's gap and dash length.
	const gap = options.lineGapScale ?? 1;
	const length = options.lineDashScale ?? 1;
	const dashes = {
		solid: { cap: "round", dashLength: 0, dashGap: 0 },
		dashed: { cap: "butt", dashLength: width * 4 * length, dashGap: width * 3 * gap },
		// A dash too short to see, with round ends: a row of dots.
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
 * A line that runs along the edge of `area`, put where `position` says: centred on the edge as
 * it's given; outside, twice as wide and under the area, which covers its inner half; inside,
 * twice as wide over the area, in a clipped group whose mask is the area, so only its inner
 * half shows. Its dashes keep their lengths. Every kind's lines are placed by this one.
 */
export const placedLine = (
	area: TShape,
	line: TShape,
	position: TPatternOptions["linePosition"],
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

interface ILines {
	points: TPoint[];
	edges: TEdge[];
}

/** A shape of lines only: nothing filled, drawn by a stroke. */
const linesShape = (
	name: string,
	groupId: string,
	parts: ILines,
	stroke: TStroke,
	options: TPatternOptions,
) =>
	newShapeOf({
		name,
		groupId,
		...parts,
		origin: middleOf(options.box),
		fill: null,
		stroke,
	} as Partial<TShape>);

/** Points and edges of several makers as one shape's, each keeping its own. */
const together = (parts: ILines[]): ILines => ({
	points: parts.flatMap(({ points }) => points),
	edges: parts.flatMap(({ edges }) => edges),
});

/**
 * Lines on a tile that repeats, wherever they show. In dashes, one that goes on for ever is a
 * shape of its own, whose dashes are fitted to how long it is before it's the same again.
 */
const linesAcross = (
	wrap: IWrap,
	name: string,
	groupId: string,
	lines: ILineAcross[],
	stroke: TStroke,
	options: TPatternOptions,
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

/** What's shown of a tile that repeats and whole turns of what's on it round that. */
const wholeTurnsRound = (wrap: IWrap, [across, down]: TVec): IBounds => {
	const { tile } = wrap;
	const room = roomShown(wrap, 8);

	return {
		minX: tile.minX + Math.floor((room.minX - tile.minX) / across) * across,
		minY: tile.minY + Math.floor((room.minY - tile.minY) / down) * down,
		maxX: tile.minX + Math.ceil((room.maxX - tile.minX) / across) * across,
		maxY: tile.minY + Math.ceil((room.maxY - tile.minY) / down) * down,
	};
};

/**
 * Stripes across and down in see-through colours, so where they cross is a third colour: a
 * gingham check of even stripes, or a tartan of stripes of many widths in a repeat that
 * mirrors itself.
 */
export const plaidIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, variant } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Plaid");
	const marks = markColorsOf(colors);
	const unit = Math.max(size, 3);
	// The repeat: each stripe a width and a colour, the same down as across.
	const sett: { width: number; color: number }[] =
		variant === "tartan"
			? (() => {
					const half = Array.from({ length: 3 + Math.floor(random() * 3) }, (_, i) => ({
						width: unit * (0.2 + random() * (0.6 + stray * 1.6)),
						color: i % marks.length,
					}));
					const gaps = half.flatMap((stripe) => [
						stripe,
						{ width: unit * (0.3 + random() * 0.9), color: -1 },
					]);

					return [...gaps, ...[...gaps].reverse()];
				})()
			: [
					{ width: unit, color: 0 },
					{ width: unit, color: -1 },
				];
	const repeat = sett.reduce((sum, stripe) => sum + stripe.width, 0);
	const opacity = variant === "tartan" ? 0.6 : 0.5;
	const shapes: TShape[] = [backdropOf(options, group.id, wrap)];
	const lineLengths = new Map<string, number>();
	// On a tile that repeats, whole repeats go into it each way, and the stripes run past it.
	const periods = wrap && plainPeriods(wrap);
	const room = wrap ? wholeTurnsRound(wrap, periods as TVec) : box;

	for (const isAcross of [true, false]) {
		const [from, to] = isAcross ? [room.minY, room.maxY] : [room.minX, room.maxX];
		const period = periods?.[isAcross ? 1 : 0];
		const grown = period ? period / repeat / Math.max(Math.round(period / repeat), 1) : 1;
		const byColor = new Map<number, TVec[][]>();

		for (let start = from; start < to - 1e-6; start += repeat * grown) {
			let at = start;

			for (const stripe of sett) {
				const end = Math.min(at + stripe.width * grown, to);

				if (stripe.color >= 0 && end - at > 0.2) {
					const outline: TVec[] = isAcross
						? [
								[room.minX, at],
								[room.maxX, at],
								[room.maxX, end],
								[room.minX, end],
							]
						: [
								[at, room.minY],
								[end, room.minY],
								[end, room.maxY],
								[at, room.maxY],
							];
					byColor.set(stripe.color, [...(byColor.get(stripe.color) ?? []), outline]);
				}

				at += stripe.width * grown;

				if (at >= to) {
					break;
				}
			}
		}

		for (const [color, outlines] of byColor) {
			const { points, edges } = outlinesParts(outlines);
			const shape = newShapeOf({
				name: `${isAcross ? "Across" : "Down"} ${color + 1}`,
				groupId: group.id,
				points,
				edges,
				origin: middleOf(box),
				fill: { kind: "solid", color: marks[color % marks.length] },
				stroke: NO_STROKE,
				opacity,
			} as Partial<TShape>);
			shapes.push(shape);

			if (periods) {
				lineLengths.set(shape.id, periods[isAcross ? 0 : 1]);
			}
		}
	}

	return { shapes, groups: [group], lineLengths };
};

/** The places where a field crosses a level, worked out over a grid of samples. */
export interface IContourGrid {
	columns: number;
	rows: number;
	/** Each sample's value, by row then column, `columns + 1` to a row. */
	values: Float64Array;
	at: (column: number, row: number) => TVec;
}

/**
 * Lines where a grid of samples crosses a level, joined end to end: closed loops, or lines
 * that run off the grid's sides, each with the grid side every place on it is on (`sides`, as
 * `gridSideAt()` reads them).
 */
export const contourLines = (grid: IContourGrid, level: number) => {
	const { columns, rows, values } = grid;
	const wide = columns + 1;
	// A crossing is found by the grid side it's on, so the two cells beside it find the same one:
	// its number there, less one, with the one or two crossings its line goes on to.
	const crossingAt = new Int32Array(wide * (rows + 1) * 2);
	const sides: number[] = [];
	const spots: TVec[] = [];
	const first: number[] = [];
	const second: number[] = [];
	const crossingOn = (side: number, c: number, r: number) => {
		const known = crossingAt[side];

		if (known > 0) {
			return known - 1;
		}

		const [c2, r2] = side % 2 === 0 ? [c + 1, r] : [c, r + 1];
		const [v1, v2] = [values[r * wide + c], values[r2 * wide + c2]];
		const t = Math.min(Math.max((level - v1) / (v2 - v1 || 1e-9), 0), 1);
		const [a, b] = [grid.at(c, r), grid.at(c2, r2)];
		sides.push(side);
		spots.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
		first.push(-1);
		second.push(-1);
		crossingAt[side] = sides.length;

		return sides.length - 1;
	};
	const crossingBy = (side: TCellSide, c: number, r: number) => {
		switch (side) {
			case "top":
				return crossingOn((r * wide + c) * 2, c, r);
			case "bottom":
				return crossingOn(((r + 1) * wide + c) * 2, c, r + 1);
			case "left":
				return crossingOn((r * wide + c) * 2 + 1, c, r);
			default:
				return crossingOn((r * wide + c + 1) * 2 + 1, c + 1, r);
		}
	};
	const link = (from: number, to: number) => {
		if (first[from] === -1) {
			first[from] = to;
		} else {
			second[from] = to;
		}
	};

	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			const at = r * wide + c;
			const [topLeft, topRight] = [values[at], values[at + 1]];
			const [bottomLeft, bottomRight] = [values[at + wide], values[at + wide + 1]];
			// Most cells are all higher or all lower.
			const isHigh = topLeft >= level;

			if (
				topRight >= level === isHigh &&
				bottomLeft >= level === isHigh &&
				bottomRight >= level === isHigh
			) {
				continue;
			}

			for (const [from, to] of crossingsOf(topLeft, topRight, bottomRight, bottomLeft, level)) {
				const a = crossingBy(from, c, r);
				const b = crossingBy(to, c, r);
				link(a, b);
				link(b, a);
			}
		}
	}

	// Walked from the ends of open lines first, then round what's left, which is loops.
	const isDone = new Uint8Array(sides.length);
	const lines: { spots: TVec[]; sides: number[]; isClosed: boolean }[] = [];
	const walk = (start: number) => {
		const line = { spots: [spots[start]], sides: [sides[start]], isClosed: false };
		isDone[start] = 1;
		let at = start;

		for (;;) {
			const next = [first[at], second[at]].find((one) => one !== -1 && isDone[one] === 0);

			if (next === undefined) {
				break;
			}

			isDone[next] = 1;
			line.spots.push(spots[next]);
			line.sides.push(sides[next]);
			at = next;
		}

		line.isClosed = line.spots.length > 2 && (first[at] === start || second[at] === start);
		lines.push(line);
	};

	for (let i = 0; i < sides.length; i++) {
		if (second[i] === -1 && isDone[i] === 0) {
			walk(i);
		}
	}

	for (let i = 0; i < sides.length; i++) {
		if (isDone[i] === 0) {
			walk(i);
		}
	}

	return lines;
};

/** Whether a place is inside an outline of corners. */
export const isInsideOutline = (outline: TVec[], [x, y]: TVec) => {
	let inside = false;

	for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
		const [xi, yi] = outline[i];
		const [xj, yj] = outline[j];

		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
			inside = !inside;
		}
	}

	return inside;
};

/**
 * A map's contours over hills made of noise: the contour lines alone, every fifth heavier;
 * or the land at each height a band of its own colour, the highest the last, with its contour
 * lines drawn over the bands when they're on (`hasLines`), each a darker shade of its band
 * unless a Line color is chosen. `height` is the relief: rolling hills when low, steep peaks
 * over wide valleys when high. Map (its contour lines always, its Line color for the outlines
 * round each band) and Outlined (no contour lines) draw as links from before Bands had them.
 */
export const contoursIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, variant } = options;
	const group = makeGroup("Contours");
	const levels = Math.min(Math.max(Math.round(options.count), 1), 40);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const field = noiseField(
		options.seed,
		Math.max(size, 4) * 4,
		stray,
		options.fieldShift,
		options.fieldShiftReach,
		wrap,
	);
	const step = Math.max(Math.min(size / 5, 12), Math.sqrt((width * height) / 16000), 1.5);
	const isBands = variant !== "lines";
	// Bands draws its contour lines when they're on; an old link's Map always did.
	const hasContourLines = (variant === "bands" && options.hasLines) || variant === "map";
	// An old Map's Line color was for the outlines round its bands, not for its contour lines.
	const contourLineColor = variant === "bands" ? options.lineColor : null;
	const relief = 0.6 + options.height * 1.6;
	// Spacing leaves that share of the lowest land flat, with no lines on it, so the hills
	// stand apart over open ground.
	const lowland = Math.min(options.cellGap, 0.4);
	// Bands are closed round the box's edge: the samples a step outside it count as lowest.
	const pad = isBands && !wrap ? 1 : 0;
	const across = wrap && fittedGrid(wrap, [step, step]);
	const columns = (across?.columns ?? Math.max(Math.ceil(width / step), 1)) + pad * 2;
	const rows = (across?.rows ?? Math.max(Math.ceil(height / step), 1)) + pad * 2;
	const placeOf = (c: number, r: number): TVec => [
		box.minX + ((c - pad) * width) / (columns - pad * 2),
		box.minY + ((r - pad) * height) / (rows - pad * 2),
	];
	const values = new Float64Array((columns + 1) * (rows + 1));
	let [low, high] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const isOutside = c < pad || r < pad || c > columns - pad || r > rows - pad;
			const value = isOutside ? Number.NaN : field(...placeOf(c, r));
			values[r * (columns + 1) + c] = value;

			if (!isOutside) {
				low = Math.min(low, value);
				high = Math.max(high, value);
			}
		}
	}

	// The heights are spread over what the field reaches here, so every level shows.
	for (let i = 0; i < values.length; i++) {
		values[i] = Number.isNaN(values[i])
			? -1
			: Math.max(((values[i] - low) / (high - low || 1)) ** relief - lowland, 0) / (1 - lowland);
	}

	const clamped = ([x, y]: TVec): TVec => [
		Math.min(Math.max(x, box.minX), box.maxX),
		Math.min(Math.max(y, box.minY), box.maxY),
	];
	const isOnEdge = ([x, y]: TVec) =>
		Math.abs(x - box.minX) < 0.01 ||
		Math.abs(x - box.maxX) < 0.01 ||
		Math.abs(y - box.minY) < 0.01 ||
		Math.abs(y - box.maxY) < 0.01;
	const grid: IContourGrid = { columns, rows, values, at: placeOf };
	// On a tile that repeats, a line goes on over its edges until it meets itself.
	const land =
		wrap &&
		across &&
		landAcross(
			wrap,
			across,
			// The far row and column are the first ones again.
			values.filter((_, i) => i % (columns + 1) < columns && i < rows * (columns + 1)),
			{ tolerance: step * 0.12, leastArea: step * step * 4 },
			contourLines,
		);
	/** The contour lines at a height, one shape of them, or on a tile a shape for each length of dash. */
	const contoursAt = (level: number, stroke: TStroke, drawn: () => ILines): TShape[] => {
		const name = `Contour ${level + 1}`;

		return wrap && land
			? linesAcross(wrap, name, group.id, land.linesAt((level + 1) / (levels + 1)), stroke, options)
			: [linesShape(name, group.id, drawn(), stroke, options)];
	};
	const shapes: TShape[] = [backdropOf(options, group.id, wrap)];
	// A map's contour lines go over all its bands, so none is covered by the band above.
	const mapLines: TShape[] = [];
	const placedGroups: TGroup[] = [];
	const marks = markColorsOf(colors);
	// Every so many contours, one is drawn heavier, as a map's index contours are.
	const every = options.heavyLineEvery;
	const widthOf = (level: number) =>
		every > 0 && (level + 1) % every === 0 && levels >= every
			? options.lineWidth * 2.2
			: options.lineWidth;

	for (let level = 0; level < levels; level++) {
		const height01 = (level + 1) / (levels + 1);
		// Lines alone are followed as they are; only bands are closed round what shows.
		const lines = land
			? (isBands ? land.outlinesAt(height01) : []).map((spots) => ({ spots, isClosed: true }))
			: contourLines(grid, height01)
					.map(({ spots, isClosed }) => ({
						spots: simplified(spots.map(clamped), step * 0.12),
						isClosed,
					}))
					.filter(({ spots, isClosed }) => spots.length >= (isClosed ? 3 : 2))
					.filter(({ spots, isClosed }) => !isClosed || areaOf(spots) > step * step * 4);

		if (lines.length === 0 && !(land && !isBands)) {
			continue;
		}

		const partsOf = () =>
			lines.map(({ spots, isClosed }) => {
				const made = smoothLineParts(spots, isClosed);

				if (wrap) {
					return made;
				}

				const byId = new Map(made.points.map((point) => [point.id, point]));

				// Along the box's edge a line stays straight, so nothing bulges past it.
				for (const edge of made.edges) {
					const a = byId.get(edge.a) as TPoint;
					const b = byId.get(edge.b) as TPoint;

					if (isOnEdge([a.x, a.y])) {
						edge.handleA = null;
					}

					if (isOnEdge([b.x, b.y])) {
						edge.handleB = null;
					}
				}

				return made;
			});
		const parts = partsOf();

		if (!isBands) {
			shapes.push(
				...contoursAt(
					level,
					patternStrokeOf(
						{ ...options, lineWidth: widthOf(level) },
						ownLinePaint(options, {
							kind: "solid",
							color: rampOf(marks, levels === 1 ? 1 : level / (levels - 1)),
						}),
					),
					() => gathered(parts),
				),
			);
			continue;
		}

		// What's inside an even number of loops is a hollow in the land at this height: kept empty.
		const surfaces: Record<string, TPaint | null> = {};
		lines.forEach(({ spots }, i) => {
			const around = lines.filter(
				(other, j) => j !== i && isInsideOutline(other.spots, spots[0]),
			).length;

			if (around % 2 === 1) {
				surfaces[surfaceKeyOf(parts[i].edges.map((edge) => edge.id))] = null;
			}
		});
		const color = rampOf(colors, (level + 1) / levels);
		const band = newShapeOf({
			name: `Height ${level + 1}`,
			groupId: group.id,
			...gathered(parts),
			origin: middleOf(box),
			fill: { kind: "solid", color },
			surfaces,
			stroke: NO_STROKE,
		} as Partial<TShape>);
		const bandAt = shapes.length;
		shapes.push(band);

		if (hasContourLines) {
			// The same lines again, a darker shade of the band; not along the box's edge,
			// where the band is closed round.
			const outlineOf = () => {
				const outline = gathered(partsOf());
				const places = new Map(
					outline.points.map((point) => [point.id, [point.x, point.y] as TVec]),
				);

				for (const edge of outline.edges) {
					const [a, b] = [places.get(edge.a), places.get(edge.b)];
					edge.isHidden = Boolean(a && b && isOnEdge(a) && isOnEdge(b));
				}

				return outline;
			};
			const isIndex = widthOf(level) !== options.lineWidth;
			const stroke = patternStrokeOf(
				{ ...options, lineWidth: widthOf(level) },
				ownLinePaint(
					{ lineColor: contourLineColor },
					{ kind: "solid", color: mixColors(color, "#000000", isIndex ? 0.5 : 0.32) },
				),
			);

			for (const line of contoursAt(level, stroke, outlineOf)) {
				// Centred, they all go over every band; to a side, each goes by its own band, uphill
				// (inside) or downhill (outside). An old Map keeps its lines centred.
				if (variant !== "bands" || options.linePosition === "center") {
					mapLines.push(line);
				} else {
					const placed = placedLine(band, line, options.linePosition);
					shapes.splice(bandAt, 0, ...placed.under);
					shapes.push(...placed.over);
					placedGroups.push(...placed.groups);
				}
			}
		}
	}

	return { shapes: [...shapes, ...mapLines], groups: [group, ...placedGroups] };
};

/** A quarter of an ellipse round a middle, from one angle to the next a quarter turn on. */
const quarterArc = (middle: TVec, rx: number, ry: number, from: number) => {
	const to = from + Math.PI / 2;
	const placeAt = (angle: number): TVec => [
		middle[0] + Math.cos(angle) * rx,
		middle[1] + Math.sin(angle) * ry,
	];
	const leanAt = (angle: number): TVec => [
		-Math.sin(angle) * rx * QUARTER + 0,
		Math.cos(angle) * ry * QUARTER,
	];
	const [out, into] = [leanAt(from), leanAt(to)];

	return {
		from: placeAt(from),
		to: placeAt(to),
		handleA: out,
		handleB: backOf(into),
	};
};

/**
 * The cells of a grid in order, each with what's thrown for it. On a tile that repeats that's
 * thrown once for each of the tile's own cells (`own`), and the grid goes on past what's shown.
 */
const cellsShown = <T>(
	wrap: IWrap | undefined,
	columns: number,
	rows: number,
	throwFor: (column: number, row: number) => T,
): Record<"own" | "cells", { column: number; row: number; thrown: T }[]> => {
	const own = Array.from({ length: columns * rows }, (_, i) => {
		const [column, row] = [i % columns, Math.floor(i / columns)];

		return { column, row, thrown: throwFor(column, row) };
	});

	if (!wrap) {
		return { own, cells: own };
	}

	const { fromColumn, toColumn, fromRow, toRow } = gridShown(wrap, columns, rows, 2);
	const wide = toColumn - fromColumn;
	const cells = Array.from({ length: wide * (toRow - fromRow) }, (_, i) => {
		const [column, row] = [fromColumn + (i % wide), fromRow + Math.floor(i / wide)];
		const cell = gridCell(wrap, columns, rows, column, row);

		return { column, row, thrown: own[cell.row * columns + cell.column].thrown };
	});

	return { own, cells };
};

/** The most cells of arches, however small they're asked for. */
export const MOST_ARCHES = 900;

/**
 * A grid of arches: in each cell, bands of colour round a corner, rainbows standing on the
 * cell's floor, or rings round its middle.
 */
export const archesIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, variant } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Arches");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const side = Math.max(size, Math.sqrt((width * height) / MOST_ARCHES), 4);
	const wholeColumns = Math.max(Math.round(width / side), 1);
	// A rainbow is a half-circle, as tall as half its width: its rows are that tall, so it
	// fills its cell instead of being stretched up into a half-oval.
	// Stretch (the height setting) makes them taller or flatter: 50% is round, 100% twice as
	// tall, 0% half as tall.
	const stretch = 2 ** ((options.height - 0.5) * 2);
	const rowHeight = (variant === "rainbows" ? width / wholeColumns / 2 : side) * stretch;
	const grid = wrap && gridAcross(options, wrap, [side, rowHeight]);
	const columns = grid?.columns ?? wholeColumns;
	const rows = grid?.rows ?? Math.max(Math.round(height / rowHeight), 1);
	const [across, down] = [width / columns, height / rows];
	const bands = Math.min(Math.max(Math.round(options.count), 1), 10);
	const marks = markColorsOf(colors);
	// How far the outermost band reaches into its cell: all but a hair of the way, so it all
	// but meets its neighbours' at the corners, and less leaves room between them. Meeting
	// them exactly, a curve's own small error crosses the next one and leaves a hairline.
	const reach = Math.min(1 - options.cellGap, 0.998);
	// Each band's shapes, by colour, the outermost band first.
	// On a tile that repeats, in one order wherever the cells begin, since a line lies partly over
	// the arch beside it.
	const byBand = Array.from(
		{ length: bands },
		() => new Map<string, ILines[]>(wrap ? marks.map((color) => [color, []]) : []),
	);
	const { cells } = cellsShown(wrap, columns, rows, (column, row) => ({
		turnOf: random() < stray ? Math.floor(random() * 4) : (row + column) % 4,
		first: Math.floor(random() * marks.length),
	}));

	for (const { column, row, thrown } of cells) {
		const [x0, y0] = [box.minX + column * across, box.minY + row * down];
		const { turnOf, first } = thrown;

		for (let band = 0; band < bands; band++) {
			const share = reach * (1 - band / bands);
			const color = marks[(first + band) % marks.length];
			let made: { points: TPoint[]; edges: TEdge[] };

			if (variant === "rings") {
				made = circlesOf([
					{
						at: [x0 + across / 2, y0 + down / 2],
						radius: (across / 2) * share,
						radiusY: (down / 2) * share,
					},
				]);
			} else if (variant === "rainbows") {
				const middle: TVec = [x0 + across / 2, y0 + down];
				const radius = Math.min(across / 2, down / stretch) * share;
				const [rx, ry] = [radius, radius * stretch];
				const leftHalf = quarterArc(middle, rx, ry, Math.PI);
				const rightHalf = quarterArc(middle, rx, ry, Math.PI * 1.5);
				const points = [makePoint(leftHalf.from), makePoint(leftHalf.to), makePoint(rightHalf.to)];
				made = {
					points,
					edges: [
						makeEdge(points[0].id, points[1].id, leftHalf.handleA, leftHalf.handleB),
						makeEdge(points[1].id, points[2].id, rightHalf.handleA, rightHalf.handleB),
						makeEdge(points[2].id, points[0].id),
					],
				};
			} else {
				const corners: TVec[] = [
					[x0, y0],
					[x0 + across, y0],
					[x0 + across, y0 + down],
					[x0, y0 + down],
				];
				const corner = corners[turnOf];
				// The quarter that faces into the cell from its corner.
				const from = [0, Math.PI / 2, Math.PI, Math.PI * 1.5][turnOf];
				const arc = quarterArc(corner, across * share, down * share, from);
				const points = [makePoint(corner), makePoint(arc.from), makePoint(arc.to)];
				made = {
					points,
					edges: [
						makeEdge(points[0].id, points[1].id),
						makeEdge(points[1].id, points[2].id, arc.handleA, arc.handleB),
						makeEdge(points[2].id, points[0].id),
					],
				};
			}

			const known = byBand[band].get(color);

			if (known) {
				known.push(made);
			} else {
				byBand[band].set(color, [made]);
			}
		}
	}

	const shapes: TShape[] = [backdropOf(options, group.id, wrap)];
	byBand.forEach((byColor, band) => {
		for (const [color, parts] of byColor) {
			if (parts.length === 0) {
				continue;
			}

			const outline = gathered(parts, true);
			shapes.push(
				newShapeOf({
					name: `Arch ${band + 1}`,
					groupId: group.id,
					...outline,
					origin: middleOf(box),
					fill: { kind: "solid", color },
					stroke: NO_STROKE,
				} as Partial<TShape>),
			);
		}
	});

	return { shapes, groups: [group], startsDashesAtCorners: true };
};

/** One ring of a row of scales, in its color: the rows' in turn when flat, else the rings'. */
const scalesShape = (
	{ box, colors, variant }: TPatternOptions,
	groupId: string,
	row: number,
	ring: number,
	parts: ILines,
) => {
	const inTurn = Math.max(colors.length - 1, 1);
	const color =
		variant === "flat"
			? colors[(((row % inTurn) + inTurn) % inTurn) + (colors.length > 1 ? 1 : 0)]
			: colors[(ring + 1) % colors.length];

	return newShapeOf({
		name: `Scales ${row + 1}`,
		groupId,
		...parts,
		origin: middleOf(box),
		fill: { kind: "solid", color },
		stroke: NO_STROKE,
	} as Partial<TShape>);
};

/** Scales on a tile that repeats: whole ones everywhere, a hair wider or taller to fit it. */
const scalesAcross = (
	options: TPatternOptions,
	wrap: IWrap,
	groupId: string,
	radius: number,
	rings: number,
): TShape[] => {
	const { box } = options;
	// Half a scale to a column, and to a row half as tall: every other row lies half a one along.
	const { columns, rows, cell } = gridAcross(options, wrap, [radius, radius / 2]);
	const [rx, ry] = [cell[0], cell[1] * 2];
	const { fromColumn, toColumn, fromRow, toRow } = gridShown(wrap, columns, rows, 3);
	const rowsShown = Array.from({ length: toRow - fromRow + 1 }, (_, i) => fromRow + i);

	return rowsShown.flatMap((row) =>
		Array.from({ length: rings }, (_, ring) => {
			const share = (1 - ring / rings) * (rings === 1 ? 0.96 : 1);
			const curved: { at: TVec; radius: number; radiusY: number }[] = [];

			for (let column = fromColumn; column <= toColumn; column++) {
				if ((((column + row) % 2) + 2) % 2 === 0) {
					const at: TVec = [box.minX + column * cell[0], box.minY + row * cell[1]];
					curved.push({ at, radius: rx * share, radiusY: ry * share });
				}
			}

			return scalesShape(options, groupId, row, ring, gathered([circlesOf(curved)]));
		}),
	);
};

/** The most squares as wide as a scale's radius that fit the box, however small it's asked for. */
export const MOST_SCALES = 700;

/**
 * Fish scales, each a fan of rings, in rows that each overlap the one above: the wave
 * pattern drawn in rings, or each scale one flat colour.
 */
export const scalesIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, size, variant } = options;
	const group = makeGroup("Scales");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const radius = Math.max(size, Math.sqrt((width * height) / MOST_SCALES), 3);
	const rings = variant === "flat" ? 1 : Math.min(Math.max(Math.round(options.count), 1), 8);
	const shapes: TShape[] = [backdropOf(options, group.id, wrap)];

	if (wrap) {
		return {
			shapes: [...shapes, ...scalesAcross(options, wrap, group.id, radius, rings)],
			groups: [group],
		};
	}

	const isWhole = ([x, y]: TVec, reach: number) =>
		x - reach >= box.minX &&
		x + reach <= box.maxX &&
		y - reach >= box.minY &&
		y + reach <= box.maxY;

	for (let row = 0; box.minY + (row - 1) * (radius / 2) < box.maxY; row++) {
		const y = box.minY + row * (radius / 2);
		const shift = row % 2 === 0 ? 0 : radius;

		for (let ring = 0; ring < rings; ring++) {
			const reach = radius * (1 - ring / rings) * (rings === 1 ? 0.96 : 1);
			const curved: { at: TVec; radius: number }[] = [];
			const cut: TVec[][] = [];

			for (let x = box.minX - radius * 2 + shift; x < box.maxX + radius; x += radius * 2) {
				const at: TVec = [x, y];

				if (isWhole(at, reach)) {
					curved.push({ at, radius: reach });
				} else {
					// Cut by the box: drawn of short straight sides instead of curves.
					const kept = withinBox(regularOutline(at, reach, 40, 0), box);

					if (kept.length >= 3 && areaOf(kept) > 0.5) {
						cut.push(kept);
					}
				}
			}

			if (curved.length + cut.length === 0) {
				continue;
			}

			shapes.push(
				scalesShape(
					options,
					group.id,
					row,
					ring,
					gathered([circlesOf(curved), outlinesParts(cut)]),
				),
			);
		}
	}

	return { shapes, groups: [group] };
};

/** Marks of an outline (or a mix of them) strewn about without touching, turned every way. */
export const confettiIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, markShape } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Confetti");
	const wanted = Math.min(Math.max(Math.round(options.count), 1), 800);
	const marks = markColorsOf(colors);
	const placed: { at: TVec; radius: number; turn: number; pick: number; color: number }[] = [];
	// On a tile that repeats, none so large that it touches its own copy.
	const largest = wrap ? nearestCopy(wrap) / 2.6 : Number.POSITIVE_INFINITY;

	for (let tries = 0; placed.length < wanted && tries < wanted * 30; tries++) {
		const radius = Math.min(
			Math.max((size / 2) * (1 + (random() - 0.5) * 1.2 * stray), 1),
			largest,
		);
		const inset = wrap ? 0 : radius * 1.3;
		const at: TVec = [
			box.minX + inset + random() * Math.max(box.maxX - box.minX - inset * 2, 0),
			box.minY + inset + random() * Math.max(box.maxY - box.minY - inset * 2, 0),
		];
		const [turn, pick, color] = [random() * TAU, random(), Math.floor(random() * marks.length)];

		if (
			placed.every(
				(other) =>
					(wrap
						? distanceAcross(wrap, at, other.at)
						: Math.hypot(at[0] - other.at[0], at[1] - other.at[1])) >
					(radius + other.radius) * 1.3,
			)
		) {
			placed.push({ at, radius, turn, pick, color });
		}
	}

	const shapes = marks.flatMap((color, which) => {
		const own = placed.filter((mark) => mark.color === which);
		const mine = wrap
			? roundsShown(wrap, own, ({ radius }) => radius * 1.5, options.lineWidth * 2)
			: own;
		const circles: { at: TVec; radius: number }[] = [];
		const outlines: TVec[][] = [];

		for (const { at, radius, turn, pick } of mine) {
			const outline = markOutline(markShape, at, radius, turn, pick);

			if (outline) {
				outlines.push(outline);
			} else {
				circles.push({ at, radius });
			}
		}

		if (circles.length + outlines.length === 0) {
			return [];
		}

		return [
			newShapeOf({
				name: `Confetti ${which + 1}`,
				groupId: group.id,
				...gathered([circlesOf(circles), outlinesParts(outlines)]),
				origin: middleOf(box),
				fill: { kind: "solid", color },
				stroke: NO_STROKE,
			} as Partial<TShape>),
		];
	});

	return { shapes: [backdropOf(options, group.id, wrap), ...shapes], groups: [group] };
};

/** The winding lines of Truchet arcs on a tile that repeats, each followed until it meets itself. */
const truchetAcross = (
	wrap: IWrap,
	grid: { columns: number; rows: number },
	[across, down]: TVec,
	turnOf: (column: number, row: number) => number,
): ILineAcross[] => {
	const { minX, minY } = wrap.tile;
	// Where each side's middle is from a square's corner, and the way into the square from it.
	const sides: Record<TCellSide, { at: TVec; into: TVec }> = {
		top: { at: [across / 2, 0], into: [0, (down / 2) * QUARTER] },
		right: { at: [across, down / 2], into: [(-across / 2) * QUARTER, 0] },
		bottom: { at: [across / 2, down], into: [0, (-down / 2) * QUARTER] },
		left: { at: [0, down / 2], into: [(across / 2) * QUARTER, 0] },
	};
	const lines = linesOverCells(wrap, grid, (column, row) =>
		turnOf(column, row) % 2 === 1
			? [
					["top", "right"],
					["left", "bottom"],
				]
			: [
					["left", "top"],
					["bottom", "right"],
				],
	);

	return lines.map(({ steps, way }) => ({
		way,
		sides: steps.map(({ column, row, enter, leave }) => {
			const middleOfSide = (side: TCellSide): TVec => [
				minX + column * across + sides[side].at[0],
				minY + row * down + sides[side].at[1],
			];

			return {
				from: middleOfSide(enter),
				to: middleOfSide(leave),
				handleA: sides[enter].into,
				handleB: sides[leave].into,
			};
		}),
	}));
};

/** Lines whose sides each have ends of their own, so dashes start over at every corner. */
export const withOwnEnds = ({ points, edges }: ILines): ILines => {
	const byId = new Map(points.map((point) => [point.id, point]));

	return together(
		edges.map((edge) => {
			const [a, b] = [edge.a, edge.b].map((id) => {
				const { x, y } = byId.get(id) as TPoint;

				return makePoint([x, y]);
			});

			return { points: [a, b], edges: [makeEdge(a.id, b.id, edge.handleA, edge.handleB)] };
		}),
	);
};

/** The most tiles, however small they're asked for. */
export const MOST_TRUCHET_TILES = 2500;

/** Why Truchet's lines can't swell, or null when they can. */
export const whyNoSwell = ({
	variant,
	lineStyle,
}: Pick<TPatternOptions, "variant" | "lineStyle">) =>
	variant === "lines" || variant === "triangles"
		? "Only Arcs swell."
		: lineStyle !== "solid"
			? "Only a solid line swells: set Line style to Solid."
			: null;

/** How far a quarter circle's handles reach, as a share of its radius. */
const QUARTER_REACH = (4 / 3) * Math.tan(Math.PI / 8);
/** The widest a swollen arc gets, as a share of its tile, and the finest, in px. */
const [FATTEST_ARC, FINEST_ARC] = [0.66, 0.6];

/**
 * Truchet's arcs as outlines whose width follows a field of noise, so the lines swell and thin
 * out as they wind. An arc is as wide where it leaves a tile as the next one begins there.
 */
const swollenArcs = (
	options: TPatternOptions,
	groupId: string,
	cells: { column: number; row: number; thrown: { turn: number } }[],
	[wide, tall]: TVec,
	wrap?: IWrap,
): TShape[] => {
	const { box, colors, angle, truchet, lineWidth, lineOpacity } = options;
	const side = Math.min(wide, tall);
	const drift = options.fieldShift - Math.round(options.fieldShift);
	const land = noiseField(
		options.seed + 53,
		(Math.min(box.maxX - box.minX, box.maxY - box.minY) / 2.4) * truchet.swellScale,
		0.15,
		drift,
		options.fieldShiftReach,
		wrap,
	);
	/** Half an arc's width where it crosses a tile's side, as a share of the tile. */
	const halfAt = (x: number, y: number) => {
		const share = Math.min(Math.max((land(x - box.minX, y - box.minY) - 0.5) * 2.4 + 0.5, 0), 1);
		const swollen = lerp(FINEST_ARC / side, FATTEST_ARC, share);

		return lerp(Math.min(lineWidth / side, 0.98), swollen, truchet.swell) / 2;
	};
	// Arcs that lap each other, across a tile or a hair past its side, are kept in shapes apart;
	// see-through ones don't lap, or it would show.
	const lap = lineOpacity < 1 ? 0 : 0.5 / side;
	const lots = Array.from({ length: 4 }, () => ({ points: [] as TPoint[], edges: [] as TEdge[] }));

	for (const { column, row, thrown } of cells) {
		const isFalling = thrown.turn % 2 === 0;

		for (const which of [0, 1]) {
			const [right, low] = isFalling ? [which, which] : [1 - which, which];
			const [toX, toY] = [right === 0 ? wide : -wide, low === 0 ? tall : -tall];
			const [cx, cy] = [box.minX + (column + right) * wide, box.minY + (row + low) * tall];
			const from = halfAt(cx + toX / 2, cy);
			const to = halfAt(cx, cy + toY / 2);
			const corners = [
				[0.5 + from, -lap],
				[-lap, 0.5 + to],
				[-lap, 0.5 - to],
				[0.5 - from, -lap],
			].map(([x, y]) => makePoint([cx + x * toX, cy + y * toY]));
			const [a, b, c, d] = corners.map(({ id }) => id);
			const bend = (x: number, y: number): TVec => [
				x * toX * QUARTER_REACH,
				y * toY * QUARTER_REACH,
			];
			const lot = lots[(Math.abs(row + column) % 2) * 2 + which];
			lot.points.push(...corners);
			lot.edges.push(
				makeEdge(a, b, bend(0, 0.5 + from), bend(0.5 + to, 0)),
				makeEdge(b, c),
				makeEdge(c, d, bend(0.5 - to, 0), bend(0, 0.5 - from)),
				makeEdge(d, a),
			);
		}
	}

	const { paint } = patternStrokeOf(
		options,
		ownLinePaint(options, strokePaintOf(markColorsOf(colors), angle)),
	);
	const ends: TVec[] = [
		[box.minX, box.minY],
		[box.maxX, box.maxY],
	];

	return lots
		.filter(({ edges }) => edges.length > 0)
		.map(({ points, edges }) =>
			newShapeOf({
				name: "Truchet",
				groupId,
				// The box's corners, so the colors run across all of it alike in every shape.
				points: [...points, ...ends.map((at) => makePoint(at))],
				edges,
				origin: middleOf(box),
				fill: paint,
				stroke: NO_STROKE,
			} as Partial<TShape>),
		);
};

/**
 * Truchet tiles: squares each holding two quarter arcs (or a diagonal, or a half filled) at
 * one of two turns, which join from tile to tile into winding lines. Orderly, the turns
 * alternate into rings; irregular, they wander.
 */
export const truchetIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, variant, angle } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Truchet");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const side = Math.max(size, Math.sqrt((width * height) / MOST_TRUCHET_TILES), 3);
	const grid = wrap && gridAcross(options, wrap, [side, side]);
	const columns = grid?.columns ?? Math.max(Math.round(width / side), 1);
	const rows = grid?.rows ?? Math.max(Math.round(height / side), 1);
	const [across, down] = [width / columns, height / rows];
	const marks = markColorsOf(colors);
	const points = new Map<string, TPoint>();
	const pointAt = (at: TVec) => {
		const key = `${Math.round(at[0] * 100)},${Math.round(at[1] * 100)}`;
		let known = points.get(key);

		if (!known) {
			known = makePoint(at);
			points.set(key, known);
		}

		return known;
	};
	const edges: TEdge[] = [];
	const halves: TVec[][][] = marks.map(() => []);
	const { cells, own } = cellsShown(wrap, columns, rows, (column, row) => ({
		turn: random() < stray ? Math.floor(random() * 4) : (row + column) % 2 === 0 ? 0 : 1,
		// Only a half filled takes a color of its own.
		color: variant === "triangles" ? Math.floor(random() * marks.length) : 0,
	}));
	const turnOf = (column: number, row: number) => own[row * columns + column].thrown.turn;
	/** A square's two arcs, each a quarter round one of two corners across from each other. */
	const arcsOf = (column: number, row: number, turn: number) => {
		const [x0, y0] = [box.minX + column * across, box.minY + row * down];
		const [x1, y1] = [x0 + across, y0 + down];
		const [rx, ry] = [across / 2, down / 2];

		return turn % 2 === 1
			? [quarterArc([x1, y0], rx, ry, Math.PI / 2), quarterArc([x0, y1], rx, ry, Math.PI * 1.5)]
			: [quarterArc([x0, y0], rx, ry, 0), quarterArc([x1, y1], rx, ry, Math.PI)];
	};

	for (const { column, row, thrown } of cells) {
		const [x0, y0] = [box.minX + column * across, box.minY + row * down];
		const [x1, y1] = [x0 + across, y0 + down];
		const { turn, color } = thrown;

		if (variant === "triangles") {
			const corners: TVec[] = [
				[x0, y0],
				[x1, y0],
				[x1, y1],
				[x0, y1],
			];
			halves[color].push([0, 1, 2].map((k) => corners[(turn + k) % 4]));
			continue;
		}

		if (variant === "lines") {
			const [from, to] =
				turn % 2 === 1
					? [pointAt([x1, y0]), pointAt([x0, y1])]
					: [pointAt([x0, y0]), pointAt([x1, y1])];
			edges.push(makeEdge(from.id, to.id));
			continue;
		}

		if (!wrap) {
			for (const arc of arcsOf(column, row, turn)) {
				edges.push(makeEdge(pointAt(arc.from).id, pointAt(arc.to).id, arc.handleA, arc.handleB));
			}
		}
	}

	const shapes: TShape[] = [backdropOf(options, group.id, wrap)];

	if (variant === "triangles") {
		halves.forEach((outlines, which) => {
			if (outlines.length > 0) {
				const { points: corners, edges: sides, edgesOfCells } = outlinesParts(outlines);
				const shape = newShapeOf({
					name: `Truchet ${which + 1}`,
					groupId: group.id,
					points: corners,
					edges: sides,
					origin: middleOf(box),
					fill: { kind: "solid", color: marks[which] },
					stroke: NO_STROKE,
				} as Partial<TShape>);
				shapes.push(withGapsEmpty(shape, edgesOfCells));
			}
		});

		return { shapes, groups: [group], startsDashesAtCorners: true };
	}

	if (options.truchet.swell > 0 && whyNoSwell(options) === null) {
		return {
			shapes: [...shapes, ...swollenArcs(options, group.id, cells, [across, down], wrap)],
			groups: [group],
		};
	}

	const drawn = { points: [...points.values()], edges };

	if (!wrap) {
		const paint = ownLinePaint(options, strokePaintOf(marks, angle));
		shapes.push(linesShape("Truchet", group.id, drawn, patternStrokeOf(options, paint), options));

		return { shapes, groups: [group] };
	}

	// On a tile that repeats, arcs that wind on over its edges are each followed all the way, a
	// whole number of dashes to an arc; diagonals each start their dashes at their own top.
	const isArcs = variant !== "lines";
	const winding = isArcs ? truchetAcross(wrap, { columns, rows }, [across, down], turnOf) : [];
	const lines = isArcs
		? together(winding.flatMap((line) => linesShown(wrap, line, options.lineWidth * 2)))
		: options.lineStyle === "solid"
			? drawn
			: withOwnEnds(drawn);
	const spots = lines.points.map(({ x, y }): TVec => [x, y]);
	const paint = ownLinePaint(options, paintAcross(wrap, marks, angle, boundsOf(spots)));
	const stroke = withWholeDashes(
		patternStrokeOf(options, paint),
		isArcs ? lengthOfLine({ sides: winding[0].sides.slice(0, 1) }) : Math.hypot(across, down),
	);
	shapes.push(linesShape("Truchet", group.id, lines, stroke, options));

	return { shapes, groups: [group] };
};

/** A place on a tile that repeats and its copies past the edges, as far as `reach` from them. */
const copiesNear = (wrap: IWrap, at: TVec, reach: number): TVec[] => {
	const home = { ...wrap, shown: wrap.tile };

	return waysToShown(home, { minX: at[0], minY: at[1], maxX: at[0], maxY: at[1] }, reach).map(
		([dx, dy]): TVec => [at[0] + dx, at[1] + dy],
	);
};

/** Whether a place is within `reach` of a copy of another, not counting that other itself. */
const isNearCopy = (wrap: IWrap, of: TVec, at: TVec, reach: number) => {
	const straight = Math.hypot(at[0] - of[0], at[1] - of[1]);
	const across = distanceAcross(wrap, of, at);

	return across < reach && across < straight - 1e-6;
};

/** The most squares as wide as two lines are apart that fit the box, however close they're asked for. */
export const MOST_FLOW_SQUARES = 1800;

/**
 * Lines that flow side by side through a field of turns, kept about as far apart as `size`
 * all along: straight as the angle when even, swirling as they get irregular.
 */
export const flowIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, variant, angle } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Flow");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const apart = Math.max(size, Math.sqrt((width * height) / MOST_FLOW_SQUARES), 4);
	// The lines are laid out on the land at rest, and a drifting one only bends them (below), so
	// as it moves no line drops out, comes back or takes another's color, and at a whole turn
	// it's the very picture at rest again.
	const turnIn = (field: (x: number, y: number) => number) => (x: number, y: number) =>
		base + (field(x, y) - 0.5) * swirl;
	const base = degToRad(angle);
	const swirl = TAU * (0.15 + stray * 1.6);
	const turnAt = turnIn(noiseField(options.seed + 11, apart * 7, 0.3, 0, 0, wrap));
	const drift = options.fieldShift - Math.round(options.fieldShift);
	const driftedTurnAt =
		drift === 0
			? null
			: turnIn(noiseField(options.seed + 11, apart * 7, 0.3, drift, options.fieldShiftReach, wrap));
	const step = apart * 0.3;
	// Where every line's points are, in squares of `apart`, so nearness is asked of a few.
	const taken = new Map<string, { at: TVec; line: number }[]>();
	const cellOf = (x: number, y: number) => `${Math.floor(x / apart)},${Math.floor(y / apart)}`;
	// On a tile that repeats, a place is on the tile's own copy of it, and what's near its edges
	// is kept by the far ones too.
	const keep = (at: TVec, line: number) => {
		const spots = wrap ? copiesNear(wrap, at, apart * 2) : [at];

		for (const spot of spots) {
			const key = cellOf(...spot);
			taken.set(key, [...(taken.get(key) ?? []), { at: spot, line }]);
		}
	};
	const isClear = ([x, y]: TVec, line: number, closest: number) => {
		const [cx, cy] = [Math.floor(x / apart), Math.floor(y / apart)];

		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				for (const other of taken.get(`${cx + dx},${cy + dy}`) ?? []) {
					if (other.line !== line && Math.hypot(other.at[0] - x, other.at[1] - y) < closest) {
						return false;
					}
				}
			}
		}

		return true;
	};
	const isInside = ([x, y]: TVec) =>
		wrap !== undefined || (x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY);
	const onTile = (at: TVec): TVec => {
		const [dx, dy] = wrap ? wayIntoTile(wrap, at) : [0, 0];

		return [at[0] + dx, at[1] + dy];
	};
	const most = Math.ceil((Math.max(width, height) * 2) / step);
	// Half a step to see which way, then the whole step that way.
	const stepFrom = (at: TVec, way: 1 | -1, turnOf: (x: number, y: number) => number): TVec => {
		const turn = turnOf(...at);
		const half: TVec = [
			at[0] + Math.cos(turn) * step * 0.5 * way,
			at[1] + Math.sin(turn) * step * 0.5 * way,
		];
		const turnThere = turnOf(...half);

		return [at[0] + Math.cos(turnThere) * step * way, at[1] + Math.sin(turnThere) * step * way];
	};
	const trace = (from: TVec, line: number, way: 1 | -1, before: TVec[] = []) => {
		const spots: TVec[] = [];
		let at = from;

		for (let i = 0; i < most; i++) {
			const next = stepFrom(at, way, turnAt);

			if (!isInside(next) || !isClear(onTile(next), line, apart * 0.5)) {
				break;
			}

			// A line that curls back onto itself stops before it crosses. Over the edges of a tile
			// that repeats, it can also come round to where it went the other way.
			const isOwnNear = wrap
				? [...before.slice(4), ...spots.slice(0, -4)].some(
						(spot) => distanceAcross(wrap, spot, next) < apart * 0.5,
					) || spots.slice(-4).some((spot) => isNearCopy(wrap, spot, next, apart * 0.5))
				: spots
						.slice(0, -4)
						.some((spot) => Math.hypot(spot[0] - next[0], spot[1] - next[1]) < apart * 0.5);

			if (isOwnNear) {
				break;
			}

			spots.push(next);
			at = next;
		}

		return spots;
	};
	const lines: TVec[][] = [];
	// Where each line starts, and how many steps it takes back and on from there.
	const laid: { start: TVec; back: number; on: number }[] = [];
	// Starts on a shuffled grid, each only where no line passes near.
	const starts: TVec[] = [];

	for (let y = box.minY + apart / 2; y < box.maxY; y += apart) {
		for (let x = box.minX + apart / 2; x < box.maxX; x += apart) {
			starts.push([x + (random() - 0.5) * apart * 0.8, y + (random() - 0.5) * apart * 0.8]);
		}
	}

	for (let i = starts.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[starts[i], starts[j]] = [starts[j], starts[i]];
	}

	for (const start of starts) {
		if (!isInside(start) || !isClear(onTile(start), -1, apart * 0.9)) {
			continue;
		}

		const line = lines.length;
		const back = trace(start, line, -1);
		const on = trace(start, line, 1, back);
		const spots = [...back.reverse(), start, ...on];

		if (spots.length < 5) {
			continue;
		}

		lines.push(spots);
		laid.push({ start, back: back.length, on: on.length });

		for (const at of spots) {
			keep(at, line);
		}
	}

	const marks = markColorsOf(colors);
	const byColor = marks.map(() => [] as { points: TPoint[]; edges: TEdge[] }[]);
	// Drifting, each line is traced again from where it starts, as many steps each way, through
	// the moved land, stopping only at the box's edge.
	const retrace = (
		from: TVec,
		count: number,
		way: 1 | -1,
		turnOf: (x: number, y: number) => number,
	) => {
		const spots: TVec[] = [];
		let at = from;

		for (let i = 0; i < count; i++) {
			const next = stepFrom(at, way, turnOf);

			if (!isInside(next)) {
				break;
			}

			spots.push(next);
			at = next;
		}

		return spots;
	};
	const shown = driftedTurnAt
		? laid.map(({ start, back, on }) => [
				...retrace(start, back, -1, driftedTurnAt).reverse(),
				start,
				...retrace(start, on, 1, driftedTurnAt),
			])
		: lines;

	for (const spots of shown) {
		// Each line takes its color in turn even when drifting has left it too short to draw, so
		// the others keep theirs.
		const which = Math.floor(random() * marks.length);

		if (spots.length > 1) {
			const few = simplified(spots, step * 0.08);
			const copies = wrap
				? copiesShown(wrap, [few], boundsOf, step + options.lineWidth * 2).map(({ by }) =>
						movedBy(few, by),
					)
				: [few];
			byColor[which].push(...copies.map((copy) => smoothLineParts(copy, false)));
		}
	}

	const taper: TStroke["widthProfile"] =
		variant === "tapered"
			? [
					[0, 0],
					[0.5, 1],
					[1, 0],
				]
			: [];
	const shapes: TShape[] = [backdropOf(options, group.id, wrap)];
	byColor.forEach((parts, which) => {
		if (parts.length > 0) {
			shapes.push(
				linesShape(
					`Flow ${which + 1}`,
					group.id,
					wrap ? together(parts) : gathered(parts),
					patternStrokeOf(
						options,
						ownLinePaint(options, { kind: "solid", color: marks[which] }),
						taper,
					),
					options,
				),
			);
		}
	});

	return { shapes, groups: [group] };
};
