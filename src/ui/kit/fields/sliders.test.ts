import { describe, expect, it } from "vitest";

const sources = import.meta.glob<string>("/src/**/*.tsx", {
	query: "?raw",
	import: "default",
	eager: true,
});

describe("sliders", () => {
	// Measured once as the slider is made, so one made while hidden never gets its thumb. Only a
	// built page shows it (in development every effect runs twice), so no browser test would.
	it("place their thumb by the stylesheet, never by measuring the page", () => {
		const measured = Object.entries(sources)
			.filter(([, source]) => source.includes("thumbAlignment="))
			.map(([path]) => path);
		expect(Object.keys(sources).length).toBeGreaterThan(50);
		expect(measured).toEqual([]);
	});
});
