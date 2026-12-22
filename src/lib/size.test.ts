import { describe, expect, it } from "vitest";

import { roughSizeInWords, sizeInWords } from "./size";

describe("sizes in words", () => {
	it("says a size in kB, or in MB from a million bytes", () => {
		expect(sizeInWords(518_200)).toBe("519 kB");
		expect(sizeInWords(1_480_000)).toBe("1.5 MB");
	});

	it("rounds a guess to what it can know", () => {
		expect(roughSizeInWords(0)).toBe("1 kB");
		expect(roughSizeInWords(312_000)).toBe("300 kB");
		expect(roughSizeInWords(960_000)).toBe("1 MB");
		expect(roughSizeInWords(6_700_000)).toBe("7 MB");
		expect(roughSizeInWords(23_600_000)).toBe("24 MB");
		expect(roughSizeInWords(128_000_000)).toBe("130 MB");
	});
});
