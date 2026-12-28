import { describe, expect, it } from "vitest";

import { buildDisplayList } from "../display/buildDisplayList";
import { isInsidePolygons } from "../geometry/bezier";
import { gridShape, newDoc, rectShape } from "../makers";
import type { TPaint } from "../schema/paint";
import type { TShape } from "../schema/shape";
import { displayListToSvg } from "../svg/svg";

import { mixPaints } from "./mixPaint";
import {
	colorOfGradientAt,
	edgePieces,
	gradientAxisOf,
	shareOfGradientAt,
	spiralPieces,
	type TEdgePaint,
	type TResolvedPaint,
} from "./paint";

const BOX = { minX: 0, minY: 0, maxX: 100, maxY: 100 };
const STOPS = [
	{ offset: 0, color: "#000000" },
	{ offset: 1, color: "#ffffff" },
];
type TConic = Extract<TPaint, { kind: "conic" }>;
const conic = (rest: Partial<TConic> = {}): TConic => ({
	kind: "conic",
	stops: STOPS,
	gradientCenter: [0.5, 0.5],
	gradientAngle: 0,
	gradientTurns: 0,
	gradientRadius: 0.5,
	span: "shape",
	...rest,
});

describe("gradients", () => {
	it("says how far along its stops each kind is at a place", () => {
		const linear: TPaint = { kind: "linear", stops: STOPS, gradientAngle: 0, span: "shape" };
		expect(shareOfGradientAt(linear, BOX, [25, 80])).toBeCloseTo(0.25);
		const radial: TPaint = {
			kind: "radial",
			stops: STOPS,
			gradientCenter: [0.5, 0.5],
			gradientRadius: 0.5,
			span: "shape",
		};
		expect(shareOfGradientAt(radial, BOX, [50, 75])).toBeCloseTo(0.5);
		expect(shareOfGradientAt(radial, BOX, [0, 0])).toBe(1);
		// Round the middle, clockwise from where the angle points: straight down is a quarter.
		expect(shareOfGradientAt(conic(), BOX, [50, 90])).toBeCloseTo(0.25);
		expect(shareOfGradientAt(conic({ gradientAngle: 90 }), BOX, [50, 90])).toBeCloseTo(0);
		// A spiral is further round the further out: one turn by the radius, so half a turn half way.
		expect(shareOfGradientAt(conic({ gradientTurns: 1 }), BOX, [75, 50])).toBeCloseTo(0.5);
		expect(colorOfGradientAt(conic(), BOX, [50, 0])).toBe("#bfbfbf");
	});

	it("draws a conic gradient as one paint, wedges in SVG, and a spiral as gradients", () => {
		const shape = rectShape(0, 0, 100, 100, {
			fill: conic(),
			stroke: { enabled: false },
		} as Partial<TShape>);
		const list = buildDisplayList(newDoc({ shapes: [shape] }), 0);
		// One item the canvas fills with its own conic gradient.
		expect(list.groups[0].items).toHaveLength(1);
		expect(list.groups[0].items[0].fill?.paint).toMatchObject({ kind: "conic", cx: 50, cy: 50 });
		// SVG has none: 360 wedges with crisp edges, clipped to the shape.
		const svg = displayListToSvg(list);
		expect(svg.match(/<path d="M50 50/g)).toHaveLength(360);
		expect(svg).toContain('shape-rendering="crispEdges"');
		const spiral = spiralPieces(conic({ gradientTurns: 2 }), BOX, 0);
		expect(spiral.every((piece) => piece.paint.kind === "radial")).toBe(true);

		// Each wedge's stops are in order from the middle out, however many times it starts over.
		for (const piece of spiral) {
			const offsets =
				piece.paint.kind === "radial" ? piece.paint.stops.map((stop) => stop.offset) : [];
			expect(offsets[0]).toBe(0);
			expect(offsets.at(-1)).toBe(1);
			expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
		}

		const coiled = { ...shape, fill: conic({ gradientTurns: 2 }) };
		const [group] = buildDisplayList(newDoc({ shapes: [coiled] }), 0).groups;
		expect(group.items).toHaveLength(240);
		expect(group.items.every((item) => item.clip)).toBe(true);
		// Its handle runs from its middle out along its first colour.
		expect(gradientAxisOf(conic({ gradientAngle: 90 }), BOX)[1][1]).toBeCloseTo(100);
	});

	it("reaches the outer side of a line wider than what it runs round, in SVG", () => {
		const shape = rectShape(40, 40, 20, 20, {
			fill: null,
			stroke: { enabled: true, width: 40, paint: conic() },
		} as unknown as Partial<TShape>);
		const svg = displayListToSvg(buildDisplayList(newDoc({ shapes: [shape] }), 0));
		// The line's own corner is 42 px from the middle, and its box's 14.
		const wedge = svg.match(/<path d="M50 50L([\d.-]+) ([\d.-]+)/);
		expect(Math.hypot(Number(wedge?.[1]) - 50, Number(wedge?.[2]) - 50)).toBeGreaterThan(42.5);
	});

	it("gives each surface one flat colour when the gradient is per surface", () => {
		const fill: TPaint = {
			kind: "linear",
			stops: STOPS,
			gradientAngle: 0,
			span: "surface",
			perSurface: { variation: 0 },
		};
		const grid = gridShape(0, 0, 100, 100, 4, 1, false, {
			fill,
			stroke: { enabled: false },
		} as Partial<TShape>);
		const colorsOf = (shape: TShape) =>
			buildDisplayList(newDoc({ shapes: [shape] }), 0).groups[0].items.map((item) =>
				item.fill?.paint.kind === "solid" ? item.fill.paint.color : item.fill?.paint.kind,
			);
		// Four cells across black to white: each the colour at its own middle, across the whole shape.
		expect(colorsOf(grid).sort()).toEqual(["#202020", "#606060", "#9f9f9f", "#dfdfdf"]);
		// A surface with a fill of its own keeps it, and without the setting the gradient runs through.
		expect(new Set(colorsOf({ ...grid, fill: { ...fill, perSurface: null } }))).toEqual(
			new Set(["linear"]),
		);
		// Variation moves each surface along the gradient by its own amount.
		const varied = colorsOf({ ...grid, fill: { ...fill, perSurface: { variation: 1 } } });
		expect(varied.sort()).not.toEqual(["#202020", "#606060", "#9f9f9f", "#dfdfdf"]);
	});

	it("blends two conic gradients part by part", () => {
		const mixed = mixPaints(conic(), conic({ gradientAngle: 90, gradientTurns: 2 }), 0.5);
		expect(mixed).toMatchObject({ kind: "conic", gradientAngle: 45, gradientTurns: 1 });
	});
});

describe("the edge gradient", () => {
	const edge = (rest: Partial<TEdgePaint> = {}): TEdgePaint => ({
		kind: "edge",
		stops: STOPS,
		edgeReach: 10,
		runsFromHoles: true,
		...rest,
	});
	const square = (x: number, y: number, size: number) =>
		[
			[x, y],
			[x + size, y],
			[x + size, y + size],
			[x, y + size],
		] as [number, number][];
	const piecesOf = (paint: TEdgePaint, polygons: [number, number][][]) =>
		edgePieces(paint, polygons, (point) => isInsidePolygons(polygons, point), 0);
	const linearOf = (piece: { paint: TResolvedPaint }) => {
		if (piece.paint.kind !== "linear") {
			throw new Error("not a linear gradient");
		}

		return piece.paint;
	};

	it("runs a gradient in from every side, its last colour across the rest", () => {
		const { base, basePath, pieces } = piecesOf(edge(), [square(0, 0, 100)]);
		expect(base).toBe("#ffffff");
		expect(basePath).toBeNull();
		expect(pieces).toHaveLength(4);

		// Each from its side, straight in, as far as the reach.
		for (const piece of pieces) {
			const { x1, y1, x2, y2 } = linearOf(piece);
			expect(Math.hypot(x2 - x1, y2 - y1)).toBeCloseTo(10);
			expect(x2 >= 0 && x2 <= 100 && y2 >= 0 && y2 <= 100).toBe(true);
		}

		// The top side's runs down, into the square, whichever way the outline turns.
		const top = pieces.map(linearOf).find((one) => one.y1 === 0 && one.y2 > 0);
		expect(top?.y2).toBeCloseTo(10);
		const turned = piecesOf(edge(), [square(0, 0, 100).reverse()]).pieces.map(linearOf);
		expect(turned.find((one) => one.y1 === 0 && one.y2 > 0)?.y2).toBeCloseTo(10);
	});

	it("runs in from a hole's edges too, unless asked not to", () => {
		const ring = [square(0, 0, 100), square(30, 30, 40)];
		expect(piecesOf(edge(), ring).pieces).toHaveLength(8);
		expect(piecesOf(edge({ runsFromHoles: false }), ring).pieces).toHaveLength(4);
		// From a hole's edge it runs away from the hole, into the ring.
		const fromHole = piecesOf(edge(), ring)
			.pieces.map(linearOf)
			.find((one) => one.y1 === 30);
		expect(fromHole?.y2).toBeCloseTo(20);
	});

	it("stops its pieces where colours from opposite sides meet", () => {
		// A bar 20 high with a reach of 30: the pieces go 10 deep, and the short ends are triangles.
		const bar: [number, number][][] = [
			[
				[0, 0],
				[200, 0],
				[200, 20],
				[0, 20],
			],
		];
		const { pieces } = piecesOf(edge({ edgeReach: 30 }), bar);
		const topPiece = pieces.find((piece) => linearOf(piece).y1 === 0 && linearOf(piece).y2 > 0);
		// Its far side (the path's third and fourth corners) is 10 down, the bar's middle.
		const far = (topPiece?.path ?? []).slice(2, 4).map((segment) => segment[2] as number);
		expect(far[0]).toBeCloseTo(10, 1);
		expect(far[1]).toBeCloseTo(10, 1);
		// Still the reach's colours: the gradient runs 30 even where the piece ends at 10.
		const top = pieces.map(linearOf).find((one) => one.y1 === 0 && one.y2 > 0);
		expect(top?.y2).toBeCloseTo(30);
	});

	it("keeps its last colour out from under see-through pieces", () => {
		const fading = edge({
			stops: [
				{ offset: 0, color: "#ffffff00" },
				{ offset: 1, color: "#000000" },
			],
		});
		const { basePath } = piecesOf(fading, [square(0, 0, 100)]);
		// Only inside the mitres' ends, 10 in from every side.
		const xs = (basePath ?? [])
			.filter((segment) => segment[0] !== "Z")
			.map((segment) => segment[1] as number);
		expect(Math.min(...xs)).toBeCloseTo(10);
		expect(Math.max(...xs)).toBeCloseTo(90);
	});

	it("draws as pieces clipped to each surface, in SVG too, and blends with another", () => {
		const shape = rectShape(0, 0, 100, 100, {
			fill: edge(),
			stroke: { enabled: false },
		} as Partial<TShape>);
		const list = buildDisplayList(newDoc({ shapes: [shape] }), 0);
		const items = list.groups[0].items;
		expect(items[0].fill?.paint).toEqual({ kind: "solid", color: "#ffffff" });
		expect(items.slice(1)).toHaveLength(4);
		expect(items.slice(1).every((item) => item.clip && item.fill?.paint.kind === "linear")).toBe(
			true,
		);
		expect(displayListToSvg(list).match(/<linearGradient/g)).toHaveLength(4);
		const halfway = mixPaints(edge(), edge({ edgeReach: 30 }), 0.5);
		expect(halfway).toMatchObject({ kind: "edge", edgeReach: 20 });
		expect(mixPaints({ kind: "solid", color: "#ff0000" }, edge(), 0)).toMatchObject({
			kind: "edge",
		});
	});
});
