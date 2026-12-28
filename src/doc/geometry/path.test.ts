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

describe("many rounded strokes as one entry", () => {
	const pills: TPath = [["D", "pill", 4, Float64Array.from([10, 20, 30, 20]), 12]];
	const plain = [...markPath("pill", 10, 20, 4, 12), ...markPath("pill", 30, 20, 4, 12)];

	it("moves, turns and grows as the plain outlines do", () => {
		expect(transformPath(pills, [0, 2, -2, 0, 5, 7])).toEqual(
			transformPath(plain, [0, 2, -2, 0, 5, 7]),
		);
	});

	it("is written to SVG as one stroke each", () => {
		expect(pathToSvg(pills).match(/[Mm]/g)).toHaveLength(2);
	});
});

describe("many level lines as one entry", () => {
	const rows: TPath = [["R", Float32Array.from([2, 10, 4, 6, 7, 8]), false]];
	const plain: TPath = [
		["M", 2, 4],
		["L", 10, 4],
		["M", 6, 8],
		["L", 7, 8],
	];

	it("turns and grows as the plain lines do, and is written to SVG as level strokes", () => {
		const matrix: Parameters<typeof transformPath>[1] = [0, 2, -2, 0, 5, 7];
		expect(transformPath(rows, matrix)).toEqual(transformPath(plain, matrix));
		expect(pathToSvg(rows)).toBe("M2 4H10M6 8H7");
	});
});
