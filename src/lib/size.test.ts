import { describe, expect, it } from "vitest";

import { sizeInWords } from "./size";

describe("sizes in words", () => {
	it("says a size in kB, or in MB from a million bytes", () => {
		expect(sizeInWords(518_200)).toBe("519 kB");
		expect(sizeInWords(1_480_000)).toBe("1.5 MB");
	});
});
