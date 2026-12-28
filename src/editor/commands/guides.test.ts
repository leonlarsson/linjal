import { describe, expect, it } from "vitest";

import type { TGuide } from "#/doc/schema";

import { type IFollowingSide, snapMoveToGuides, snapSizeToGuides, snapToGuides } from "./guides";

const GUIDES: TGuide[] = [
	{ id: "a", axis: "vertical", position: 100 },
	{ id: "b", axis: "horizontal", position: 40 },
	{ id: "c", axis: "vertical", position: 300 },
];

describe("snapping to guides", () => {
	it("pulls a place onto a guide each way by itself", () => {
		expect(snapToGuides([97, 200], GUIDES, 5)).toEqual({
			at: [100, 200],
			isAcross: true,
			isDown: false,
		});
		expect(snapToGuides([103, 38], GUIDES, 5).at).toEqual([100, 40]);
	});

	it("leaves a place out of reach alone, and everything when the reach is nothing", () => {
		expect(snapToGuides([110, 60], GUIDES, 5).at).toEqual([110, 60]);
		expect(snapToGuides([100.5, 40.5], GUIDES, 0).at).toEqual([100.5, 40.5]);
	});

	it("lands a dragged box's nearest side or middle on a guide", () => {
		const box = { minX: 0, minY: 0, maxX: 50, maxY: 20 };
		// Its right side comes to 98: pulled 2 more onto the guide at 100.
		expect(snapMoveToGuides(box, [48, 100], GUIDES, 5)).toEqual([50, 100]);
		// Its middle (25, 10) comes to 301 across and 38 down.
		expect(snapMoveToGuides(box, [276, 28], GUIDES, 5)).toEqual([275, 30]);
		expect(snapMoveToGuides(box, [200, 200], GUIDES, 5)).toEqual([200, 200]);
	});
});

describe("resizing onto guides", () => {
	/** The right and bottom sides of an upright box of 50 × 20 at the page's corner. */
	const right: IFollowingSide = {
		axis: "vertical",
		along: [1, 0],
		at: ([fx]) => 50 * fx,
		span: 50,
	};
	const bottom: IFollowingSide = {
		axis: "horizontal",
		along: [0, 1],
		at: ([, fy]) => 20 * fy,
		span: 20,
	};

	it("lands each side that follows the pointer on its own guide, and only in reach", () => {
		expect(snapSizeToGuides([1.96, 1.9], [right, bottom], GUIDES, 5)).toEqual([2, 2]);
		expect(snapSizeToGuides([1.96, 1.5], [right, bottom], GUIDES, 5)).toEqual([2, 1.5]);
		expect(snapSizeToGuides([1.7, 1.5], [right, bottom], GUIDES, 5)).toEqual([1.7, 1.5]);
		expect(snapSizeToGuides([1.96, 1.9], [right, bottom], GUIDES, 0)).toEqual([1.96, 1.9]);
	});

	it("keeps the proportion while both are held together, going by the nearest guide", () => {
		const along: [number, number] = [1, 1];
		const [fx, fy] = snapSizeToGuides(
			[1.96, 1.96],
			[
				{ ...right, along },
				{ ...bottom, along },
			],
			GUIDES,
			5,
		);
		expect(fx).toBeCloseTo(fy, 9);
		// The bottom was 0.8 off its guide, the right side 2.
		expect(20 * fy).toBeCloseTo(40, 3);
	});

	it("lands sides that both sizes move, as those of a shape at an angle", () => {
		const slanted = [
			{ ...right, at: ([fx, fy]: [number, number]) => 40 * fx + 12 * fy },
			{ ...bottom, at: ([fx, fy]: [number, number]) => 6 * fx + 14 * fy },
		];
		const snapped = snapSizeToGuides([1.9, 1.9], slanted, GUIDES, 5);
		expect(slanted[0].at(snapped)).toBeCloseTo(100, 2);
		expect(slanted[1].at(snapped)).toBeCloseTo(40, 2);
	});

	it("leaves the size alone where the side can't be brought to the guide", () => {
		const stuck = { ...right, at: () => 98 };
		expect(snapSizeToGuides([1, 1], [stuck], GUIDES, 5)).toEqual([1, 1]);
	});
});
