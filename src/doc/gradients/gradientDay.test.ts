import { expect, it } from "vitest";

import { keptToDay, throughDay } from "#/editor/gradients/daylight";
import { READY_GRADIENTS } from "#/editor/gradients/readyGradients";

import { atHour, DAY, skyAt } from "./gradientDay";
import { GradientSchema } from "./gradientSchema";

const hexesAt = (hour: number) => skyAt(hour).map(({ color }) => color);

it("the sky has its own colors at each hour, and midnight's again at the end of the day", () => {
	for (const { hour, colors } of DAY) {
		expect(hexesAt(hour), `${hour}`).toEqual(colors);
	}

	expect(hexesAt(24)).toEqual(hexesAt(0));
	expect(hexesAt(23)).not.toEqual(hexesAt(22));
	expect(hexesAt(23)).not.toEqual(hexesAt(0));
});

it("one that follows the day has the hour's colors until it's given others", () => {
	const [{ gradient }] = READY_GRADIENTS;
	expect(atHour(gradient, 12)).toBe(gradient);
	const shown = atHour({ ...gradient, followsDay: true }, 12);
	expect(shown.colors).toEqual(skyAt(12));
	expect(keptToDay(shown, { ...shown, softness: 1 }).followsDay).toBe(true);
	expect(keptToDay(shown, { ...shown, colors: gradient.colors }).followsDay).toBe(false);
});

it("a day as a loop goes from dawn to night in the one shape", () => {
	const [{ gradient }] = READY_GRADIENTS;
	const loop = throughDay({ ...gradient, followsDay: true });
	expect(GradientSchema.parse(loop)).toEqual(loop);
	expect(loop.followsDay).toBe(false);
	expect(loop.others.every(({ shape, seed }) => shape === loop.shape && seed === loop.seed)).toBe(
		true,
	);
	expect(new Set([loop, ...loop.others].map(({ colors }) => colors[2].color)).size).toBe(6);
});
