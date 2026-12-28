import { describe, expect, it } from "vitest";

import { makePattern } from "#/doc/patterns/makePattern";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import type { TVec } from "#/lib/math";

import { DRAWING_COLOR_SETS } from "./drawnLines";
import { heatOfLines, LINE_LOOKS, quickOf } from "./linesHeat";
import { type IPatternPicture, patternFromLink, patternToLink, pictureAcross } from "./patternLink";

const SIZE = { width: 900, height: 700 };
const [{ colors }] = DRAWING_COLOR_SETS;
const waveFrom = (y: number): TVec[] =>
	Array.from({ length: 80 }, (_, i) => [100 + i * 8, y + 90 * Math.sin(i / 7)]);

/** The least the pen takes for a line. */
const SPECK: TVec[] = [
	[5, 5],
	[8, 5],
	[12, 6],
	[16, 5],
];
/** As the patterns page reads it off the address. */
const openedAgain = (picture: IPatternPicture) =>
	patternFromLink(patternToLink(picture), pictureAcross(startingSettingsOf("squares"), SIZE));

describe("drawn lines as a heat map", () => {
	it("puts hotspots along them in every look, each on the picture and in a link", () => {
		expect(new Set(LINE_LOOKS.map(({ id }) => id)).size).toBe(LINE_LOOKS.length);

		for (const look of LINE_LOOKS) {
			const settings = heatOfLines([waveFrom(200), waveFrom(450)], SIZE, look, colors);
			const { points, connections } = settings.heat;
			expect(points.length, look.id).toBeGreaterThan(3);
			expect(points.length, look.id).toBeLessThanOrEqual(24);
			expect(connections.length, look.id).toBeGreaterThan(1);
			expect(points.every(({ x, y }) => x >= 0 && x <= 1 && y >= 0 && y <= 1)).toBe(true);
			const opened = openedAgain(pictureAcross(settings, SIZE));
			expect(opened?.settings.heat.points, look.id).toHaveLength(points.length);
			expect(opened?.settings.heat.connections, look.id).toHaveLength(connections.length);
		}
	});

	it("holds however many lines are drawn, and one that's hardly a line", () => {
		const many = Array.from({ length: 20 }, (_, i) => waveFrom(60 + i * 30));
		const [look] = LINE_LOOKS;
		expect(heatOfLines(many, SIZE, look, colors).heat.points.length).toBeLessThanOrEqual(24);
		expect(() => heatOfLines([SPECK], SIZE, look, colors)).not.toThrow();
	});

	it("has a quick one with less of everything, that's as easy to make a pattern of", () => {
		const settings = heatOfLines([waveFrom(300)], SIZE, LINE_LOOKS[0], colors);
		const quick = quickOf(settings);
		expect(quick?.heat.pathCount).toBeLessThan(settings.heat.pathCount);
		const box = { minX: 0, minY: 0, maxX: SIZE.width, maxY: SIZE.height };
		expect(quick && makePattern({ ...quick, box }).shapes.length).toBeGreaterThan(0);
	});
});
