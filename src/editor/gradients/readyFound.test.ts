import { describe, expect, it } from "vitest";

import { foundBy, wordsOfReady } from "./readyFound";
import { READY_GRADIENTS } from "./readyGradients";
import TONES from "./readyTones.json";

const found = (query: string) => foundBy(READY_GRADIENTS, wordsOfReady, query);

describe("searching the ready-made gradients", () => {
	it("finds one by its name, its shape, its colors, what lies over it and how dark it is", () => {
		expect(found("dahlia").map(({ id }) => id)).toContain("dahlia");
		expect(found("  ").length).toBe(READY_GRADIENTS.length);
		expect(found("Petals blue").every(({ gradient }) => gradient.shape === "petals")).toBe(true);
		expect(found("fluted").length).toBeGreaterThan(0);
		expect(found("dark blue").length).toBeGreaterThan(2);
		expect(found("nothing like it")).toEqual([]);
	});

	it("finds a pattern over one by its name, and the extras by theirs", () => {
		expect(found("city").every(({ isExtra }) => isExtra)).toBe(true);
		expect(found("city").map(({ id }) => id)).toContain("model-village");
	});

	it("knows of no tone of one that isn't there", () => {
		const ids = new Set(READY_GRADIENTS.map(({ id }) => id));
		expect(
			Object.values(TONES)
				.flat()
				.filter((id) => !ids.has(id)),
		).toEqual([]);
	});
});
