import { describe, expect, it } from "vitest";

import { withEffect } from "#/editor/gradients/effects";
import { withKept } from "#/editor/gradients/gradientStops";
import { loopThrough } from "#/editor/gradients/loop";
import { READY_GRADIENTS } from "#/editor/gradients/readyGradients";
import { withSecondShape } from "#/editor/gradients/secondShape";
import { labOf, lightOfLab } from "#/lib/color";

import { gradientCode } from "./gradientPages";
import type { IPlayedGradient } from "./playPage";

const readyOne = (id: string) => {
	const ready = READY_GRADIENTS.find((one) => one.id === id);

	if (!ready) {
		throw new Error(`no ${id}`);
	}

	return ready.gradient;
};

const playedIn = (code: string): IPlayedGradient =>
	JSON.parse(code.match(/^const gradient = (.*);$/m)?.[1] ?? "null");

describe("a gradient as a web page", () => {
	it("is told where lamps are on the way to one that's lit, not only once it's there", async () => {
		const loop = loopThrough([readyOne("low-orbit"), readyOne("hellebore")]);
		const [first] = playedIn(await gradientCode(loop, { isStirred: false })).all;
		const halfway = first.way[Math.floor(first.way.length / 2)].finish;
		expect(halfway.lampPlaces).toBeDefined();
		expect(halfway.lampPlaces.slice(0, 2)).not.toEqual([0, 0]);
	});

	it("draws a second shape too, and says nothing of one where there is none", async () => {
		const one = readyOne("low-orbit");
		const plain = await gradientCode(one, { isStirred: false });
		const code = await gradientCode(withSecondShape(one, "mercury"), { isStirred: false });
		expect(playedIn(code).all[0].second).toBeDefined();
		const withPlume = await gradientCode(withSecondShape(one, "plume"), { isStirred: false });
		expect(playedIn(withPlume).all[0].second?.own.known.values.length).toBeGreaterThan(0);
		expect(code.length - plain.length).toBeGreaterThan(5000);
		expect(plain).not.toContain("pageMeetings");
	});

	it("has the color that's kept at every hour, when it goes by the clock", async () => {
		const own = { ...readyOne("low-orbit"), followsDay: true };
		const { id, color } = own.colors[3];
		const { day } = playedIn(await gradientCode(withKept(own, id, true), { isStirred: false }));
		const light = lightOfLab(labOf(color));
		const nearestIn = (ramp: number[]) =>
			Math.min(
				...Array.from({ length: ramp.length / 3 }, (_, i) =>
					Math.hypot(...light.map((value, channel) => ramp[i * 3 + channel] - value)),
				),
			);
		expect(day).toHaveLength(9);

		for (const { ramp } of day ?? []) {
			expect(nearestIn(ramp)).toBeLessThan(0.02);
		}
	});

	it("has what draws an effect only where one of its loop has that, and what it needs with it", async () => {
		const plain = readyOne("low-orbit");
		const plainCode = await gradientCode(plain, { isStirred: false });
		expect(playedIn(plainCode).overs).toEqual([]);
		expect(plainCode).not.toContain("overs: { lays");

		const loop = loopThrough([plain, withEffect(withEffect(plain, "rain"), "focus")]);
		const code = await gradientCode(loop, { isStirred: false });
		const { overs, all } = playedIn(code);
		expect(overs.map(({ kind, small }) => [kind, small !== null])).toEqual([
			["focus", true],
			["rain", false],
		]);
		expect(code).toContain("overs: { lays");
		expect(all[0].way[4].finish.rain[0]).toBeGreaterThan(0);
	});

	it("has the numbers its shape looks up, as many as the shader has room for", async () => {
		const { shapes, all } = playedIn(
			await gradientCode(readyOne("milkweed"), { isStirred: false }),
		);
		const [, room] = shapes[0].match(/uniform vec4 known\[(\d+)\]/) ?? [];
		expect(all[0].shapeUniforms.known.by).toBe(4);
		expect(all[0].shapeUniforms.known.values).toHaveLength(Number(room) * 4);
	});
});
