import { describe, expect, it } from "vitest";

import { symmetryFrameAt, symmetrySpotNear } from "#/doc/symmetry";
import { distance, normalize, type TVec } from "#/lib/math";

import {
	drawFreehand,
	type IStretch,
	joinedSpots,
	networkAlong,
	newStretch,
	settledLineOf,
	thinnedLineOf,
} from "./freehand";

/** A long wavy scribble, as a pointer gives it: a spot every few px. */
const scribble = (count: number): TVec[] =>
	Array.from({ length: count }, (_, i) => [i * 4, 60 * Math.sin(i / 9) + 14 * Math.sin(i / 2.3)]);

/** How far a place is from the nearest stretch of a line. */
const awayFrom = (line: TVec[], [x, y]: TVec) =>
	Math.min(
		...line.slice(1).map((to, i) => {
			const from = line[i];
			const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
			const share = ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy || 1);
			const along = Math.min(Math.max(share, 0), 1);
			return distance([x, y], [from[0] + dx * along, from[1] + dy * along]);
		}),
	);

describe("a line thinned as it's drawn", () => {
	it("holds still behind the pointer: only its last few spots ever change", () => {
		const drawn: IStretch[] = [newStretch([0, 0])];
		let before: TVec[] = [];
		for (const spot of scribble(400).slice(1)) {
			drawFreehand(drawn, spot, 1);
			const { spots } = settledLineOf(drawn, 2);
			const settled = Math.max(before.length - 4, 0);
			expect(spots.slice(0, settled)).toEqual(before.slice(0, settled));
			before = spots;
		}
		expect(before.length).toBeGreaterThan(20);
	});

	it("stays as near the pointer's path as one thinned at the end, with about as few spots", () => {
		const path = scribble(400);
		const drawn: IStretch[] = [newStretch(path[0])];
		for (const spot of path.slice(1)) {
			drawFreehand(drawn, spot, 1);
			settledLineOf(drawn, 2);
		}
		const live = settledLineOf(drawn, 2).spots;
		for (const spot of path) {
			expect(awayFrom(live, spot)).toBeLessThan(4.01);
		}
		expect(live.length).toBeLessThan(thinnedLineOf(drawn, 2).spots.length * 1.6);
		expect(live[0]).toEqual(path[0]);
		expect(live.at(-1)).toEqual(path.at(-1));
	});
});

describe("a line that meets its copies", () => {
	const frame = symmetryFrameAt({ kind: "mirrorX", copyCount: 2, isMirrored: false }, [0, 0]);
	const line = (spots: TVec[]) => ({ spots, isCorner: spots.map(() => false) });

	it("crosses its mirror line square, so it runs on into its mirror image", () => {
		const spots: TVec[] = [
			[3, -100],
			[60, -80],
			[90, 0],
			[70, 70],
			[2, 100],
		];
		const start = symmetrySpotNear(frame, spots[0], 6);
		const end = symmetrySpotNear(frame, spots[4], 6);
		const joined = joinedSpots(line([start?.at ?? spots[0], ...spots.slice(1)]), false, start, end);
		const { points, edges } = networkAlong(joined, 0.5);
		expect(points[0]).toMatchObject({ x: 0, y: -100 });
		expect(points[4]).toMatchObject({ x: 0, y: 100 });
		const leaving = normalize(edges[0].handleA ?? [0, 0]);
		const arriving = normalize(edges[3].handleB ?? [0, 0]);
		expect(leaving[0]).toBeCloseTo(1, 6);
		expect(arriving[0]).toBeCloseTo(1, 6);
	});

	it("keeps a corner where it comes in along the mirror line, as a petal's tip does", () => {
		const spots: TVec[] = [
			[0, -100],
			[4, -60],
			[30, 0],
		];
		const joined = joinedSpots(line(spots), false, symmetrySpotNear(frame, spots[0], 6), null);
		expect(joined.before).toBeNull();
		expect(networkAlong(joined, 0.5).edges[0].handleA).toBeNull();
	});

	it("moves its end onto the place it meets without a kink", () => {
		const spots: TVec[] = Array.from({ length: 11 }, (_, i) => [100 - i * 9.5, i * 3]);
		const end = symmetrySpotNear(frame, spots[10], 8);
		const { spots: moved } = joinedSpots(line(spots), false, null, end);
		expect(moved[10][0]).toBeCloseTo(0, 6);
		expect(moved[0]).toEqual(spots[0]);
		moved.slice(1).forEach((spot, i) => {
			expect(spot[0]).toBeLessThan(moved[i][0]);
		});
	});

	it("wraps a surface with a hidden edge when it's to be filled", () => {
		const spots: TVec[] = [
			[100, 0],
			[160, 40],
			[100, 90],
		];
		const joined = joinedSpots(line(spots), false);
		expect(networkAlong(joined, 0.5).edges).toHaveLength(2);
		const { points, edges } = networkAlong(joined, 0.5, true);
		expect(edges).toHaveLength(3);
		expect(edges[2]).toMatchObject({ a: points[2].id, b: points[0].id, isHidden: true });
	});

	it("closes into one loop when it's drawn shut", () => {
		const ring: TVec[] = Array.from({ length: 9 }, (_, i) => [
			200 + 50 * Math.cos((i / 8) * Math.PI * 2),
			50 * Math.sin((i / 8) * Math.PI * 2),
		]);
		const { points, edges } = networkAlong(joinedSpots(line(ring), true), 0.5);
		expect(points).toHaveLength(8);
		expect(edges).toHaveLength(8);
		expect(edges[7].b).toBe(points[0].id);
	});
});
