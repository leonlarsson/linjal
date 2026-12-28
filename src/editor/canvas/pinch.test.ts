import { describe, expect, it } from "vitest";

import type { TVec } from "#/lib/math";

import { pinchedTo, spanOf } from "./pinch";

const fingersAt = (...at: TVec[]) => new Map(at.map((place, index) => [index, place]));
const RANGE = { min: 0.1, max: 10 };

describe("a pinch", () => {
	const start = { ...spanOf(fingersAt([100, 100], [200, 100])), zoom: 1, offset: [20, 30] as TVec };

	it("zooms by how much further apart the fingers are, keeping what was between them there", () => {
		const { zoom, offset } = pinchedTo(start, fingersAt([50, 100], [250, 100]), RANGE);
		expect(zoom).toBe(2);
		// The picture's place under the middle (130, 70 in its own units) is still at 150, 100.
		expect([130 * zoom + offset[0], 70 * zoom + offset[1]]).toEqual([150, 100]);
	});

	it("moves with both fingers", () => {
		expect(pinchedTo(start, fingersAt([110, 140], [210, 140]), RANGE)).toEqual({
			zoom: 1,
			offset: [30, 70],
		});
	});

	it("keeps to the range", () => {
		expect(pinchedTo(start, fingersAt([149, 100], [151, 100]), RANGE).zoom).toBe(0.1);
	});
});
