import { degToRad, dot, type IBounds, rotate, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { cornersOf, middleOf } from "../shared/outlines";

import { type IFloat } from "./weaveDrafts";

export type TWeave = TPattern["weave"];

export interface IStrand {
	index: number;
	/** How far across from the middle it lies, and how wide it is, in px. */
	offset: number;
	width: number;
	color: string;
	/** The color it's turning into, and the stretch of it that already has. */
	next: { color: string; from: number; to: number } | null;
	floats: IRun[];
	/** What it's spun as, where that isn't what the rest are. */
	finish: TFinish | null;
}

export type TFinish = Pick<TWeave, "roundness" | "gloss" | "fiberCount" | "endRoundness">;

/** A float in px along its strand from the middle, and those as long as it at even steps after it. */
export interface IRun extends IFloat {
	/** After how many px it comes again. */
	period: number;
	/** How many there are, itself counted: one, a few, or without end both ways. */
	count: number;
}

/** Whether a strand never goes under. */
export const runsOn = ({ length, period }: IRun) => length >= period - 1e-6;

export interface ILay {
	name: string;
	along: TVec;
	across: TVec;
	strands: IStrand[];
	/** Which strands' settings it goes by: the warp's at 0, else the weft's. */
	sort: number;
	/** From one strand that it crosses to the next, in px: on average, where they aren't all as wide. */
	step: number;
	unit: number;
	/** How much of a gap between strands a float reaches across, in px: its ends lie under its neighbors. */
	lap: number;
	from: number;
	to: number;
	/**
	 * What a px of a desktop's picture comes to in this one.
	 * What's too small to be worth drawing goes by it.
	 * So a weave made larger along with its picture is the same drawing, only larger.
	 */
	desktopPx: number;
}

/** What's drawn, the lowest first: a lay's strands whole, or its floats over what crossed them. */
export interface IPass {
	lay: ILay;
	isFloats: boolean;
}

/** Where a lay lies in the picture: which way it runs, and how far its strands and places reach. */
export const layAt = (box: IBounds, degrees: number) => {
	const along = rotate([1, 0], degToRad(degrees)).map(
		(n) => Math.round(n * 1e12) / 1e12 + 0,
	) as TVec;
	const across: TVec = [-along[1] + 0, along[0]];
	const middle = middleOf(box);
	const reachOf = (way: TVec) =>
		Math.max(
			...cornersOf(box).map((at) => Math.abs(dot([at[0] - middle[0], at[1] - middle[1]], way))),
		);

	return { along, across, alongReach: reachOf(along), acrossReach: reachOf(across) };
};
