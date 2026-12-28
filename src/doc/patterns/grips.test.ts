import { describe, expect, it } from "vitest";
import { z } from "zod";

import { turnBetween } from "#/lib/math";

import { allPlacedOf } from "../finishes/finishSettings";
import { ShapeSchema } from "../schema/shape";

import { centerAt, patternGripsOf, pulledTo, turnedTo, withPlaceCopied } from "./grips";
import { PATTERN_KINDS, patternKindOf } from "./kinds/kinds";
import { makePattern } from "./makePattern";
import { startingSettingsOf } from "./settings/simple";
import { whyNoAngle } from "./settings/whyGreyed";
import { MOST_CROP_ZOOM } from "./shared/crop";
import { finestSizeIn, SIZE_LIMITS, sizeRangeIn } from "./sizes";

const PICTURE = { width: 1920, height: 1080 };

describe("what of a pattern is taken hold of", () => {
	it("is what its kind goes by, and nothing it doesn't have", () => {
		for (const { id } of PATTERN_KINDS) {
			const settings = startingSettingsOf(id);
			const { uses } = patternKindOf(id);
			const { pull, turn, center } = patternGripsOf(settings, PICTURE);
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
		expect(patternGripsOf(mixed, PICTURE).turn?.whyOff).toMatch(/gradient/);
		const plain = startingSettingsOf("oneLine");
		const unpenned = { ...plain, oneLine: { ...plain.oneLine, coloring: "length" as const } };
		expect(whyNoAngle(unpenned)).not.toBeNull();
		expect(patternGripsOf(unpenned, PICTURE).turn).toBeNull();
	});
});

/** What a pattern draws at a size: every number of its shapes, whose ids are new each time. */
const drawnAt = (settings: ReturnType<typeof startingSettingsOf>, size: number) => {
	const box = { minX: 0, minY: 0, maxX: PICTURE.width, maxY: PICTURE.height };
	const numbers: number[] = [];
	JSON.stringify(makePattern({ ...settings, size, box }).shapes, (_, value) => {
		if (typeof value === "number") {
			numbers.push(value);
		}

		return value;
	});

	return numbers.join();
};

describe("where a size starts", () => {
	const sized = PATTERN_KINDS.filter(({ uses }) => uses.includes("size"));

	it.each(sized.map(({ id }) => id))(
		"is where %s begins to change",
		(id) => {
			const { sizeRange, sizeStep = 1 } = patternKindOf(id);
			const start = startingSettingsOf(id);
			// What bends Op art goes on changing a little under the finest its figures get.
			const settings = { ...start, opArt: { ...start.opArt, warps: [], tunnels: [] } };
			const [least] = sizeRangeIn(settings, PICTURE);
			const { pull } = patternGripsOf({ ...settings, size: 1 }, PICTURE);
			expect(pull).toMatchObject({ least, value: least });
			const atLeast = drawnAt(settings, least);
			expect(drawnAt(settings, least + sizeStep) === atLeast).toBe(false);
			const [usual] = sizeRange ?? SIZE_LIMITS;
			const under = Math.ceil(finestSizeIn(settings, PICTURE) / sizeStep - 1e-6) * sizeStep;

			if (under - sizeStep > usual) {
				// Under it there's nothing more to have.
				expect(drawnAt(settings, under - sizeStep) === drawnAt(settings, usual)).toBe(true);
			}
		},
		60_000,
	);

	it("and where it ends, every kind can be drawn, however near it's shown", () => {
		const box = { minX: 0, minY: 0, maxX: PICTURE.width, maxY: PICTURE.height };

		for (const { id } of sized) {
			const settings = startingSettingsOf(id);
			const [, size] = sizeRangeIn(settings, PICTURE);

			for (const zoom of [1, MOST_CROP_ZOOM]) {
				const crop = { ...settings.crop, zoom };
				const { shapes } = makePattern({ ...settings, size, crop, box });
				expect(z.array(ShapeSchema).safeParse(shapes).error, `${id} ×${zoom}`).toBeUndefined();
			}
		}
	});

	it("is by the style, and by the room inside the margin", () => {
		const poster = { ...startingSettingsOf("nuIndustrial"), variant: "poster" as const };
		const [least] = sizeRangeIn(poster, PICTURE);
		expect(least).toBeLessThan(sizeRangeIn({ ...poster, variant: "sheet" }, PICTURE)[0]);
		expect(drawnAt(poster, least + 1) === drawnAt(poster, least)).toBe(false);
		const squares = startingSettingsOf("squares");
		const framed = { ...squares, margin: 300 };
		expect(sizeRangeIn(framed, PICTURE)[0]).toBeLessThan(sizeRangeIn(squares, PICTURE)[0]);
	});

	it("leaves room above it in a picture so large that it's past what's usual", () => {
		const [least, most] = sizeRangeIn(startingSettingsOf("splinters"), {
			width: 15360,
			height: 8640,
		});
		expect(least).toBeGreaterThan(300);
		expect(most).toBe(least * 2);
	});
});

describe("how far it's dragged", () => {
	it("gives whole steps within the setting's range", () => {
		const pull = {
			key: "size" as const,
			name: "Size",
			value: 44,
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
		expect([...seen]).toEqual(
			expect.arrayContaining([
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
			]),
		);
	});
});
