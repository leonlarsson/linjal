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
import {
	COMPOSED,
	colorSetIn,
	composedSlice,
	cutThrough,
	inSize,
	nameOfPiece,
	nextIn,
	randomSlice,
	uncut,
	worldIn,
} from "./slices";
import { SLICE_WORLDS, settingsOfWorld } from "./sliceWorlds";

const SIZE = { width: 1600, height: 1000 };
const whole = uncut(settingsOfWorld(SLICE_WORLDS[0]), SIZE);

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
			const slice = { ...composedSlice(0, SIZE), gap };
			const doc = docOfSlice(slice);
			const { opens, warnings } = checkDoc(doc);
			expect({ opens, warnings }).toEqual({ opens: true, warnings: [] });
			const patterns = doc.groups.filter(({ pattern }) => pattern);
			expect(patterns).toHaveLength(2);
			expect(patterns.every(({ isClipped }) => isClipped)).toBe(true);
			// Whole, or each shape's own cut would show the one behind it as a hairline along the line.
			const cuts = new Set(patterns.map(({ id }) => `${id}:cut`));
			for (const { clips = [], layers = [] } of buildDisplayList(doc, 0).groups) {
				const [cut, ...others] = layers.filter(({ id }) => cuts.has(id));
				expect(others).toEqual([]);
				expect(cut.clips).toHaveLength(1);
				// What a pattern cuts off by itself, its own lands and houses, is another matter.
				expect(clips).not.toContainEqual(cut.clips?.[0]);
			}
		}
	});
});

it("throws pictures in one set of colors, without a sliver, in a few pieces, no two alike", () => {
	for (const size of [SIZE, { width: 1000, height: 2100 }]) {
		for (let seed = 0; seed < 150; seed++) {
			const slice = randomSlice(seed, { size });
			expect(SliceSchema.safeParse(slice).success).toBe(true);
			expect(colorSetIn(slice), `${seed}`).toBeDefined();
			expect(slice.pieces.length, `${seed}`).toBeGreaterThan(1);
			expect(slice.pieces.length, `${seed}`).toBeLessThanOrEqual(4);
			const outlines = placedSlice(slice, () => 0).pieces.map(({ outline }) => outline);
			const soundness = outlines.map((outline) => soundnessOf(outline, size));
			expect(Math.min(...soundness), `${seed}`).toBeGreaterThan(0.98);
		}
	}
});

it("opens another world, whatever's cut, and the one that's asked for", () => {
	const slice = composedSlice(0, SIZE);
	const [first] = slice.pieces;
	for (let seed = 0; seed < 60; seed++) {
		expect(nextIn(slice, first.id, seed).pattern?.colors[0]).not.toBe(first.pattern?.colors[0]);
	}
	const shell = SLICE_WORLDS.find(({ id }) => id === "shell") ?? null;
	expect(worldIn(nextIn(slice, first.id, 1, shell).pattern)).toBe(shell);
});

it("doesn't throw two patterns together again that it just did", () => {
	const thrown: TSlice[] = [];
	for (let seed = 0; seed < 40; seed++) {
		thrown.push(randomSlice(seed, { size: SIZE, lately: thrown.slice(-12) }));
	}
	const names = thrown.map((slice) => slice.pieces.map(nameOfPiece).sort());
	names.forEach((now, at) => {
		for (const before of names.slice(Math.max(at - 12, 0), at)) {
			expect(now.filter((name) => before.includes(name)).length, `${at}`).toBeLessThan(2);
		}
	});
});

it("knows each of its patterns again", () => {
	for (const world of SLICE_WORLDS) {
		expect(worldIn(settingsOfWorld(world)), world.id).toBe(world);
	}
});

it("fits its patterns to another shape of picture, but for those moved by hand", () => {
	const slice = composedSlice(0, SIZE);
	const tall = inSize(slice, { width: 1000, height: 1600 });
	expect(tall.pieces[0].frame).not.toEqual(slice.pieces[0].frame);
	const frame = { x: 0.61, y: 0.52, scale: 1.4 };
	const moved = { ...slice, pieces: [{ ...slice.pieces[0], frame }, slice.pieces[1]] };
	expect(inSize(moved, { width: 1000, height: 1600 }).pieces[0].frame).toEqual(frame);
});

it("has every picture made by hand whole in a window of any shape", () => {
	for (const size of [SIZE, { width: 1000, height: 1580 }, { width: 2800, height: 1000 }]) {
		COMPOSED.forEach((_, which) => {
			const slice = composedSlice(which, size);
			expect(SliceSchema.safeParse(slice).success).toBe(true);
			const outlines = placedSlice(slice, () => 0).pieces.map(({ outline }) => outline);
			expect(
				outlines.every((outline) => outline.length > 2),
				`${which}`,
			).toBe(true);
		});
	}
});

describe("a link to a picture", () => {
	it("opens the same picture", () => {
		for (let seed = 0; seed < 40; seed++) {
			const slice = randomSlice(seed, { size: SIZE, gap: SLICE_GAPS.thin });
			expect(sliceFromLink(sliceToLink(slice))).toEqual(slice);
		}
	});

	it("that says nothing of where a pattern lies has it across the picture, as large as that", () => {
		const { cuts, ground, ...held } = EXAMPLE_SLICE;
		const [{ frame, ...piece }] = held.pieces;
		const slice = sliceOfHeld({ ...held, width: 1900, pieces: [piece] }) as TSlice;
		const [{ laid }] = placedSlice(slice).pieces;
		expect(slice.pieces[0].patternSize).toEqual({ width: 1900, height: 1000 });
		expect(laid).toEqual({ x: 0, y: 0, scale: 1 });
		expect(sliceFromLink(sliceToLink(slice))).toEqual(slice);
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
