import { describe, expect, it } from "vitest";

import { distance, seededRandom, type TVec } from "#/lib/math";

import { bendSteps } from "./gradientBends";
import { carriedAlong, takenBack } from "./gradientCarried";
import { GradientSchema } from "./gradientSchema";

const COLORS = [
	{ id: "a", color: "#000000", at: 0 },
	{ id: "b", color: "#ffffff", at: 1 },
];

const { bends } = GradientSchema.parse({
	colors: COLORS,
	bends: [
		{ id: "pull", x: -0.4, y: 0, toX: 0.5, toY: 0.3, reach: 0.4, turn: 140, growth: 1.8 },
		{ id: "shrunk", x: 0.4, y: 0.1, toX: 0.4, toY: 0.1, reach: 0.5, turn: -200, growth: 0.4 },
		{
			id: "stir",
			kind: "stir",
			x: -0.8,
			y: 0.2,
			toX: 0.7,
			toY: -0.4,
			path: [
				[-0.3, 0.6],
				[0.2, 0.1],
			],
			reach: 0.3,
		},
		{ id: "comb", kind: "comb", x: 0, y: -0.5, toX: 0.1, toY: 0.4, reach: 0.35 },
	],
});

describe("what's carried along with the picture", () => {
	it("comes back to where it was when all of that is undone", () => {
		const steps = bendSteps(bends);
		const chance = seededRandom(3);

		for (let i = 0; i < 300; i++) {
			const place: TVec = [chance() * 4 - 2, chance() * 3 - 1.5];
			const carried = carriedAlong(steps)(place);
			expect(distance(takenBack(steps)(carried), place), `${place}`).toBeLessThan(0.004);
		}
	});

	it("is where a hand let go of it, turned and grown as the picture is there", () => {
		const carry = carriedAlong(bendSteps([bends[0]]));
		const [middle, beside] = [carry([-0.4, 0]), carry([-0.399, 0])];
		expect(distance(middle, [0.5, 0.3])).toBeLessThan(1e-4);
		expect(distance(middle, beside) / 0.001).toBeGreaterThan(1.7);
	});
});
