import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { TVec } from "#/lib/math";
import type { ISize } from "#/lib/size";

import type { IOwnNumber } from "./kinds";

/** A share, shown in percent. */
export const percent = <T = TPatternSettings>(
	path: string,
	name: string,
	hint: string,
	more: Partial<
		Pick<
			IOwnNumber<T>,
			| "min"
			| "max"
			| "step"
			| "thrown"
			| "thrownOften"
			| "whyOff"
			| "ownerPath"
			| "label"
			| "moods"
			| "isLeftOut"
			| "isForMotion"
			| "isUnderAll"
			| "laysOut"
		>
	> = {},
): IOwnNumber<T> => ({
	type: "number",
	path,
	name,
	hint,
	min: 0,
	max: 100,
	step: 1,
	suffix: "%",
	by: 100,
	...more,
});

export const noGlow = (strength: number) => (strength === 0 ? "Turn up Glow first." : null);

/** The first name of its kind that nothing in a list has: `p1`, `p2`. Short, since links carry it. */
export const freeIdIn = (items: { id: string }[], letter: string) => {
	const taken = new Set(items.map((one) => one.id));
	let next = 1;

	while (taken.has(`${letter}${next}`)) {
		next++;
	}

	return `${letter}${next}`;
};

/** What a pattern has a list of that someone makes, one by one. */
export interface IItemList {
	/** What one of them is called, and several. */
	name: string;
	names: string;
	items: { id: string }[];
	most: number;
	/** How many count towards that, where one has several places: a ribbon. */
	count?: number;
	/** How many there are at the least, where that's more than none. */
	least?: number;
	/** What can be added, the first of them unless another is asked for; one thing without it. */
	adds?: IAddable[];
	/** Even two of them are in a menu: they're named by words too long to stand side by side. */
	addsFromMenu?: boolean;
	/** The change that puts one more in, at a place if it's given one, and that one's id. */
	withAdded: (
		at?: { x: number; y: number },
		what?: string,
		/**
		 * The one in hand: another of the same is made like it, and what's added to one, as a bend
		 * is to a ribbon, goes to it.
		 */
		pickedId?: string | null,
	) => { patch: Partial<TPatternSettings>; id: string };
	without: (id: string) => Partial<TPatternSettings>;
}

interface IAddable {
	value: string;
	label: string;
	/** What one is called in a sentence, where that's more than its label: "lace rosette". */
	itemName?: string;
	hint?: string;
	/** Not one of what a click on the picture can add: it has no one place there. */
	isEverywhere?: boolean;
}

/** Things of a pattern that each have a place on the picture, where they can be put by hand. */
export interface IPlacedList extends IItemList {
	id:
		| "hotspots"
		| "orbs"
		| "landforms"
		| "waves"
		| "shapes"
		| "cityPlaces"
		| "warps"
		| "tunnels"
		| "things"
		| "rosettes"
		| "ribbons"
		| "plants"
		| "forms"
		| "engravingLights"
		| "voices"
		| "pictures"
		| "bands"
		| "faults"
		| "lamps"
		| "splitMiddles"
		| "figures"
		| "lightRows"
		| "glassLights"
		| "asciiScenes"
		| "turingPlaces"
		| "circuitParts"
		| "coralPieces"
		| "mapPieces"
		| "figureCards"
		| "readoutCards";
	items: IPlacedItem[];
	/** They have their places on the whole picture, whatever margin or crop its pattern has. */
	isOnWhole?: boolean;
	withMoved: (id: string, x: number, y: number) => Partial<TPatternSettings>;
	/** What of one its tip shows, for those that have one: its height, or its size. */
	tipName?: string;
	/** The change that brings one's tip to a height in a picture of a size, for those that have one. */
	withTip?: (id: string, size: ISize, tip: number) => Partial<TPatternSettings>;
	/** The change that brings one's far end to a place, for those that go from one to another. */
	withEndAt?: (id: string, x: number, y: number) => Partial<TPatternSettings>;
}

export interface IPlacedItem {
	id: string;
	x: number;
	y: number;
	/** What this one is called, where they aren't all called the same. */
	name?: string;
	/** Which of the things that can be added it is, for a list with several (`adds`). */
	addedAs?: string;
	/** Lies all over the picture, so it has no handle there, but keeps its number. */
	isEverywhere?: boolean;
	/** Where its tip is in a picture of a size, over its place or under it. */
	tipIn?: (size: ISize) => number;
	/** Where it really is down a picture of a size, where that isn't its `y`: a tree is on the ground. */
	standIn?: (size: ISize) => number;
	/** What its own tip shows, where they aren't all alike (the list's `tipName`). */
	tipName?: string;
	/** Where its far end is, across and down, for one that goes from one place to another. */
	end?: TVec;
}

/**
 * An Op art with one more thing that bends it. At no Overall strength it would do nothing, however
 * it's set, so that goes back to where it starts.
 */
export const withOneMoreBend = (
	opArt: TPatternSettings["opArt"],
	added: Partial<TPatternSettings["opArt"]>,
): Partial<TPatternSettings> => ({
	opArt: { ...opArt, ...added, overallStrength: opArt.overallStrength || 1 },
});

/** What's inside a pattern's margin, of a picture of a size. */
export const insideMargin = ({ margin }: TPatternSettings, { width, height }: ISize): ISize => {
	const taken = Math.max(Math.min(margin, width / 2 - 1, height / 2 - 1), 0) * 2;

	return { width: width - taken, height: height - taken };
};
