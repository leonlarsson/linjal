import { describe, expect, it } from "vitest";

import { newPaint, packedPaint } from "../paint/paint";
import { colorIdsOf, newPaintLayer, newPixels, type TPaintLayer, type TPixels } from "../schema";

import { drawPixels, NOTHING } from "./draw";
import { whyNoMerge, withMergedDown } from "./layerStack";

const [WIDTH, HEIGHT] = [12, 6];
const FRAMES = ["f1", "f2", "f3"].map((id) => ({ id, seconds: 0.1 }));

/** A box painted from `left` to `right` across the whole height, in one material. */
const boxes = (pixels: TPixels, left: number, right: number, of: number) => {
	const paint = newPaint(WIDTH, HEIGHT);

	for (let i = 0; i < WIDTH * HEIGHT; i++) {
		if (i % WIDTH >= left && i % WIDTH < right) {
			paint.of[i] = of;
			paint.shade[i] = 24;
		}
	}

	return packedPaint(paint, colorIdsOf(pixels));
};

/** A shape that moves at the third frame, and shading over it that moves at the second. */
const layered = (change: Partial<TPaintLayer>): TPixels => {
	const pixels = { ...newPixels(WIDTH, HEIGHT), frames: FRAMES };
	const under = newPaintLayer("Shape", "f1");
	const over = newPaintLayer("Shade", "f1");

	return {
		...pixels,
		layers: [
			{
				...under,
				sheets: [
					{ frameId: "f1", paint: boxes(pixels, 2, 6, 2) },
					{ frameId: "f3", paint: boxes(pixels, 6, 10, 2) },
				],
			},
			{
				...over,
				...change,
				sheets: [
					{ frameId: "f1", paint: boxes(pixels, 0, 4, 5) },
					{ frameId: "f2", paint: boxes(pixels, 4, 12, 5) },
				],
			},
		],
	};
};

const looks = (pixels: TPixels) =>
	pixels.frames.map(({ id }) => [...drawPixels(pixels, { frameId: id }).at].join());

describe("layers of a picture", () => {
	it("clips one to what the layer below has there, frame by frame", () => {
		const { at } = drawPixels(layered({ clipsToBelow: true }), { frameId: "f1" });
		const row = [...at.slice(0, WIDTH)].map((value) => value !== NOTHING);
		expect(row.lastIndexOf(true)).toBe(5);
		expect(row.indexOf(true)).toBe(2);
		expect(at[2]).not.toBe(at[5]);
	});

	it.each([false, true])(
		"looks the same merged into the one below, clipped: %s",
		(clipsToBelow) => {
			const pixels = layered({ clipsToBelow });
			const merged = withMergedDown(pixels, pixels.layers[1]);
			expect(merged.layers.map(({ name }) => name)).toEqual(["Shape"]);
			expect(looks(merged)).toEqual(looks(pixels));
		},
	);

	it("says why a layer can't be merged", () => {
		const pixels = layered({});
		expect(whyNoMerge(pixels, pixels.layers[0])).toMatch(/no layer below/);
		const locked = layered({ isLocked: true });
		expect(whyNoMerge(locked, locked.layers[1])).toMatch(/Unlock/);
	});
});
