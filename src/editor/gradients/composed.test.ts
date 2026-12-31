import { describe, expect, it } from "vitest";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { strokesOf } from "#/doc/gradients/gradientWords";

import { composedIn } from "./composed";
import { loopThrough } from "./loop";
import { READY_GRADIENTS } from "./readyGradients";

const readyOf = (id: string): TGradient => ({
	...(READY_GRADIENTS.find((one) => one.id === id) ?? READY_GRADIENTS[0]).gradient,
	width: 1920,
	height: 1080,
});

/** How far what's drawn goes to each side, where 1 is the edge. */
const reachOf = (gradient: TGradient) => {
	const { width, height, ribbons } = gradient;
	const unit = unitsOf(width, height);
	const places = strokesOf(ribbons).flatMap(({ path }) => path);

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
		const birthday = readyOf("happy-birthday");

		for (const size of SIZES) {
			const made = composedIn(birthday, size);
			expect(made).toMatchObject(size);
			expect(Math.max(...reachOf(made)), `${size.width}`).toBeLessThan(1);
		}
	});

	it("has ribbons run off its edge where they did", () => {
		const { ribbons, ...rest } = readyOf("hello");
		const across = {
			...rest,
			ribbons: [{ ...ribbons[0], text: "", path: ribbons[0].path.map(([x, y]) => [x * 3, y]) }],
		} as TGradient;

		for (const size of SIZES) {
			expect(reachOf(composedIn(across, size))[0], `${size.width}`).toBeGreaterThan(1);
		}
	});

	it("is the same in a picture of its own size, and so is all of a loop", () => {
		const loop = loopThrough([readyOf("hello"), readyOf("good-night")]);
		expect(composedIn(loop, loop)).toEqual(loop);
		const tall = composedIn(loop, SIZES[1]);
		expect(tall.others.map(({ id }) => id)).toEqual(loop.others.map(({ id }) => id));
		expect(tall.others[0].size).toBeLessThan(loop.others[0].size);
	});
});
