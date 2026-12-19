import { describe, expect, it } from "vitest";

import { buildDisplayList } from "./displayList";
import { gridShape, newDoc, rectShape } from "./makers";
import { mixPaints } from "./mixPaint";
import { colorOfGradientAt, gradientAxisOf, shareOfGradientAt, spiralPieces } from "./paint";
import type { TPaint, TShape } from "./schema";
import { displayListToSvg } from "./svg";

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
