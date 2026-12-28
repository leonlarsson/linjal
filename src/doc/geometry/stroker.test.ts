import { describe, expect, it } from "vitest";

import { ellipseShape, polylineShape, rectShape } from "../makers";

import { signedArea } from "./bezier";
import type { ICombined } from "./boolean";
import { offsetOfShape, outlineOfShapeStroke } from "./stroker";
import { freshTopologyOf } from "./topology/findSurfaces";
import { indexShape, polygonsOfSurface } from "./topology/shapeIndex";

const areaOf = (result: ICombined | null) => {
	if (!result) {
		return 0;
	}

	const index = indexShape(result);
	let area = 0;

	for (const surface of freshTopologyOf(result).surfaces) {
		if (!result.filledKeys.includes(surface.key)) {
			continue;
		}

		const [outline, ...holes] = polygonsOfSurface(surface, index);
		area += Math.abs(signedArea(outline));

		for (const hole of holes) {
			area -= Math.abs(signedArea(hole));
		}
	}

	return area;
};

const within = (value: number, wanted: number, share = 0.01) =>
	expect(Math.abs(value - wanted)).toBeLessThan(wanted * share);

describe("a stroke as an outline", () => {
	it("is a box around a straight line", () => {
		const line = polylineShape(
			[
				[0, 0],
				[100, 0],
			],
			false,
		);
		line.stroke = { ...line.stroke, width: 10, cap: "butt" };
		within(areaOf(outlineOfShapeStroke(line)), 1000);
		line.stroke.cap = "square";
		within(areaOf(outlineOfShapeStroke(line)), 1100);
		line.stroke.cap = "round";
		within(areaOf(outlineOfShapeStroke(line)), 1000 + Math.PI * 25);
	});

	it("is a ring around a closed outline, with a hole", () => {
		const square = rectShape(0, 0, 100, 100);
		square.stroke = { ...square.stroke, width: 10, join: "miter" };
		const ring = outlineOfShapeStroke(square);
		// Outside 110 square, inside 90.
		within(areaOf(ring), 110 * 110 - 90 * 90);
		expect(ring?.isWhole).toBe(false);
	});

	it("covers a sharp bend once, however the two sides overlap", () => {
		const bend = polylineShape(
			[
				[0, 0],
				[100, 0],
				[0, 20],
			],
			false,
		);
		bend.stroke = { ...bend.stroke, width: 30, join: "round", cap: "butt" };
		const outline = outlineOfShapeStroke(bend);
		expect(outline).not.toBeNull();
		// Less than the two legs laid side by side: they share the inside of the bend.
		expect(areaOf(outline)).toBeLessThan((100 + Math.hypot(100, 20)) * 30 + Math.PI * 225);
		expect(areaOf(outline)).toBeGreaterThan(100 * 30);
	});

	it("follows a curve", () => {
		const circle = ellipseShape(0, 0, 50, 50);
		circle.stroke = { ...circle.stroke, width: 20 };
		within(areaOf(outlineOfShapeStroke(circle)), Math.PI * (60 * 60 - 40 * 40), 0.02);
	});
});

describe("an outline moved in or out", () => {
	it("grows a square, round at the corners or sharp", () => {
		const square = rectShape(0, 0, 100, 100);
		within(areaOf(offsetOfShape(square, 10, "miter")), 120 * 120);
		within(areaOf(offsetOfShape(square, 10, "round")), 100 * 100 + 4 * 100 * 10 + Math.PI * 100);
	});

	it("shrinks a square, and to nothing when there's no room", () => {
		const square = rectShape(0, 0, 100, 100);
		within(areaOf(offsetOfShape(square, -10, "miter")), 80 * 80);
		expect(offsetOfShape(square, -60, "miter")).toBeNull();
	});

	it("grows a circle into a larger circle", () => {
		within(areaOf(offsetOfShape(ellipseShape(0, 0, 50, 50), 10, "round")), Math.PI * 3600, 0.02);
	});
});
