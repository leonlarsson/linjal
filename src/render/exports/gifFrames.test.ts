import { describe, expect, it } from "vitest";

import { differentFramesOf, framesToHold, gatherColors } from "./gifFrames";

describe("the frames of a GIF", () => {
	it("holds every frame of a small one, so none is drawn twice", () => {
		expect([...framesToHold(75, 512 * 512 * 4)]).toEqual(Array.from({ length: 75 }, (_, i) => i));
	});

	it("holds 128 MB of a large one's, spread from its first to its last", () => {
		const held = [...framesToHold(500, 1920 * 1080 * 4)];
		expect(held).toHaveLength(16);
		expect([held[0], held.at(-1)]).toEqual([0, 499]);
	});

	it("always holds the first, however large, and copes with a single frame", () => {
		expect([...framesToHold(100, 1e9)]).toEqual([0]);
		expect([...framesToHold(1, 4)]).toEqual([0]);
	});

	it("draws only the way out of a loop played back and forth", () => {
		expect(differentFramesOf(66, true)).toBe(34);
		expect(differentFramesOf(2, true)).toBe(2);
		expect(differentFramesOf(66, false)).toBe(66);
	});
});

describe("the colors a GIF's are picked from", () => {
	const pixels = (...colors: number[][]) => new Uint8ClampedArray(colors.flat());
	const BLUE = [16, 32, 200, 255];
	const RED = [255, 42, 0, 255];

	it("takes every so many pixels of a frame at full size", () => {
		const colors = gatherColors();
		colors.addFrame(pixels(BLUE, RED, BLUE, RED, RED), 2);
		expect([...colors.pixels()]).toEqual([BLUE, BLUE, RED].flat());
	});

	it("takes only what's new from a small copy, as often as it's there", () => {
		const colors = gatherColors();
		colors.addFrame(pixels(BLUE), 1);
		colors.addCopy(pixels(BLUE, RED, [20, 40, 190, 255], RED), 1);
		colors.addCopy(pixels(RED), 1);
		expect([...colors.pixels()]).toEqual([BLUE, RED, RED, RED].flat());
	});

	it("tells see-through from black, and takes the darkest and lightest colors for what they are", () => {
		const colors = gatherColors();
		colors.addFrame(pixels([0, 0, 0, 255], [255, 255, 255, 255]), 1);
		colors.addCopy(pixels([0, 0, 0, 0], [3, 3, 3, 255], [250, 250, 250, 255], [0, 0, 255, 255]), 1);
		expect([...colors.pixels()].slice(8)).toEqual([0, 0, 0, 0, 0, 0, 255, 255]);
	});
});
