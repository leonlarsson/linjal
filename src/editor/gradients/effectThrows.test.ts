import { expect, it } from "vitest";

import { GradientSchema } from "#/doc/gradients/gradientSchema";
import { placeIn } from "#/doc/gradients/gradientUnits";
import { seededRandom } from "#/lib/math";

import { effectIn } from "./effects";
import { THROWN_EFFECTS, withThrownEffect } from "./effectThrows";
import { READY_GRADIENTS } from "./readyGradients";

it("an effect comes to a new gradient within what it can be set to, and on the picture", () => {
	for (const [width, height] of [
		[2560, 1600],
		[1080, 1920],
	]) {
		const gradient = { ...READY_GRADIENTS[0].gradient, width, height, effects: [] };
		const [wide, high] = placeIn(width, height, [width, 0]);

		for (const one of THROWN_EFFECTS) {
			for (let seed = 1; seed < 40; seed++) {
				const made = withThrownEffect(gradient, one, seededRandom(seed));
				const { places = [] } = effectIn(made, one.kind) ?? {};
				expect(GradientSchema.parse(made)).toEqual(made);
				expect(places.every(({ x, y }) => Math.abs(x) < wide && Math.abs(y) < high)).toBe(true);
			}
		}
	}
});
