import { describe, expect, it } from "vitest";

import { IDENTITY } from "#/lib/math";

import type { IDrawGroup } from "../display/drawList";
import { rectPath } from "../geometry/path";
import { hexOf } from "../pixels/picture/draw";

import { ditherGrid, inDither, readForDither } from "./finishDither";
import { filled, type IFinishSheet } from "./finishParts";
import { DitherFinishSchema } from "./finishSchema";
import { shadesIn } from "./pictureColors";

const sheet: IFinishSheet = {
	id: "s",
	box: { minX: 0, minY: 0, maxX: 163, maxY: 81 },
	unit: 1,
	matrix: IDENTITY,
	colors: ["#101020", "#ff5030"],
	ground: null,
	layers: [],
};
/** From one color to the other, left to right. */
const slope: IDrawGroup[] = [
	{
		shapeId: "a",
		drawnWithId: "a",
		opacity: 1,
		blend: "normal",
		glow: null,
		items: [
			filled(rectPath(0, 0, 163, 81), {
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
		],
	},
];

const madeOf = (more: object, on = sheet) => {
	const finish = DitherFinishSchema.parse({ id: "d", kind: "dither", sharpness: 0, ...more });
	const grid = ditherGrid(finish, on);
	const seen = readForDither(slope, grid, on);
	const [made] = inDither(seen, grid, finish, on, () => shadesIn(slope, on), null);
	const paint = made.items[0].fill?.paint;

	return {
		grid,
		items: made.items,
		colors:
			paint?.kind === "pixels"
				? Array.from(paint.picture.at, (place) => hexOf(paint.picture.table, place))
				: [],
	};
};
const INKS = [
	{ id: "a", color: "#ffffff" },
	{ id: "b", color: "#000000" },
];
/** How much of each quarter, from left to right, is in a color. */
const sharesOf = (colors: string[], columns: number, wanted: string) =>
	Array.from({ length: 4 }, (_, part) => {
		const there = colors.filter((_, i) => Math.floor(((i % columns) / columns) * 4) === part);

		return there.filter((color) => color === wanted).length / there.length;
	});

describe("a dither", () => {
	it.each([
		"bayer2",
		"bayer4",
		"bayer8",
		"dots",
		"lines",
		"crosshatch",
		"noise",
		"smooth",
		"crisp",
	])("is drawn in its inks alone, with more of the light one the lighter it is: %s", (method) => {
		const { grid, colors } = madeOf({ size: 2, method, palette: "inks", inks: INKS });
		expect(new Set(colors)).toEqual(new Set(["#ffffff", "#000000"]));
		const shares = sharesOf(colors, grid.columns, "#ffffff");
		expect(shares).toEqual([...shares].sort((one, other) => one - other));
		expect(shares[3] - shares[0]).toBeGreaterThan(0.5);
		const turned = madeOf({ size: 2, method, palette: "inks", inks: INKS, inverts: true });
		expect(sharesOf(turned.colors, grid.columns, "#ffffff")[0]).toBeGreaterThan(shares[0]);
	});

	it("picks its colors far apart, so what lies between is made of both", () => {
		const { grid, colors } = madeOf({ size: 2, colorCount: 2 });
		expect(new Set(colors).size).toBe(2);
		const middle = sharesOf(colors, grid.columns, colors[0]);
		expect(middle[1]).toBeGreaterThan(0.2);
		expect(middle[1]).toBeLessThan(0.95);
	});

	it("covers all of the sheet at any angle, its rim as what's inside it", () => {
		for (const angle of [0, 30, 45, 90]) {
			const { grid } = madeOf({ size: 7, angle });
			expect(grid.columns * grid.cellWide).toBeGreaterThanOrEqual(80);
			expect(grid.rows * grid.cellTall).toBeGreaterThanOrEqual(80);
		}

		const finish = DitherFinishSchema.parse({ id: "d", kind: "dither", size: 7 });
		const grid = ditherGrid(finish, sheet);
		const seen = readForDither(slope, grid, sheet);
		const middle = grid.columns * Math.floor(grid.rows / 2) + 12;
		const rim = grid.columns * (grid.rows - 1) + 12;
		expect(Math.abs(seen[rim * 3] - seen[middle * 3])).toBeLessThan(1);
	});

	it("shimmers back to where it was", () => {
		const at = (shift: number) => madeOf({ size: 2, palette: "inks", inks: INKS, shift }).colors;
		expect(at(1)).toEqual(at(0));
		expect(at(0.5)).not.toEqual(at(0));
	});

	it("leaves marks in the paper's color out", () => {
		const { items } = madeOf({ size: 4, shape: "circle", palette: "inks", inks: INKS });
		const paints = items.map(({ fill }) => fill?.paint);
		expect(paints[0]).toEqual({ kind: "solid", color: "#000000" });
		expect(paints.slice(1).every((one) => one?.kind === "solid" && one.color === "#ffffff")).toBe(
			true,
		);
	});
});
