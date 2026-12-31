import { describe, expect, it } from "vitest";

import { createPace } from "./pace";

const run = (pace: ReturnType<typeof createPace>, ms: number, frames: number) => {
	for (let i = 0; i < frames; i++) {
		pace.took(ms);
	}
};

describe("how well a gradient is drawn while it moves", () => {
	it("is in full from the start, and gets smoother where there's time", () => {
		const pace = createPace(false);
		expect(pace.now().fineness).toBe(1);
		run(pace, 16.7, 400);
		expect(pace.now()).toEqual({ fineness: 1, looks: 6 });
	});

	it("draws one of two shapes in no more than the time of one", () => {
		const pace = createPace(false);
		run(pace, 16.7, 400);
		expect(pace.now(2)).toEqual({ fineness: 1, looks: 3 });
		run(pace, 40, 400);
		expect(pace.now(1)).toEqual({ fineness: 0.5, looks: 1 });
		expect(pace.now(2).looks).toBe(1);
		expect(pace.now(2).fineness).toBeCloseTo(0.5 / Math.SQRT2);
	});

	it("isn't made coarser by a hiccup", () => {
		const pace = createPace(false);
		run(pace, 16.7, 400);

		for (const ms of [120, 90, 200, 16, 17, 60]) {
			pace.took(ms);
		}

		run(pace, 16.7, 20);
		expect(pace.now()).toEqual({ fineness: 1, looks: 6 });
	});

	it("gets coarser where every frame is long, and tries for better again later", () => {
		const pace = createPace(false);
		run(pace, 40, 60);
		expect(pace.now().fineness).toBe(0.5);
		run(pace, 16.7, 3000);
		expect(pace.now().fineness).toBe(1);
	});

	it("stays away from what was too much, for longer each time", () => {
		const pace = createPace(false);
		let changes = 0;
		let last = pace.now();

		// Two minutes on a machine that keeps up with two looks and not with three.
		for (let at = 0; at < 120_000; ) {
			const ms = pace.now().looks > 2 ? 30 : 16.7;
			pace.took(ms);
			at += ms;
			changes += pace.now() === last ? 0 : 1;
			last = pace.now();
		}

		expect(changes).toBeLessThan(12);
	});
});
