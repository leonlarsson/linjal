import { describe, expect, it } from "vitest";

import { polygonPath, rectPath } from "#/doc/geometry/path";
import { IDENTITY, type TMatrix } from "#/lib/math";

import { runsAlongPixels } from "./workerDrawing";

describe("what a worker may cut along", () => {
	it("is a mask whose sides all lie between pixels", () => {
		expect(runsAlongPixels(rectPath(40, 40, 1840, 1000), IDENTITY)).toBe(true);
		// A frame: a hole in a box.
		const frame = [...rectPath(0, 0, 100, 100), ...rectPath(10, 10, 80, 80)];
		expect(runsAlongPixels(frame, IDENTITY)).toBe(true);
		// Turned by a quarter it still does, whatever reckoning does to the last digits.
		const quarter: TMatrix = [Math.cos(Math.PI / 2), 1, -1, Math.cos(Math.PI / 2), 300, 0];
		expect(runsAlongPixels(rectPath(40, 40, 90, 60), quarter)).toBe(true);
	});

	it("isn't one that cuts through them", () => {
		expect(runsAlongPixels(rectPath(40.5, 40, 100, 100), IDENTITY)).toBe(false);
		expect(runsAlongPixels(rectPath(41, 40, 100, 100), [0.5, 0, 0, 0.5, 0, 0])).toBe(false);
		expect(runsAlongPixels([["O", 50, 50, 20]], IDENTITY)).toBe(false);
		const slanted = polygonPath([
			[0, 0],
			[10, 0],
			[20, 10],
			[0, 10],
		]);
		expect(runsAlongPixels(slanted, IDENTITY)).toBe(false);
		// Left open, it's closed by a side that slants.
		const open = rectPath(0, 0, 10, 10).slice(0, 3);
		expect(runsAlongPixels(open, IDENTITY)).toBe(false);
		expect(runsAlongPixels([...open, ...rectPath(0, 0, 5, 5)], IDENTITY)).toBe(false);
	});
});
