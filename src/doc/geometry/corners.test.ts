import { describe, expect, it } from "vitest";

import { polylineShape, rectShape } from "../makers";

import { signedArea } from "./bezier";
import { bakeCorners, cornersOf } from "./corners";
import { freshTopologyOf, indexShape, pathOfSurface, polygonsOfSurface } from "./topology";

const areaOf = (shape: ReturnType<typeof rectShape>) => {
	const index = indexShape(shape);
	const [surface] = freshTopologyOf(shape).surfaces;

	return Math.abs(signedArea(polygonsOfSurface(surface, index)[0]));
};

describe("rounded corners", () => {
	it("leaves a shape without a radius alone", () => {
		expect(cornersOf(rectShape(0, 0, 100, 100))).toBeNull();
	});

	it("takes the corners off a square by the area a circle would", () => {
		const square = rectShape(0, 0, 100, 100, { cornerRadius: 20 });
		// A square of 100 with corners of 20: 10000 − (4 − π) · 20².
		// (Measured along short straight pieces, so a little under.)
		expect(Math.abs(areaOf(square) - (10000 - (4 - Math.PI) * 400))).toBeLessThan(20);
		// The path goes line, arc, line, arc …
		const path = pathOfSurface(freshTopologyOf(square).surfaces[0], indexShape(square));
		expect(path.filter((segment) => segment[0] === "C")).toHaveLength(4);
	});

	it("shares an edge out between its two ends when the radius is too large", () => {
		const square = rectShape(0, 0, 100, 100, { cornerRadius: 500 });
		// As round as it gets: a circle.
		expect(Math.abs(areaOf(square) - Math.PI * 2500)).toBeLessThan(100);
	});

	it("lets a point have a radius of its own, and none", () => {
		const square = rectShape(0, 0, 100, 100, { cornerRadius: 20 });
		square.points[0].cornerRadius = 0;
		square.points[1].cornerRadius = 40;
		const corners = cornersOf(square);
		expect(corners?.cornerByPoint.size).toBe(3);
		expect(corners?.cornerByPoint.has(square.points[0].id)).toBe(false);
	});

	it("rounds only where two edges meet at an angle", () => {
		const line = polylineShape(
			[
				[0, 0],
				[50, 0],
				[100, 0],
				[100, 50],
			],
			false,
			{ cornerRadius: 10 },
		);
		// Not the ends, not the point the line goes straight through.
		expect([...(cornersOf(line)?.cornerByPoint.keys() ?? [])]).toEqual([line.points[2].id]);
	});

	it("bakes into points and curves that enclose the same area, fills kept", () => {
		const square = rectShape(0, 0, 100, 100, { cornerRadius: 20 });
		const key = freshTopologyOf(square).surfaces[0].key;
		square.surfaces[key] = { kind: "solid", color: "#ff0000" };
		const before = areaOf(square);
		bakeCorners(square);
		expect(square.cornerRadius).toBe(0);
		expect(square.points).toHaveLength(8);
		expect(square.edges).toHaveLength(8);
		expect(areaOf(square)).toBeCloseTo(before, 3);
		expect(square.surfaces[freshTopologyOf(square).surfaces[0].key]).toEqual({
			kind: "solid",
			color: "#ff0000",
		});
	});
});
