import { clamp, seededRandom } from "./field";
import { keepLately } from "./keep";
import { drawParts } from "./parts";
import { type ISheet, SHEET, SHEET_X, SHEET_Y } from "./pen";
import { SHADES } from "./ramps";
import type { IBlockRecipe, TSets } from "./recipe";
import { inVersion, stirred, valuesOf } from "./settings";
import { Model } from "./solid/model";
import { photograph, sizeOfPhotograph } from "./solid/photograph";

/** A block drawn: what each pixel is of and how it takes the light, but no color yet. */
export interface IBlockImage {
	width: number;
	height: number;
	/** Where its foot's middle is, from its top left. */
	footX: number;
	footY: number;
	/** The material's place in `MATERIALS` (what's painted on it by hand, in the picture's colors), or -1 for nothing. */
	of: Int8Array | Int16Array;
	shade: Float32Array;
	nx: Float32Array;
	ny: Float32Array;
	glows: Uint8Array;
	/** How many shades darker it makes what it stands on, where it has nothing itself: the shadow it throws. */
	darkens?: Float32Array;
	/** How much light its own lamps throw on it, in shades at night: then they light only what's round it. */
	lit?: Float32Array;
	/** The lights it gives, from its top left. */
	lamps: { x: number; y: number; reach: number }[];
}

const spare: ISheet = {
	of: new Int8Array(SHEET * SHEET),
	shade: new Float32Array(SHEET * SHEET),
	nx: new Float32Array(SHEET * SHEET),
	ny: new Float32Array(SHEET * SHEET),
	glows: new Uint8Array(SHEET * SHEET),
	box: { left: SHEET, top: SHEET, right: -1, bottom: -1 },
	lamps: [],
};

export interface IDrawOptions {
	seed?: number;
	scale?: number;
	time?: number;
	isFlipped?: boolean;
	version?: string;
	sets?: TSets;
	/** Roughly, in a fraction of the time: only what's built has that. */
	isQuick?: boolean;
}

const flipped = (image: IBlockImage): IBlockImage => {
	const { width, height } = image;
	const made = {
		...image,
		footX: width - image.footX,
		of: image.of.slice(),
		shade: image.shade.slice(),
		nx: image.nx.slice(),
		ny: image.ny.slice(),
		glows: image.glows.slice(),
		darkens: image.darkens?.slice(),
		lit: image.lit?.slice(),
		lamps: image.lamps.map((lamp) => ({ ...lamp, x: width - 1 - lamp.x })),
	};

	for (const channel of [
		made.of,
		made.shade,
		made.nx,
		made.ny,
		made.glows,
		made.darkens,
		made.lit,
	]) {
		for (let y = 0; y < height; y++) {
			channel?.subarray(y * width, (y + 1) * width).reverse();
		}
	}

	for (let i = 0; i < made.nx.length; i++) {
		made.nx[i] = -(made.nx[i] ?? 0);
	}

	return made;
};

/** The models built lately, which any angle and tilt of them is seen from. */
const models = keepLately<string, Model>(40_000);

/** What a recipe is built of, and where it's seen from. */
const builtOf = (recipe: IBlockRecipe, { seed = 1, version, sets = {} }: IDrawOptions) => {
	const shown = inVersion(recipe, version);
	const values = valuesOf(shown, sets, seededRandom(stirred(seed)), seed);
	const { turn, tilt, ...own } = values;
	const key = `${recipe.id} ${seed} ${JSON.stringify(own)}`;
	let model = models.get(key);

	if (!model) {
		model = new Model(stirred(seed));
		recipe.solid?.(model, own);
		models.set(key, model, model.solids.length);
	}

	return { model, camera: recipe.camera, tilt: Number(tilt), turn: Number(turn) };
};

const drawScenery = (
	recipe: IBlockRecipe,
	{ seed = 1, scale = 1, version, sets = {}, isFlipped }: IDrawOptions,
): IBlockImage | null => {
	const values = valuesOf(inVersion(recipe, version), sets, seededRandom(stirred(seed)), seed);
	const image = recipe.scenery?.(values, { seed: stirred(seed), scale });

	return image ? (isFlipped ? flipped(image) : image) : null;
};

const drawBuilt = (recipe: IBlockRecipe, options: IDrawOptions): IBlockImage => {
	const { scale = 1, version, isFlipped, isQuick } = options;
	const { floats = false } = inVersion(recipe, version).recipe;
	const { model, ...view } = builtOf(recipe, options);
	const image = photograph(model, { scale, floats, isQuick, ...view });

	return isFlipped ? flipped(image) : image;
};

/** Draws a block: the same recipe, seed, scale and time always give the same pixels. */
export const drawBlock = (
	recipe: IBlockRecipe,
	{ seed = 1, scale = 1, time = 0, isFlipped = false, version, sets, isQuick }: IDrawOptions,
	recipeOf: (id: string) => IBlockRecipe | undefined,
): IBlockImage => {
	if (recipe.solid) {
		return drawBuilt(recipe, { seed, scale, isFlipped, version, sets, isQuick });
	}

	const scenery = drawScenery(recipe, { seed, scale, isFlipped, version, sets });

	if (scenery) {
		return scenery;
	}

	const sheet = spare;
	sheet.of.fill(-1);
	sheet.box = { left: SHEET, top: SHEET, right: -1, bottom: -1 };
	sheet.lamps = [];
	const look = inVersion(recipe, version).recipe;
	// Seeds side by side throw nearly the same first number, so they're stirred well apart.
	const random = seededRandom(stirred(seed));
	drawParts(
		recipe,
		{ sheet, random, salt: seed, time, scale, x: 0, y: 0, isFlipped, recipeOf, depth: 0 },
		{ version, sets, isLit: true },
	);
	const { left, top, right, bottom } = sheet.box;
	const room = Math.ceil(Math.max(look.sways ?? 0, look.swings ?? 0));
	const width = Math.max(1, right - left + 1 + room * 2);
	const height = Math.max(1, bottom - top + 1);
	const image: IBlockImage = {
		width,
		height,
		footX: SHEET_X - left + room,
		footY: SHEET_Y - top,
		of: new Int8Array(width * height).fill(-1),
		shade: new Float32Array(width * height),
		nx: new Float32Array(width * height),
		ny: new Float32Array(width * height),
		glows: new Uint8Array(width * height),
		lamps: sheet.lamps.map(({ x, y, reach }) => ({ x: x - left + room, y: y - top, reach })),
	};
	// Its top leans with the wind, its foot stays; or all of it rises and falls.
	const wave = Math.sin(time * Math.PI * 2 + seed);
	const leanAt = (y: number) =>
		look.sways
			? Math.round(look.sways * wave * (clamp(SHEET_Y - top - y, 0, height) / height) ** 1.5)
			: look.swings
				? Math.round((look.swings * wave * y) / height)
				: 0;
	const lift = look.bobs ? Math.round(look.bobs * wave) : 0;
	image.footY += lift;
	const isThere = (x: number, y: number) =>
		x >= 0 && y >= 0 && x < SHEET && y < SHEET && (sheet.of[y * SHEET + x] ?? -1) >= 0;

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const Y = top + y;
			const X = left + x - room - leanAt(y);

			if (X < 0 || X >= SHEET) {
				continue;
			}

			const from = Y * SHEET + X;
			const to = y * width + x;
			const of = sheet.of[from] ?? -1;

			if (of < 0) {
				continue;
			}

			image.of[to] = of;
			image.nx[to] = sheet.nx[from] ?? 0;
			image.ny[to] = sheet.ny[from] ?? 0;
			image.glows[to] = sheet.glows[from] ?? 0;
			const isEdge =
				look.outline &&
				!image.glows[to] &&
				(!isThere(X - 1, Y) || !isThere(X + 1, Y) || !isThere(X, Y - 1) || !isThere(X, Y + 1));
			image.shade[to] = (sheet.shade[from] ?? 0) - (isEdge ? (look.outline ?? 0) : 0);
		}
	}

	return image;
};

/** A block's pixels under one light from far off: each a material's place times `SHADES`, plus a shade; 255 is nothing. */
export const litBlock = (
	image: IBlockImage,
	[x, y]: readonly [number, number] = [0.72, -0.62],
	strength = 2.3,
): Uint8Array =>
	Uint8Array.from(image.of, (of, i) =>
		of < 0
			? 255
			: of * SHADES +
				clamp(
					Math.round(
						(image.shade[i] ?? 0) +
							(image.glows[i]
								? 0
								: ((image.nx[i] ?? 0) * x + (image.ny[i] ?? 0) * y) * strength + 0.1),
					),
					0,
					SHADES - 1,
				),
	);

/** How large a block is, without the shadow it throws: known of what's built without drawing it. */
export const sizeOfBlock = (
	recipe: IBlockRecipe,
	options: IDrawOptions,
	recipeOf: (id: string) => IBlockRecipe | undefined,
): Pick<IBlockImage, "width" | "height"> => {
	if (recipe.solid) {
		const { model, ...view } = builtOf(recipe, options);

		return sizeOfPhotograph(model, { scale: options.scale, ...view });
	}

	const { width, height } = drawBlock(recipe, options, recipeOf);

	return { width, height };
};
