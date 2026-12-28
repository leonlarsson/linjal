import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { PrintSettingsSchema } from "#/doc/print/paper";
import { DEFAULT_GRID, docOfPicture } from "#/editor/patterns/patternLink";

import { rememberPrintSettings, startingPrintSettings } from "./printSettings";

const patternOf = (side: number, repeats: boolean) =>
	docOfPicture({
		settings: { ...DEFAULT_PATTERN, kind: "hexagons", repeats },
		grid: DEFAULT_GRID,
		width: side,
		height: side,
	});

describe("startingPrintSettings", () => {
	beforeEach(() => {
		const kept = new Map<string, string>();
		vi.stubGlobal("localStorage", {
			getItem: (key: string) => kept.get(key) ?? null,
			setItem: (key: string, value: string) => kept.set(key, value),
		});
		vi.stubGlobal("navigator", { language: "sv-SE" });
	});
	afterEach(() => vi.unstubAllGlobals());

	it("starts on the paper last used, turned the way the next picture lies", () => {
		rememberPrintSettings(
			PrintSettingsSchema.parse({ paper: "a3", bleed: 3, orientation: "portrait" }),
		);
		const { paper, bleed, orientation } = startingPrintSettings(patternOf(400, false));
		expect({ paper, bleed, orientation }).toEqual({ paper: "a3", bleed: 3, orientation: null });
	});

	it("repeats a pattern over the paper only where a whole tile fits on it", () => {
		expect(startingPrintSettings(patternOf(400, true)).placement).toBe("repeat");
		expect(startingPrintSettings(patternOf(400, false)).placement).toBe("fit");
		expect(startingPrintSettings(patternOf(3000, true)).placement).toBe("fit");
	});

	it("keeps how the last other picture was laid when a repeating one was printed since", () => {
		rememberPrintSettings(PrintSettingsSchema.parse({ placement: "fill" }));
		rememberPrintSettings(PrintSettingsSchema.parse({ placement: "repeat", bleed: 3 }));
		expect(startingPrintSettings(patternOf(400, false))).toMatchObject({
			placement: "fill",
			bleed: 3,
		});
	});

	it("starts afresh from anything it can't read", () => {
		localStorage.setItem("linjal:print-settings", '{"paper":7}');
		expect(startingPrintSettings(patternOf(400, false)).margin).toBe(0);
	});
});
