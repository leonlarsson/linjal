import { describe, expect, it } from "vitest";

import { checkDoc } from "../checking/check";
import { plainIssues } from "../checking/issues";
import { repairDoc } from "../checking/repair";
import { buildDisplayList } from "../display/buildDisplayList";
import { newDocOf } from "../makers";
import { startMotionSvg } from "../motionSvg";
import { type TDoc } from "../schema";
import { displayListToSvg } from "../svg/svg";

import { loadBlocks } from "./blockLoader";
import { drawPixels, NOTHING, pictureOf, placeAt } from "./draw";
import { paintOf } from "./layers/paint";
import { LETTERS } from "./letters";
import { NO_STAMP } from "./ownBrush";
import { looksIn, newPaint, packedPaint, unpackedPaint } from "./paint";
import { SHADES } from "./ramps";
import { colorIdsOf, isPaintLayer, newPixels, PixelsSchema, type TPixels } from "./schema";
import { pixelShape, pixelsAcross } from "./shape";
import { TEXTURES } from "./textureList";
import {
	drawOnce,
	type IToolOptions,
	newCanvas,
	reachOf,
	TOOLS,
	type TSpot,
	toolOf,
} from "./tools";

const OPTIONS: IToolOptions = {
	of: "bloom",
	shade: 5,
	texture: null,
	size: 1,
	tipShape: "round",
	hardness: 1,
	isLit: false,
	mirror: "none",
	wraps: false,
	isFilled: true,
	letters: LETTERS,
	stamp: NO_STAMP,
	sets: {},
	seed: 1,
};

/** A picture with a tool dragged across it. */
const drawn = (pixels: TPixels, toolId: string, options: Partial<IToolOptions>): TPixels => {
	const [layer] = pixels.layers;
	const tool = toolOf(toolId);

	if (!isPaintLayer(layer) || !tool) {
		throw new Error("No layer to paint on");
	}

	const paint = newPaint(pixels.width, pixels.height);
	const ids = colorIdsOf(pixels);
	const canvas = newCanvas(paint, drawPixels(pixels), ids, { ...OPTIONS, ...options });
	drawOnce(tool, canvas, [2, 3], [pixels.width - 4, pixels.height - 5]);
	const boxes = packedPaint(paint, ids);

	return {
		...pixels,
		layers: [{ ...layer, sheets: [{ ...layer.sheets[0], paint: boxes }] }],
	};
};

/** A tool over a round thing in two shades with something else beside it, as what it leaves of the paint. */
const overThing = (toolId: string, options: Partial<IToolOptions>) => {
	const pixels = newPixels(48, 32);
	const paint = newPaint(48, 32);
	const ids = colorIdsOf(pixels);
	const [layer] = pixels.layers;
	const use = (id: string, more: Partial<IToolOptions>, from: TSpot, to: TSpot) => {
		const tool = toolOf(id);

		if (tool) {
			const before = drawPixels(pixels, { inHand: { layerId: layer.id, paint } });
			drawOnce(tool, newCanvas(paint, before, ids, { ...OPTIONS, ...more }), from, to);
		}
	};
	use("ellipse", { of: "cloth", shade: 3 }, [6, 8], [36, 30]);
	use("ellipse", { of: "cloth", shade: 5 }, [12, 10], [24, 20]);
	use("rectangle", { of: "cloth", shade: 3 }, [42, 2], [46, 6]);
	use(toolId, { size: 9, shade: 4, ...options }, [14, 14], [38, 18]);

	return JSON.stringify(packedPaint(paint, ids));
};

const docWith = (pixels: TPixels): TDoc =>
	newDocOf({
		width: 640,
		height: 360,
		shapes: [pixelShape(pixels, { minX: 0, minY: 0, maxX: 640, maxY: 360 })],
	});

const empty = (width = 320, height = 180) => pixelsAcross(width, height, 1).pixels as TPixels;

describe("paint as it's kept", () => {
	it("comes back pixel for pixel, for every kind of tool's paint", () => {
		for (const [tool, texture] of [
			["rectangle", TEXTURES[0].id],
			["leaves", null],
			["gradient", null],
			["pencil", null],
		] as const) {
			const pixels = drawn(empty(), tool, { texture, size: 9, of: "leaf" });
			const [layer] = pixels.layers;
			const ids = colorIdsOf(pixels);
			const boxes = isPaintLayer(layer) ? layer.sheets[0].paint : [];
			expect(boxes.length).toBeGreaterThan(0);
			const paint = unpackedPaint(boxes, 320, 180, ids);
			expect(packedPaint(paint, ids)).toEqual(boxes);
		}
	});

	it("writes only the boxes a change touched", () => {
		const pixels = drawn(empty(600, 400), "rectangle", { texture: TEXTURES[3].id });
		const [layer] = pixels.layers;

		if (!isPaintLayer(layer)) {
			throw new Error("No paint");
		}

		const kept = layer.sheets[0].paint;
		const paint = unpackedPaint(kept, 600, 400, colorIdsOf(pixels));
		paint.of[10 * 600 + 10] = -1;
		const changed = { left: 10, top: 10, right: 11, bottom: 11 };
		const next = packedPaint(paint, colorIdsOf(pixels), { kept, changed });
		expect(next.filter((box) => !kept.includes(box))).toHaveLength(1);
		expect(next).toEqual(packedPaint(paint, colorIdsOf(pixels)));
	});

	it("repeats what's been before, and reads no further than it can", () => {
		const text = (...bytes: number[]) => btoa(String.fromCharCode(...bytes));
		const box = {
			x: 0,
			y: 0,
			width: 4,
			height: 2,
			colors: ["leaf"],
			looks: [
				[0, 8],
				[0, 16],
			],
		};
		const read = (pixels: string) => {
			const { row, isWhole } = looksIn({ ...box, pixels });

			return [[...row].join(""), isWhole];
		};
		// The first look, the second, then six the same as those two back.
		expect(read(text(4, 8, 6 * 4 + 2, 2))).toEqual(["12121212", true]);
		// Further back than the box begins; a kind there is none of yet; and more than fits.
		expect(read(text(4, 8, 6 * 4 + 2, 3))).toEqual(["12000000", false]);
		expect(read(text(4, 8, 6 * 4 + 2, 0))).toEqual(["12000000", false]);
		expect(read(text(4, 7, 4))).toEqual(["10000000", false]);
		expect(read(text(4, 146, 3, 1))).toEqual(["11111111", true]);
	});

	it("stays under the most a link holds with a texture over every pixel of the largest picture", () => {
		const pixels = drawn(empty(1024, 1024), "rectangle", { texture: "cobbles" });
		expect(JSON.stringify(docWith(pixels)).length).toBeLessThan(5_000_000);
	});
});

describe("a pixel picture in a document", () => {
	it("goes through a file unchanged, what a later version added with it", () => {
		const pixels = drawn(empty(), "ellipse", {});
		const later = {
			...pixels,
			weather: "rain",
			layers: [...pixels.layers, { id: "b", kind: "blocks", things: [1, 2] }],
			lights: [{ ...pixels.lights[0], tint: "#ff0000" }],
		};
		const doc = repairDoc(JSON.parse(JSON.stringify(docWith(later as unknown as TPixels))));
		expect(doc?.shapes[0].pixels).toMatchObject(later);
		expect(repairDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
	});

	it("keeps a block this version doesn't have, and draws the rest", async () => {
		await loadBlocks();
		const empties = empty();
		const known = { id: "a", block: "oak", x: 20, y: 30 };
		const later = [
			{ ...known, revision: 2, sets: { moss: 0.4 } },
			{ ...known, id: "b", block: "from-later", holds: ["x"] },
		];
		const of = (blocks: object[]) =>
			repairDoc(
				JSON.parse(
					JSON.stringify(
						docWith({
							...empties,
							layers: [{ id: "l", kind: "blocks", blocks }],
						} as unknown as TPixels),
					),
				),
			)?.shapes[0].pixels as TPixels;
		expect(of(later).layers[0]).toMatchObject({ blocks: later });
		const { at } = pictureOf(of(later));
		expect(at.some((one) => one !== NOTHING)).toBe(true);
		expect(at).toEqual(pictureOf(of([known])).at);
	});

	it("is drawn where it's painted, in the display list and in SVG", () => {
		const pixels = drawn(empty(), "rectangle", { isLit: false });
		const list = buildDisplayList(docWith(pixels), 0);
		const [item] = list.groups[0].items;
		const paint = item.fill?.paint;

		if (paint?.kind !== "pixels") {
			throw new Error("No picture");
		}

		expect([paint.width, paint.height, paint.isWhole]).toEqual([640, 360, true]);
		expect(placeAt(paint.picture, [2, 3])).toBe(colorIdsOf(pixels).indexOf("bloom") * SHADES + 5);
		expect(placeAt(paint.picture, [1, 3])).toBeNull();
		const svg = displayListToSvg(list);
		// From its third pixel across to the 317th, each two px large: a row at a time.
		expect(svg).toContain("M4 7H634");
		expect(svg).toContain('shape-rendering="crispEdges"');
		const moving = startMotionSvg(1);
		moving.add(list, { share: 0, isFrame: true });
		moving.add(list, { share: 0.5, isFrame: true });
		const work = moving.write();
		let step = work.next();

		while (!step.done) {
			step = work.next();
		}

		expect(step.value).toContain("image-rendering:pixelated");
	});

	it("draws paint nobody can read as nothing, and says so", () => {
		const pixels = drawn(empty(), "rectangle", {});
		const [layer] = pixels.layers;
		const [sheet] = isPaintLayer(layer) ? layer.sheets : [];
		const broken = {
			...pixels,
			layers: [{ ...layer, sheets: [{ ...sheet, paint: [{ ...sheet.paint[0], pixels: "?" }] }] }],
		} as TPixels;
		expect(pictureOf(broken).at.every((value) => value === 0xffff)).toBe(true);
		expect(checkDoc(docWith(broken)).warnings.join()).toContain("can't be read");
		expect(checkDoc(docWith(pixels)).warnings).toEqual([]);
	});

	it("keeps a color this version doesn't know", () => {
		const pixels = drawn(empty(), "rectangle", {});
		const [layer] = pixels.layers;
		const [sheet] = isPaintLayer(layer) ? layer.sheets : [];
		const boxes = sheet.paint.map((box) => ({ ...box, colors: ["glass"] }));
		const other = {
			...pixels,
			layers: [{ ...layer, sheets: [{ ...sheet, paint: boxes }] }],
		} as TPixels;
		const [painted] = other.layers;

		if (!isPaintLayer(painted)) {
			throw new Error("No paint");
		}

		expect(packedPaint(paintOf(other, painted), colorIdsOf(other))[0].colors).toEqual(["glass"]);
	});
});

describe("a brush's tip", () => {
	it("paints just what its outline goes round, round or square, at every size", () => {
		for (const tool of TOOLS.filter(
			({ takes, dab }) => dab && takes.includes("tip") && takes.includes("ink"),
		)) {
			for (const shape of ["round", "square"] as const) {
				for (const size of [1, 2, 3, 4, 9, 16]) {
					const painted = new Set<string>();
					const canvas = {
						...newCanvas(newPaint(64, 64), drawPixels(newPixels(64, 64)), ["leaf"], {
							...OPTIONS,
							size,
							tipShape: shape,
							hardness: 1,
						}),
						ink: (x: number, y: number) => painted.add(`${x - 32},${y - 32}`),
					};
					tool.dab?.(canvas, 32, 32, 0, 1);
					const reach = new Set(reachOf(tool, { size, shape }).map(String));
					expect(painted, `${tool.id} ${shape} ${size}`).toEqual(reach);
				}
			}
		}
	});
});

describe("paint written as rows", () => {
	const withRows = (rows: string[]) => ({
		width: 3,
		height: 2,
		frames: [{ id: "f1" }],
		layers: [
			{
				id: "l1",
				kind: "paint",
				sheets: [
					{
						frameId: "f1",
						paint: [{ x: 1, rows, marks: { r: "bloom 4", w: { color: "light", shade: 7 } } }],
					},
				],
			},
		],
	});

	it("is packed as it's read, each character the color it stands for", () => {
		const pixels = PixelsSchema.parse(withRows(["r.", "rw"]));
		const picture = pictureOf(pixels);
		const ids = colorIdsOf(pixels);
		const nameAt = (i: number) => {
			const value = picture.at[i];

			return value === NOTHING ? "" : `${ids[Math.floor(value / SHADES)]} ${value % SHADES}`;
		};
		expect([0, 1, 2, 3, 4, 5].map(nameAt)).toEqual(["", "bloom 4", "", "", "bloom 4", "light 7"]);
		// Kept packed, and read back the same.
		expect(PixelsSchema.parse(pixels)).toEqual(pixels);
	});

	it("says which character stands for nothing it was told of", () => {
		const read = PixelsSchema.safeParse(withRows(["rx"]));
		expect(
			plainIssues(read.error?.issues ?? [])
				.map(({ message }) => message)
				.join(),
		).toContain('"x"');
	});
});

describe("a tool's own settings", () => {
	it("each change what the tool draws, both ways where there are two", () => {
		const idle = TOOLS.flatMap((tool) =>
			(tool.settings ?? []).flatMap((setting) => {
				// What another setting has to be for this one to matter.
				const options = { isFilled: !setting.whyOff, size: 9 };
				const others: IToolOptions["sets"] = setting.id === "dash" ? { gap: 3 } : {};
				const asItStarts = overThing(tool.id, { ...options, sets: others });
				const values =
					setting.kind === "switch"
						? [!setting.starts]
						: [setting.least, setting.most].filter((value) => value !== setting.starts);

				return values
					.filter(
						(value) =>
							overThing(tool.id, { ...options, sets: { ...others, [setting.id]: value } }) ===
							asItStarts,
					)
					.map((value) => `${tool.name}: ${setting.name} at ${value}`);
			}),
		);
		expect(idle).toEqual([]);
	});

	it("let ivy hang in the open only when it needn't have an edge", () => {
		const bare = newPixels(40, 30);
		const at = (sets: IToolOptions["sets"]) => {
			const paint = newPaint(40, 30);
			const ivy = toolOf("ivy");
			const ids = colorIdsOf(bare);

			if (ivy) {
				const before = drawPixels(newPixels(40, 30));
				drawOnce(
					ivy,
					newCanvas(paint, before, ids, { ...OPTIONS, size: 12, sets }),
					[5, 8],
					[30, 8],
				);
			}

			return packedPaint(paint, ids);
		};
		expect(at({})).toEqual(packedPaint(newPaint(40, 30), colorIdsOf(bare)));
		expect(at({ fromEdges: false })).not.toEqual(at({}));
	});
});
