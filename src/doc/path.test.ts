import { describe, expect, it } from "vitest";

import { markPath, pathToSvg, type TMarkOutline, type TPath, transformPath } from "./path";

describe("many marks as one entry", () => {
	const SPOTS = [
		[10, 20],
		[30, 40],
	];
	const marks = (outline: TMarkOutline): TPath => [
		["D", outline, 8, Float64Array.from(SPOTS.flat())],
	];
	const plain = (outline: TMarkOutline) => SPOTS.flatMap(([x, y]) => markPath(outline, x, y, 8));

	it("is written to SVG as each mark's own outline", () => {
		for (const outline of ["circle", "diamond", "cross"] as const) {
			expect(pathToSvg(marks(outline))).toBe(pathToSvg(plain(outline)));
		}
		// A square in one stroke of the pen, from the corner the plain one starts at.
		expect(pathToSvg(marks("square"))).toBe("M6 16h8v8h-8ZM26 36h8v8h-8Z");
	});

	it("moves, turns and grows as the plain outlines do", () => {
		for (const outline of ["circle", "square", "diamond", "cross"] as const) {
			expect(transformPath(marks(outline), [0, 2, -2, 0, 5, 7])).toEqual(
				transformPath(plain(outline), [0, 2, -2, 0, 5, 7]),
			);
		}
	});
});
