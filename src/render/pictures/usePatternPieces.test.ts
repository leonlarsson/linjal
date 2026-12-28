import { describe, expect, it } from "vitest";

import { startingSettingsOf } from "#/doc/patterns/settings/simple";

import { canStay, trackKeyOf, trackWorkOf } from "./usePatternPieces";

const plain = startingSettingsOf("oneLine");
const settings = { ...plain, oneLine: { ...plain.oneLine, zigzag: 0, inset: 0 } };
const TRACK = {
	min: 0,
	max: 100,
	step: 1,
	picture: { width: 1920, height: 1080 },
	size: { width: 140, height: 24 },
};

const along = (setting: "zigzag" | "inset") => (value: number) => ({
	...settings,
	oneLine: { ...settings.oneLine, [setting]: value / 100 },
});

describe("what a slider's track goes by", () => {
	it("tells two sliders apart that are the same pattern at their least", () => {
		const [zigzag, inset] = [along("zigzag"), along("inset")];
		const of = (at: typeof zigzag) => trackKeyOf(trackWorkOf({ ...TRACK, at }));
		expect(zigzag(0)).toEqual(inset(0));
		expect(of(zigzag)).not.toBe(of(inset));
		expect(of(zigzag)).toBe(of(along("zigzag")));
	});

	it("goes by every slice, also where only those past the least differ", () => {
		const upTo = (most: number) => (value: number) => ({
			...settings,
			size: 20 + (value / 100) * most,
		});
		const works = [upTo(40), upTo(80)].map((at) => trackWorkOf({ ...TRACK, at }));
		expect(trackKeyOf(works[0])).not.toBe(trackKeyOf(works[1]));
		expect(works[0].pictures.map((one) => one.settings.size)).toEqual([24, 32, 40, 48, 56]);
	});
});

describe("whether a slider's pictures stay until the new ones are drawn", () => {
	it("keeps them where amounts changed or it was shuffled, and lets go in other colors", () => {
		expect(canStay(settings, { ...settings, size: settings.size + 9 })).toBe(true);
		expect(canStay(settings, { ...settings, seed: settings.seed + 1 })).toBe(true);
		const [first, ...others] = settings.colors;
		expect(canStay(settings, { ...settings, colors: [...others, first] })).toBe(false);
	});
});
