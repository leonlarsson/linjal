import { describe, expect, it } from "vitest";

import { ownLookOf } from "#/doc/gradients/gradientLoop";
import { GradientSchema, type TGradient, type TSecondShape } from "#/doc/gradients/gradientSchema";

import { drawingsAt } from "./drawings";
import { TINT_LENGTH, tintsOf } from "./tints";

const colors = [
	{ id: "a", color: "#05051e", at: 0 },
	{ id: "b", color: "#ff8855", at: 1 },
];
const with2 = (second: Partial<TSecondShape> = {}) =>
	GradientSchema.parse({ shape: "drape", colors, moreShapes: [{ id: "s", ...second }] });
const partsOf = (gradient: TGradient, time: number) =>
	drawingsAt(gradient, time).drawings.map(({ into, part }) => `${into} ${part}`);

describe("what a gradient of two shapes is drawn from", () => {
	it("is each of them once, and nothing more for one of a single shape", () => {
		expect(partsOf(GradientSchema.parse({ colors }), 0)).toEqual(["scene whole"]);
		expect(partsOf(with2(), 0)).toEqual(["scene own", "scene second"]);
	});

	it("goes along with the first, sized and turned against it", () => {
		const [, second] = drawingsAt(
			{ ...with2({ size: 2, turn: 20 }), size: 1.5, turn: 30 },
			0,
		).drawings;
		expect(second.gradient).toMatchObject({ shape: "mercury", size: 3, turn: 50 });
	});

	it("is drawn once on the way to one that only has more of it, and twice to another one", () => {
		const loopTo = (next: TGradient) => ({
			...with2(),
			others: [{ id: "o1", ...ownLookOf(next) }],
		});
		expect(partsOf(loopTo(with2({ amount: 1 })), 0.25)).toHaveLength(2);
		expect(partsOf(loopTo(with2({ shape: "ink" })), 0.25)).toHaveLength(4);
	});
});

describe("the colors by how light they are", () => {
	it("are the gradient's own, each as light as the next", () => {
		const ramp = Float32Array.from([0, 0, 0.2, 1, 0.1, 0.05, 0.02, 1, 1, 0.9, 0.6, 1]);
		const tints = tintsOf(ramp, TINT_LENGTH);

		for (let i = 0; i < TINT_LENGTH; i++) {
			const [r, g, b] = tints.slice(i * 4);
			expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeCloseTo(1, 3);
		}

		// Blue where it's dark, and warm where it's light.
		expect(tints[2]).toBeGreaterThan(tints[0]);
		expect(tints.at(-4)).toBeGreaterThan(tints.at(-2) ?? 0);
	});
});
