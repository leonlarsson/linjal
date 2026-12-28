import { describe, expect, it } from "vitest";

import { newDoc } from "#/doc/makers";

import { isPaintLayer, newPaintLayer, newPixels, sheetAt, type TPixels } from "../schema";

import {
	frameAt,
	lapsOf,
	loopFor,
	rateOfFrames,
	withFrameAdded,
	withFrames,
	withOwnSheet,
} from "./frames";
import { pixelShape } from "./shape";

const box = (x: number) => [
	{ x, y: 0, width: 1, height: 1, colors: ["leaf"], looks: [[0, 0]], pixels: "BA==" },
];

const layerOf = (pixels: TPixels, i: number) => {
	const layer = pixels.layers[i];

	if (!isPaintLayer(layer)) {
		throw new Error("Not a paint layer");
	}

	return layer;
};

/** Which of the boxes each frame shows on a layer, by where it is; -1 for nothing. */
const shownOn = (pixels: TPixels, i: number) =>
	pixels.frames.map(({ id }) => sheetAt(pixels, layerOf(pixels, i), id)?.paint[0]?.x ?? -1);

/** A background held all through, and a layer drawn in three frames: 1, 2 and nothing. */
const walk = () => {
	const start = newPixels(8, 8);
	const [first] = start.frames;
	const back = {
		...newPaintLayer("Back", first.id),
		sheets: [{ frameId: first.id, paint: box(7) }],
	};
	const front = {
		...newPaintLayer("Front", first.id),
		sheets: [{ frameId: first.id, paint: box(1) }],
	};
	const one = { ...start, layers: [back, front] };
	const two = withFrameAdded(one, first.id, front.id);
	const drawn: TPixels = {
		...two.next,
		layers: [
			back,
			{
				...front,
				sheets: layerOf(two.next, 1).sheets.map((sheet) =>
					sheet.frameId === two.frameId ? { ...sheet, paint: box(2) } : sheet,
				),
			},
		],
	};
	const three = withFrameAdded(drawn, two.frameId, front.id, true);

	return { pixels: three.next, frontId: front.id };
};

describe("frames of a pixel picture", () => {
	it("play a whole number of times in the loop", () => {
		const { pixels } = walk();
		const [a, b, c] = pixels.frames.map(({ id }) => id);
		const seconds = pixels.frames[0].seconds * 3;
		expect(lapsOf(pixels, 2).count).toBe(Math.round(2 / seconds));
		const times = [0, 1, 2, 3].map((i) => frameAt(pixels, (i * seconds) / 3, seconds * 2));
		expect(times).toEqual([a, b, c, a]);
		expect(frameAt(pixels, 2 - 1e-4, 2)).toBe(c);
		expect(loopFor(pixels, 0.25)).toBeCloseTo(seconds);
	});

	it("hold what a layer isn't drawn anew in, and keep what they show when moved or taken away", () => {
		const { pixels, frontId } = walk();
		expect([shownOn(pixels, 0), shownOn(pixels, 1)]).toEqual([
			[7, 7, 7],
			[1, 2, -1],
		]);
		expect(layerOf(pixels, 0).sheets).toHaveLength(1);
		const held = withOwnSheet(pixels, layerOf(pixels, 1), pixels.frames[1].id, false);
		expect(shownOn(held, 1)).toEqual([1, 1, -1]);
		const [a, b, c] = held.frames;
		expect(shownOn(withFrames(held, [b, c]), 1)).toEqual([1, -1]);
		expect(shownOn(withFrames(held, [c, b, a]), 1)).toEqual([-1, 1, 1]);
		// One put in between leaves the one after it as it was.
		const between = withFrameAdded(held, a.id, frontId, true).next;
		expect(shownOn(between, 1)).toEqual([1, -1, 1, -1]);
		expect(shownOn(between, 0)).toEqual([7, 7, 7, 7]);
	});

	it("take one frame of a file each, unless something else moves", () => {
		const { pixels } = walk();
		const shape = pixelShape(pixels, { minX: 0, minY: 0, maxX: 80, maxY: 80 });
		const doc = newDoc();
		const drawn = { ...doc, shapes: [shape], animation: { ...doc.animation, duration: 0.375 } };
		expect(rateOfFrames(drawn)).toBeCloseTo(8);
		// The second twice as long: a file at one rate holds it twice.
		const uneven = {
			...pixels,
			frames: pixels.frames.map((frame, i) => (i === 1 ? { ...frame, seconds: 0.25 } : frame)),
		};
		const longer = { ...drawn, shapes: [{ ...shape, pixels: uneven }] };
		longer.animation = { ...longer.animation, duration: 0.5 };
		expect(rateOfFrames(longer)).toBeCloseTo(8);
		const track = { id: "t", shapeId: shape.id, property: "transform.x", keys: [] };
		const moved = { ...drawn, animation: { ...drawn.animation, tracks: [track] } };
		expect(rateOfFrames(moved)).toBeNull();
	});
});
