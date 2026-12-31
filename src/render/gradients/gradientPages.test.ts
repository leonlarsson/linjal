import { describe, expect, it } from "vitest";

import { loopThrough } from "#/editor/gradients/loop";
import { READY_GRADIENTS } from "#/editor/gradients/readyGradients";
import { withSecondShape } from "#/editor/gradients/secondShape";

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
		expect(code.length - plain.length).toBeGreaterThan(5000);
		expect(plain).not.toContain("pageMeetings");
	});
});
