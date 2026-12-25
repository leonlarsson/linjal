import { expect, it } from "vitest";

import { HANDPICKED_PRESSES, pressed, printOf } from "./handpicked";
import { patternFromLink, patternToLink } from "./patternLink";
import { lookOfColors, PRESSES_APART } from "./patternsHome";
import { onSheet, PRINTS, pictureOfPrint, printFor, shapeOfSheet, type TSheet } from "./prints";

const SHEETS: TSheet[] = ["upright", "wide"];

it("gives ten prints picked by eye first, each once, then throws, no kind and no colors again within five", () => {
	// A picture of one's own size stays that size, print or throw.
	let picture = printFor(PRINTS[2], { width: 1920, height: 1080 }, "wide");
	const kinds = [picture.settings.kind];
	const sets = [lookOfColors(picture.settings.colors)];
	const prints: (string | undefined)[] = [];
	for (let press = 0; press < 200; press++) {
		picture = pressed(picture, "wide");
		prints.push(printOf(picture, "wide")?.id);
		expect(kinds.slice(-PRESSES_APART)).not.toContain(picture.settings.kind);
		expect(picture).toMatchObject({ width: 1920, height: 1080 });
		kinds.push(picture.settings.kind);
		const set = lookOfColors(picture.settings.colors);
		expect(sets.slice(-PRESSES_APART)).not.toContain(set);
		sets.push(set);
	}
	const first = prints.slice(0, HANDPICKED_PRESSES);
	expect(first).not.toContain(undefined);
	expect(new Set(first).size).toBe(HANDPICKED_PRESSES);
	expect(prints.slice(HANDPICKED_PRESSES).every((id) => !id)).toBe(true);
});

it.each(SHEETS)(
	"knows a print by its link, in a picture of any size, and hangs it as it is on its %s sheet",
	(sheet) => {
		for (const print of PRINTS) {
			const own = pictureOfPrint(print, sheet);
			const kept = patternFromLink(patternToLink(own), own);
			expect(kept && printOf(kept, sheet)?.id).toBe(print.id);
			const larger = printFor(print, { width: 1920, height: 1080 }, sheet);
			const hung = onSheet(larger, shapeOfSheet(sheet));
			expect(hung.width / hung.height).toBeCloseTo(shapeOfSheet(sheet));
			expect(hung.settings.size / hung.height).toBeCloseTo(own.settings.size / own.height, 2);
		}
	},
);

it("goes on in the window's sheet from a picture made for the other, and in a size someone chose as it is", () => {
	const upright = pictureOfPrint(PRINTS[0], "upright");
	expect(pressed(upright, "wide")).toMatchObject({ width: 1440, height: 1080 });
	expect(pressed({ ...upright, width: 1200 }, "wide")).toMatchObject({ width: 1200, height: 1350 });
});

it("doesn't take a print composed for one sheet for its ready-made picture on the other", () => {
	for (const print of PRINTS) {
		expect(printOf(pictureOfPrint(print, "wide"), "upright")).toBeNull();
		expect(printOf(pictureOfPrint(print, "upright"), "wide")).toBeNull();
	}
});
