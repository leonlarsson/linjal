import { describe, expect, it } from "vitest";

import { startingSettingsOf } from "#/doc/patterns";
import { applyMatrix, type TVec } from "#/lib/math";

import { moveBetween } from "./pictureFollower";

const PICTURE = { width: 1000, height: 600 };
const start = { ...startingSettingsOf("dither"), size: 10, angle: 0, margin: 0 };

const moved = (to: Partial<typeof start>, by: "middle" | "corner", at: TVec) => {
	const change = moveBetween(start, { ...start, ...to }, PICTURE);
	const move = change?.moves.find((one) => one.about === by)?.move;
	return move && applyMatrix(move, at).map(Math.round);
};

describe("a picture moved to stand in for one with other settings", () => {
	it("is larger about its middle or its corner", () => {
		expect(moved({ size: 20 }, "middle", [500, 300])).toEqual([500, 300]);
		expect(moved({ size: 20 }, "middle", [600, 300])).toEqual([700, 300]);
		expect(moved({ size: 20 }, "corner", [100, 50])).toEqual([200, 100]);
	});

	it("is turned the way its angle goes, and moved as far as its middle", () => {
		expect(moved({ angle: 90 }, "middle", [600, 300])).toEqual([500, 400]);
		expect(moved({ center: [0.6, 0.25] }, "middle", [500, 300])).toEqual([600, 150]);
	});

	it("isn't moved for anything else, nor for two things at once", () => {
		expect(moveBetween(start, { ...start, seed: 7 }, PICTURE)).toBeNull();
		expect(moveBetween(start, { ...start, count: 9 }, PICTURE)).toBeNull();
		expect(moveBetween(start, { ...start, size: 20, angle: 9 }, PICTURE)).toBeNull();
		expect(moveBetween(start, start, PICTURE)).toBeNull();
	});
});
