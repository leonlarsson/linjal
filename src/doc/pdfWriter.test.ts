import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import { buildDisplayList } from "./displayList";
import { ellipseShape, makePoint, newDoc, newShape, rectShape } from "./makers";
import { pdfToSvg } from "./pdf";
import { writePdf } from "./pdfWriter";
import { StrokeSchema, type TDoc, type TPaint, type TShape } from "./schema";

const PAGE = { minX: 0, minY: 0, maxX: 150, maxY: 75 };

/** A document of 200 × 100 px on a page of 150 × 75 points, as the file and all that's in it. */
const written = async (partial: Partial<TDoc>, glowSize = 4) => {
	const doc = newDoc({ name: "Leaf (café)", width: 200, height: 100, ...partial });
	const { parts, pictureCount } = await writePdf(buildDisplayList(doc, 0), {
		title: doc.name,
		madeAt: new Date(2026, 0, 2, 3, 4, 5),
		bleed: 10,
		pixelsPerUnit: 2,
		drawGlow: () => ({
			box: { minX: 10, minY: 20, maxX: 50, maxY: 60 },
			pixels: {
				width: glowSize,
				height: glowSize,
				data: new Uint8ClampedArray(glowSize * glowSize * 4).fill(128),
			},
		}),
		breathe: async () => {},
		pages: [
			{
				width: 170,
				height: 95,
				trim: { minX: 10, minY: 10, maxX: 160, maxY: 85 },
				bleed: { minX: 5, minY: 4, maxX: 165, maxY: 91 },
				artworks: [{ matrix: [0.75, 0, 0, 0.75, 10, 10], clip: PAGE }],
				marks: [
					{
						path: [
							["M", 0, 10],
							["L", 6, 10],
						],
						lineWidth: 0.25,
					},
				],
			},
		],
	});
	const bytes = Buffer.concat(parts);
	const texts: string[] = [];
	for (
		let at = bytes.indexOf(">>\nstream\n");
		at >= 0;
		at = bytes.indexOf(">>\nstream\n", at + 1)
	) {
		texts.push(inflateSync(bytes.subarray(at + 10)).toString("latin1"));
	}
	return { bytes, inside: `${bytes.toString("latin1")}\n${texts.join("\n")}`, pictureCount };
};

const NO_LINE = StrokeSchema.parse({ enabled: false });

const painted = (fill: TPaint, rest: Partial<TShape> = {}) =>
	rectShape(20, 20, 100, 60, { fill, stroke: NO_LINE, ...rest });

const stops = (...colors: [string, number][]) =>
	colors.map(([color, offset]) => ({ color, offset }));

const linear = (...colors: [string, number][]): TPaint =>
	({ kind: "linear", stops: stops(...colors), gradientAngle: 0 }) as TPaint;

const timesIn = (text: string, part: string) => text.split(part).length - 1;

describe("writePdf", () => {
	it("writes a file another reader opens, with the drawing's lines and colors in it", async () => {
		const { bytes } = await written({
			shapes: [painted({ kind: "solid", color: "#ff8000" } as TPaint)],
		});
		const read = await pdfToSvg(new Uint8Array(bytes));
		expect(read?.svg).toContain("#ff8000");
	});

	it("says how large the paper is, where it's cut and what it's called", async () => {
		const { inside } = await written({});
		expect(inside).toContain("/MediaBox[0 0 170 95]");
		// A PDF counts from the bottom up.
		expect(inside).toContain("/TrimBox[10 10 160 85]");
		expect(inside).toContain("/BleedBox[5 4 165 91]");
		expect(inside).toContain("/OutputIntents");
		expect(inside).toContain("/PrintScaling/None");
		// é is outside plain letters, so the title is in UTF-16.
		expect(inside).toContain("/Title<FEFF");
	});

	it("says nothing about transparency when nothing is see-through", async () => {
		const solid = await written({
			shapes: [painted({ kind: "solid", color: "#ff8000" } as TPaint)],
		});
		expect(solid.inside).not.toContain("/Transparency");
		const faded = await written({
			shapes: [painted({ kind: "solid", color: "#ff800080" } as TPaint)],
		});
		expect(faded.inside).toContain("/Transparency");
		expect(faded.inside).toContain("/ca .502");
	});

	it("starts a new shading at a hard edge, which readers would put in the wrong place", async () => {
		const smooth = await written({
			shapes: [painted(linear(["#ff0000", 0], ["#808000", 0.4], ["#ff0000", 1]))],
		});
		expect(timesIn(smooth.inside, "/ShadingType 2")).toBe(1);
		const hard = await written({
			shapes: [painted(linear(["#ff0000", 0], ["#ff0000", 0.3], ["#00ff00", 0.3], ["#00ff00", 1]))],
		});
		expect(timesIn(hard.inside, "/ShadingType 2")).toBe(2);
		expect(hard.inside).toContain("/Extend[true false]");
		expect(hard.inside).toContain("/Extend[false true]");
	});

	it("masks a gradient by how see-through its stops are", async () => {
		const { inside } = await written({
			shapes: [painted(linear(["#ff0000", 0], ["#ff000000", 1]))],
		});
		expect(inside).toContain("/SMask<</S/Luminosity");
		expect(inside).toContain("/C0[1 1 1]/C1[0 0 0]");
	});

	it("adds light exactly over a background, and as Screen where there's none", async () => {
		const shapes = [painted({ kind: "solid", color: "#4080c0" } as TPaint, { blend: "add" })];
		const over = await written({ shapes });
		expect(over.inside).toContain("/BM/ColorDodge");
		const { background } = newDoc();
		const clear = await written({ shapes, background: { ...background, isTransparent: true } });
		expect(clear.inside).toContain("/BM/Screen");
		expect(clear.inside).not.toContain("ColorDodge");
	});

	it("says the outline of many circles the same way every time, so they pack", async () => {
		const dots = newShape({
			points: Array.from({ length: 400 }, (_, i) =>
				makePoint([10 + (i % 40) * 4.5, 10 + Math.floor(i / 40) * 8], true),
			),
			stroke: NO_LINE,
			dots: { ...newShape().dots, enabled: true, size: 3, color: "#ff8000" },
		});
		const { bytes } = await written({ shapes: [dots] });
		const none = await written({});
		expect((bytes.length - none.bytes.length) / 400).toBeLessThan(6);
	});

	it("puts a glow in as a picture under what glows, as often as it's strong", async () => {
		const { inside, pictureCount } = await written({
			shapes: [
				ellipseShape(60, 40, 20, 20, {
					fill: { kind: "solid", color: "#ffffff" },
					glow: { enabled: true, color: "#40c0ff", radius: 10, strength: 1.5 },
				}),
			],
		});
		expect(pictureCount).toBe(1);
		// Upright, in its box: a picture's bottom row is at the foot of the square it's drawn in.
		expect(timesIn(inside, "40 0 0 -40 10 60 cm")).toBe(2);
		expect(inside.indexOf("40 0 0 -40 10 60 cm")).toBeLessThan(inside.indexOf("1 1 1 rg"));
	});

	it("draws the bleed: the background reaches past the artboard, and so does the drawing", async () => {
		const { inside } = await written({});
		expect(inside).toContain("/BBox[-10 -10 210 110]");
	});
});
