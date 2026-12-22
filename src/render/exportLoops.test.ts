import { describe, expect, it } from "vitest";

import { loopsFor, MOST_REPEATED_SECONDS, mostLoopsOf } from "./exportLoops";

describe("how many loops an export holds", () => {
	it("gives the number asked for, whole and at least one", () => {
		expect(loopsFor({ loops: 3 }, 4)).toBe(3);
		expect(loopsFor({ loops: 2.4 }, 4)).toBe(2);
		expect(loopsFor({ loops: 0 }, 4)).toBe(1);
		expect(loopsFor({ loops: -5 }, 4)).toBe(1);
	});

	it("takes a length to the nearest whole loops", () => {
		expect(loopsFor({ seconds: 15 }, 4)).toBe(4);
		expect(loopsFor({ seconds: 17 }, 4)).toBe(4);
		expect(loopsFor({ seconds: 19 }, 4)).toBe(5);
		expect(loopsFor({ seconds: 1 }, 4)).toBe(1);
	});

	it("keeps a length as the loop gets faster or slower, and a number of loops the same", () => {
		expect([8, 4, 2].map((loop) => loopsFor({ seconds: 16 }, loop) * loop)).toEqual([16, 16, 16]);
		expect([8, 4, 2].map((loop) => loopsFor({ loops: 3 }, loop))).toEqual([3, 3, 3]);
	});

	it("never makes a file past the longest, but always holds the loop itself", () => {
		for (const loop of [0.1, 0.7, 4, 4 / 3, 59, 600, 900]) {
			const most = mostLoopsOf(loop);
			expect(loopsFor({ loops: 1e9 }, loop)).toBe(most);
			expect(loopsFor({ seconds: 1e9 }, loop)).toBe(most);
			expect(most === 1 || most * loop <= MOST_REPEATED_SECONDS + 1e-3).toBe(true);
		}
		expect(mostLoopsOf(900)).toBe(1);
		// A tenth of a second isn't exact in binary: none is lost to that.
		expect(mostLoopsOf(0.1)).toBe(6000);
	});
});
