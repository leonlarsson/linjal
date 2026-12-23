import { beforeAll, describe, expect, it } from "vitest";

import { buildDisplayList, type IDisplayList } from "#/doc/displayList";
import type { TPath } from "#/doc/path";
import type { TDoc } from "#/doc/schema";
import { contrastOf } from "#/lib/color";
import { IDENTITY, type TVec } from "#/lib/math";

import { colorsOf, edgesOf } from "./colorAt";
import { docOfPlan } from "./doc";
import { readFontsFromDisk } from "./fontsFromDisk";
import { pictureOf } from "./make";
import { LEAST_CONTRAST } from "./palettes";
import { type INameAsked, NAME_LOOKS } from "./plan";
import { NAME_LOOP } from "./recipes";
import { NAME_SHAPES, nameShapeOf } from "./view";

beforeAll(readFontsFromDisk);

/** The letters alone, of what a picture draws: the masks of what fills them, or the filled text. */
const lettersIn = (doc: TDoc, list: IDisplayList): IDisplayList => {
	const words = new Set(doc.shapes.flatMap((one) => (one.text && one.fill ? [one.id] : [])));
	const masks = new Set<TPath>();
	const groups = list.groups.flatMap((group) => {
		for (const clip of group.clips ?? []) {
			masks.add(clip);
		}
		return words.has(group.shapeId)
			? [{ ...group, items: group.items.filter((item) => item.fill) }]
			: [];
	});
	const fill = { paint: { kind: "solid" as const, color: "#000000" }, hasSeam: false };
	const cutOut = [...masks].map((path) => ({
		shapeId: "",
		opacity: 1,
		blend: "normal" as const,
		glow: null,
		items: [{ path, matrix: IDENTITY, fill }],
	}));
	return { ...list, backdrop: [], groups: [...groups, ...cutOut] };
};

/** How far to either side of a letter's edge its colors are looked at, as a share of the short side. */
const REACH = 0.008;

/** How well the letters stand out at a moment, where they do least, of places all along their edges. */
const standsOutAt = (doc: TDoc, time: number) => {
	const list = buildDisplayList(doc, time);
	const letters = lettersIn(doc, list);
	const [colorAt, letterAt] = [colorsOf(list), colorsOf(letters)];
	const reach = Math.min(doc.width, doc.height) * REACH;
	let least = Number.POSITIVE_INFINITY;
	let count = 0;
	for (const { at, across } of edgesOf(letters, 120)) {
		const sides = [-reach, reach].map(
			(by): TVec => [at[0] + across[0] * by, at[1] + across[1] * by],
		);
		const isOnPage = sides.every(([x, y]) => x > 0 && y > 0 && x < doc.width && y < doc.height);
		// Where two letters are close, or one is thin, neither side is outside or neither is in one.
		if (!isOnPage || (letterAt(sides[0]) === null) === (letterAt(sides[1]) === null)) {
			continue;
		}
		const [one, other] = sides.map(colorAt);
		least = Math.min(least, one && other ? contrastOf(one, other) : 1);
		count += 1;
	}
	return { least, count };
};

const docFor = async (asked: INameAsked) => docOfPlan((await pictureOf(asked)).plan);

describe("the letters of a word", () => {
	it("can be told from what's right around them at any moment, in every look", async () => {
		const lost: string[] = [];
		let moment = 0;
		for (const word of ["Søren", "J", "Zuzanna", "Наташа"]) {
			for (const look of NAME_LOOKS) {
				for (let turn = 0; turn < 4; turn++) {
					const { id, width, height } = NAME_SHAPES[(turn + word.length) % NAME_SHAPES.length];
					const doc = await docFor({ word, turn, look, width, height });
					for (let i = 0; i < 3; i++) {
						// All over the loop, and never the same moment twice.
						moment += 1;
						const time = (moment * 0.618034 * NAME_LOOP) % NAME_LOOP;
						const { least, count } = standsOutAt(doc, time);
						if (count < 15 || least < LEAST_CONTRAST) {
							const where = `${word} ${look} ${turn} ${id} at ${time.toFixed(2)} s`;
							lost.push(`${where}: ${least.toFixed(2)} over ${count} places`);
						}
					}
				}
			}
		}
		expect(lost).toEqual([]);
	}, 120_000);

	// A band in the letters' own color comes out from under them here.
	it("are held off the bands that run out from under them", async () => {
		const { width, height } = nameShapeOf("phone");
		const doc = await docFor({ word: "Søren", turn: 1, look: "clear", width, height });
		for (let time = 0.1; time < NAME_LOOP; time += 0.5) {
			const { least, count } = standsOutAt(doc, time);
			expect(count).toBeGreaterThan(50);
			expect(least, `at ${time.toFixed(1)} s`).toBeGreaterThanOrEqual(LEAST_CONTRAST);
		}
	}, 60_000);
});
