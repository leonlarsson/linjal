import { describe, expect, it } from "vitest";

import { IDENTITY } from "#/lib/math";

import type { IDrawGroup } from "../display/drawList";
import { rectPath } from "../geometry/path";
import { PIXEL_PALETTES } from "../pixels/paint/ramps";
import { hexOf } from "../pixels/picture/draw";

import { filled, type IFinishSheet } from "./finishParts";
import { inPixels, pixelGrid, readForPixels } from "./finishPixels";
import { PIXEL_FINISH_PALETTES, PixelsFinishSchema } from "./finishSchema";
import { shadesIn } from "./pictureColors";

const sheet: IFinishSheet = {
	id: "s",
	box: { minX: 0, minY: 0, maxX: 163, maxY: 80 },
	unit: 1,
	matrix: IDENTITY,
	colors: ["#101020", "#ff5030"],
	ground: null,
	layers: [],
};
const groupOf = (items: IDrawGroup["items"]): IDrawGroup => ({
	shapeId: "a",
	drawnWithId: "a",
	opacity: 1,
	blend: "normal",
	glow: null,
	items,
});
/** Half of it one color and half the other, on nothing outside its box. */
const halves = [
	groupOf([filled(rectPath(0, 0, 163, 80), "#101020"), filled(rectPath(80, 0, 83, 80), "#ff5030")]),
];
const slope = [
	groupOf([
		filled(rectPath(0, 0, 163, 80), {
			kind: "linear",
			x1: 0,
			y1: 0,
			x2: 163,
			y2: 0,
			stops: [
				{ offset: 0, color: "#101020" },
				{ offset: 1, color: "#ff5030" },
			],
		}),
	]),
];

const madeOf = (groups: IDrawGroup[], more: object, on = sheet) => {
	const finish = PixelsFinishSchema.parse({ id: "p", kind: "pixels", ...more });
	const grid = pixelGrid(finish, on);
	const seen = readForPixels(groups, grid, on);
	const [made] = inPixels(seen, grid, finish, on, () => shadesIn(groups, on), null);
	const paint = made.items[0].fill?.paint;

	if (paint?.kind !== "pixels") {
		throw new Error("no picture");
	}

	const { picture } = paint;

	return { grid, colors: Array.from(picture.at, (place) => hexOf(picture.table, place)) };
};

describe("pixels as a finish", () => {
	it("keep a picture's own flat colors to the digit, its cut edges too", () => {
		const { grid, colors } = madeOf(halves, { size: 8 });
		expect(grid).toMatchObject({ columns: 21, rows: 10, cellWide: 8, cellTall: 8 });
		expect(new Set(colors)).toEqual(new Set(["#101020", "#ff5030"]));
		expect([colors[0], colors[20]]).toEqual(["#101020", "#ff5030"]);
	});

	it("are drawn in no more colors than asked for, with more of the second the further along", () => {
		const { grid, colors } = madeOf(slope, { size: 4, palette: "set", dither: 1 });
		expect(new Set(colors)).toEqual(new Set(["#101020", "#ff5030"]));
		const { colors: few } = madeOf(slope, { size: 4, colorCount: 5 });
		expect(new Set(few).size).toBeLessThanOrEqual(5);
		const lit = Array.from({ length: 4 }, (_, part) =>
			colors.filter(
				(color, i) =>
					color === "#ff5030" && Math.floor(((i % grid.columns) / grid.columns) * 4) === part,
			),
		).map(({ length }) => length);
		expect(lit).toEqual([...lit].sort((one, other) => one - other));
	});

	it("are drawn in fewer colors, further apart, the bolder the dots", () => {
		const count = (dither: number) => new Set(madeOf(slope, { size: 4, dither }).colors).size;
		expect(count(0.5)).toBeGreaterThan(count(0.75));
		expect(count(0.75)).toBeGreaterThan(count(1));
		expect(count(1)).toBeGreaterThan(1);
	});

	it("shimmer back to where they were, as many of each color all along", () => {
		const at = (shift: number) => madeOf(slope, { size: 4, colorCount: 4, shift }).colors;
		expect(at(1)).toEqual(at(0));
		expect(at(0.5)).not.toEqual(at(0));
	});

	it("take their colors from the picture at rest where it moves", () => {
		const moving = { ...sheet, atRest: { colors: [], bare: 0, shades: shadesIn(halves, sheet) } };
		expect(new Set(madeOf(slope, { size: 8 }, moving).colors)).toEqual(
			new Set(["#101020", "#ff5030"]),
		);
	});

	it("can be drawn in every palette of the pixel editor", () => {
		expect(PIXEL_FINISH_PALETTES.slice(2)).toEqual(PIXEL_PALETTES.map(({ id }) => id));
	});
});
