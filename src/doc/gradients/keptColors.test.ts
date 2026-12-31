import { describe, expect, it } from "vitest";

import { GRADIENT_PALETTES, spreadOut } from "./gradientColors";
import { DAY, skyFor } from "./gradientDay";
import { MOST_COLORS, type TGradientColor } from "./gradientSchema";
import { keepsAll, keptIn, roundKept } from "./keptColors";

const kept = (...colors: string[]): TGradientColor[] =>
	spreadOut(colors).map((one) => ({ ...one, isKept: true }));
const namesOf = (colors: TGradientColor[]) => colors.map(({ color }) => color).sort();

describe("colors that are kept", () => {
	it.each([
		["one", kept("#0a9396")],
		["a gray one", kept("#808080")],
		["two", kept("#1f6bff", "#ff8a00")],
		["five", kept("#12224f", "#0a9396", "#e9c46a", "#f4a261", "#e76f51")],
	])("are in every set of colors as they are: %s", (_, own) => {
		for (const { colors } of GRADIENT_PALETTES) {
			const fitted = roundKept(spreadOut(colors), own);
			expect(namesOf(keptIn({ colors: fitted }))).toEqual(namesOf(own));
			expect(fitted.length).toBeLessThanOrEqual(MOST_COLORS);
			expect(new Set(fitted.map(({ id }) => id)).size).toBe(fitted.length);
			expect(fitted.map(({ at }) => at)).toEqual(
				fitted.map(({ at }) => at).sort((one, other) => one - other),
			);
		}
	});

	it("leave a set of colors as it is where there are none", () => {
		const colors = spreadOut(GRADIENT_PALETTES[0].colors);
		expect(roundKept(colors, [])).toBe(colors);
	});

	it("are in the sky at every hour", () => {
		for (const { hour } of DAY) {
			expect(namesOf(keptIn({ colors: skyFor({ colors: kept("#ff5a36") }, hour) }))).toEqual([
				"#ff5a36",
			]);
		}
	});

	it("can be all there are", () => {
		const all = GRADIENT_PALETTES[0].colors.concat("#ff5a36", "#00ffcc").slice(0, MOST_COLORS);
		expect(keepsAll({ colors: kept(...all) })).toBe(all.length === MOST_COLORS);
		expect(keepsAll({ colors: kept("#ff5a36", "#00ffcc") })).toBe(false);
	});
});
