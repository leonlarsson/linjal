import type { IBlockImage } from "./block";
import type { TMaterial } from "./ramps";
import type { TValues } from "./settings";
import { Model } from "./solid/model";
import type { TCameraId } from "./solid/photograph";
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
	 * In place of parts: what it's built of in the round, seen from above on a corner (`solid/`). Every one
	 * can be turned and tilted (`viewOf()` in `settings.ts`), and shadows, snow and what's behind what come
	 * by themselves.
	 */
	solid?: (model: Model, values: TValues) => void;
	/** Where what's built is seen from; from above on its corner unless given. */
	camera?: TCameraId;
	/** In place of parts too: a piece of a landscape, as large as its settings say, painted by code (`scenery/`). */
	scenery?: (values: TValues, options: { seed: number; scale: number }) => IBlockImage;
}

/** Whether it's made by code and not of parts: such a one is large, stands still and is made by a worker. */
export const isMadeByCode = ({ solid, scenery }: IBlockRecipe) =>
	solid !== undefined || scenery !== undefined;

export interface IBlockGroup {
	id: string;
	name: string;
	blocks: readonly IBlockRecipe[];
}
