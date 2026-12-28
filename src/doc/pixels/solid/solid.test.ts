import { describe, expect, it } from "vitest";

import { drawBlock, type IDrawOptions, sizeOfBlock } from "../block/block";
import { blockOf } from "../block/library";
import type { IBlockRecipe } from "../block/recipe";
import { settingsOf, stirred } from "../block/settings";

import { Model } from "./model";
import { photograph } from "./photograph";

const pixelsOf = (image: { of: Int8Array | Int16Array }) => image.of.filter((of) => of >= 0).length;
const drawn = (id: string, options: IDrawOptions = {}) =>
	drawBlock(blockOf(id) as IBlockRecipe, options, blockOf);

describe("a model", () => {
	it("is as large as its lines are, two pixels along for each one down", () => {
		const model = new Model(1);
		model.box({ size: [40, 40, 0.5], of: "stone" });
		const { width, height } = photograph(model, { floats: true });
		expect(Math.abs(width - 80)).toBeLessThanOrEqual(2);
		expect(Math.abs(height - 40)).toBeLessThanOrEqual(2);
	});

	it("can be cut through, and throws a shadow where it stands", () => {
		const wall = (isCut: boolean) => {
			const model = new Model(1);
			const cuts = isCut
				? model.hole(() => model.box({ at: [0, 0, 8], size: [20, 20, 14], of: "stone" }))
				: undefined;
			model.box({ size: [4, 40, 30], of: "stone", cuts });

			return photograph(model);
		};
		expect(pixelsOf(wall(true))).toBeLessThan(pixelsOf(wall(false)));
		expect(Math.max(...(wall(false).darkens ?? []))).toBeGreaterThan(1);
	});
});

describe("what's built", () => {
	it("is another picture from each of its sides, the same one each time", () => {
		const prints = [0, 90, 180, 270, 0].map((turn) =>
			stirred(1, Array.from(drawn("smithy", { sets: { turn } }).of).join()),
		);
		expect(new Set(prints).size).toBe(4);
		expect(prints[4]).toBe(prints[0]);
	});

	it("says its size without being drawn", () => {
		const image = drawn("timber-house");
		const size = sizeOfBlock(blockOf("timber-house") as IBlockRecipe, {}, blockOf);
		expect(size.width).toBeLessThan(image.width);
		expect(size.height).toBeGreaterThan(80);
	});

	it("shows all its settings, and each of them does something", () => {
		const recipe = blockOf("timber-house") as IBlockRecipe;
		const settings = settingsOf(recipe);
		expect(settings.map(({ id }) => id)).toEqual([
			"turn",
			"tilt",
			...(recipe.settings ?? []).map(({ id }) => id),
		]);
		const printOf = (sets: IDrawOptions["sets"]) => {
			const { of, shade, darkens } = drawn("timber-house", { scale: 0.5, sets });

			return stirred(1, [of, shade, darkens ?? []].map((one) => Array.from(one).join()).join());
		};
		const idle = settings.filter((setting) => {
			const [one, other] =
				setting.kind === "switch"
					? [true, false]
					: setting.kind === "number"
						? [setting.least, setting.most]
						: setting.kind === "choice"
							? [setting.choices[0].id, setting.choices[1].id]
							: ["brick", "leaf"];

			return printOf({ [setting.id]: one }) === printOf({ [setting.id]: other });
		});
		expect(idle.map(({ id }) => id)).toEqual([]);
	});
});
