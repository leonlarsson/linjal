import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { checkDoc } from "../checking/check";
import { repairDoc } from "../checking/repair";
import { newDocOf } from "../makers";
import type { TDoc } from "../schema";

import { drawBlock, type IDrawOptions } from "./block";
import { loadBlocks } from "./blockLoader";
import { cardOf, nameOfVersion, versionOfName } from "./cards";
import { problemsOf, problemsOfUse, recipeFromText } from "./checkBlock";
import { NOTHING, pictureOf } from "./draw";
import { BLOCK_GROUPS, blockOf } from "./library";
import { MATERIALS } from "./ramps";
import { type IBlockRecipe, isMadeByCode } from "./recipe";
import { newBlockLayer, newPixels, type TPixels } from "./schema";
import { colorOfText, idleSettingsOf, PLAIN, settingsOf, shadeOfTone, stirred } from "./settings";
import { pixelShape } from "./shape";
import { TEXTURES } from "./textureList";

const ALL = BLOCK_GROUPS.flatMap(({ blocks }) => blocks);
/** Those written as parts; the rest are drawn in `solid/solid.test.ts` and `scenery/scenery.test.ts`. */
const BLOCKS = ALL.filter((block) => !isMadeByCode(block));

describe("the library", () => {
	it("gives every block and texture a name of its own", () => {
		for (const all of [ALL, TEXTURES]) {
			const ids = all.map(({ id }) => id);
			expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
		}
	});

	it("holds only recipes the checker passes, each of which draws something of a sane size", () => {
		const wrong = BLOCKS.flatMap((block) => {
			const drawn = ["plain", ...(block.versions ?? []).map(({ id }) => id)].map((version) => ({
				version,
				...drawBlock(block, { version }, blockOf),
			}));

			return [
				...problemsOf(block),
				...drawn
					.filter(({ width, height }) => width < 3 || width > 100 || height > 100)
					.map(({ version, width, height }) => `${version} is ${width} × ${height}`),
			].map((problem) => `${block.id}: ${problem}`);
		});
		expect(wrong).toEqual([]);
	});
});

describe("versions and settings", () => {
	const drawn = (block: string, options: IDrawOptions = {}) => {
		const recipe = blockOf(block);

		return recipe ? Array.from(drawBlock(recipe, options, blockOf).of).join() : "";
	};
	const settingOf = (block: string, version: string, id: string) =>
		settingsOf(blockOf(block) as IBlockRecipe, version).find((setting) => setting.id === id);

	it("leave every throw of every block as it was", async () => {
		// A line for each. When one was changed or added on purpose, `vitest run src/doc/pixels --update` writes them again, and the diff says which.
		const lines = BLOCKS.flatMap(({ id, versions = [] }) =>
			["plain", ...versions.map((version) => version.id)].map((version) => {
				const prints = [1, 7].map((seed) => stirred(1, drawn(id, { seed, version })).toString(36));

				return `${nameOfVersion(id, version)} ${prints.join(" ")}`;
			}),
		);
		await expect(`${lines.join("\n")}\n`).toMatchFileSnapshot("./drawings.txt");
	});

	it("have a shade to show for every color, between two tones as well", () => {
		const colors = ALL.flatMap((block) =>
			["plain", ...(block.versions ?? []).map(({ id }) => id)].flatMap((version) =>
				settingsOf(block, version)
					.filter(({ kind }) => kind === "color")
					.flatMap(({ starts }) => String(starts).split("|"))
					.filter((color) => color !== PLAIN),
			),
		);
		expect(colors.some((color) => color.includes("."))).toBe(true);
		const wrong = colors.filter((color) => {
			const { of, tone } = colorOfText(color);

			return !MATERIALS.includes(of) || !Number.isInteger(shadeOfTone(tone));
		});
		expect(wrong).toEqual([]);
	});

	it("draw what they say, and move nothing else", () => {
		const stove = drawn("kitchen-stove", { seed: 3 });
		expect(drawn("kitchen-stove", { seed: 3, version: "50s" })).not.toBe(stove);
		expect(drawn("kitchen-stove", { seed: 3, sets: { body: "brick" } })).not.toBe(stove);
		expect(drawn("kitchen-stove", { seed: 3, sets: { left: "kettle" } })).not.toBe(stove);
		// A pick set to what it would have thrown changes nothing.
		const thrown = ["cloth", "brick", "leaf", "bloom"].map((quilt) =>
			drawn("bed", { seed: 5, sets: { quilt } }),
		);
		expect(thrown).toContain(drawn("bed", { seed: 5 }));
	});

	it("start as the version has them, and only those that do something there", () => {
		expect(settingOf("kitchen-sink", "70s", "top")?.starts).toBe("leaf-1");
		expect(settingOf("kitchen-stove", "plain", "knobs")).toBeDefined();
		expect(settingOf("kitchen-stove", "country", "knobs")).toBeUndefined();
	});

	it("say which of them do nothing until another is changed", () => {
		const table = blockOf("table") as IBlockRecipe;
		expect([...idleSettingsOf(table)]).toEqual(["clothColor"]);
		expect([...idleSettingsOf(table, "round", { cloth: true })]).toEqual([]);
	});

	it("read past what they don't know, and the checker says so", () => {
		const sets = { left: { block: "a-pan-from-later" }, shine: 4, body: "gold" };
		expect(drawn("kitchen-stove", { version: "2090s", sets })).toBe(drawn("kitchen-stove"));
		expect(problemsOfUse({ block: "kitchen-stove", version: "2090s", sets })).toHaveLength(4);
	});

	it("give every block and version a card, and a name that reads back the same", () => {
		const wrong = ALL.flatMap((block) =>
			["plain", ...(block.versions ?? []).map(({ id }) => id)].filter((version) => {
				const name = nameOfVersion(block.id, version);
				const card = cardOf(name);
				const read = versionOfName(name);

				return !(
					card?.id === name &&
					card.about.endsWith(".") &&
					(!block.versions || !card.isAboutMade) &&
					read?.block === block.id &&
					read.version === version &&
					JSON.stringify(JSON.parse(JSON.stringify(card))) === JSON.stringify(card)
				);
			}),
		);
		expect(wrong).toEqual([]);
		expect(cardOf("kitchen-sink/70s")?.settings).toContainEqual(
			expect.objectContaining({ id: "top", startsInWords: "dark leaf green" }),
		);
		expect(cardOf("kitchen-sink/2090s")).toBeNull();
	});
});

describe("the checker", () => {
	it("knows settings, conditions, slots and versions", () => {
		const problems = problemsOf({
			id: "Oven",
			parts: [{ part: "box", size: [8, 8] }],
		});
		expect(problems).toEqual([expect.stringContaining("lowercase words with hyphens")]);
		const wrong = problemsOf({
			settings: [{ id: "lid", name: "Lid", kind: "switch", starts: true }],
			parts: [
				{ part: "box", size: ["$wide", 8] },
				{ part: "ball", size: [8, 8], when: "lids" },
				{ part: "slot", setting: "pan" },
			],
			versions: [{ id: "50s", name: "Fifties", parts: { door: null }, sets: { lid: "red" } }],
		}).join("\n");

		for (const said of ['"wide"', '"lids"', '"pan"', '"door"', "true or false"]) {
			expect(wrong).toContain(said);
		}
	});

	it("passes every example in the guide", () => {
		const guide = readFileSync("docs/pixel-blocks.md", "utf8");
		const examples = [...guide.matchAll(/```json\n([\s\S]*?)```/g)].map(([, one = ""]) => one);
		expect(examples.length).toBeGreaterThan(1);
		expect(examples.flatMap((one) => recipeFromText(one).problems)).toEqual([]);
	});

	it("says what's wrong and what to write instead", () => {
		expect(recipeFromText('{ "parts": [{ "part": "box", "of": "gold" }] }').problems).toEqual([
			'Part 1 (box) needs "size".',
			expect.stringContaining("there's no of \"gold\". It's one of sky"),
		]);
		expect(recipeFromText("{ parts").problems[0]).toMatch(/^That isn't JSON yet/);
	});
});

describe("blocks in a picture", () => {
	const picture = (blocks: object[]): TDoc => {
		const pixels = newPixels(80, 60);
		const layer = { ...newBlockLayer("Blocks"), blocks };
		const doc = newDocOf({ width: 320, height: 240 });
		const box = { minX: 0, minY: 0, maxX: 320, maxY: 240 };

		return repairDoc({
			...doc,
			shapes: [pixelShape({ ...pixels, layers: [...pixels.layers, layer] } as TPixels, box)],
		}) as TDoc;
	};
	const oak = { id: "a", block: "oak", x: 40, y: 55 };

	it("stand by their foot, the later in front, and light what's round them", async () => {
		await loadBlocks();
		const [shape] = picture([oak]).shapes;
		const { at, width } = pictureOf(shape.pixels as TPixels);
		expect(at[54 * width + 40]).not.toBe(NOTHING);
		expect(at[56 * width + 40]).toBe(NOTHING);
	});

	it("say what in them is wrong, once the blocks are here", async () => {
		const later = { ...oak, id: "b", block: "tree-from-later" };
		const { opens, warnings } = checkDoc(picture([oak, later]));
		expect(opens).toBe(true);
		expect(warnings.join()).toContain("tree-from-later");
		expect(checkDoc(picture([oak])).warnings).toEqual([]);
	});
});
