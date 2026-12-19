import { describe, expect, it } from "vitest";

import { rulerStepOf } from "./Rulers";

describe("the rulers' numbered ticks", () => {
	it("are 1, 2 or 5 times a power of ten apart, with room for the numbers", () => {
		expect(rulerStepOf(1)).toBe(100);
		expect(rulerStepOf(2)).toBe(50);
		expect(rulerStepOf(0.25)).toBe(500);
		expect(rulerStepOf(8)).toBe(10);
		expect(rulerStepOf(40)).toBe(2);
	});
});
