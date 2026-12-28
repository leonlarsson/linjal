import { makeEdge, makeGroup, makePoint, newShapeOf } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { seededRandom, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { gathered, type ILines } from "./linePaint";
import { circlesOf, QUARTER } from "./markShapes";
import { backOf, middleOf } from "./outlines";
import { backdropOf, NO_STROKE } from "./outlinesShape";
import { gridAcross } from "./repeats/gridRepeats";
import { markColorsOf } from "./shares";
import { gridCell, gridShown, type IWrap } from "./wrap";

/** A quarter of an ellipse round a middle, from one angle to the next a quarter turn on. */
export const quarterArc = (middle: TVec, rx: number, ry: number, from: number) => {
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

export const cellsShown = <T>(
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

/** A grid of arches: bands of colour round a corner, rainbows, or rings. */
export const archesIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, variant } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Arches");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const side = Math.max(size, Math.sqrt((width * height) / MOST_ARCHES), 4);
	const wholeColumns = Math.max(Math.round(width / side), 1);
	// A rainbow is a half-circle, as tall as half its width.
	// Its rows are that tall, so it fills its cell instead of being stretched up into a half-oval.
	// Stretch makes them taller or flatter: 50% is round, 100% twice as tall, 0% half as tall.
	const stretch = 2 ** ((options.height - 0.5) * 2);
	const rowHeight = (variant === "rainbows" ? width / wholeColumns / 2 : side) * stretch;
	const grid = wrap && gridAcross(options, wrap, [side, rowHeight]);
	const columns = grid?.columns ?? wholeColumns;
	const rows = grid?.rows ?? Math.max(Math.round(height / rowHeight), 1);
	const [across, down] = [width / columns, height / rows];
	const bands = Math.min(Math.max(Math.round(options.count), 1), 10);
	const marks = markColorsOf(colors);
	// How far the outermost band reaches into its cell: all but a hair of the way.
	// So it all but meets its neighbours' at the corners, and less leaves room between them.
	// Meeting them exactly, a curve's own small error crosses the next one and leaves a hairline.
	const reach = Math.min(1 - options.cellGap, 0.998);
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
