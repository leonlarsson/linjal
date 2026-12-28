import { makeEdge, makePoint } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TEdge, type TPoint } from "#/doc/schema/shape";
import { TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { turnedAbout } from "./outlines";

/** A quarter of a circle as one curve: how long its handles are, as a share of the radius. */
export const QUARTER = 0.5522847498;

/** The points and edges of circles (or ellipses, given two radii), as one shape's. */
export const circlesOf = (circles: { at: TVec; radius: number; radiusY?: number }[]) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (const { at, radius, radiusY = radius } of circles) {
		const [kx, ky] = [radius * QUARTER, radiusY * QUARTER];
		const ring = [
			makePoint([at[0] + radius, at[1]]),
			makePoint([at[0], at[1] + radiusY]),
			makePoint([at[0] - radius, at[1]]),
			makePoint([at[0], at[1] - radiusY]),
		];
		points.push(...ring);
		edges.push(
			makeEdge(ring[0].id, ring[1].id, [0, ky], [kx, 0]),
			makeEdge(ring[1].id, ring[2].id, [-kx, 0], [0, ky]),
			makeEdge(ring[2].id, ring[3].id, [0, -ky], [-kx, 0]),
			makeEdge(ring[3].id, ring[0].id, [kx, 0], [0, -ky]),
		);
	}

	return { points, edges };
};

/** The corners of a regular outline round a place: `sides` of them, the first at `turn`. */
export const regularOutline = (at: TVec, radius: number, sides: number, turn: number): TVec[] =>
	Array.from({ length: sides }, (_, i): TVec => {
		const angle = turn + (TAU * i) / sides;

		return [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius];
	});

/** A star's corners round a place: `tips` points, the inner corners `inner` of the way out. */
export const starOutline = (at: TVec, radius: number, tips: number, inner: number, turn: number) =>
	Array.from({ length: tips * 2 }, (_, i): TVec => {
		const angle = turn + (Math.PI * i) / tips;
		const reach = i % 2 === 0 ? radius : radius * inner;

		return [at[0] + Math.cos(angle) * reach, at[1] + Math.sin(angle) * reach];
	});

export type TMarkShape = TPattern["markShape"];

/** The marks `mixed` chooses among: confetti's usual shapes. */
const MIXED_MARKS: TMarkShape[] = ["strip", "circle", "triangle", "square", "strip", "star"];

/**
 * A mark's outline as corners round a place, `radius` its reach and `turn` how it's turned.
 * `mixed` picks one by `pick`, from 0 to 1.
 */
export const markOutline = (
	shape: TMarkShape,
	at: TVec,
	radius: number,
	turn: number,
	pick = 0,
): TVec[] | null => {
	const mark =
		shape === "mixed"
			? MIXED_MARKS[Math.floor(pick * MIXED_MARKS.length) % MIXED_MARKS.length]
			: shape;

	switch (mark) {
		case "square":
			return regularOutline(at, radius * 0.92, 4, turn + Math.PI / 4);
		case "diamond":
			return regularOutline(at, radius, 4, turn);
		case "triangle":
			return regularOutline(at, radius * 1.1, 3, turn - Math.PI / 2);
		case "hexagon":
			return regularOutline(at, radius, 6, turn);
		case "star":
			return starOutline(at, radius * 1.15, 5, 0.45, turn - Math.PI / 2);
		case "cross": {
			const [w, l] = [radius * 0.34, radius];
			const arm: TVec[] = [
				[w, -w],
				[l, -w],
				[l, w],
				[w, w],
				[w, l],
				[-w, l],
				[-w, w],
				[-l, w],
				[-l, -w],
				[-w, -w],
				[-w, -l],
				[w, -l],
			];

			return arm.map((spot) => turnedAbout([at[0] + spot[0], at[1] + spot[1]], at, turn));
		}
		case "strip": {
			const [w, l] = [radius * 0.28, radius * 1.1];

			return [
				[-l, -w],
				[l, -w],
				[l, w],
				[-l, w],
			].map((spot) => turnedAbout([at[0] + spot[0], at[1] + spot[1]], at, turn) as TVec);
		}
		default:
			return null;
	}
};

/**
 * What a kind draws, worked out as if its box began at 0, 0 and moved to where it does.
 * So what's thrown by where a place is comes out the same wherever the pattern lies.
 */
export const madeFromCorner = (
	options: TPattern,
	make: (options: TPattern) => IPatternMade,
): IPatternMade => {
	const { minX, minY, maxX, maxY } = options.box;
	const made = make({
		...options,
		box: { minX: 0, minY: 0, maxX: maxX - minX, maxY: maxY - minY },
	});

	return {
		...made,
		shapes: made.shapes.map((shape) => ({
			...shape,
			origin: [shape.origin[0] + minX, shape.origin[1] + minY] as TVec,
			points: shape.points.map((point) => ({ ...point, x: point.x + minX, y: point.y + minY })),
		})),
	};
};
