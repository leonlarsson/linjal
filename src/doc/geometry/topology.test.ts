import { describe, expect, it } from "vitest";

import type { TVec } from "#/lib/math";

import { symmetryMatrices } from "../display/posed";
import { newDoc, newShape } from "../makers";
import { applySymmetry } from "../operations";
import { PATTERN_KINDS } from "../patterns/kinds/kinds";
import { makePattern } from "../patterns/makePattern";
import { startingSettingsOf } from "../patterns/settings/simple";
import { circlesOf, numberedIds, outlinesParts } from "../patterns/shared/parts";
import { type TDoc } from "../schema";
import { type TShape } from "../schema/shape";

import { removeEdges, splitEdge } from "./network";
import { freshTopologyOf, keepSurfaces, surfaceAt } from "./topology";

/** Six triangles round a middle, 100 out to each corner, each a surface of its own colour. */
const wheel = (): TDoc => {
	const rim = Array.from({ length: 6 }, (_, i): TVec => {
		const turn = (i * Math.PI) / 3;

		return [100 * Math.cos(turn), 100 * Math.sin(turn)];
	});
	const { points, edges } = outlinesParts(
		rim.map((corner, i) => [[0, 0], corner, rim[(i + 1) % 6]]),
		numberedIds("w"),
	);
	const shape = newShape({ points, edges });

	for (const [i, { key }] of freshTopologyOf(shape).surfaces.entries()) {
		shape.surfaces[key] = { kind: "solid", color: `#00000${i}` };
	}

	return newDoc({ shapes: [shape] });
};

const keysOf = (shape: TShape) =>
	freshTopologyOf(shape)
		.surfaces.map((surface) => surface.key)
		.sort();

/** The document with its first shape's changed, as a commit keeps it. */
const changed = (doc: TDoc, change: (shape: TShape) => void): TDoc => {
	const shape = structuredClone(doc.shapes[0]);
	change(shape);

	return keepSurfaces(doc, { ...doc, shapes: [shape] });
};

/** The point first at the middle, moved. */
const withMiddleAt = (doc: TDoc, middleId: string, [x, y]: TVec) =>
	changed(doc, (shape) => {
		const middle = shape.points.find((point) => point.id === middleId);
		Object.assign(middle ?? {}, { x, y });
	});

const middleOf = (doc: TDoc) =>
	doc.shapes[0].points.find((point) => Math.hypot(point.x, point.y) < 1)?.id ?? "";

describe("surfaces among loose lines", () => {
	const point = (id: string, x: number, y: number) => ({
		id,
		x,
		y,
		isDot: false,
		cornerRadius: null,
	});
	const loose = Array.from({ length: 40 }, (_, i) => [
		point(`a${i}`, i * 5, 200),
		point(`b${i}`, i * 5, 220),
	]).flat();
	const looseEdges = Array.from({ length: 40 }, (_, i) => ({
		id: `l${i}`,
		a: `a${i}`,
		b: `b${i}`,
	}));
	const surfacesWith = (points: typeof loose, edges: object[]) =>
		freshTopologyOf(
			newShape({
				points: [...loose, ...points],
				edges: [...looseEdges.slice(0, 20), ...edges, ...looseEdges.slice(20)],
			} as Partial<TShape>),
		).surfaces;
	const corners = [point("p", 0, 0), point("q", 50, 0), point("r", 50, 50), point("s", 0, 50)];

	it("are none for the lines, or for a chain that never comes round", () => {
		expect(surfacesWith([], [])).toEqual([]);
		const chain = [
			{ id: "1", a: "p", b: "q" },
			{ id: "2", a: "r", b: "q" },
			{ id: "3", a: "r", b: "s" },
			// To a point that isn't there: no loop closes through it.
			{ id: "4", a: "s", b: "gone" },
			{ id: "5", a: "gone", b: "p" },
		];
		expect(surfacesWith(corners, chain)).toEqual([]);
	});

	it("are found as ever once edges close, whichever way each runs", () => {
		const round = [
			{ id: "1", a: "p", b: "q" },
			{ id: "3", a: "r", b: "s" },
			{ id: "2", a: "r", b: "q" },
			{ id: "4", a: "p", b: "s" },
		];
		expect(surfacesWith(corners, round).map((one) => one.key)).toEqual(["1+2+3+4"]);
		const lens = [
			{ id: "1", a: "p", b: "q", handleA: [10, 20], handleB: [-10, 20] },
			{ id: "2", a: "p", b: "q", handleA: [10, -20], handleB: [-10, -20] },
		];
		expect(surfacesWith(corners.slice(0, 2), lens)).toHaveLength(1);
	});
});

describe("surfaces while edges cross", () => {
	it("are all still there, wherever a point is dragged, and nothing's kept once none cross", () => {
		const start = wheel();
		const keys = keysOf(start.shapes[0]);
		expect(keys).toHaveLength(6);
		const middle = middleOf(start);
		let doc = start;
		// Out past a side a little at a time, exactly onto it on the way, far off, round and back.
		const side = 50 * Math.sqrt(3);
		const path: TVec[] = [
			...[40, 80, side, 90, 150, 5000].map(
				(far): TVec => [far * Math.cos(Math.PI / 6), far * Math.sin(Math.PI / 6)],
			),
			[-300, 40],
			[0, -900],
			[100, 0],
		];

		for (const at of path) {
			doc = withMiddleAt(doc, middle, at);
			expect(keysOf(doc.shapes[0]), `the middle at ${at}`).toEqual(keys);
			expect(Object.keys(doc.shapes[0].surfaces).sort()).toEqual(keys);
			// In one go too, not only by way of the places before.
			expect(keysOf(withMiddleAt(start, middle, at).shapes[0]), `straight to ${at}`).toEqual(keys);
		}

		doc = withMiddleAt(doc, middle, [5, 5]);
		expect(keysOf(doc.shapes[0])).toEqual(keys);
		expect(doc.shapes[0]).not.toHaveProperty("crossing");
	});

	it("aren't touched by a move that crosses nothing", () => {
		const start = wheel();
		const moved = withMiddleAt(start, middleOf(start), [30, 10]);
		expect(moved.shapes[0]).not.toHaveProperty("crossing");
	});

	it("follow a side cut in two or taken out meanwhile", () => {
		const start = wheel();
		const middle = middleOf(start);
		const crossed = withMiddleAt(start, middle, [150, 90]);

		for (const { id } of crossed.shapes[0].edges) {
			const cut = changed(crossed, (shape) => void splitEdge(shape, id, 0.4));
			expect(keysOf(cut.shapes[0]), `${id} cut in two`).toHaveLength(6);
			expect(Object.keys(cut.shapes[0].surfaces).sort()).toEqual(keysOf(cut.shapes[0]));
			const without = changed(crossed, (shape) => removeEdges(shape, [id]));
			// Two triangles become one, or one at the rim opens.
			expect(keysOf(without.shapes[0]), `${id} taken out`).toHaveLength(5);
		}
	});

	it("are all in a mirrored copy made real, apart from it or joined to it", () => {
		const start = wheel();
		const crossed = withMiddleAt(start, middleOf(start), [-150, 90]);

		for (const side of [100, 400]) {
			const both = changed(crossed, (shape) => {
				shape.symmetry.kind = "mirrorX";
				shape.origin = [side, 0];
				applySymmetry(shape, symmetryMatrices(shape));
			});
			expect(keysOf(both.shapes[0]), `mirrored at ${side}`).toHaveLength(12);
		}
	});

	it("are found where they lie, the one on top first", () => {
		const start = wheel();
		const doc = withMiddleAt(start, middleOf(start), [150, 90]);
		const [shape] = doc.shapes;
		const over = freshTopologyOf(shape).surfaces.map((surface) => surface.key);
		const hit = surfaceAt(shape, [95, 53]);
		expect(hit).not.toBeNull();
		expect(over).toContain(hit?.key);
	});
});

describe("a pattern's folded cells", () => {
	it("are all drawn, each in its own colour", () => {
		const box = { minX: 0, minY: 0, maxX: 960, maxY: 540 };
		let folded = 0;

		for (const kind of PATTERN_KINDS.filter((one) => one.family === "mesh")) {
			for (let seed = 1; seed <= 25; seed++) {
				const [mesh] = makePattern({
					...startingSettingsOf(kind.id),
					seed,
					stray: 1,
					size: 70 + seed,
					coloring: "tiled",
					box,
				}).shapes;
				folded += mesh.crossing ? 1 : 0;
				const bare = freshTopologyOf(mesh).surfaces.filter(({ key }) => !mesh.surfaces[key]);
				expect(bare.length, `${kind.id} ${seed}`).toBe(0);
			}
		}

		expect(folded).toBeGreaterThan(0);
	});
});

describe("pieces of one shape that touch", () => {
	/** A square of its own points and edges. */
	const square = (id: string, x: number, y: number, side: number) => {
		const corners: TVec[] = [
			[x, y],
			[x + side, y],
			[x + side, y + side],
			[x, y + side],
		];

		return outlinesParts([corners], numberedIds(id));
	};
	const holesOf = (...pieces: ReturnType<typeof square>[]) =>
		freshTopologyOf(
			newShape({
				points: pieces.flatMap((piece) => piece.points),
				edges: pieces.flatMap((piece) => piece.edges),
			}),
		).surfaces.map((surface) => surface.holes.length);

	it("lie beside each other, whichever side they touch on", () => {
		const middle = square("m", 100.1, 100.1, 100.3);

		for (const [x, y] of [
			[200.4, 130],
			[60.1, 130],
			[130, 200.4],
			[130, 60.1],
		]) {
			expect(holesOf(middle, square("s", x, y, 40)), `${x} ${y}`).toEqual([0, 0]);
			expect(holesOf(square("s", x, y, 40), middle), `${x} ${y}`).toEqual([0, 0]);
		}
	});

	it("are a hole when one lies inside the other, touching it or not", () => {
		const outer = square("o", 0, 0, 100);
		expect(holesOf(outer, square("i", 0, 30, 40))).toEqual([1, 0]);
		expect(holesOf(outer, square("i", 30, 30, 40))).toEqual([1, 0]);
	});
});

describe("a shape that's nothing but loops", () => {
	// Such a shape's loops are walked a quicker way, which has to find what the other way does. A
	// loose edge beside them is what sends the same loops the other way.
	it("has the very surfaces it has beside a loose line, its sides straight or curved", () => {
		const circles = circlesOf(
			Array.from({ length: 40 }, (_, i) => ({
				at: [(i % 8) * 30, Math.floor(i / 8) * 30] as TVec,
				radius: 4 + ((i * 7) % 5) * 5,
				radiusY: 6 + ((i * 3) % 4) * 4,
			})),
		);
		const corners = outlinesParts(
			[0, 1, 2].map((i): TVec[] => [
				[300 + i * 9, i * 9],
				[400 - i * 9, i * 9],
				[350, 90 - i * 20],
			]),
			numberedIds("t"),
		);
		// One side of each triangle is bent too.
		const bent = corners.edges.map((edge, i): TShape["edges"][number] =>
			i % 3 === 0 ? { ...edge, handleA: [5, -20], handleB: null } : edge,
		);
		const points = [...circles.points, ...corners.points];
		const edges = [...circles.edges, ...bent];
		const loose = outlinesParts(
			[
				[
					[900, 0],
					[950, 0],
				],
			],
			numberedIds("l"),
		);
		const alone = freshTopologyOf(newShape({ points, edges })).surfaces;
		expect(alone).toHaveLength(43);
		expect(alone.some(({ holes }) => holes.length > 0)).toBe(true);
		expect(alone).toEqual(
			freshTopologyOf(
				newShape({
					points: [...points, ...loose.points],
					edges: [...edges, ...loose.edges],
				}),
			).surfaces,
		);
	});
});
