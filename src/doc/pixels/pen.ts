import { MATERIALS } from "./ramps";
import type { IBlockRecipe, TOneOf, TThrown } from "./recipe";
import type { TValues } from "./settings";

/** The sheet parts are drawn on: large enough for any block, cut to what was drawn after. */
export const SHEET = 320;

export const SHEET_X = 160;

export const SHEET_Y = 290;

export interface ISheet {
	of: Int8Array;
	shade: Float32Array;
	nx: Float32Array;
	ny: Float32Array;
	glows: Uint8Array;
	box: { left: number; top: number; right: number; bottom: number };
	lamps: { x: number; y: number; reach: number }[];
}

/** What a part needs to draw itself. */
export interface IPen {
	sheet: ISheet;
	random: () => number;
	time: number;
	/** How large the block is: places and sizes are multiplied by it, a texture's bricks never. */
	scale: number;
	/** Where a block inside a block stands, and whether it's turned round. */
	x: number;
	y: number;
	isFlipped: boolean;
	recipeOf: (id: string) => IBlockRecipe | undefined;
	depth: number;
	/** Which throw this is, for what throws for itself. */
	salt: number;
	/** What this block's settings came to. */
	values: TValues;
}

export const thrown = (value: TThrown | undefined, random: () => number, otherwise = 0): number =>
	typeof value === "number"
		? value
		: typeof value === "object"
			? thrown(value[0], random) + random() * (thrown(value[1], random) - thrown(value[0], random))
			: otherwise;

export const oneOf = (value: TOneOf, random: () => number): string => {
	const all = value.split("|");

	return all.length === 1 ? value : (all[Math.floor(random() * all.length)] ?? value);
};

export const placeOfMaterial = (material: string) =>
	Math.max(0, (MATERIALS as readonly string[]).indexOf(material));
