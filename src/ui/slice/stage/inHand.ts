import type { IPlacedPiece } from "#/doc/slice/pieceOutlines";
import type { ICutPlan, planningCut } from "#/doc/slice/planningCut";
import type { TSlice } from "#/doc/slice/sliceSchema";
import type { IPinchStart } from "#/editor/canvas/pinch";
import type { IStroke } from "#/editor/slice/sliceStroke";
import type { TVec } from "#/lib/math";
import type { IPicturePlace } from "#/ui/patterns/usePictureView";

import type { IOpening } from "../sliceOpening";

export type TSlicePicked = { kind: "piece" | "cut"; id: string } | null;

/** What's under way, for the line at the foot. */
export type TSliceNote = "rest" | "drawing" | "full" | "keyboard" | "window" | "moving" | "sliding";

export type TLine = [TVec, TVec];

export type TGesture =
	| { kind: "press"; from: TVec; cutId: string | null; pieceId: string | null }
	/** Where it's been, in the picture's px. */
	| { kind: "stroke"; from: TVec; spots: TVec[] }
	| { kind: "end"; from: TVec; cutId: string; end: 0 | 1; line: TLine }
	| { kind: "bend"; from: TVec; cutId: string; line: TLine; bulge: number }
	| { kind: "line"; from: TVec; cutId: string; line: TLine }
	| { kind: "slide"; from: TVec; one: IPlacedPiece }
	| { kind: "size"; one: IPlacedPiece; pinch: IPinchStart }
	| { kind: "view"; from: TVec; x: number; y: number };

/** What a drawn line cuts, and what shows in the opening. */
export interface IFound {
	draft: IStroke;
	plan: ICutPlan | null;
	opening: IOpening | null;
}

/** A line moved by the keys: a cut that's there, or a new one. */
export interface IKeyLine extends IStroke {
	cutId: string | null;
}

/** What's in someone's hand, which only the stage knows until it's let go. */
export interface IInHand {
	/** The line that's being drawn, in the picture's px, and what it was last found to cut. */
	stroke: IStroke | null;
	found: IFound | null;
	search: { draft: IStroke; steps: ReturnType<typeof planningCut> } | null;
	slice: TSlice | null;
	place: IPicturePlace | null;
	moved: { at: TVec; shiftKey: boolean } | null;
	/** Whether it has gone far enough to be more than a press. */
	isUnderWay: boolean;
}

export const EMPTY_HAND: IInHand = {
	stroke: null,
	found: null,
	search: null,
	slice: null,
	place: null,
	moved: null,
	isUnderWay: false,
};
