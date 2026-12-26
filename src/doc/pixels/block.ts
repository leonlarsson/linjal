import { clamp, seededRandom } from "./field";
import { drawPart } from "./parts";
import { MATERIALS, SHADES, type TMaterial } from "./ramps";
import { filledPart, holds, inVersion, stirred, type TValues, valuesOf } from "./settings";
import { Model } from "./solid/model";
import { photograph, sizeOfPhotograph, type TCameraId } from "./solid/photograph";
import type { ITexture } from "./textures";

/** A setting's value by its name, "$wall", or for a number a small sum with it: "$width/2-1", "-$width/2". */
export type TNamed = `$${string}` | `-$${string}`;
/** One number, or a setting's. */
export type TAmount = number | TNamed;
/** A number, or two to throw one between, so no two of a block are alike. */
export type TThrown = TAmount | readonly [least: TAmount, most: TAmount];
/** A place: how far to the right of the block's middle, and how high above the ground. */
export type TPlace = readonly [right: TThrown, up: TThrown];
/** One of several, thrown: "brick|stone". */
export type TOneOf = string;
/** A color: a material, by itself or some shades lighter or darker: "leaf", "leaf+2", "metal-3". */
export type TColorName = TMaterial | `${TMaterial}${"+" | "-"}${number}` | TNamed;

/** A block standing in another, with a version, settings and a throw of its own. */
export interface IHeldBlock {
	block: string;
	version?: string;
	sets?: TSets;
	/** Which throw of its recipe it is; the outer block's throws say unless given. */
	seed?: number;
	scale?: number;
	isFlipped?: boolean;
}
export type TSettingValue = string | number | boolean | IHeldBlock | null;
/** What was set, by the setting's id. What nobody set isn't there. */
export type TSets = Readonly<Record<string, TSettingValue | readonly [number, number]>>;

/** Something about a block that can be chosen. Parts name it, "$pan", and unless it's set it's thrown from `starts`. */
export type TSetting = { id: string; name: string; hint?: string } & (
	| {
			kind: "color";
			starts: TOneOf;
			/** Takes "plain" too: the color its texture comes in. */
			canBePlain?: boolean;
	  }
	| /** A texture's id, or "plain" for none. */ {
			kind: "texture";
			starts: TOneOf;
			/** The ones that suit it; any unless given. */
			choices?: readonly string[];
	  }
	| {
			kind: "choice";
			starts: TOneOf;
			/** `sets` is what choosing it makes the settings listed after this one start as: autumn's red leaves. */
			choices: readonly { id: string; name: string; sets?: TSets }[];
			/** Its choices are the block from one side after another: what Rotate goes through. */
			turnsIt?: boolean;
	  }
	| /** A number is how often it's on. */ { kind: "switch"; starts: boolean | number }
	| { kind: "number"; starts: TThrown; least: number; most: number; step?: number }
	| /** What stands there, or nothing. */ {
			kind: "block";
			starts: IHeldBlock | string | null;
			choices?: readonly string[];
	  }
	| /** Where it is, as someone drew it (`textOfArea()`), or null for the shape its other settings give it. */ {
			kind: "area";
			starts: null;
			/** The settings that shape it until it's drawn. */
			replaces: readonly string[];
	  }
);

/** What lies on top of what grows: snow, blossom. `much` is how much of it is covered, 0 to 1. */
export interface ITips {
	of: TColorName;
	much: TAmount;
}

/** What every part of a block can have. */
export interface IPartCommon {
	/** What a version calls it by, to change it or leave it out. */
	id?: string;
	/** There only while this holds: "lid", "!lid", "tap=two", "width>20", several with &. */
	when?: string;
	/** What it's of: a material ("wood"), or several to throw one from ("wood|stone"). */
	of?: TOneOf;
	/** How light it is by itself, 0 to 7; 4 unless given. */
	shade?: TThrown;
	/** A texture's id, several to throw one from, or a texture of one's own. */
	texture?: TOneOf | (Omit<ITexture, "id" | "name" | "of" | "jointOf"> & { jointOf?: TColorName });
	/** Which way it faces: 1 to the right and 1 down; [0, 0], straight at us, unless given. */
	faces?: readonly [right: TAmount, down: TAmount];
	/** Shines by itself, so no light changes it. */
	glows?: boolean;
	/** How often it's there at all, 0 to 1. */
	chance?: number;
	/** Again and again, each a step further on. */
	repeat?: { times: TThrown; by: TPlace };
	/** Once more on the other side of the middle. */
	isMirrored?: boolean;
	/** Throws for itself by its id, so adding it to a recipe moved nothing else about the block. */
	throwsAlone?: boolean;
}

export type TPart = IPartCommon &
	(
		| /** A wall, a board, a box seen from the front. Stands on `at`. */ {
				part: "box";
				at?: TPlace;
				size: readonly [TThrown, TThrown];
				round?: TAmount;
				isFlat?: boolean;
		  }
		| /** A round thing. Its middle is at `at`. */ {
				part: "ball";
				at?: TPlace;
				size: readonly [TThrown, TThrown];
				keeps?: "top" | "bottom" | "left" | "right";
		  }
		| /** A post, a trunk, a barrel, a pot. Stands on `at`. */ {
				part: "tube";
				at?: TPlace;
				size: readonly [TThrown, TThrown];
				top?: TThrown;
				bulge?: TThrown;
				lean?: TThrown;
				isOpen?: boolean;
		  }
		| /** A stick, a limb, a rope between two places. */ {
				part: "bar";
				from: TPlace;
				to: TPlace;
				thick?: TThrown;
				thin?: TThrown;
				sag?: TThrown;
		  }
		| /** Any flat shape, by its corners. */ { part: "shape"; points: readonly TPlace[] }
		| /** A ring or part of one: a wheel, a handle, an arch. Degrees run from the right, against the clock. */ {
				part: "ring";
				at?: TPlace;
				size: readonly [TThrown, TThrown];
				thick?: TThrown;
				from?: TAmount;
				to?: TAmount;
		  }
		| /** Leaves in clumps. Its middle is at `at`. */ {
				part: "crown";
				at?: TPlace;
				size: readonly [TThrown, TThrown];
				leaf?: 1 | 2 | 3;
				fruit?: { of: TColorName; count: TThrown; shade?: number; size?: 1 | 2 };
				tips?: ITips;
		  }
		| /** A fir's skirts of needles. Stands on `at`. */ {
				part: "fir";
				at?: TPlace;
				size: readonly [TThrown, TThrown];
				tiers?: TThrown;
				tips?: ITips;
		  }
		| /** Bare branches that fork. */ {
				part: "twigs";
				at?: TPlace;
				height: TThrown;
				spread?: number;
				forks?: number;
				thick?: TThrown;
				leaves?: { of: TColorName; size: TThrown };
		  }
		| /** Long leaves that arch out from one place: palms, ferns, reeds, grass. */ {
				part: "fronds";
				at?: TPlace;
				count: TThrown;
				length: TThrown;
				spread?: number;
				droop?: number;
				thick?: TThrown;
				isFeathered?: boolean;
		  }
		| /** Stone with faces. Stands on `at`. */ {
				part: "rock";
				at?: TPlace;
				size: readonly [TThrown, TThrown];
				moss?: TColorName;
		  }
		| /** Round heaps: cloud, smoke, foam, wool, snow. Stands on `at`. */ {
				part: "puff";
				at?: TPlace;
				size: readonly [TThrown, TThrown];
		  }
		| /** A flame, which flickers as time goes. Stands on `at`. */ {
				part: "flame";
				at?: TPlace;
				size: readonly [TThrown, TThrown];
		  }
		| /** Drawn by hand, a row to a line, its foot's middle at `at`. A digit is a shade; a letter is looked up in `key`; anything else is nothing. */ {
				part: "pixels";
				at?: TPlace;
				rows: readonly string[];
				key?: Readonly<Record<string, readonly [TColorName, TAmount, glows?: boolean]>>;
				isFlipped?: boolean;
		  }
		| /** Another block, as a part of this one, in a version and with settings of its own. */ {
				part: "block";
				at?: TPlace;
				block: TOneOf;
				version?: string;
				sets?: TSets;
				scale?: TThrown;
				isFlipped?: boolean;
		  }
		| /** Where the block stands that a setting of the kind "block" holds. */ {
				part: "slot";
				at?: TPlace;
				setting: string;
				scale?: TThrown;
				isFlipped?: boolean;
		  }
	);

/** Light a block gives the picture: how far it reaches, from where, and while what holds. */
export interface ILamp {
	at: TPlace;
	reach: TAmount;
	when?: string;
}

/** What a block is besides its parts. */
export interface IBlockLook {
	/** How much darker its outer edge is, in shades: 0 for soft things, about 1.5 for things one picks up. */
	outline?: number;
	lamp?: ILamp | readonly ILamp[];
	/** How it moves by itself: how many pixels its top leans to each side, or all of it rises and falls. */
	sways?: number;
	/** The same for what hangs: its top stays and its foot swings. */
	swings?: number;
	bobs?: number;
	/** Hangs in the air or from above, so it isn't set down on the ground. */
	floats?: boolean;
}

type TOrNull<T> = T extends unknown ? { [K in keyof T]?: T[K] | null } : never;

/** The same thing in another make: only what differs from the recipe, or from the version it builds on. */
export interface IVersion extends TOrNull<IBlockLook> {
	/** Lowercase words with hyphens, the same for good: pictures and links name it, "kitchen-sink/70s". */
	id: string;
	name: string;
	tags?: string;
	/** One plain sentence on what it looks like. */
	about?: string;
	/** The version it builds on; the recipe itself unless given. */
	from?: string;
	/** What its settings start as here. */
	sets?: TSets;
	/** Parts by their id: what's changed about each (null takes a field away), or null to leave the part out. */
	parts?: Readonly<Record<string, TOrNull<TPart> | null>>;
	/** More parts, each before the one named, or in front of all. */
	adds?: readonly (TPart & { before?: string })[];
}

/** A block is its recipe: parts, drawn in order, the first furthest back. */
export interface IBlockRecipe extends IBlockLook {
	id: string;
	name: string;
	/** Words to find it by, besides its name. */
	tags?: string;
	/** One plain sentence on what it looks like, for whoever can't see it. */
	about?: string;
	/** Choices thrown once for the whole block, so a house's walls match: a part says "$wall" to take one. Each is a setting too. */
	picks?: Readonly<Record<string, TOneOf>>;
	/** What can be chosen about it. One with a pick's id gives that pick a name. */
	settings?: readonly TSetting[];
	/** Its other makes: a sink of the fifties, one of marble. */
	versions?: readonly IVersion[];
	parts: readonly TPart[];
	/**
	 * In place of parts: what it's built of in the round, seen from above on a corner (`solid/`). Its
	 * setting `side` (`SIDE`) turns it, and shadows, snow and what's behind what come by themselves.
	 */
	solid?: (model: Model, values: TValues) => void;
	/** Where what's built is seen from; from above on its corner unless given. */
	camera?: TCameraId | ((values: TValues) => TCameraId);
	/** In place of parts too: a piece of a landscape, as large as its settings say, painted by code (`scenery/`). */
	scenery?: (values: TValues, options: { seed: number; scale: number }) => IBlockImage;
}

/** Whether it's made by code and not of parts: such a one is large, stands still and is made by a worker. */
export const isMadeByCode = ({ solid, scenery }: IBlockRecipe) =>
	solid !== undefined || scenery !== undefined;

/** Which way a built block faces, for its settings. */
export const SIDE: TSetting = {
	id: "side",
	name: "Faces",
	turnsIt: true,
	hint: "It's built in the round, so it can be seen from every side.",
	kind: "choice",
	starts: "right",
	choices: [
		{ id: "right", name: "Front right" },
		{ id: "left", name: "Front left" },
		{ id: "back-left", name: "Back left" },
		{ id: "back-right", name: "Back right" },
	],
};
const TURNS: Readonly<Record<string, number>> = { left: 90, "back-left": 180, "back-right": 270 };

export interface IBlockGroup {
	id: string;
	name: string;
	blocks: readonly IBlockRecipe[];
}

/** A block drawn: what each pixel is of and how it takes the light, but no color yet. */
export interface IBlockImage {
	width: number;
	height: number;
	/** Where its foot's middle is, from its top left. */
	footX: number;
	footY: number;
	/** The material's place in `MATERIALS`, or -1 for nothing. */
	of: Int8Array;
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

const lightLamps = (
	{ lamp }: IBlockLook,
	{ sheet, x, y, scale, isFlipped }: Omit<IPen, "values">,
	values: TValues,
	random: () => number,
) => {
	for (const { at, reach, when } of [lamp ?? []].flat()) {
		if (holds(when, values)) {
			const [right, up] = at;
			sheet.lamps.push({
				x: SHEET_X + x + Math.round(thrown(right, random) * scale) * (isFlipped ? -1 : 1),
				y: SHEET_Y - y - Math.round(thrown(up, random) * scale),
				reach: thrown(reach, random),
			});
		}
	}
};

/** Draws a recipe's parts with a pen, in a version and with what was set about it. */
export const drawParts = (
	recipe: IBlockRecipe,
	from: Omit<IPen, "values">,
	{ version, sets = {}, isLit }: { version?: string; sets?: TSets; isLit?: boolean } = {},
) => {
	const shown = inVersion(recipe, version);
	const values = valuesOf(shown, sets, from.random, from.salt);
	const pen: IPen = { ...from, values };
	for (const [i, { part: written, isOff, own }] of shown.parts.entries()) {
		const isCounted = typeof written.repeat?.times === "string";
		const part = filledPart(written, values);
		// A part that's left out throws all the same, so the ones after it stay as they were.
		const alone = own ?? (written.throwsAlone ? (written.id ?? `part ${i}`) : undefined);
		const random =
			alone || isCounted ? seededRandom(stirred(from.salt, alone ?? `part ${i}`)) : pen.random;
		const isThere = !isOff && holds(part.when, values);
		if (part.chance !== undefined && random() >= part.chance) {
			continue;
		}
		const times = Math.max(isCounted ? 0 : 1, Math.round(thrown(part.repeat?.times, random, 1)));
		for (let k = 0; k < times; k++) {
			const by = part.repeat?.by;
			const dx = by ? thrown(by[0], random) * k : 0;
			const dy = by ? thrown(by[1], random) * k : 0;
			// The other side of the middle is the same throw, turned round.
			const seed = Math.floor(random() * 2 ** 31);
			if (!isThere) {
				continue;
			}
			drawPart(part, { ...pen, random: seededRandom(seed), salt: seed }, dx, dy, false);
			if (part.isMirrored) {
				drawPart(part, { ...pen, random: seededRandom(seed), salt: seed }, dx, dy, true);
			}
		}
	}
	if (isLit) {
		lightLamps(shown.recipe, from, values, from.random);
	}
};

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

/** What a recipe is built of, and where it's seen from. */
const builtOf = (recipe: IBlockRecipe, { seed = 1, version, sets = {} }: IDrawOptions) => {
	const shown = inVersion(recipe, version);
	const values = valuesOf(shown, sets, seededRandom(stirred(seed)), seed);
	const model = new Model(stirred(seed), TURNS[String(values.side)] ?? 0);
	recipe.solid?.(model, values);
	const { camera } = recipe;
	return { model, camera: typeof camera === "function" ? camera(values) : camera };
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
	const { scale = 1, version, isFlipped } = options;
	const { floats = false } = inVersion(recipe, version).recipe;
	const { model, camera } = builtOf(recipe, options);
	const image = photograph(model, { scale, floats, camera });
	return isFlipped ? flipped(image) : image;
};

/** Draws a block: the same recipe, seed, scale and time always give the same pixels. */
export const drawBlock = (
	recipe: IBlockRecipe,
	{ seed = 1, scale = 1, time = 0, isFlipped = false, version, sets }: IDrawOptions,
	recipeOf: (id: string) => IBlockRecipe | undefined,
): IBlockImage => {
	if (recipe.solid) {
		return drawBuilt(recipe, { seed, scale, isFlipped, version, sets });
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

export const placeOfMaterial = (material: string) =>
	Math.max(0, (MATERIALS as readonly string[]).indexOf(material));

/** How large a block is, without the shadow it throws: known of what's built without drawing it. */
export const sizeOfBlock = (
	recipe: IBlockRecipe,
	options: IDrawOptions,
	recipeOf: (id: string) => IBlockRecipe | undefined,
): Pick<IBlockImage, "width" | "height"> => {
	if (recipe.solid) {
		const { model, camera } = builtOf(recipe, options);
		return sizeOfPhotograph(model, { scale: options.scale, camera });
	}
	const { width, height } = drawBlock(recipe, options, recipeOf);
	return { width, height };
};
