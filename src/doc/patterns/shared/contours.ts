import { surfaceKeyOf } from "#/doc/geometry/topology/findSurfaces";
import { makeGroup, newShapeOf } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TGroup } from "#/doc/schema";
import { type TStroke } from "#/doc/schema/look";
import { type TPaint } from "#/doc/schema/paint";
import { type TPoint, type TShape } from "#/doc/schema/shape";
import { mixColors } from "#/lib/color";
import { type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { crossingsOf, landAcross } from "./across/landAcross";
import { type TCellSide } from "./across/linesAcross";
import {
	gathered,
	type ILines,
	linesAcross,
	linesShape,
	ownLinePaint,
	patternStrokeOf,
	placedLine,
} from "./linePaint";
import { noiseField } from "./noise";
import { areaOf, middleOf, simplified, smoothLineParts } from "./outlines";
import { backdropOf, NO_STROKE } from "./outlinesShape";
import { markColorsOf, rampOf } from "./shares";
import { fittedGrid, type IWrap } from "./wrap";

/** The places where a field crosses a level, worked out over a grid of samples. */
export interface IContourGrid {
	columns: number;
	rows: number;
	/** Each sample's value, by row then column, `columns + 1` to a row. */
	values: Float64Array;
	at: (column: number, row: number) => TVec;
}

/** Lines where a grid of samples crosses a level, joined end to end. */
export const contourLines = (grid: IContourGrid, level: number) => {
	const { columns, rows, values } = grid;
	const wide = columns + 1;
	// A crossing is found by the grid side it's on, so the two cells beside it find the same one.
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

/** A map's contours over hills made of noise: the contour lines alone, every fifth heavier. */
export const contoursIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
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
	// Spacing leaves that share of the lowest land flat, with no lines on it.
	// So the hills stand apart over open ground.
	const lowland = Math.min(options.cellGap, 0.4);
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
			values.filter((_, i) => i % (columns + 1) < columns && i < rows * (columns + 1)),
			{ tolerance: step * 0.12, leastArea: step * step * 4 },
			contourLines,
		);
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
			// The same lines again, a darker shade of the band.
			// Not along the box's edge, where the band is closed round.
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
				// Centred, they all go over every band.
				// To a side, each goes by its own band, uphill (inside) or downhill (outside).
				// An old Map keeps its lines centred.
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
