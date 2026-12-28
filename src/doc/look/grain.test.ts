import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import { buildDisplayList } from "../display/buildDisplayList";
import { newDoc, rectShape } from "../makers";
import { PaintSchema } from "../schema/paint";
import { displayListToSvg } from "../svg/svg";

import { GRAIN_TILE, grainDataUrl, grainPixels, grainStrengths, pngOf } from "./grain";

describe("grain", () => {
	it("is the same for the same seed and different for another", () => {
		const a = grainStrengths(7);
		expect(grainStrengths(7)).toBe(a);
		const b = grainStrengths(8);
		let same = 0;

		for (let i = 0; i < a.length; i++) {
			same += a[i] === b[i] ? 1 : 0;
		}

		expect(same / a.length).toBeLessThan(0.01);
	});

	it("has mostly faint specks and a few strong ones, each between 0 and 1", () => {
		const strengths = grainStrengths(3);
		const sorted = [...strengths].sort((x, y) => x - y);
		expect(sorted[0]).toBe(0);
		expect(sorted[sorted.length - 1]).toBe(1);
		// Squared from an even spread: the middle speck is a quarter as strong as the strongest.
		expect(sorted[Math.floor(sorted.length / 2)]).toBeCloseTo(0.25, 2);
	});

	it("lays its colour over the background, as strong as it's asked to be at most", () => {
		const pixels = grainPixels({
			color: "#ffffff",
			backgroundColor: "#000000",
			strength: 0.5,
			seed: 1,
		});
		let brightest = 0;

		for (let i = 0; i < pixels.length; i += 4) {
			expect(pixels[i + 3]).toBe(255);
			expect(pixels[i]).toBe(pixels[i + 1]);
			brightest = Math.max(brightest, pixels[i]);
		}

		expect(brightest).toBeGreaterThanOrEqual(127);
		expect(brightest).toBeLessThanOrEqual(128);
	});

	it("writes a PNG that reads back to the same pixels", () => {
		const pixels = grainPixels({ color: "#ff8000", backgroundColor: null, strength: 1, seed: 2 });
		const png = pngOf(pixels, GRAIN_TILE, GRAIN_TILE);
		expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
		const view = new DataView(png.buffer);
		const idatLength = view.getUint32(33);
		const raw = inflateSync(png.subarray(41, 41 + idatLength));
		const row = GRAIN_TILE * 4 + 1;
		expect(raw.length).toBe(row * GRAIN_TILE);

		for (const y of [0, 100, GRAIN_TILE - 1]) {
			expect([...raw.subarray(y * row + 1, (y + 1) * row)]).toEqual([
				...pixels.subarray(y * GRAIN_TILE * 4, (y + 1) * GRAIN_TILE * 4),
			]);
		}

		expect(grainDataUrl({ color: "#ff8000", backgroundColor: null, strength: 1, seed: 2 })).toMatch(
			/^data:image\/png;base64,iVBORw0KGgo/,
		);
	});

	it("fills a shape from the page's corner, on the canvas and in SVG alike", () => {
		const shape = rectShape(20, 30, 100, 60);
		shape.fill = PaintSchema.parse({ kind: "grain", color: "#ffffff", grainSize: 2 });
		shape.stroke.enabled = false;
		const list = buildDisplayList(newDoc({ shapes: [shape] }), 0);
		const fill = list.groups[0].items[0].fill?.paint;
		expect(fill).toMatchObject({ kind: "grain", size: 2, strength: 0.5, seed: 1 });
		const svg = displayListToSvg(list);
		expect(svg).toContain(
			`<pattern id="d1" patternUnits="userSpaceOnUse" width="${GRAIN_TILE * 2}"`,
		);
		expect(svg).toContain('fill="url(#d1)"');
	});
});
