import { describe, expect, it } from "vitest";

import { kindsFound } from "./kindSearch";
import { KINDS_IN_ORDER } from "./patternsHome";

const found = (query: string) => kindsFound(KINDS_IN_ORDER, query);

describe("the search among the kinds", () => {
	it("leaves them as they are while nothing is typed", () => {
		expect(found("  ")).toEqual(KINDS_IN_ORDER);
	});

	it("finds one by its name first, however it's written", () => {
		expect(found("WAVES")[0]).toBe("waves");
		expect(found("city")[0]).toBe("isometricCity");
	});

	it("finds one by what's said of it, from the start of a word", () => {
		expect(found("japan")).toContain("sashiko");
		expect(found("banknotes")).toContain("guilloche");
		expect(found("apan")).toEqual([]);
	});

	it("wants every word typed", () => {
		expect(found("warning labels")).toEqual(["nuIndustrial"]);
		expect(found("warning xyzzy")).toEqual([]);
	});
});
