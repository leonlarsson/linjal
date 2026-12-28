import { describe, expect, it } from "vitest";

import { freshTopologyOf } from "../geometry/topology";

import {
	ellipseSubpath,
	flattenSubpath,
	networkOfSubpaths,
	parsePathData,
	parseTransform,
	rectSubpath,
	transformSubpath,
	windingNumber,
} from "./svgPath";

const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe("reading SVG paths", () => {
	it("reads absolute and relative lines, and closes", () => {
		const [subpath] = parsePathData("M10 10 h20 v20 H10 z");
		expect(subpath.isClosed).toBe(true);
		expect(subpath.start).toEqual([10, 10]);
		expect(subpath.pieces.map((piece) => piece.to)).toEqual([
			[30, 10],
			[30, 30],
			[10, 30],
		]);
	});

	it("reads numbers written without anything between them", () => {
		const [subpath] = parsePathData("M.5.5l1-1 1e1-.25");
		expect(subpath.start).toEqual([0.5, 0.5]);
		expect(subpath.pieces.map((piece) => piece.to)).toEqual([
			[1.5, -0.5],
			[11.5, -0.75],
		]);
	});

	it("starts a new subpath at every move, and after a close", () => {
		const subpaths = parsePathData("M0 0L4 0L4 4Z l-2 0 M10 10 20 20");
		expect(subpaths).toHaveLength(3);
		// After closing, drawing goes on from where the subpath began.
		expect(subpaths[1].start).toEqual([0, 0]);
		expect(subpaths[1].pieces[0].to).toEqual([-2, 0]);
		// Pairs after a move are lines.
		expect(subpaths[2].pieces[0].to).toEqual([20, 20]);
	});

	it("mirrors the last control point for smooth curves", () => {
		const [subpath] = parsePathData("M0 0 C0 10 10 10 10 0 S20 -10 20 0");
		expect(subpath.pieces[1].c1).toEqual([10, -10]);
		expect(subpath.pieces[1].c2).toEqual([20, -10]);
	});

	it("turns quadratic curves into the cubic that draws the same line", () => {
		const [subpath] = parsePathData("M0 0 Q30 30 60 0 T120 0");
		expect(subpath.pieces[0].c1).toEqual([20, 20]);
		expect(subpath.pieces[0].c2).toEqual([40, 20]);
		// The T's control point mirrors the Q's: (90, -30).
		expect(subpath.pieces[1].c1).toEqual([80, -20]);
	});

	it("turns arcs into curves that stay on the circle", () => {
		const [subpath] = parsePathData("M10 0 A10 10 0 1 1 -10 0 A10 10 0 1 1 10 0");
		const spots = flattenSubpath(subpath, 16);

		for (const [x, y] of spots) {
			expect(Math.abs(Math.hypot(x, y) - 10)).toBeLessThan(0.01);
		}

		near(subpath.pieces.at(-1)?.to[0] ?? 0, 10);
		// Flags may be run together with what follows.
		const [packed] = parsePathData("M10 0a10 10 0 11-20 0");
		expect(packed.pieces.at(-1)?.to).toEqual([-10, 0]);
	});

	it("reads transform lists left to right", () => {
		const matrix = parseTransform("translate(10 20) scale(2) rotate(90)");
		const moved = transformSubpath(
			{ start: [1, 0], pieces: [{ to: [0, 1], c1: null, c2: null }], isClosed: false },
			matrix,
		);
		near(moved.start[0], 10);
		near(moved.start[1], 22);
		near(moved.pieces[0].to[0], 8);
		near(moved.pieces[0].to[1], 20);
		const about = parseTransform("rotate(180, 5, 5)");
		near(about[4], 10);
		near(about[5], 10);
	});

	it("makes a shape's points and edges, closing loops on their first point", () => {
		const { points, edges } = networkOfSubpaths(parsePathData("M0 0 L10 0 L10 10 L0 10 L0 0 Z"), {
			closesOpenSubpaths: false,
		});
		expect(points).toHaveLength(4);
		expect(edges).toHaveLength(4);
		expect(freshTopologyOf({ points, edges }).surfaces).toHaveLength(1);
	});

	it("closes an open outline with a hidden edge when it's to be filled", () => {
		const subpaths = parsePathData("M0 0 L10 0 L10 10");
		const open = networkOfSubpaths(subpaths, { closesOpenSubpaths: false });
		expect(open.edges).toHaveLength(2);
		const closed = networkOfSubpaths(subpaths, { closesOpenSubpaths: true });
		expect(closed.edges).toHaveLength(3);
		expect(closed.edges[2].isHidden).toBe(true);
		expect(freshTopologyOf(closed).surfaces).toHaveLength(1);
	});

	it("makes circles and rounded rectangles of curves", () => {
		const circle = networkOfSubpaths([ellipseSubpath(50, 50, 20, 20)], {
			closesOpenSubpaths: true,
		});
		expect(circle.points).toHaveLength(4);
		expect(circle.edges).toHaveLength(4);
		expect(circle.edges.every((edge) => edge.handleA && edge.handleB)).toBe(true);
		const rounded = networkOfSubpaths([rectSubpath(0, 0, 40, 20, 5)], { closesOpenSubpaths: true });
		expect(rounded.points).toHaveLength(8);
		expect(rounded.edges).toHaveLength(8);
		const sharp = networkOfSubpaths([rectSubpath(0, 0, 40, 20)], { closesOpenSubpaths: true });
		expect(sharp.points).toHaveLength(4);
	});

	it("tells a hole from the inside by how the outlines wind", () => {
		// A square with a smaller square inside, drawn the other way round: a frame.
		const frame = parsePathData("M0 0H30V30H0Z M10 10V20H20V10Z").map((subpath) =>
			flattenSubpath(subpath),
		);
		expect(windingNumber(frame, [5, 5])).not.toBe(0);
		expect(windingNumber(frame, [15, 15])).toBe(0);
		// Drawn the same way round, the middle counts as inside by `nonzero`, outside by `evenodd`.
		const stacked = parsePathData("M0 0H30V30H0Z M10 10H20V20H10Z").map((subpath) =>
			flattenSubpath(subpath),
		);
		expect(Math.abs(windingNumber(stacked, [15, 15]))).toBe(2);
	});
});
