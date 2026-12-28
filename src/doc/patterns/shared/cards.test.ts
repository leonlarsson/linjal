import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { makePattern } from "#/doc/patterns/makePattern";

import { placedListsOf } from "../settings/itemLists";

const PICTURES = [
	{ width: 1920, height: 1080 },
	{ width: 1080, height: 1920 },
];

/** What's drawn, by name, and the middle of each shape. */
const looksOf = (settings: typeof DEFAULT_PATTERN, { width, height }: (typeof PICTURES)[0]) =>
	makePattern({
		...settings,
		box: { minX: 0, minY: 0, maxX: width, maxY: height },
	}).shapes.map(({ name, points }) => ({
		name,
		count: points.length,
		x: points.reduce((sum, { x }) => sum + x, 0) / Math.max(points.length, 1),
		y: points.reduce((sum, { y }) => sum + y, 0) / Math.max(points.length, 1),
	}));

describe("Cards that were dealt", () => {
	it.each(
		(["figures", "readouts"] as const).flatMap((kind) =>
			PICTURES.flatMap((picture) => [1, 2, 6].map((count) => ({ kind, picture, count }))),
		),
	)("stay as they were when one of $count is taken in hand ($kind, $picture.width wide)", (of) => {
		const { kind, picture, count } = of;

		for (const seed of [3, 8]) {
			const dealt = { ...DEFAULT_PATTERN, kind, count, seed };
			const [list] = placedListsOf(dealt, picture);
			const [{ id, x, y }] = list.items;
			const before = looksOf(dealt, picture);
			const after = looksOf({ ...dealt, ...list.withMoved(id, x, y) }, picture);
			// Small type goes by the smallest card, so it can come out a hair smaller, and fewer dots fit.
			expect(after.map(({ name }) => name)).toEqual(before.map(({ name }) => name));
			const furthest = Math.max(
				...after.map((one, i) =>
					one.count !== before[i].count || one.count === 0
						? 0
						: Math.hypot(one.x - before[i].x, one.y - before[i].y),
				),
			);
			expect(furthest).toBeLessThan(8);
		}
	});
});
