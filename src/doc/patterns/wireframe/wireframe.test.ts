import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "../defaults";
import { makePattern } from "../makePattern";

import { WIREFRAME_STYLES, WireframeSchema } from "./wireframeSchema";

const box = { minX: 0, minY: 0, maxX: 960, maxY: 540 };

const shapesOf = (patch: Partial<typeof DEFAULT_PATTERN>) =>
	makePattern({ ...DEFAULT_PATTERN, kind: "wireframe", box, seed: 7, ...patch }).shapes;

const linesOf = (patch: Partial<typeof DEFAULT_PATTERN>) =>
	JSON.stringify(shapesOf(patch).map(({ points }) => points.map(({ x, y }) => [x, y])));

const edgeCountOf = (behind: number) =>
	shapesOf({
		wireframe: WireframeSchema.parse({
			behind,
			wear: 0,
			dealsThings: false,
			things: [{ id: "t1", shape: "cube", tilt: 25, turn: 35 }],
		}),
	}).reduce((count, { edges }) => count + edges.length, 0);

describe("wireframe", () => {
	it.each(WIREFRAME_STYLES)("%s ends its loop where it began", (variant) => {
		expect(linesOf({ variant, flowShift: 1 })).toBe(linesOf({ variant }));
		expect(linesOf({ variant, flowShift: 0.31 })).not.toBe(linesOf({ variant }));
	});

	it("hides a cube's far edges, and shows them when what's behind is seen", () => {
		expect(edgeCountOf(0)).toBeLessThan(edgeCountOf(1));
	});
});
