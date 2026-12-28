import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { makePattern } from "#/doc/patterns/makePattern";
import { withPatternAdded, withPatternRemade } from "#/doc/patterns/remake";
import { applyMatrix, invert, type TVec } from "#/lib/math";

import {
	cropOf,
	cropWith,
	draggedCrop,
	matrixOfCrop,
	mostPulled,
	placeSeenAt,
	pulledCrop,
	seenAt,
	type TCrop,
	WHOLE_PATTERN,
} from "./crop";

const size = { width: 640, height: 360 };
const box = { minX: 40, minY: 20, maxX: 680, maxY: 380 };
const CORNERS: TVec[] = [
	[0, 0],
	[1, 0],
	[1, 1],
	[0, 1],
];
const crops: TCrop[] = [1, 1.3, 6].flatMap((zoom) =>
	[0, 20, 90, -135].flatMap((rotation) =>
		[0, 0.4, 1].map((x) => ({ zoom, x, y: 1 - x, rotation })),
	),
);

describe("a pattern cropped in its picture", () => {
	it("covers the picture at any zoom, place and turn", () => {
		for (const crop of crops) {
			const back = invert(matrixOfCrop(crop, box));

			for (const [x, y] of CORNERS) {
				const at = applyMatrix(back, [40 + x * 640, 20 + y * 360]);
				expect(at[0]).toBeGreaterThan(box.minX - 0.01);
				expect(at[0]).toBeLessThan(box.maxX + 0.01);
				expect(at[1]).toBeGreaterThan(box.minY - 0.01);
				expect(at[1]).toBeLessThan(box.maxY + 0.01);
			}
		}
	});

	it("says where a place is seen, and which place is seen there", () => {
		for (const crop of crops) {
			const [x, y] = placeSeenAt(crop, size, seenAt(crop, size, [0.3, 0.8]));
			expect(x).toBeCloseTo(0.3);
			expect(y).toBeCloseTo(0.8);
		}
	});

	it("fills the picture with the part a corner was pulled to, the corner across held still", () => {
		// Whole, the bottom right corner pulled in to half: the top left quarter.
		const quarter = pulledCrop(WHOLE_PATTERN, size, [1, 1], 0.5);
		expect(quarter).toEqual({ zoom: 2, x: 0, y: 0, rotation: 0 });
		// On its way there it's where it was on the screen, and the corner never moves.
		const crop = { zoom: 2, x: 0.3, y: 0.6, rotation: 15 };
		const held = placeSeenAt(crop, size, [0, 1]);

		for (const share of [0.6, 0.8, 1]) {
			const on = seenAt(pulledCrop(crop, size, [1, 0], 0.6, share), size, held);
			expect(on[0]).toBeCloseTo(0, 2);
			expect(on[1]).toBeCloseTo(1, 2);
		}
	});

	it("lets a corner out as far as the pattern goes", () => {
		expect(mostPulled(WHOLE_PATTERN, size, [1, 1])).toBeCloseTo(1);
		expect(mostPulled({ zoom: 2, x: 0, y: 0, rotation: 0 }, size, [1, 1])).toBeCloseTo(2);
		expect(mostPulled({ zoom: 2, x: 0, y: 0, rotation: 0 }, size, [0, 0])).toBeCloseTo(1);
		expect(mostPulled({ zoom: 2, x: 0.5, y: 0, rotation: 0 }, size, [1, 1])).toBeCloseTo(1.5);
	});

	it("holds what's under the pointer while it's dragged and zoomed", () => {
		const crop = { zoom: 3, x: 0.5, y: 0.5, rotation: 30 };
		const dragged = draggedCrop(crop, size, [0.5, 0.5], [0.6, 0.45]);
		const [x, y] = placeSeenAt(dragged, size, [0.6, 0.45]);
		expect(x).toBeCloseTo(0.5, 2);
		expect(y).toBeCloseTo(0.5, 2);
		const at: TVec = [0.7, 0.4];
		const nearer = placeSeenAt(cropWith(crop, size, { zoom: 5 }, at), size, at);
		const before = placeSeenAt(crop, size, at);
		expect(nearer[0]).toBeCloseTo(before[0], 2);
		expect(nearer[1]).toBeCloseTo(before[1], 2);
	});

	it("comes in for a drag where the whole of it shows, and is whole again zoomed out", () => {
		const dragged = draggedCrop(WHOLE_PATTERN, size, [0.5, 0.5], [0.55, 0.5]);
		expect(dragged.zoom).toBeGreaterThan(1);
		expect(cropWith(dragged, size, { zoom: 1 }).zoom).toBe(1);
		const turned = cropWith(WHOLE_PATTERN, size, { rotation: 40 });
		expect(cropWith(turned, size, { rotation: 0 }).zoom).toBe(1);
	});

	it("is the same pattern moved, and leaves a tile that repeats alone", () => {
		const whole = { ...DEFAULT_PATTERN, box, margin: 0 };
		const crop = { zoom: 2, x: 1, y: 0, rotation: 0 };
		const drawn = ({ shapes }: ReturnType<typeof makePattern>) =>
			shapes.map(({ points, edges }) => ({ points, edges }));
		const cropped = makePattern({ ...whole, crop });
		// The mask is the first of them.
		expect(drawn(cropped).slice(1)).toEqual(drawn(makePattern(whole)));
		expect(cropped.shapes.at(-1)?.transform).toMatchObject({ scaleX: 2, scaleY: 2 });
		expect(cropOf({ ...whole, crop, repeats: true })).toBeNull();
	});

	it("keeps where its group was moved to as it's cropped", () => {
		const crop = { zoom: 2, x: 0.2, y: 0.7, rotation: 25 };
		const options = { ...DEFAULT_PATTERN, box, crop };
		const added = withPatternAdded({ shapes: [], groups: [] }, options, false);
		const id = added.groups.find(({ pattern }) => pattern)?.id ?? "";
		const moved = {
			...added,
			shapes: added.shapes.map((shape) => ({
				...shape,
				transform: { ...shape.transform, x: shape.transform.x + 100 },
			})),
		};
		const remade = withPatternRemade(moved, id, { ...options, crop: WHOLE_PATTERN });

		for (const { transform } of remade.shapes) {
			expect(transform.x).toBeCloseTo(100);
			expect(transform.scaleX).toBeCloseTo(1);
			expect(transform.rotation).toBeCloseTo(0);
		}
	});
});
