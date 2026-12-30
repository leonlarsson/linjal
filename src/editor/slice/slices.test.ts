import { describe, expect, it } from "vitest";

import { checkDoc } from "#/doc/checking/check";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { docOfSlice } from "#/doc/slice/docOfSlice";
import { areaOf, LEAST_PIECE, soundnessOf } from "#/doc/slice/pieceOutlines";
import { pieceAt, placedOnce, placedSlice, placedTight } from "#/doc/slice/placedSlice";
import {
	type ICutPlan,
	planCut,
	planningCut,
	withCutAt,
	withoutCut,
} from "#/doc/slice/planningCut";
import {
	bulgeOf,
	MOST_PIECES,
	SLICE_GAPS,
	SliceSchema,
	type TCutShape,
	type TSlice,
} from "#/doc/slice/sliceSchema";
import { agentIndex, EXAMPLE_SLICE } from "#/lib/agentGuide";
import { seededRandom, type TVec } from "#/lib/math";

import { cutThrough } from "./cutThrough";
import { colorSetIn } from "./sliceColors";
import { SLICE_LINK_VERSION, sliceFromLink, sliceOfHeld, sliceToLink } from "./sliceLink";
import { nameOfPiece, nextIn, uncut, worldIn } from "./slicePieces";
import { inSize } from "./sliceSizes";
import { strokeOf } from "./sliceStroke";
import { COMPOSED, composedSlice } from "./slicesComposed";
import { RESTS, randomSlice } from "./sliceThrows";
import { SLICE_WORLDS, settingsOfWorld } from "./sliceWorlds";

const SIZE = { width: 1600, height: 1000 };
const whole = uncut(settingsOfWorld(SLICE_WORLDS[0]), SIZE);

const areasOf = (slice: TSlice) =>
	placedSlice(slice, () => 0).pieces.map(({ outline }) => areaOf(outline));

const cutOf = (slice: TSlice, from: [number, number], to: [number, number]) => {
	const plan = planCut(slice, from, to);

	return plan && cutThrough(slice, plan, 3);
};

describe("a pattern brought to be cut", () => {
	const { pattern } = whole.pieces[0];
	const crop = { zoom: 3, x: 0.2, y: 0.6, rotation: 15 };
	const cropped = { ...(pattern as NonNullable<typeof pattern>), crop };

	it("stays as it was cropped, through a cut and a link", () => {
		const cut = cutOf(uncut(cropped, SIZE), [800, 0], [700, 1000]) as TSlice;
		const [first] = sliceFromLink(sliceToLink(cut))?.pieces ?? [];
		expect(first.pattern?.crop).toEqual(crop);
		const turns = (slice: TSlice) =>
			new Set(docOfSlice(slice).shapes.map(({ transform }) => transform.rotation));
		expect(turns(whole).has(15)).toBe(false);
		expect(turns(cut).has(15)).toBe(true);
	});

	it("is whole where it repeats, as the generator shows it", () => {
		const repeating = { ...cropped, kind: "hexagons" as const, variant: "", repeats: true };
		expect(uncut(repeating, SIZE).pieces[0].pattern?.crop.zoom).toBe(1);
	});
});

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
}, 20_000);

it("opens another world, whatever's cut, and the one that's asked for", () => {
	const slice = composedSlice(0, SIZE);
	const [first] = slice.pieces;

	for (let seed = 0; seed < 60; seed++) {
		expect(nextIn(slice, first.id, seed).pattern?.colors[0]).not.toBe(first.pattern?.colors[0]);
	}

	const shell = SLICE_WORLDS.find(({ id }) => id === "shell") ?? null;
	expect(worldIn(nextIn(slice, first.id, 1, shell).pattern)).toBe(shell);
});

it("has no pattern in a picture that any of the last five had, nor two together that lately were", () => {
	for (const size of [SIZE, { width: 1000, height: 1580 }]) {
		const thrown: TSlice[] = [];

		for (let seed = 0; seed < 60; seed++) {
			thrown.push(randomSlice(seed, { size, lately: thrown.slice(-12) }));
		}

		const names = thrown.map((slice) => slice.pieces.map(nameOfPiece));
		names.forEach((now, at) => {
			const lately = names.slice(Math.max(at - RESTS, 0), at).flat();
			expect(
				now.filter((name) => lately.includes(name)),
				`${at}`,
			).toEqual([]);

			for (const before of names.slice(Math.max(at - 12, 0), at)) {
				expect(now.filter((name) => before.includes(name)).length, `${at}`).toBeLessThan(2);
			}
		});
	}
});

const cutUp = (seed: number, count: number, hasWindow: boolean) => {
	const random = seededRandom(seed);
	const { width, height } = SIZE;
	const onEdge = (): TVec =>
		random() < 0.5
			? [random() * width, random() < 0.5 ? 0 : height]
			: [random() < 0.5 ? 0 : width, random() * height];
	const first = hasWindow
		? planCut(whole, [560, 500], [1040, 500], { shape: { kind: "round" } })
		: null;
	let slice = first ? cutThrough(whole, first, seed) : whole;

	for (let tried = 0; tried < 30 && slice.pieces.length < count; tried++) {
		const shape: TCutShape =
			random() < 0.5 ? { kind: "straight" } : { kind: "bent", bulge: random() - 0.5 };
		const plan = planCut(slice, onEdge(), onEdge(), { shape });
		slice = plan ? cutThrough(slice, plan, tried) : slice;
	}

	return slice;
};

it("is placed the same going on from what was known as from the start", () => {
	for (const seed of [1, 2, 3, 4]) {
		const slice = cutUp(seed, 6, seed % 2 === 0);
		placedTight(slice);
		const [first, ...rest] = slice.cuts;
		const pictures = [
			{ ...slice, cuts: [...slice.cuts] },
			{ ...slice, cuts: [first, ...rest].map((cut, at) => (at === 1 ? { ...cut } : cut)) },
		];

		for (const one of pictures) {
			expect(placedTight(one)).toEqual(placedSlice(one, () => 0));
		}

		expect(placedOnce({ ...slice, gap: 0.03 })).toEqual(placedSlice({ ...slice, gap: 0.03 }));
	}
});

it("keeps every piece in a picture of another shape, however it's cut", () => {
	// Two that meet twice, each as deep as an arc goes nearly, on a picture that's cut already.
	const wide = { width: 1830, height: 1000 };
	const bows: [TVec, TVec, number][] = [
		[[76, 920], [1741, 920], -0.31],
		[[38, 80], [1427, 590], 0.45],
	];
	const deep = bows.reduce<TSlice>(
		(slice, [from, to, bulge], at) => {
			const plan = planCut(slice, from, to, { shape: { kind: "bent", bulge } });

			return plan ? cutThrough(slice, plan, at) : slice;
		},
		composedSlice(0, wide),
	);
	expect(deep.pieces).toHaveLength(7);
	const pictures = [deep, ...[1, 2, 3, 4, 5, 6].map((seed) => cutUp(seed, 6, seed % 2 === 0))];

	for (const [at, slice] of pictures.entries()) {
		for (const size of [
			{ width: 1000, height: 1000 },
			{ width: 1000, height: 1400 },
			{ width: 1000, height: 1500 },
			{ width: 1000, height: 1778 },
		]) {
			const outlines = placedSlice(inSize(slice, size), () => 0).pieces.map((one) => one.outline);
			expect(
				Math.min(...outlines.map((one) => one.length)),
				`${at} at ${size.height}`,
			).toBeGreaterThan(2);
		}
	}
});

it("looks for where a line goes no longer than a hand can wait, in a picture that's full", () => {
	// Counted and not timed, since the computer that runs this may be busy.
	let most = 0;

	for (const seed of [1, 2, 3, 4]) {
		const slice = cutUp(seed, 8, true);
		const planning = planningCut(slice, [100, 480], [1500, 530]);
		let steps = 1;

		while (!planning.next().done) {
			steps++;
		}

		most = Math.max(most, steps);
	}

	expect(most).toBeLessThan(500);
});

it("exports a pattern's own ground, however few points its first shape has", () => {
	const bubbles = sliceOfHeld({ pieces: [{ id: "a", pattern: { kind: "bubbles" } }] }) as TSlice;
	const outline = docOfSlice(bubbles).shapes.find(({ id }) => id.endsWith("-outline"));
	expect(outline?.fill).toEqual({ kind: "solid", color: bubbles.pieces[0].color });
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

describe("a stroke", () => {
	const along = (at: (share: number) => TVec) =>
		Array.from({ length: 60 }, (_, index) => {
			const [x, y] = at(index / 59);

			return [x + Math.sin(index * 2.3) * 4, y + Math.cos(index * 3.1) * 4] as TVec;
		});

	it("is straight unless it's clearly bent, and a window once it's gone round", () => {
		const line = strokeOf(along((share) => [100 + share * 1300, 200 + share * 500]));
		expect(line.shape).toEqual({ kind: "straight" });
		const bowed = strokeOf(
			along((share) => [100 + share * 1300, 700 - 1040 * share * (1 - share)]),
		);
		expect(bowed.shape.kind).toBe("bent");
		expect(bulgeOf(bowed.shape)).toBeCloseTo(-0.2, 1);
		const ring = strokeOf(
			along((share) => [800 + Math.cos(share * 5.6) * 250, 500 + Math.sin(share * 5.6) * 250]),
		);
		expect(ring.shape).toEqual({ kind: "round" });
		expect(ring.line[0][0]).toBeCloseTo(550, -2);
	});

	it("that's bent or round cuts a picture that's still all there, with nothing hidden", () => {
		const slice = composedSlice(0, SIZE);

		for (const bulge of [-0.35, -0.12, 0.08, 0.3]) {
			for (const y of [150, 420, 800]) {
				const plan = planCut(slice, [0, y], [1600, 1000 - y], { shape: { kind: "bent", bulge } });
				const cut = cutThrough(slice, plan as ICutPlan, 3);
				expect(areasOf(cut).reduce((sum, area) => sum + area, 0)).toBeCloseTo(1.6e6, -1);
				const [last] = placedSlice(cut).cuts.slice(-1);
				expect(last.cut.shape).toEqual((plan as ICutPlan).shape);
				expect(sliceFromLink(sliceToLink(cut))).toEqual(cut);
			}
		}

		const plan = planCut(slice, [600, 500], [1100, 500], { shape: { kind: "round" } });
		const cut = cutThrough(slice, plan as ICutPlan, 3);
		const placed = placedSlice(cut);
		expect(pieceAt(placed, [850, 500])?.id).toBe(cut.pieces[2].id);
		expect(new Set([pieceAt(placed, [100, 500])?.id, pieceAt(placed, [1500, 500])?.id]).size).toBe(
			2,
		);
		expect(checkDoc(docOfSlice(cut))).toMatchObject({ opens: true, warnings: [] });
		// Another in the same place would hide it.
		const again = planCut(cut, [600, 500], [1100, 500], { shape: { kind: "round" } });
		const twice = placedSlice(again ? cutThrough(cut, again, 4) : cut);
		const seen = Array.from(
			{ length: 1600 },
			(_, at) => pieceAt(twice, [(at % 40) * 40 + 20, Math.floor(at / 40) * 25 + 12])?.id,
		);

		for (const { piece } of twice.pieces) {
			expect(seen.filter((id) => id === piece.id).length).toBeGreaterThan(30);
		}
	});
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
		const index = agentIndex("https://example.com", [], [], [], { shapes: [], effects: [] });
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
