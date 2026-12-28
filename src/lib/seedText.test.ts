import { describe, expect, it } from "vitest";

import { isTextOfSeed, MOST_SEED, seedOfText } from "./seedText";

describe("a seed from what's typed", () => {
	it("is a whole number as itself", () => {
		expect(seedOfText("4242")).toBe(4242);
		expect(seedOfText(" 7 ")).toBe(7);
		expect(seedOfText("0")).toBe(0);
	});

	it("is the same number for the same word every time, and another for another", () => {
		expect(seedOfText("linjal")).toBe(seedOfText("linjal"));
		expect(seedOfText("linjal")).not.toBe(seedOfText("Linjal"));
		expect(seedOfText("linjal")).not.toBe(seedOfText("linjal2"));
		// Fixed for good: a word told to someone is the same seed in every version, so this
		// number must never change (a pattern's seed is in its links, see *Links are versioned*).
		expect(seedOfText("linjal")).toBe(1031979643);
		expect(seedOfText("mönster")).toBe(seedOfText(" mönster "));
	});

	it("stays within the most it's given", () => {
		for (const word of ["linjal", "a", "patterns", "🙂", "123456789012"]) {
			const seed = seedOfText(word, 1_000_000) ?? -1;
			expect(seed).toBeGreaterThanOrEqual(0);
			expect(seed).toBeLessThanOrEqual(1_000_000);
			expect(Number.isInteger(seed)).toBe(true);
		}

		expect(seedOfText("99999999999")).toBeLessThanOrEqual(MOST_SEED);
	});

	it("is none for nothing typed", () => {
		expect(seedOfText("  ")).toBeNull();
	});

	it("says whether a word is still the seed in use", () => {
		const seed = seedOfText("linjal") ?? 0;
		expect(isTextOfSeed("linjal", seed)).toBe(true);
		expect(isTextOfSeed("linjal", seed + 1)).toBe(false);
	});
});
