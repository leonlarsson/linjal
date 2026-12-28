import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import { buildDisplayList } from "../display/buildDisplayList";
import type { IDrawLayer } from "../display/drawList";
import { FinishesSchema } from "../finishes/finishSchema";
import {
	ellipseShape,
	makeEdge,
	makeGroup,
	makePoint,
	newDoc,
	newShape,
	rectShape,
} from "../makers";
import { makePattern } from "../patterns/makePattern";
import { randomPattern } from "../patterns/random";
import type { TDoc } from "../schema";
import { StrokeSchema } from "../schema/look";
import type { TPaint } from "../schema/paint";
import type { TShape } from "../schema/shape";

import { drawsAddAsScreen, picturesIn } from "./pdfArtwork";
import { type IPrintMarks, writePdf } from "./pdfWriter";
import { pdfToSvg } from "./readPdf";

const PAGE = { minX: 0, minY: 0, maxX: 150, maxY: 75 };

const CROP_MARK: IPrintMarks = {
	path: [
		["M", 0, 10],
		["L", 6, 10],
	],
	lineWidth: 0.25,
};

/** A document of 200 × 100 px on a page of 150 × 75 points, as the file and all that's in it. */
const written = async (
	partial: Partial<TDoc>,
	glowSize = 4,
	marks = [CROP_MARK],
	withLayer?: IDrawLayer,
) => {
	const doc = newDoc({ name: "Leaf (café)", width: 200, height: 100, ...partial });
	const list = buildDisplayList(doc, 0);

	if (withLayer) {
		list.groups = list.groups.map((group) => ({ ...group, layers: [withLayer] }));
	}

	const soft = {
		box: { minX: 10, minY: 20, maxX: 50, maxY: 60 },
		pixels: {
			width: glowSize,
			height: glowSize,
			data: new Uint8ClampedArray(glowSize * glowSize * 4).fill(128),
		},
	};
	const { parts, pictureCount } = await writePdf(list, {
		title: doc.name,
		madeAt: new Date(2026, 0, 2, 3, 4, 5),
		bleed: 10,
		pixelsPerUnit: 2,
		drawGlow: () => soft,
		drawAsPicture: () => soft,
		breathe: async () => {},
		pages: [
			{
				width: 170,
				height: 95,
				trim: { minX: 10, minY: 10, maxX: 160, maxY: 85 },
				bleed: { minX: 5, minY: 4, maxX: 165, maxY: 91 },
				artworks: [{ matrix: [0.75, 0, 0, 0.75, 10, 10], clip: PAGE }],
				marks,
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

	const inside = `${bytes.toString("latin1")}\n${texts.join("\n")}`;

	return { bytes, inside, pictureCount, expected: picturesIn(list) };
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

	it("says beforehand when something added is drawn as Screen over something else", async () => {
		const color: TPaint = { kind: "solid", color: "#804020" } as TPaint;
		const seeThrough = newDoc().background;
		const background = { ...seeThrough, isTransparent: true };
		const faded = makeGroup("Faded", { opacity: 0.5 });
		const added = { blend: "add" as const };
		const cases: [Partial<TDoc>, boolean][] = [
			// Over a background, and over nothing at all, where Screen is what Add would be.
			[{ shapes: [painted(color), painted(color, added)] }, false],
			[{ background, shapes: [painted(color, added)] }, false],
			[{ background, shapes: [painted(color), painted(color)] }, false],
			[{ background, shapes: [painted(color), painted(color, added)] }, true],
			// In a group that fades as one, which is drawn on nothing first.
			[
				{
					groups: [faded],
					shapes: [painted(color, { groupId: faded.id }), painted(color, { groupId: faded.id })],
				},
				false,
			],
			[
				{
					groups: [faded],
					shapes: [
						painted(color, { groupId: faded.id }),
						painted(color, { groupId: faded.id, ...added }),
					],
				},
				true,
			],
			[
				{
					groups: [faded],
					shapes: [painted(color), painted(color, { groupId: faded.id, ...added })],
				},
				false,
			],
		];

		for (const [partial, isScreen] of cases) {
			const list = buildDisplayList(newDoc({ width: 200, height: 100, ...partial }), 0);
			expect(drawsAddAsScreen(list)).toBe(isScreen);

			if (isScreen) {
				expect((await written(partial)).inside).toContain("/BM/Screen");
			}
		}
	});

	it("draws a mark on dark drawings on bare paper", async () => {
		const { inside } = await written({}, 4, [
			{
				path: [
					["M", 0, 0],
					["L", 9, 0],
				],
				lineWidth: 1.5,
				isWhite: true,
			},
			{
				path: [
					["M", 0, 0],
					["L", 9, 0],
				],
				lineWidth: 0.5,
			},
		]);
		expect(inside).toMatch(/0 SCN 0 scn[\s\S]*1\.5 w[\s\S]*1 SCN 1 scn[\s\S]*\.5 w/);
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

	it("draws circles that blend as one path, since readers mix each thing that does by itself", async () => {
		const points = Array.from({ length: 100 }, (_, i) =>
			makePoint([(i % 20) * 9 + 5, Math.floor(i / 20) * 9 + 5]),
		);
		const fillsOf = async (blend: TShape["blend"]) => {
			const dots = newShape({
				points,
				dots: { ...newShape().dots, enabled: true, size: 4 },
				blend,
			});
			const { inside } = await written({ shapes: [dots] });

			return timesIn(inside, "f*") + timesIn(inside, "f Q") + timesIn(inside, "f\n");
		};
		expect(await fillsOf("normal")).toBeGreaterThan(100);
		expect(await fillsOf("screen")).toBeLessThan(5);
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

	it("writes pixel art's rows as the lines they are", async () => {
		const points = Array.from({ length: 80 }, (_, i) =>
			makePoint([i % 2 === 0 ? 20 : 30 + (i % 3), 20 + Math.floor(i / 2) * 2], true),
		);
		const rows = newShape({
			points,
			edges: Array.from({ length: 40 }, (_, i) => makeEdge(points[i * 2].id, points[i * 2 + 1].id)),
			stroke: { ...newShape().stroke, enabled: true, cap: "butt", width: 2 },
		});
		expect(buildDisplayList(newDoc({ shapes: [rows] }), 0).groups[0].items[0].path[0][0]).toBe("R");
		const { inside } = await written({ shapes: [rows] });
		expect(inside).toContain("20 20 m\n31 20 l\n20 22 m\n30 22 l\n");
	});

	it("writes finishes: specks as tiles laid over the picture, what's blurred as a picture", async () => {
		const finished = (finishes: object[]) =>
			written(
				makePattern({
					...randomPattern(21, "arches"),
					box: { minX: 0, minY: 0, maxX: 200, maxY: 100 },
					finishes: FinishesSchema.parse(finishes),
				}),
			);
		const plain = await finished([]);
		expect(plain.inside).not.toContain("/PatternType 1");
		const worn = await finished([{ id: "w", kind: "wear", amount: 0.3 }]);
		expect(worn.inside).toContain("/PatternType 1/PaintType 1/TilingType 1/BBox[0 0 512 512]");
		expect(worn.inside).toContain("/Predictor 15/Colors 1/BitsPerComponent 2");
		expect([worn.pictureCount, worn.expected]).toEqual([0, 0]);
		const glowing = await finished([{ id: "g", kind: "glow", from: 0.6 }]);
		expect(glowing.pictureCount).toBeGreaterThan(0);
		expect(glowing.expected).toBe(glowing.pictureCount);
		expect(glowing.inside).toContain("40 0 0 -40 10 60 cm");
	});

	it("draws what's printed several times once for each, moved and in its colors", async () => {
		const shapes = [rectShape(20, 30, 40, 20, { fill: { kind: "solid", color: "#ff8000" } })];
		const { inside, pictureCount } = await written({ shapes }, 4, [], {
			id: "prints",
			opacity: 1,
			blend: "multiply",
			prints: [
				{
					matrix: [1, 0, 0, 1, 5, 0],
					curves: [
						[1, 0],
						[0, 1],
						[0.25, 0.5, 1],
					],
				},
				{
					matrix: [1, 0, 0, 1, 0, 0],
					curves: [
						[0, 1],
						[1, 1],
						[1, 1],
					],
				},
			],
		});
		expect(pictureCount).toBe(0);
		expect(inside).toContain("/BM/Multiply");
		expect(inside).toContain("0 .502 .251 rg");
		expect(inside).toContain("1 1 1 rg");
		expect(inside).toContain("1 0 0 1 5 0 cm");
	});

	it("draws the bleed: the background reaches past the artboard, and so does the drawing", async () => {
		const { inside } = await written({});
		expect(inside).toContain("/BBox[-10 -10 210 110]");
	});
});
