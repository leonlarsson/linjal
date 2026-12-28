import { makeEdge, makeGroup, makePoint, newShapeOf } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { boundsOf, lerp, seededRandom, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import {
	type ILineAcross,
	lengthOfLine,
	linesOverCells,
	linesShown,
	type TCellSide,
} from "./across/linesAcross";
import { paintAcross } from "./across/paintAcross";
import { cellsShown, quarterArc } from "./arches";
import {
	type ILines,
	linesShape,
	ownLinePaint,
	patternStrokeOf,
	strokePaintOf,
	together,
} from "./linePaint";
import { QUARTER } from "./markShapes";
import { noiseField } from "./noise";
import { middleOf } from "./outlines";
import { backdropOf, NO_STROKE, outlinesParts, withGapsEmpty } from "./outlinesShape";
import { gridAcross } from "./repeats/gridRepeats";
import { withWholeDashes } from "./repeats/stripeRepeats";
import { markColorsOf } from "./shares";
import { type IWrap } from "./wrap";

/** The winding lines of Truchet arcs on a tile that repeats, each followed until it meets itself. */
const truchetAcross = (
	wrap: IWrap,
	grid: { columns: number; rows: number },
	[across, down]: TVec,
	turnOf: (column: number, row: number) => number,
): ILineAcross[] => {
	const { minX, minY } = wrap.tile;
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
export const whyNoSwell = ({ variant, lineStyle }: Pick<TPattern, "variant" | "lineStyle">) =>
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
 * Truchet's arcs as outlines whose width follows a field of noise.
 * So the lines swell and thin out as they wind.
 * An arc is as wide where it leaves a tile as the next one begins there.
 */
const swollenArcs = (
	options: TPattern,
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
	// Arcs that lap each other, across a tile or a hair past its side, are kept in shapes apart.
	// See-through ones don't lap, or it would show.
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
 * Truchet tiles: squares each holding two quarter arcs at one of two turns.
 * Orderly, the turns alternate into rings.
 * Irregular, they wander.
 */
export const truchetIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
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
