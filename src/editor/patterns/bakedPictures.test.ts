import { describe, expect, it } from "vitest";

import looks from "./bakedLooks.json";
import { bakedPictures, lookOf } from "./bakedPictures";

const noted: Record<string, string> = looks;

describe("the ready-made pictures of patterns", () => {
	it("are of the patterns as they are now", async () => {
		const outdated = new Map<string, Set<string>>();

		for (const picture of bakedPictures()) {
			if (noted[picture.file] !== (await lookOf(picture))) {
				const { script, asked } = picture;
				outdated.set(script, (outdated.get(script) ?? new Set()).add(asked));
			}
		}

		expect(
			[...outdated].map(([script, asked]) => `node scripts/${script} ${[...asked].join(" ")}`),
			"These make the outdated ones again, in this order, with the dev server up",
		).toEqual([]);
	});

	it("are listed once each, and none is noted that isn't there anymore", () => {
		const files = bakedPictures().map(({ file }) => file);
		expect(new Set(files).size).toBe(files.length);
		expect(Object.keys(noted).filter((file) => !files.includes(file))).toEqual([]);
	});
});
