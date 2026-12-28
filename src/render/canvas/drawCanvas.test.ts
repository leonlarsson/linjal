import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { makeEdge, makePoint, newDoc, newShape } from "#/doc/makers";

import { hasSmallRows } from "./drawItems";

/** One shape of level lines a pixel thick, so far apart. */
const levelLines = (count: number, apart: number) => {
	const points = Array.from({ length: count * 2 }, (_, i) =>
		makePoint([i % 2 === 0 ? 0 : 100, Math.floor(i / 2) * apart], true),
	);
	const edges = Array.from({ length: count }, (_, i) =>
		makeEdge(points[i * 2].id, points[i * 2 + 1].id),
	);
	const stroke = { ...newShape().stroke, enabled: true, cap: "butt" as const, width: 1 };

	return buildDisplayList(newDoc({ shapes: [newShape({ points, edges, stroke })] }), 0).groups[0];
};

describe("level lines drawn small", () => {
	const half = [0.5, 0, 0, 0.5, 0, 0] as const;

	it("go under themselves taller where they touch, as pixel art's rows do", () => {
		expect(hasSmallRows(levelLines(100, 1), [...half], 0)).toBe(true);
		expect(hasSmallRows(levelLines(100, 1), [1, 0, 0, 1, 0, 0], 0)).toBe(false);
	});

	it("keep their thickness where they're apart, however many they are", () => {
		for (const count of [390, 410, 2000]) {
			expect(hasSmallRows(levelLines(count, 4), [...half], 0)).toBe(false);
		}
	});
});
