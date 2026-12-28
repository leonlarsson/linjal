import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { withVariant } from "#/doc/patterns/kinds/changeKind";
import { makePattern } from "#/doc/patterns/makePattern";
import { MAP_LANDS, MAP_PIECES, MAP_STYLES, MapSchema } from "#/doc/patterns/map/mapSchema";

import type { TPattern } from "../patternSchema";

import { mapStyleOf, newMapPiece, whyNoMapFlow } from "./map";
import { makeSheet } from "./mapSheet";
import { MAP_LOOKS } from "./mapStyles";

const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 300 };

const optionsOf = (variant: string, map: object = {}, more: Partial<TPattern> = {}): TPattern => ({
	...withVariant({ ...DEFAULT_PATTERN, kind: "map", size: 90 }, variant),
	box: BOX,
	...more,
	map: MapSchema.parse(map),
});

/** Everything drawn, without the ids that are new each time, to a thousandth of a px. */
const looksOf = (options: TPattern) =>
	makePattern(options).shapes.map(({ name, fill, points }) => ({
		name,
		fill,
		at: points.map(({ x, y }) => [
			Math.round(x * 1000) / 1000 + 0,
			Math.round(y * 1000) / 1000 + 0,
		]),
	}));

describe("Map", () => {
	it.each(MAP_STYLES)("%s draws nothing that isn't a number, on every land", (variant) => {
		for (const land of MAP_LANDS) {
			const { shapes } = makePattern(optionsOf(variant, { land }));
			expect(shapes.length).toBeGreaterThan(2);
			expect(
				shapes.every(({ points }) =>
					points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)),
				),
				land,
			).toBe(true);
		}
	});

	it.each(MAP_STYLES)("%s comes back to where it started after a whole turn", (variant) => {
		const life = { climb: 1, clouds: 0.5, travelers: 1.5 };
		const at = (flowShift: number) => looksOf(optionsOf(variant, life, { flowShift }));
		expect(at(1)).toEqual(at(0));
		expect(at(0.3)).not.toEqual(at(0));
	});

	it.each(MAP_STYLES)("%s says why nothing on it moves only when nothing does", (variant) => {
		const options = optionsOf(variant, { climb: 0, travelers: 0 });
		const isStill =
			JSON.stringify(looksOf({ ...options, flowShift: 0.3 })) === JSON.stringify(looksOf(options));
		expect(whyNoMapFlow(options) !== null).toBe(isStill);
	});

	it.each(MAP_PIECES)("puts a %s where it's put", (kind) => {
		const piece = { ...newMapPiece("a", kind), x: 0.3, y: 0.4 };
		expect(looksOf(optionsOf("hiking", { pieces: [piece] }))).not.toEqual(
			looksOf(optionsOf("hiking")),
		);
	});

	it("writes heights beside its tops that agree with the numbers on the lines round them", () => {
		for (const seaLevel of [-0.2, 0, 0.3]) {
			for (let seed = 1; seed <= 6; seed++) {
				const options = optionsOf("military", { seaLevel }, { seed, hasLines: true });
				const sheet = makeSheet(options, MAP_LOOKS.military.look, "a");
				const levels = sheet.contours("#000000").map(({ level }) => level);
				expect(levels.length).toBeGreaterThan(0);

				for (const { at, height } of sheet.land.tops) {
					for (const level of levels) {
						expect(sheet.metersAt(at) >= sheet.metersOf(level)).toBe(height >= level);
					}
				}
			}
		}
	});

	it("reads a style it doesn't know as the first", () => {
		expect(mapStyleOf("no such map")).toBe(MAP_STYLES[0]);
	});
});
