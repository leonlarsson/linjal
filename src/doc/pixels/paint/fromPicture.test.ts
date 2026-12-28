import { describe, expect, it } from "vitest";

import {
	countColors,
	LOOKS_IN_PIXEL,
	mainColors,
	matcherOf,
	ownColorsOf,
	paintFromPicture,
} from "./fromPicture";
import { SHADES, type TColor } from "./ramps";

const RED: TColor = [220, 30, 40];
const BLUE: TColor = [20, 60, 200];

/** Two pixels wide and one tall: the first mostly red with some blue, the second see-through. */
const drawn = () => {
	const across = 2 * LOOKS_IN_PIXEL;
	const data = new Uint8ClampedArray(across * LOOKS_IN_PIXEL * 4);

	for (let y = 0; y < LOOKS_IN_PIXEL; y++) {
		for (let x = 0; x < LOOKS_IN_PIXEL; x++) {
			data.set([...(x === 0 ? BLUE : RED), 255], (y * across + x) * 4);
		}
	}

	return data;
};

describe("a picture made into paint", () => {
	it("gives a pixel the color most of it has, unmixed, and leaves what's see-through empty", () => {
		const paint = paintFromPicture(drawn(), { width: 2, height: 1 }, matcherOf([BLUE, RED]), {
			dither: 1,
			from: 3,
		});
		expect([paint.of[0], paint.shade[0] / 8]).toEqual([3, 1]);
		expect(paint.of[1]).toBe(-1);
	});

	it("keeps a picture's own colors to the digit, each as many shades as a color has", () => {
		const colors = mainColors(countColors([drawn()]), 8);
		expect(colors).toHaveLength(2);
		const [own] = ownColorsOf(colors, () => "c1");
		expect(own.shades).toHaveLength(SHADES);
		expect(new Set(own.shades)).toEqual(new Set(["#dc1e28", "#143cc8"]));
	});
});
