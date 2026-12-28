import { describe, expect, it } from "vitest";

import { ellipseShape, polylineShape, rectShape } from "../makers";
import type { TShape } from "../schema/shape";

import { signedArea } from "./bezier";
import { combineShapes, type ICombined, type TBooleanKind } from "./boolean";
import { freshTopologyOf, indexShape, polygonsOfSurface } from "./topology";

/** The area the result covers: its filled surfaces, holes taken out. */
const areaOf = (result: ICombined | null) => {
	if (!result) {
		return 0;
	}

	const network = { points: result.points, edges: result.edges };
	const index = indexShape(network);
	let area = 0;

	for (const surface of freshTopologyOf(network).surfaces) {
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

const combined = (shapes: TShape[], kind: TBooleanKind) => combineShapes(shapes, kind);

describe("combining shapes", () => {
	const squares = () => [rectShape(0, 0, 100, 100), rectShape(50, 50, 100, 100)];

	it("unites, subtracts, intersects and excludes two overlapping squares", () => {
		expect(areaOf(combined(squares(), "unite"))).toBeCloseTo(17500, 3);
		expect(areaOf(combined(squares(), "subtract"))).toBeCloseTo(7500, 3);
		expect(areaOf(combined(squares(), "intersect"))).toBeCloseTo(2500, 3);
		expect(areaOf(combined(squares(), "exclude"))).toBeCloseTo(15000, 3);
		expect(combined(squares(), "unite")?.edges).toHaveLength(8);
		expect(combined(squares(), "intersect")?.edges).toHaveLength(4);
		expect(combined(squares(), "subtract")?.edges).toHaveLength(6);
	});

	it("leaves a hole where a shape is taken out of the middle", () => {
		const result = combined([rectShape(0, 0, 100, 100), rectShape(25, 25, 50, 50)], "subtract");
		expect(areaOf(result)).toBeCloseTo(7500, 3);
		expect(result?.isWhole).toBe(false);
		expect(result?.filledKeys).toHaveLength(1);
	});

	it("joins squares that only share a side, and ones lined up on a grid", () => {
		const sideBySide = combined([rectShape(0, 0, 100, 100), rectShape(100, 0, 100, 100)], "unite");
		expect(areaOf(sideBySide)).toBeCloseTo(20000, 3);
		expect(sideBySide?.filledKeys).toHaveLength(1);
		// One overlaps the other along the same lines: sides lying on sides.
		const aligned = combined([rectShape(0, 0, 100, 100), rectShape(50, 0, 100, 100)], "unite");
		expect(areaOf(aligned)).toBeCloseTo(15000, 3);
		expect(aligned?.filledKeys).toHaveLength(1);
		expect(
			areaOf(combined([rectShape(0, 0, 100, 100), rectShape(50, 0, 100, 100)], "subtract")),
		).toBeCloseTo(5000, 3);
	});

	it("keeps curves as curves", () => {
		const circles = () => [ellipseShape(0, 0, 100, 100), ellipseShape(50, 0, 100, 100)];
		const circle = areaOf(
			combined([ellipseShape(0, 0, 100, 100), rectShape(-200, -200, 400, 400)], "intersect"),
		);
		const lens = areaOf(combined(circles(), "intersect"));
		const both = areaOf(combined(circles(), "unite"));
		// The two circles' areas, counted once where they overlap.
		// (Areas are measured along straight pieces of the curves, so to a few units.)
		expect(Math.abs(both + lens - circle * 2)).toBeLessThan(5);
		expect(lens).toBeGreaterThan(0);
		const united = combined(circles(), "unite");
		expect(united?.edges.every((edge) => edge.handleA !== null && edge.handleB !== null)).toBe(
			true,
		);
		// Four quarter arcs each, two cut in two, less the parts inside the other circle.
		expect(united?.edges).toHaveLength(8);
	});

	it("gives nothing when nothing is left, or a shape encloses nothing", () => {
		expect(combined([rectShape(0, 0, 10, 10), rectShape(50, 50, 10, 10)], "intersect")).toBeNull();
		const line = polylineShape(
			[
				[0, 0],
				[10, 10],
			],
			false,
		);
		expect(combined([rectShape(0, 0, 10, 10), line], "unite")).toBeNull();
	});

	it("combines three at once", () => {
		const three = [
			rectShape(0, 0, 100, 100),
			rectShape(50, 0, 100, 100),
			rectShape(100, 0, 100, 100),
		];
		expect(areaOf(combined(three, "unite"))).toBeCloseTo(20000, 3);
		expect(areaOf(combined(three, "subtract"))).toBeCloseTo(5000, 3);
	});
});
