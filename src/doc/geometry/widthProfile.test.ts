import { describe, expect, it } from "vitest";

import { seededRandom, type TVec } from "#/lib/math";

import { buildDisplayList } from "../display/buildDisplayList";
import { newDoc, newShape } from "../makers";
import { displayListToSvg } from "../svg/svg";

import { splitEdge } from "./network";
import { polygonPath } from "./path";
import { outlineOfShapeStroke, windingAt } from "./stroker";
import {
	profiledOutline,
	profiledPolygons,
	profileIdOf,
	WIDTH_PROFILES,
	widthShareAt,
} from "./widthProfile";

const straight = (from: TVec, to: TVec) => ({
	curves: [[from, from, to, to] as [TVec, TVec, TVec, TVec]],
	isClosed: false,
});

describe("a stroke's width profile", () => {
	it("runs straight between its stops, and is full width without any", () => {
		expect(widthShareAt([], 0.3)).toBe(1);
		const wedge: [number, number][] = [
			[0, 1],
			[1, 0],
		];
		expect(widthShareAt(wedge, 0.25)).toBeCloseTo(0.75);
		expect(widthShareAt([[0.5, 0.4]], 0.9)).toBe(0.4);
	});

	it("knows the offered profiles by their stops", () => {
		for (const profile of WIDTH_PROFILES) {
			expect(profileIdOf(profile.stops)).toBe(profile.id);
		}

		expect(profileIdOf([[0.3, 0.3]])).toBe("custom");
	});

	it("outlines a line as wide as the profile says at each place", () => {
		const [outline] = profiledPolygons([straight([0, 0], [100, 0])], {
			width: 20,
			stops: [
				[0, 1],
				[1, 0],
			],
			cap: "butt",
			join: "round",
		});
		const inside = (p: TVec) => windingAt([outline], p) !== 0;
		// Ten each side at the start, five at the middle, nothing at the end.
		expect(inside([1, 9])).toBe(true);
		expect(inside([1, -9])).toBe(true);
		expect(inside([50, 4])).toBe(true);
		expect(inside([50, 6])).toBe(false);
		expect(inside([98, 2])).toBe(false);
	});

	it("keeps the inside of a sharp bend filled, and caps a round end", () => {
		const bend = {
			curves: [
				[
					[0, 0],
					[0, 0],
					[50, 0],
					[50, 0],
				] as [TVec, TVec, TVec, TVec],
				[
					[50, 0],
					[50, 0],
					[0, 10],
					[0, 10],
				] as [TVec, TVec, TVec, TVec],
			],
			isClosed: false,
		};
		const outlines = profiledPolygons([bend], {
			width: 12,
			stops: [[0, 1]],
			cap: "round",
			join: "round",
		});
		const inside = (p: TVec) => windingAt(outlines, p) !== 0;
		expect(inside([40, 1])).toBe(true);
		expect(inside([53, 0])).toBe(true);
		// The round cap past the start.
		expect(inside([-4, 0])).toBe(true);
		expect(inside([-7, 0])).toBe(false);
	});

	it("cuts dashes that keep the width the whole line has there", () => {
		const dashes = profiledPolygons(
			[straight([0, 0], [100, 0])],
			{
				width: 20,
				stops: [
					[0, 1],
					[1, 0],
				],
				cap: "butt",
				join: "round",
			},
			{ length: 10, gap: 10, offset: 0 },
		);
		expect(dashes).toHaveLength(5);
		const inside = (p: TVec) => windingAt(dashes, p) !== 0;
		expect(inside([5, 8])).toBe(true);
		expect(inside([15, 0])).toBe(false);
		expect(inside([85, 1])).toBe(true);
		expect(inside([85, 4])).toBe(false);
	});

	it("is drawn as a filled outline, in SVG too, and Outline stroke follows it", () => {
		const shape = newShape({
			points: [
				{ id: "a", x: 0, y: 0, isDot: false, cornerRadius: null },
				{ id: "b", x: 100, y: 0, isDot: false, cornerRadius: null },
			],
			edges: [
				{
					id: "e",
					a: "a",
					b: "b",
					handleA: null,
					handleB: null,
					color: null,
					width: null,
					isHidden: false,
				},
			],
		});
		shape.stroke.cap = "butt";
		shape.stroke.width = 20;
		shape.stroke.widthProfile = [
			[0, 1],
			[1, 0],
		];
		const doc = newDoc({ shapes: [shape] });
		const [group] = buildDisplayList(doc, 0).groups;
		expect(group.items).toHaveLength(1);
		expect(group.items[0].stroke).toBeUndefined();
		expect(group.items[0].fill?.isNonzero).toBe(true);
		expect(displayListToSvg(buildDisplayList(doc, 0))).toContain('fill-rule="nonzero"');
		const outline = outlineOfShapeStroke(shape);
		const ys = outline?.points.map((point) => Math.abs(point.y)) ?? [];
		expect(Math.max(...ys)).toBeCloseTo(10, 0);
		// Narrow at the far end.
		const far = outline?.points.filter((point) => point.x > 90).map((point) => Math.abs(point.y));
		expect(Math.max(...(far ?? [99]))).toBeLessThan(2);
	});
});

describe("a line whose points say how wide it is", () => {
	const plain = { handleA: null, handleB: null, color: null, width: null, isHidden: false };
	/** From 20 wide at 0 to nothing at 100 and back to half of it at 200. */
	const tapering = () => {
		const shape = newShape({
			points: [
				{ id: "a", x: 0, y: 0, isDot: false, cornerRadius: null },
				{ id: "b", x: 100, y: 0, isDot: false, cornerRadius: null, widthShare: 0 },
				{ id: "c", x: 200, y: 0, isDot: false, cornerRadius: null, widthShare: 0.5 },
			],
			edges: [
				{ ...plain, id: "e", a: "a", b: "b" },
				{ ...plain, id: "f", a: "b", b: "c" },
			],
		});
		shape.stroke.cap = "butt";
		shape.stroke.width = 20;

		return shape;
	};
	const itemsOf = (shape: ReturnType<typeof tapering>) =>
		buildDisplayList(newDoc({ shapes: [shape] }), 0).groups.flatMap(({ items }) => items);
	/** How far from its middle a line reaches near a place along it. */
	const reachAt = (shape: ReturnType<typeof tapering>, x: number) => {
		const ys = itemsOf(shape).flatMap(({ path }) =>
			path.flatMap((step) =>
				(step[0] === "M" || step[0] === "L") && Math.abs(Number(step[1]) - x) < 1
					? [Math.abs(Number(step[2]))]
					: [],
			),
		);

		return Math.max(...ys);
	};

	it("runs from the width at one to the width at the next, in one outline", () => {
		const [item, ...others] = itemsOf(tapering());
		expect(others).toHaveLength(0);
		expect(item.fill?.isNonzero).toBe(true);
		expect([0, 100, 200].map((x) => reachAt(tapering(), x))).toEqual([10, 0, 5]);
	});

	it("goes by the stroke's width and an edge's own, and multiplies with a profile", () => {
		const wide = tapering();
		wide.stroke.width = 40;
		expect(reachAt(wide, 0)).toBe(20);
		const own = tapering();
		own.edges[1].width = 4;
		expect(reachAt(own, 200)).toBe(1);
		const both = tapering();
		both.stroke.widthProfile = [[0, 0.5]];
		expect(reachAt(both, 200)).toBe(2.5);
	});

	it("strokes the lines that say nothing of it, in the same shape", () => {
		const shape = tapering();
		shape.points.push(
			{ id: "p", x: 0, y: 50, isDot: false, cornerRadius: null },
			{ id: "q", x: 100, y: 50, isDot: false, cornerRadius: null },
		);
		shape.edges.push({ ...plain, id: "g", a: "p", b: "q" });
		const items = itemsOf(shape);
		expect(items.map(({ stroke }) => stroke?.width)).toEqual([undefined, 20]);
	});

	it("keeps its widths where they are when it's trimmed or split", () => {
		const trimmed = tapering();
		trimmed.stroke.trimStart = 0.25;
		expect(reachAt(trimmed, 50)).toBeCloseTo(5, 1);
		const split = tapering();
		splitEdge(split, "e", 0.5);
		expect(split.points.at(-1)?.widthShare).toBeCloseTo(0.5);
		expect(reachAt(split, 50)).toBeCloseTo(5, 1);
	});

	it("cuts two colors that meet on a curve alike, so nothing shows between them", () => {
		const shape = tapering();
		shape.points = [
			{ id: "a", x: 0, y: 0, isDot: false, cornerRadius: null, widthShare: 0.8 },
			{ id: "b", x: 30, y: 30, isDot: false, cornerRadius: null, widthShare: 0.9 },
			{ id: "c", x: 60, y: 0, isDot: false, cornerRadius: null, widthShare: 0.7 },
		];
		shape.edges = [
			{ ...plain, id: "e", a: "a", b: "b", color: "#ff0000", handleA: [0, 16], handleB: [-16, 0] },
			{ ...plain, id: "f", a: "b", b: "c", color: "#0000ff", handleA: [16, 0], handleB: [0, 16] },
		];
		const outlines = itemsOf(shape).map(({ path }) =>
			path.flatMap((step) => (step[0] === "M" || step[0] === "L" ? [`${step[1]} ${step[2]}`] : [])),
		);
		expect(outlines).toHaveLength(2);
		const shared = outlines[0].filter((at) => outlines[1].includes(at));
		expect(shared).toEqual(expect.arrayContaining(["30 39", "30 21"]));
	});

	it("follows a curve closely, and takes no more points than it turns", () => {
		const bent = (turn: number) => {
			const shape = tapering();
			const [a, b] = [0, turn].map((angle) => [Math.cos(angle) * 50, Math.sin(angle) * 50]);
			// How long the handles of a round arc are.
			const by = (4 / 3) * Math.tan(turn / 4);
			shape.points = [
				{ id: "a", x: a[0], y: a[1], isDot: false, cornerRadius: null, widthShare: 0.5 },
				{ id: "b", x: b[0], y: b[1], isDot: false, cornerRadius: null, widthShare: 0.5 },
			];
			shape.edges = [
				{
					...plain,
					id: "e",
					a: "a",
					b: "b",
					handleA: [-a[1] * by, a[0] * by],
					handleB: [b[1] * by, -b[0] * by],
				},
			];

			return itemsOf(shape).flatMap(({ path }) =>
				path.flatMap((step) =>
					step[0] === "M" || step[0] === "L"
						? [Math.abs(Math.hypot(Number(step[1]), Number(step[2])) - 50)]
						: [],
				),
			);
		};

		for (const off of bent(Math.PI / 2)) {
			expect(Math.abs(off - 5)).toBeLessThan(0.15);
		}

		expect(bent(0.02).length).toBeLessThan(8);
	});

	it("has one outline, whichever of the two ways it's asked for", () => {
		const random = seededRandom(7);
		const at = (): TVec => [random() * 200, random() * 200];

		for (const cap of ["butt", "round", "square"] as const) {
			for (const join of ["miter", "round", "bevel"] as const) {
				const chains = Array.from({ length: 40 }, (_, k) => {
					// Sharp turns, smooth ones, straight pieces and ones no longer than nothing.
					const ends = Array.from({ length: 2 + (k % 5) }, at);
					const curves = ends.slice(1).map((to, i): [TVec, TVec, TVec, TVec] => {
						const from = ends[i];

						return (k + i) % 4 === 0
							? [from, from, to, to]
							: (k + i) % 7 === 0
								? [from, from, from, from]
								: [from, at(), at(), to];
					});
					const shares = ends.map(() => (random() < 0.2 ? 0 : random()));

					return { curves, shares, isClosed: false };
				});
				const stroke = { width: 9, stops: [], cap, join };
				const polygons = profiledPolygons(chains, stroke);
				expect(polygons.length).toBeGreaterThan(30);
				expect(profiledOutline(chains, stroke)).toEqual(polygons.flatMap(polygonPath));
			}
		}
	});

	it("is what Outline stroke follows", () => {
		const outline = outlineOfShapeStroke(tapering());
		const near = (x: number) =>
			(outline?.points ?? []).filter((point) => Math.abs(point.x - x) < 1).map(({ y }) => y);
		expect(Math.max(...near(0))).toBeCloseTo(10, 1);
		expect(Math.max(...near(200))).toBeCloseTo(5, 1);
	});
});
