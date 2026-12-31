import { describe, expect, it } from "vitest";

import { bendSteps } from "#/doc/gradients/gradientBends";
import { carriedAlong } from "#/doc/gradients/gradientCarried";
import { GradientSchema, type TGradient } from "#/doc/gradients/gradientSchema";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { strokesOf } from "#/doc/gradients/gradientWords";

import { takenHold, withBend } from "./bends";
import { composedIn } from "./composed";
import { loopThrough } from "./loop";
import { READY_GRADIENTS } from "./readyGradients";
import { FIRST_CLOTH, written } from "./ribbons";

/** The first of the ready-made ones, or another, with only words over it. */
const withWords = (words: string[], of = 0): TGradient =>
	words.reduce<TGradient>(
		(gradient, word) => written(gradient, null, word, { ...FIRST_CLOTH, width: 0.2 }).gradient,
		{ ...READY_GRADIENTS[of].gradient, ribbons: [], bends: [], width: 1920, height: 1080 },
	);

/** How far what's drawn goes to each side, where 1 is the edge. */
const reachOf = (gradient: TGradient) => {
	const { width, height, ribbons, bends } = gradient;
	const unit = unitsOf(width, height);
	const places = strokesOf(ribbons).flatMap(({ path }) => path.map(carriedAlong(bendSteps(bends))));

	return [
		Math.max(...places.map(([x]) => Math.abs(x))) / (width / unit / 2),
		Math.max(...places.map(([, y]) => Math.abs(y))) / (height / unit / 2),
	];
};

const SIZES = [
	{ width: 1500, height: 500 },
	{ width: 1290, height: 2796 },
	{ width: 1080, height: 1080 },
];

describe("a gradient in a picture of another shape", () => {
	it("has all of its words in it still", () => {
		const birthday = withWords(["happy", "birthday"]);

		for (const size of SIZES) {
			const made = composedIn(birthday, size);
			expect(made).toMatchObject(size);
			expect(Math.max(...reachOf(made)), `${size.width}`).toBeLessThan(1);
		}
	});

	it("has all of them in it when they were pulled, or are over a small one", () => {
		const hello = withWords(["hello"]);
		const { gradient, id } = takenHold(hello, [0.4, 0], 0.7);
		const pulled = withBend(gradient, id, { toX: 1 });

		for (const size of SIZES) {
			for (const one of [pulled, { ...hello, size: 0.27 }]) {
				expect(Math.max(...reachOf(composedIn(one, size))), `${size.width}`).toBeLessThan(1);
			}
		}
	});

	it("is a gradient still with a text there are no letters for", () => {
		const { ribbons, ...rest } = withWords(["hello"]);
		const made = composedIn({ ...rest, ribbons: [{ ...ribbons[0], text: "😀" }] }, SIZES[1]);
		expect(GradientSchema.safeParse(made).success).toBe(true);
	});

	it("has ribbons run off its edge where they did", () => {
		const { ribbons, ...rest } = withWords(["hello"]);
		const across = {
			...rest,
			ribbons: [{ ...ribbons[0], text: "", path: ribbons[0].path.map(([x, y]) => [x * 3, y]) }],
		} as TGradient;

		for (const size of SIZES) {
			expect(reachOf(composedIn(across, size))[0], `${size.width}`).toBeGreaterThan(1);
		}
	});

	it("is the same in a picture of its own size, and so is all of a loop", () => {
		const loop = loopThrough([withWords(["hello"]), withWords(["good", "night"], 1)]);
		expect(composedIn(loop, loop)).toEqual(loop);
		const tall = composedIn(loop, SIZES[1]);
		expect(tall.others.map(({ id }) => id)).toEqual(loop.others.map(({ id }) => id));
		expect(tall.others[0].size).toBeLessThan(loop.others[0].size);
	});
});
