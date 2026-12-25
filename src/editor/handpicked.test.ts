import { expect, it } from "vitest";

import { HANDPICKED_PRESSES, pressed, printOf } from "./handpicked";
import { patternFromLink, patternToLink } from "./patternLink";
import { lookOfColors, PRESSES_APART } from "./patternsHome";
import { onSheet, PRINTS, pictureOfPrint, printFor, SHEET_SHAPE } from "./prints";

it("gives ten prints picked by eye first, each once, then throws, no kind and no colors again within five", () => {
	// A picture of one's own size stays that size, print or throw.
	let picture = printFor(PRINTS[2], { width: 1920, height: 1080 });
	const kinds = [picture.settings.kind];
	const sets = [lookOfColors(picture.settings.colors)];
	const prints: (string | undefined)[] = [];
	for (let press = 0; press < 200; press++) {
		picture = pressed(picture);
		prints.push(printOf(picture)?.id);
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

it("knows a print by its link, in a picture of any size, and hangs it there as it is on its sheet", () => {
	for (const print of PRINTS) {
		const own = pictureOfPrint(print);
		const kept = patternFromLink(patternToLink(own), own);
		expect(kept && printOf(kept)?.id).toBe(print.id);
		const sheet = onSheet(printFor(print, { width: 1920, height: 1080 }));
		expect(sheet.width / sheet.height).toBeCloseTo(SHEET_SHAPE);
		expect(sheet.settings.size / sheet.height).toBeCloseTo(own.settings.size / own.height, 2);
	}
});
