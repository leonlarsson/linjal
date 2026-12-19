import { describe, expect, it } from "vitest";

import type { TGuide } from "#/doc/schema";

import { snapMoveToGuides, snapToGuides } from "./guides";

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
