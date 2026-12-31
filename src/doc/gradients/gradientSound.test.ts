import { describe, expect, it } from "vitest";

import { TAU } from "#/lib/math";

import { STEP_NUMBERS } from "./gradientBends";
import { GradientSchema } from "./gradientSchema";
import { heardBy, soundOf } from "./gradientSound";

const RATE = 22_050;
const SECONDS = 8;
/** A drum twice a second, over a quiet tune that's loud from the middle on. */
const song = Float32Array.from({ length: RATE * SECONDS }, (_, i) => {
	const at = i / RATE;
	const since = at % 0.5;
	const drum = Math.sin(TAU * 60 * since) * Math.exp(-since * 18);
	const tune = Math.sin(TAU * 880 * at) * (at > SECONDS / 2 ? 0.3 : 0.03);

	return drum * 0.8 + tune;
});
const gradient = GradientSchema.parse({
	colors: [
		{ id: "a", color: "#000000", at: 0 },
		{ id: "b", color: "#ffffff", at: 1 },
	],
});

describe("a song", () => {
	const sound = soundOf(song, RATE);

	it("has its beats where the drum is", () => {
		expect(sound.beats).toHaveLength(SECONDS * 2);

		for (const [i, { at }] of sound.beats.entries()) {
			expect(Math.abs(at - i * 0.5)).toBeLessThan(0.05);
		}
	});

	it("flows on faster where it's louder, and never back", () => {
		const { flow } = sound;
		const half = flow[flow.length / 2];
		expect(flow.every((far, i) => i === 0 || far >= flow[i - 1])).toBe(true);
		expect(flow[flow.length - 1] - half).toBeGreaterThan(half * 1.5);
	});

	it("does nothing when it's silent, or has no strength", () => {
		expect(soundOf(new Float32Array(RATE), RATE).beats).toEqual([]);
		expect(heardBy(gradient, sound, 2.6, 0)).toEqual({ gradient, time: 2.6 / 12, swells: [] });
	});

	it("makes a gradient swell at each beat, and never one that can't be drawn", () => {
		const { gradient: moved, swells } = heardBy(gradient, sound, 2.6, 1);
		expect(swells.length).toBeGreaterThan(0);
		expect(swells.length % STEP_NUMBERS).toBe(0);
		expect(GradientSchema.parse(moved)).toEqual(moved);
	});
});
