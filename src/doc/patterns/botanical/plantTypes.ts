import { type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { type IRoom, type IRound } from "../shared/growth";
import { type IWrap } from "../shared/wrap";

/**
 * Botanical's plants, grown.
 * So a fuller picture is the emptier one with more grown into it.
 */

export type TBotanical = TPattern["botanical"];

export type TSpecies = TBotanical["species"][number];

export type TLeaf = TSpecies["leaves"][number];

export type TFlower = TSpecies["flowers"][number];

export type TBerries = TSpecies["berries"][number];

export type TTendrils = TSpecies["tendrils"][number];

export interface IStem {
	spots: TVec[];
	species: TSpecies;
	/** How wide it is where it starts, in px. */
	width: number;
	/** How wide its end is, as a share of that. */
	taper: number;
	parent: { stem: IStem; spot: number } | null;
	/** It goes on into its own copy, so it has no root to bend from. */
	isEndless: boolean;
	from: number;
	to: number;
	entry?: number;
	/** How large what's on it is, as a share of the rest. */
	scale: number;
	/** How small the leaves at its end are, as a share of its largest. */
	shrink?: number;
}

interface IThingAt {
	stem: IStem;
	spot: number;
	/** Which way it goes, in radians. */
	heading: number;
	/** What lies under it: 0 for nothing. */
	layer: number;
	rounds: IRound[];
	/** A number from 0 to 1 for each thing about it that's thrown. */
	throws: number[];
}

export interface ILeafGrown extends IThingAt {
	kind: "leaf";
	leaf: TLeaf;
	length: number;
	bend: number;
	stalk: number;
	side: 1 | -1;
	/** It lies behind the stems, not over them. */
	isBehind: boolean;
	lie: TLie;
}

export type TLie = "flat" | "edge" | "curled" | "folded";

export interface IFlowerGrown extends IThingAt {
	kind: "flower";
	flower: TFlower;
	radius: number;
	look: IFlowerLook;
}

export interface IBerriesGrown extends IThingAt {
	kind: "berries";
	berries: TBerries;
	radius: number;
}

export interface ITendrilGrown extends IThingAt {
	kind: "tendril";
	tendrils: TTendrils;
	radius: number;
	side: 1 | -1;
}

export type TGrown = ILeafGrown | IFlowerGrown | IBerriesGrown | ITendrilGrown;

export interface IGarden {
	stems: IStem[];
	things: TGrown[];
	/** A number for each thing, another than that of any near it in its layer. */
	setsApart: () => number[];
}

export interface IGrowing {
	options: TPattern;
	own: TBotanical;
	room: IRoom;
	/** The longest leaf, in px. */
	unit: number;
	garden: IGarden;
	random: () => number;
	/** The tile it goes round on, or the picture as if it were one. */
	round: IWrap;
	/** Bare places get cut sprigs of their own, not twigs from what's there. */
	isCut: boolean;
	lushness: number;
	sky: number;
	opened: { count: number; from: number };
}

/** How a flower happens to be: settled as it grows, since it takes its room by it. */
export interface IFlowerLook {
	/** How far it's turned from us, in radians: 0 is full face, a quarter turn from the side. */
	view: number;
	/** How far its petals stand up round its heart: 0 lies flat, 1 is all but closed, 2 a tall cup. */
	cup: number;
	/** Not open at all yet. */
	isBud: boolean;
	/** How much of the green leaves under it there is to be seen, where it's opening: all, if not given. */
	held?: number;
}
