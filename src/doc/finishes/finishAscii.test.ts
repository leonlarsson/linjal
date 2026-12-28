import { describe, expect, test } from "vitest";

import { parseColor } from "#/lib/color";
import { IDENTITY } from "#/lib/math";

import type { IDrawGroup } from "../display/drawList";

import { finestAsciiSize, readForTyping, typed, typingGrid } from "./finishAscii";
import { boxPath, filled, type IFinishSheet, laid } from "./finishParts";
import { FinishSchema, type TFinish } from "./finishSchema";

const sheet: IFinishSheet = {
	id: "sheet",
	box: { minX: 0, minY: 0, maxX: 960, maxY: 540 },
	unit: 0.5,
	matrix: IDENTITY,
	colors: ["#101318", "#ff8a3d", "#f3ead7"],
	ground: "#101318",
	layers: [],
};

type TAscii = Extract<TFinish, { kind: "ascii" }>;
const finishOf = (more: object = {}) =>
	FinishSchema.parse({ id: "a", kind: "ascii", ...more }) as TAscii;

const typedFrom = (
	groups: IDrawGroup[],
	finish: TAscii,
	on = sheet,
	printedOn: string | null = null,
) => {
	const grid = typingGrid(finish, on);

	return typed(readForTyping(groups, grid, on), grid, finish, on, printedOn);
};

const pictureOf = (color: string): IDrawGroup[] => [
	laid(sheet, "ground", [
		filled(boxPath(sheet.box), "#101318"),
		filled(boxPath({ minX: 240, minY: 135, maxX: 720, maxY: 405 }), color),
	]),
];

/** Every character typed: what it is, its color and where it is. */
const charactersOf = (groups: IDrawGroup[]) =>
	groups[1].items.flatMap(({ path, fill }) =>
		path.flatMap((segment) => {
			if (segment[0] !== "D" || fill?.paint.kind !== "solid") {
				return [];
			}

			const [, outline, size, places] = segment;
			const { color } = fill.paint;

			return Array.from({ length: places.length / 2 }, (_, i) => ({
				outline,
				size,
				color,
				x: places[i * 2],
				y: places[i * 2 + 1],
			}));
		}),
	);

describe("typed in characters", () => {
	test("what stands out is typed in its own color, and the ground is left empty", () => {
		const all = charactersOf(typedFrom(pictureOf("#ff8a3d"), finishOf({ unrest: 0 })));
		expect(all.length).toBeGreaterThan(500);

		for (const { x, y, color } of all) {
			expect(x).toBeGreaterThan(232);
			expect(x).toBeLessThan(728);
			expect(y).toBeGreaterThan(126);
			expect(y).toBeLessThan(414);
			const { r, g, b } = parseColor(color);
			expect(r).toBeGreaterThan(g);
			expect(g).toBeGreaterThan(b);
		}
	});

	test("turned all the way it's back where it started, and it changes in between", () => {
		const at = (shift: number) =>
			charactersOf(typedFrom(pictureOf("#8a5030"), finishOf({ unrest: 1, shift })));
		expect(at(1)).toEqual(at(0));
		expect(at(-2)).toEqual(at(0));
		expect(at(0.5)).not.toEqual(at(0));
	});

	test("the smallest characters on a very large picture are still few enough to draw", () => {
		const large = { width: 8192, height: 8192 };
		const box = { minX: 0, minY: 0, maxX: large.width, maxY: large.height };

		for (const more of [{}, { letterSpacing: 0.5, lineSpacing: 0.4 }]) {
			const finish = finishOf({ size: 5, ...more });
			const groups = typedFrom(
				pictureOf("#ff8a3d"),
				finish,
				{ ...sheet, box, unit: 5.7 },
				"#ffffff",
			);
			const all = charactersOf(groups);
			expect(all.length).toBeGreaterThan(20000);
			expect(all.length).toBeLessThan(28000);
			expect(finestAsciiSize(finish, large)).toBeGreaterThan(5);
		}
	});
});
