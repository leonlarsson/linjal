import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "../defaults";
import { makePattern } from "../makePattern";

import { nameOfLine } from "./mesh";
import { land, tunnel } from "./surfaces";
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

	it.each([land, tunnel])("keeps what's thrown for a row on that row as one goes by", (made) => {
		const lines = 12;
		const again = made({ lines, form: 0.5, flow: 0, seed: 7 }).rolls?.again ?? 0;
		const [before, after] = [0.9, 1.1].map((gone) =>
			made({ lines, form: 0.5, flow: gone / again, seed: 7 }),
		);

		// Whichever row is where that one was, a fifth of a step further on, is the same one.
		const depthOf = (mesh: typeof before, row: number) =>
			mesh.spots[(row * mesh.spots.length) / ((mesh.rolls?.rows ?? 0) + 1)][2];
		const step = depthOf(before, 4) - depthOf(before, 5);
		const row = [3, 4, 5].find(
			(one) => Math.abs(depthOf(after, one) - depthOf(before, 4) - step * 0.2) < step * 0.01,
		);

		expect(nameOfLine(after, row ?? -1, 1)).toEqual(nameOfLine(before, 4, 1));
		expect(nameOfLine(after, 0, 1)).toEqual(nameOfLine(before, 0, 1));
	});

	it("hides a cube's far edges, and shows them when what's behind is seen", () => {
		expect(edgeCountOf(0)).toBeLessThan(edgeCountOf(1));
	});
});
