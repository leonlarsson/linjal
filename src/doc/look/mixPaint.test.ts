import { describe, expect, it } from "vitest";

import { surfaceProperty, surfaceTrackRenames } from "../animation/animatable";
import { poseShape } from "../animation/pose";
import { splitEdge } from "../geometry/network";
import { freshTopologyOf } from "../geometry/topology/findSurfaces";
import { rectShape } from "../makers";
import type { TPaint } from "../schema/paint";
import { createPrismDoc } from "../starters/prism";

import { mixPaints } from "./mixPaint";
import { gradientAxisOf } from "./paint/gradients";
import { resolvePaint } from "./paint/resolvePaint";

const red: TPaint = { kind: "solid", color: "#ff0000" };
const blue: TPaint = { kind: "solid", color: "#0000ff" };
const sunset: TPaint = {
	kind: "linear",
	stops: [
		{ offset: 0, color: "#ff0000" },
		{ offset: 1, color: "#ffff00" },
	],
	gradientAngle: 90,
	span: "surface",
};

describe("paints between keyframes", () => {
	it("blends two colours, and ends on each", () => {
		expect(mixPaints(red, blue, 0)).toEqual(red);
		expect(mixPaints(red, blue, 1)).toEqual(blue);
		expect(mixPaints(red, blue, 0.5)).toEqual({ kind: "solid", color: "#8c53a2" });
	});

	it("grows a gradient out of a colour", () => {
		const start = mixPaints(blue, sunset, 0);
		expect(start.kind).toBe("linear");

		if (start.kind === "linear") {
			expect(start.stops.map((stop) => stop.color)).toEqual(["#0000ff", "#0000ff"]);
		}

		expect(mixPaints(blue, sunset, 1)).toEqual(sunset);
		expect(mixPaints(sunset, blue, 1)).toEqual(blue);
	});

	it("blends gradients with different numbers of stops", () => {
		const three: TPaint = {
			...sunset,
			stops: [...sunset.stops.slice(0, 1), { offset: 0.5, color: "#00ff00" }, sunset.stops[1]],
			gradientAngle: 0,
		};
		const middle = mixPaints(sunset, three, 0.5);
		expect(middle.kind === "linear" && middle.stops).toHaveLength(3);
		expect(middle.kind === "linear" && middle.gradientAngle).toBe(45);
	});

	it("changes over where there's no in-between", () => {
		const hatch: TPaint = {
			kind: "hatch",
			color: "#ffffff",
			backgroundColor: null,
			lineSpacing: 6,
			lineWidth: 1,
			hatchAngle: 45,
			isCrossed: false,
			span: "surface",
		};
		expect(mixPaints(red, hatch, 0.9)).toEqual(red);
		expect(mixPaints(red, hatch, 1)).toEqual(hatch);
	});
});

describe("keyframed paints on a shape", () => {
	it("poses the fill and a surface's own fill", () => {
		const doc = createPrismDoc();
		const shape = rectShape(0, 0, 100, 100);
		shape.fill = red;
		const [surface] = freshTopologyOf(shape).surfaces;
		doc.shapes = [shape];
		doc.animation.tracks = [
			{
				id: "a",
				shapeId: shape.id,
				property: "fill",
				keys: [
					{ id: "k1", time: 0, value: red, ease: "linear" },
					{ id: "k2", time: 1, value: blue, ease: "linear" },
				],
			},
			{
				id: "b",
				shapeId: shape.id,
				property: surfaceProperty(surface.key),
				keys: [{ id: "k3", time: 0, value: sunset, ease: "linear" }],
			},
		];
		const posed = poseShape(doc, shape, 1);
		expect(posed.fill).toEqual(blue);
		expect(posed.surfaces[surface.key]).toEqual(sunset);
		expect(shape.fill).toEqual(red);
		expect(shape.surfaces).toEqual({});
	});

	it("keeps a surface's keyframes with it when an edge around it is cut", () => {
		const before = rectShape(0, 0, 100, 100);
		const [surface] = freshTopologyOf(before).surfaces;
		const after = structuredClone(before);
		splitEdge(after, after.edges[0].id, 0.5);
		const [cut] = freshTopologyOf(after).surfaces;
		expect(cut.key).not.toBe(surface.key);
		const renames = surfaceTrackRenames(
			[{ id: "t", shapeId: before.id, property: surfaceProperty(surface.key) }],
			new Map([[before.id, before]]),
			new Map([[after.id, after]]),
			(shape) => freshTopologyOf(shape).surfaces.map((one) => one.key),
		);
		expect(renames.get("t")).toBe(surfaceProperty(cut.key));
	});
});

describe("a gradient placed by a line", () => {
	const stops = [
		{ offset: 0, color: "#000000" },
		{ offset: 1, color: "#ffffff" },
	];
	const box = { minX: 100, minY: 0, maxX: 300, maxY: 100 };

	it("runs between the two spots of its box", () => {
		const paint: TPaint = {
			kind: "linear",
			stops,
			gradientAngle: 0,
			span: "shape",
			gradientLine: [
				[0.25, 0.5],
				[1, 1],
			],
		};
		expect(resolvePaint(paint, box, 0)).toMatchObject({ x1: 150, y1: 50, x2: 300, y2: 100 });
		expect(gradientAxisOf(paint, box)).toEqual([
			[150, 50],
			[300, 100],
		]);
	});

	it("lies across the whole box without one", () => {
		const paint: TPaint = { kind: "linear", stops, gradientAngle: 0, span: "shape" };
		expect(resolvePaint(paint, box, 0)).toMatchObject({ x1: 100, y1: 50, x2: 300, y2: 50 });
	});

	it("slides from one placed line to another between keyframes", () => {
		const from: TPaint = {
			kind: "linear",
			stops,
			gradientAngle: 0,
			span: "shape",
			gradientLine: [
				[0, 0],
				[1, 0],
			],
		};
		const to: TPaint = {
			kind: "linear",
			stops,
			gradientAngle: 0,
			span: "shape",
			gradientLine: [
				[0, 1],
				[1, 1],
			],
		};
		const half = mixPaints(from, to, 0.5);
		expect(half.kind === "linear" && half.gradientLine).toEqual([
			[0, 0.5],
			[1, 0.5],
		]);
	});
});
