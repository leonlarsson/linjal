import { describe, expect, it } from "vitest";

import { gradientBetween } from "#/doc/gradients/gradientLoop";
import { GradientSchema, type TGradient } from "#/doc/gradients/gradientSchema";
import { GRADIENT_SHAPE_LIST } from "#/doc/gradients/gradientShapes";
import { mod } from "#/lib/math";

import { changedBetweenGradients } from "./gradientInHand";
import { gradientFromLink, gradientToLink } from "./gradientLink";
import { rearranged, thrownAgain, withShape } from "./gradientThrows";
import { nameOfGradient, READY_GRADIENTS } from "./readyGradients";
import {
	secondOf,
	withoutSecondShape,
	withSecondAs,
	withSecondShape,
	withShapesSwapped,
} from "./secondShape";
import { variationsFar, variationsNear } from "./variations";

const plain: TGradient = { ...READY_GRADIENTS[0].gradient, others: [], moreShapes: [] };
const both = withSecondShape(plain, "mercury");

describe("a second shape", () => {
	it("can be any there is, and is kept in a link", () => {
		for (const { id } of GRADIENT_SHAPE_LIST) {
			const made = withSecondShape(plain, id);
			expect(GradientSchema.parse(made)).toEqual(made);
			expect(gradientFromLink(gradientToLink(made))).toEqual(made);
		}
	});

	it("meets the first as the last one did", () => {
		const melted = withSecondAs(both, { meets: "melt", amount: 0.3 });
		expect(secondOf(withSecondShape(melted, "ink"))).toMatchObject({
			shape: "ink",
			meets: "melt",
			amount: 0.3,
		});
		expect(withoutSecondShape(melted)).toEqual(plain);
	});

	it("is where it was once the two are swapped, and back again", () => {
		const swapped = withShapesSwapped(both);
		const [was] = both.moreShapes;
		const [is] = swapped.moreShapes;
		expect([swapped.shape, is.shape]).toEqual(["mercury", plain.shape]);
		expect(is.size * swapped.size).toBeCloseTo(plain.size, 1);
		expect(mod(is.turn + swapped.turn - plain.turn, 360)).toBeCloseTo(0);
		expect(swapped.size).toBeCloseTo(plain.size * was.size, 1);
	});

	it("follows Shuffle, Recolor's other half and another first shape", () => {
		const [was] = both.moreShapes;
		const [shuffled] = rearranged(both, 7).moreShapes;
		expect(shuffled).toEqual({ ...was, seed: shuffled.seed });
		expect(shuffled.seed).not.toBe(was.seed);
		expect(thrownAgain(both, 7).moreShapes[0].shape).toBe("mercury");
		expect(withShape(both, "haze").moreShapes).toHaveLength(1);
	});

	it("is in its variations that keep the shape, each one that can be kept", () => {
		const near = variationsNear(both, 5);
		expect(near.every(({ gradient }) => gradient.moreShapes.length === 1)).toBe(true);

		for (const { gradient } of [...near, ...variationsFar(both, 5)]) {
			expect(GradientSchema.safeParse(gradient).success).toBe(true);
		}
	});

	it("comes little by little on the way to one that has it", () => {
		const [there] = both.moreShapes;
		const [halfway] = gradientBetween(plain, both, 0.5).moreShapes;
		expect(halfway).toEqual({ ...there, amount: there.amount / 2 });
	});

	it("is told apart by what was done to it, as a step to undo", () => {
		const [{ id }] = both.moreShapes;
		const larger = changedBetweenGradients(both, withSecondAs(both, { size: 2 }));
		const turned = changedBetweenGradients(both, withSecondAs(both, { turn: 100 }));
		expect(larger).toHaveLength(1);
		expect(larger[0]).toContain(id);
		expect(larger).not.toEqual(turned);
	});

	it("is in the name of one that's nothing ready-made", () => {
		expect(nameOfGradient({ ...both, shape: "ink", seed: 3 })).toBe("Ink and Mercury");
	});
});
