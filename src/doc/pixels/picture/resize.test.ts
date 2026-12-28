import { describe, expect, it } from "vitest";

import { newPixels, type TPixels } from "../schema";

import { pictureOf, placeAt } from "./draw";
import { withFrameAdded } from "./frames";
import { roomOfDrawing, shapeWithRoom, shapeWithScale } from "./resize";
import { pixelShape } from "./shape";

/** One pixel at 2, 1 in the first frame, and one at 5, 6 in the second. */
const drawn = () => {
	const dot = (x: number, y: number) => [
		{ x, y, width: 1, height: 1, colors: ["leaf"], looks: [[0, 32, 0, 0, 1]], pixels: "BA==" },
	];
	const start = newPixels(8, 8);
	const [first] = start.frames;
	const layer = { ...start.layers[0], sheets: [{ frameId: first.id, paint: dot(2, 1) }] };
	const { next, frameId } = withFrameAdded({ ...start, layers: [layer] }, first.id, layer.id);
	const pixels: TPixels = {
		...next,
		layers: [
			{
				...layer,
				sheets: [
					{ frameId: first.id, paint: dot(2, 1) },
					{ frameId, paint: dot(5, 6) },
				],
			},
		],
	};
	const shape = pixelShape(pixels, { minX: 0, minY: 0, maxX: 80, maxY: 80 });

	return { ...shape, pixels };
};

const inked = (pixels: TPixels, frame: number) => {
	const picture = pictureOf(pixels, pixels.frames[frame].id);

	return Array.from({ length: pixels.width * pixels.height }, (_, i) => [
		i % pixels.width,
		Math.floor(i / pixels.width),
	]).filter(([x, y]) => placeAt(picture, [x, y]) !== null);
};

const cornerOf = ({ points }: { points: { x: number; y: number }[] }) => [
	Math.min(...points.map(({ x }) => x)),
	Math.min(...points.map(({ y }) => y)),
	Math.max(...points.map(({ x }) => x)),
	Math.max(...points.map(({ y }) => y)),
];

describe("a picture given another size", () => {
	it("keeps every frame's pixels where they are on the page as it's cropped or extended", () => {
		const shape = drawn();
		const room = roomOfDrawing(shape.pixels);
		expect(room).toEqual({ width: 4, height: 6, left: -2, top: -1 });
		const cropped = shapeWithRoom(shape, room ?? { width: 1, height: 1, left: 0, top: 0 });
		expect(cornerOf(cropped)).toEqual([20, 10, 60, 70]);
		expect([inked(cropped.pixels, 0), inked(cropped.pixels, 1)]).toEqual([[[0, 0]], [[3, 5]]]);
		const larger = shapeWithRoom(shape, { width: 10, height: 9, left: 1, top: 0 });
		expect(cornerOf(larger)).toEqual([-10, 0, 90, 90]);
		expect(inked(larger.pixels, 0)).toEqual([[3, 1]]);
	});

	it("draws the same in more pixels, whole px each", () => {
		const { points, pixels } = shapeWithScale(drawn(), { width: 16, height: 16 });
		expect(cornerOf({ points })).toEqual([0, 0, 80, 80]);
		expect(inked(pixels, 0)).toEqual([
			[4, 2],
			[5, 2],
			[4, 3],
			[5, 3],
		]);
	});
});
