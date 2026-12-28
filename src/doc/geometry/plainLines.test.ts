import { describe, expect, it } from "vitest";

import { seededRandom, type TVec } from "#/lib/math";

import { buildDisplayList } from "../display/buildDisplayList";
import { localBoundsOf } from "../display/reach";
import { makeEdge, makePoint, newDoc, newShape } from "../makers";
import { numberedIds } from "../patterns/shared/parts";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";

import { isPlainLines, walkPlainLines } from "./plainLines";

/** Open lines of a few points each, as wide at each as chance has it. */
const lines = (
	count: number,
	isWideAt: (share: number) => number | undefined = (share) => share,
) => {
	const random = seededRandom(count);
	const nextId = numberedIds("i");
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const handle = (): TVec | null =>
		random() < 0.3 ? null : [random() * 20 - 10, random() * 20 - 10];

	for (let line = 0; line < count; line++) {
		for (let i = 0; i < 2 + (line % 5); i++) {
			const point = {
				...makePoint([random() * 200, random() * 200]),
				id: nextId(),
				widthShare: isWideAt(random()),
			};
			const before = points.at(-1);

			if (i > 0 && before) {
				edges.push({ ...makeEdge(before.id, point.id, handle(), handle()), id: nextId() });
			}

			points.push(point);
		}
	}

	const shape = newShape({ points, edges });

	return { ...shape, stroke: { ...shape.stroke, enabled: true, width: 6 } };
};

/** The same lines with their points in another order, so they have to be looked up. */
const shuffled = (shape: TShape): TShape => ({ ...shape, points: [...shape.points].reverse() });

const itemsOf = (shape: TShape) =>
	buildDisplayList(newDoc({ shapes: [shape] }), 0).groups.map(({ items }) => items);

describe("plain lines", () => {
	it("are those whose points come in a row, each joined to the next", () => {
		const shape = lines(12);
		expect(isPlainLines(shape)).toBe(true);
		expect(isPlainLines(shuffled(shape))).toBe(false);
		const [first, second, ...rest] = shape.edges;
		expect(isPlainLines({ ...shape, edges: [second, first, ...rest] })).toBe(false);
		expect(isPlainLines({ ...shape, edges: [{ ...first, b: first.a }, second, ...rest] })).toBe(
			false,
		);
		const [one, ...others] = shape.points;
		expect(isPlainLines({ ...shape, points: [{ ...one, id: others[3].id }, ...others] })).toBe(
			false,
		);
		expect(isPlainLines(newShape({ points: [], edges: [] }))).toBe(false);
	});

	it("are gone over an edge at a time, from the start of each to its end", () => {
		const shape = lines(7);
		const seen: string[] = [];
		walkPlainLines(shape, ([start, , , end], edge, at, isFirst, isLast) => {
			const { a, b } = shape.edges[edge];
			expect([shape.points[at].id, shape.points[at + 1].id]).toEqual([a, b]);
			expect([start[0], end[1]]).toEqual([shape.points[at].x, shape.points[at + 1].y]);
			seen.push(`${isFirst ? "(" : ""}-${isLast ? ")" : ""}`);
		});
		expect(seen.join("")).toBe("(-)(--)(---)(----)(-----)(-)(--)");
	});

	it("are drawn as they are when each point is looked up", () => {
		const some = [
			lines(60),
			// As wide all along some of them, which are stroked, not filled.
			lines(40, (share) => (share < 0.7 ? 1 : share)),
			lines(40, (share) => (share < 0.2 ? undefined : share)),
			lines(40, () => 0),
		];

		for (const shape of some) {
			for (const cap of ["butt", "round", "square"] as const) {
				for (const join of ["miter", "round", "bevel"] as const) {
					const own = { ...shape, stroke: { ...shape.stroke, cap, join } };
					expect(itemsOf(own)).toEqual(itemsOf(shuffled(own)));
				}
			}

			expect(localBoundsOf(shape, true)).toEqual(localBoundsOf(shape));
		}
	});
});
