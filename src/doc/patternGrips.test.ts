import { describe, expect, it } from "vitest";

import { allPlacedOf } from "./finishSettings";
import {
	centerAt,
	patternGripsOf,
	pulledTo,
	turnBetween,
	turnedTo,
	withPlaceCopied,
} from "./patternGrips";
import { PATTERN_KINDS, patternKindOf, startingSettingsOf, whyNoAngle } from "./patterns";

const PICTURE = { width: 1920, height: 1080 };

describe("what of a pattern is taken hold of", () => {
	it("is what its kind goes by, and nothing it doesn't have", () => {
		for (const { id } of PATTERN_KINDS) {
			const settings = startingSettingsOf(id);
			const { uses } = patternKindOf(id);
			const { pull, turn, center } = patternGripsOf(settings);
			expect(pull !== null, id).toBe(uses.includes("size") || uses.includes("count"));
			expect(center !== null, id).toBe(uses.includes("center"));
			if (whyNoAngle(settings) === null) {
				expect(turn, id).toEqual({ whyOff: null });
			}
			if (turn === null) {
				expect(whyNoAngle(settings), id).not.toBeNull();
			}
		}
	});

	it("says why what does nothing just now doesn't, unless its panel leaves that out", () => {
		const mixed = { ...startingSettingsOf("triangles"), coloring: "palette" as const };
		expect(patternGripsOf(mixed).turn?.whyOff).toMatch(/gradient/);
		const plain = startingSettingsOf("oneLine");
		const unpenned = { ...plain, oneLine: { ...plain.oneLine, coloring: "length" as const } };
		expect(whyNoAngle(unpenned)).not.toBeNull();
		expect(patternGripsOf(unpenned).turn).toBeNull();
	});
});

describe("how far it's dragged", () => {
	it("gives whole steps within the setting's range", () => {
		const pull = {
			key: "size" as const,
			name: "Size",
			suffix: " px",
			least: 6,
			most: 300,
			step: 1,
			whyOff: null,
		};
		expect(pulledTo(pull, 44.4)).toBe(44);
		expect(pulledTo(pull, 44.4, 10)).toBe(40);
		expect(pulledTo(pull, -3)).toBe(6);
		expect(pulledTo(pull, 4000)).toBe(300);
	});

	it("turns within half a turn either way, by the short way round", () => {
		expect(turnedTo(190.4)).toBe(-170);
		expect(turnedTo(180)).toBe(180);
		expect(turnedTo(-180)).toBe(-180);
		expect(turnedTo(52, 15)).toBe(45);
		expect(turnBetween(170, -170)).toBe(20);
		expect(turnBetween(-170, 170)).toBe(-20);
	});

	it("keeps the middle in the picture, and finds the very middle of it", () => {
		expect(centerAt([0.517, 1.4], [0.02, 0.02])).toEqual([0.5, 1]);
		expect(centerAt([0.527, 0.31], [0.02, 0.02])).toEqual([0.53, 0.31]);
	});
});

describe("a copy of what's placed on a picture", () => {
	it("is one more in the same place, in every way like it, for every kind of thing", () => {
		const seen = new Set<string>();
		for (const { id } of PATTERN_KINDS) {
			let settings = startingSettingsOf(id);
			for (const { id: listId, adds } of allPlacedOf(settings, PICTURE)) {
				const list = allPlacedOf(settings, PICTURE).find((one) => one.id === listId);
				const what = adds?.find((one) => !one.isEverywhere)?.value;
				const added = list?.withAdded({ x: 0.3, y: 0.4 }, what);
				if (!added) {
					continue;
				}
				settings = { ...settings, ...added.patch };
				const itemsNow = (all: typeof settings) =>
					allPlacedOf(all, PICTURE).find((one) => one.id === listId)?.items ?? [];
				const before = itemsNow(settings);
				const of = before.find((one) => one.id === added.id);
				const copied = withPlaceCopied(settings, PICTURE, { listId, id: added.id });
				if (!of || !copied) {
					continue;
				}
				seen.add(listId);
				const after = itemsNow(copied.settings);
				expect(after.length, `${id} ${listId}`).toBe(before.length + 1);
				const copy = after.find((one) => one.id === copied.id);
				expect(copy, `${id} ${listId}`).toMatchObject({ x: of.x, y: of.y });
				expect(copy?.tipIn?.(PICTURE), `${id} ${listId}`).toBe(of.tipIn?.(PICTURE));
				expect(copied.settings.seed).toBe(settings.seed);
			}
		}
		// The rest are only there in a style of their own, or are parts of a larger thing.
		expect([...seen].sort()).toEqual([
			"cityPlaces",
			"engravingLights",
			"forms",
			"hotspots",
			"landforms",
			"orbs",
			"plants",
			"rosettes",
			"shapes",
			"things",
			"warps",
		]);
	});
});
