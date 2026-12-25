import { describe, expect, it } from "vitest";

import { checkDoc } from "#/doc/check";
import { buildDisplayList } from "#/doc/displayList";
import {
	areaOf,
	docOfSlice,
	LEAST_PIECE,
	MOST_PIECES,
	placedSlice,
	planCut,
	SLICE_GAPS,
	SliceSchema,
	soundnessOf,
	type TSlice,
	withCutAt,
	withoutCut,
} from "#/doc/slice";
import { agentIndex, EXAMPLE_SLICE } from "#/lib/agentGuide";

import { SLICE_LINK_VERSION, sliceFromLink, sliceOfHeld, sliceToLink } from "./sliceLink";
import { colorsOfSlice, cutThrough, firstSlice, randomSlice, SLICE_LOOKS, uncut } from "./slices";

const SIZE = { width: 1600, height: 1000 };
const whole = uncut(SLICE_LOOKS[0].settings, SIZE);

const areasOf = (slice: TSlice) =>
	placedSlice(slice, () => 0).pieces.map(({ outline }) => areaOf(outline));

const cutOf = (slice: TSlice, from: [number, number], to: [number, number]) => {
	const plan = planCut(slice, from, to);
	return plan && cutThrough(slice, plan, 3);
};

describe("a picture that's cut", () => {
	it("is all there after any cut, in pieces that are none of them slivers", () => {
		const twice = cutOf(cutOf(whole, [800, 0], [700, 1000]) as TSlice, [0, 300], [1600, 600]);
		const slice = twice as TSlice;
		expect(slice.pieces).toHaveLength(4);
		expect(areasOf(slice).reduce((sum, area) => sum + area, 0)).toBeCloseTo(1.6e6, 0);
		// A line along an edge would leave next to nothing: it's moved in, or passed over.
		const along = cutOf(whole, [0, 5], [1600, 5]);
		expect(along === null || Math.min(...areasOf(along)) >= LEAST_PIECE * 1.6e6 * 0.99).toBe(true);
	});

	it("is as it was once a cut is taken away, and a cut that's moved keeps its pieces", () => {
		const once = cutOf(whole, [800, 0], [700, 1000]) as TSlice;
		const [cut] = once.cuts;
		expect(withoutCut(once, cut.id).pieces).toEqual(whole.pieces);
		const moved = withCutAt(once, cut.id, [
			[400, 0],
			[400, 1000],
		]);
		expect(moved.pieces.map(({ id }) => id)).toEqual(once.pieces.map(({ id }) => id));
		expect(Math.min(...areasOf(moved))).toBeCloseTo(4e5, 0);
	});

	it("is a document that opens as it should, each piece cut off by its outline", () => {
		for (const gap of [SLICE_GAPS.none, SLICE_GAPS.wide]) {
			const slice = { ...firstSlice(SIZE), gap };
			const doc = docOfSlice(slice);
			const { opens, warnings } = checkDoc(doc);
			expect({ opens, warnings }).toEqual({ opens: true, warnings: [] });
			const patterns = doc.groups.filter(({ pattern }) => pattern);
			expect(patterns).toHaveLength(2);
			expect(patterns.every(({ isClipped }) => isClipped)).toBe(true);
			// Whole, or each shape's own cut would show the one behind it as a hairline along the line.
			const cuts = new Set(patterns.map(({ id }) => `${id}:cut`));
			for (const { clips, layers } of buildDisplayList(doc, 0).groups) {
				expect(clips).toBeUndefined();
				expect(layers?.filter(({ id }) => cuts.has(id))).toHaveLength(1);
			}
		}
	});
});

it("throws pictures in three colors at the most, without a sliver, in a few pieces", () => {
	for (const size of [SIZE, { width: 1000, height: 2100 }]) {
		for (let seed = 0; seed < 150; seed++) {
			const slice = randomSlice(seed, { size });
			expect(SliceSchema.safeParse(slice).success).toBe(true);
			expect(colorsOfSlice(slice).length, `${seed}`).toBeLessThanOrEqual(3);
			expect(slice.pieces.length, `${seed}`).toBeGreaterThan(1);
			expect(slice.pieces.length, `${seed}`).toBeLessThanOrEqual(4);
			const outlines = placedSlice(slice, () => 0).pieces.map(({ outline }) => outline);
			const soundness = outlines.map((outline) => soundnessOf(outline, size));
			expect(Math.min(...soundness), `${seed}`).toBeGreaterThan(0.98);
		}
	}
});

describe("a link to a picture", () => {
	it("opens the same picture", () => {
		for (let seed = 0; seed < 40; seed++) {
			const slice = randomSlice(seed, { size: SIZE, gap: SLICE_GAPS.thin });
			expect(sliceFromLink(sliceToLink(slice))).toEqual(slice);
		}
	});

	it("written by a program is read, as the guide for programs has it", () => {
		const index = agentIndex("https://example.com", [], []);
		const [, link] = index.match(/\/patterns\/slice#([\w-]+)/) ?? [];
		const slice = sliceFromLink(link) as TSlice;
		expect(areasOf(slice).every((area) => area > 1e5)).toBe(true);
		expect(checkDoc(docOfSlice(slice)).warnings).toEqual([]);
		expect(EXAMPLE_SLICE.v).toBe(SLICE_LINK_VERSION);
	});

	it("is turned away when its cuts don't make its pieces, or it holds too many", () => {
		const held = JSON.parse(JSON.stringify(EXAMPLE_SLICE));
		expect(sliceOfHeld({ ...held, cuts: [] })).toBeNull();
		expect(sliceOfHeld({ ...held, pieces: held.pieces.slice(0, 1) })).toBeNull();
		expect(sliceOfHeld({ ...held, pieces: [...held.pieces, { id: "x", pattern: {} }] })).toBeNull();
		expect(
			sliceOfHeld({ pieces: Array(MOST_PIECES + 1).fill({ id: "a", color: "#fff" }) }),
		).toBeNull();
		expect(sliceFromLink("nothing")).toBeNull();
	});
});
