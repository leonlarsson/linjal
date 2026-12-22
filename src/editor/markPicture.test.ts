import { describe, expect, it } from "vitest";

import { markPicture } from "./markPicture";
import { DEFAULT_GRID, patternFromLink, patternToLink } from "./patternLink";

describe("the mark as a pattern", () => {
	it("keeps its shape in a picture of any proportion", () => {
		for (const [width, height] of [
			[1040, 832],
			[640, 360],
		]) {
			const { points, connections } = markPicture(width, height).settings.heat;
			const [left, top, right] = points.map(({ x, y }) => [x * width, y * height]);
			const long = Math.hypot(top[0] - left[0], top[1] - left[1]);
			const short = Math.hypot(right[0] - top[0], right[1] - top[1]);
			expect(long / short).toBeCloseTo(Math.hypot(5.5, 11) / Math.hypot(7.5, 7.5), 5);
			expect(points.every(({ x, y }) => x > 0.1 && x < 0.9 && y > 0.1 && y < 0.9)).toBe(true);
			expect(connections).toHaveLength(3);
		}
	});

	it("is a pattern like any other: a link holds it", () => {
		const picture = markPicture(1040, 832);
		const read = patternFromLink(patternToLink(picture), {
			...markPicture(100, 100),
			grid: DEFAULT_GRID,
		});
		expect(read?.settings).toEqual(picture.settings);
		expect(read?.motion?.tracks).toHaveLength(2);
	});
});
