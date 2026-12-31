import { expect, it } from "vitest";

import { STEP_NUMBERS } from "#/doc/gradients/gradientBends";
import { allInLoop, momentAt, stepsAt } from "#/doc/gradients/gradientLoop";
import { ribbonsAt } from "#/doc/gradients/gradientRibbons";
import type { TGradient } from "#/doc/gradients/gradientSchema";

import { takenHold, withBend } from "./bends";
import { READY_GRADIENTS } from "./readyGradients";
import { stagesOf, timeLapseOf } from "./timeLapse";

const [{ gradient: other }, { gradient }] = READY_GRADIENTS;
const plain: TGradient = { ...gradient, bends: [], ribbons: [] };
const pulledAt = (from: TGradient, x: number) => {
	const taken = takenHold(from, [x, 0.1], 0.5, "pull");

	return withBend(taken.gradient, taken.id, { toX: x + 0.3, toY: 0.2 });
};
const once = pulledAt(plain, -0.4);
const twice = pulledAt(once, 0.4);

it("a time lapse begins with the gradient that's in hand, and leaves out what changes nothing", () => {
	const stages = stagesOf([other, plain, { ...plain, sway: 1 }, once], twice);
	expect(stages.map(({ bends }) => bends.length)).toEqual([0, 1, 2]);
	expect(timeLapseOf(stagesOf([other], plain), 10)).toBeNull();
	expect(timeLapseOf(stages, 10)).toMatchObject({ making: 7, seconds: 10 });
	expect(timeLapseOf(stages, 60)?.making).toBe(55);
});

it("what was done before stays while the next is done", () => {
	const made = timeLapseOf(stagesOf([plain, once], twice), 10)?.made ?? plain;
	expect(allInLoop(made)).toHaveLength(3);
	const halfway = 0.5;
	const moment = momentAt(made, halfway);
	const steps = stepsAt(made, halfway, moment, true);
	const first = stepsAt(made, 1 / 3, momentAt(made, 1 / 3));
	expect(moment.by).toBeGreaterThan(0);
	expect(steps.slice(0, STEP_NUMBERS)).toEqual(first);
	expect(steps.length).toBe(STEP_NUMBERS * 2);
	const ribbon = {
		id: "r",
		path: [
			[0, 0],
			[1, 0],
		] as [number, number][],
		isClosed: false,
		text: "",
		width: 0.2,
		tone: 0.5,
		twist: 0.5,
	};
	const [one, both] = [[ribbon], [ribbon, { ...ribbon, id: "s" }]];
	const drawn = timeLapseOf(
		stagesOf([{ ...plain, ribbons: one }], { ...plain, ribbons: both }),
		10,
	);
	const now = ribbonsAt(drawn?.made ?? plain, 0.25, 1, true);
	expect(now).toMatchObject({ ribbons: both, kept: 1 });
	expect(now.seen).toBeCloseTo(0.5);
});
