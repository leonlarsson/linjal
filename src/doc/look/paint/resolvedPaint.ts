import type { ISpeckLook } from "#/doc/look/specks";
import type { IPixelPicture } from "#/doc/pixels/picture/draw";
import type { TMarbledPaint } from "#/doc/schema/marbled";
import type { TGradientStop } from "#/doc/schema/paint";

/** A paint worked out for one place: a colour, or a gradient with its real coordinates. */
export type TResolvedPaint =
	| { kind: "solid"; color: string }
	| { kind: "linear"; x1: number; y1: number; x2: number; y2: number; stops: TGradientStop[] }
	| { kind: "radial"; cx: number; cy: number; r: number; stops: TGradientStop[] }
	| {
			kind: "conic";
			cx: number;
			cy: number;
			/** Where its first colour lies, in radians. */
			angle: number;
			far: number;
			stops: TGradientStop[];
	  }
	| {
			kind: "grain";
			color: string;
			backgroundColor: string | null;
			size: number;
			strength: number;
			seed: number;
	  }
	| ISpecksPaint
	| IPixelsPaint
	| TMarbledPaint;

/**
 * Specks from a tile (`doc/look/specks.ts`): only finishes draw with them, so no document holds one.
 * `size` is one place's size on the page, and `x` and `y` how far the whole tile is moved there.
 */
export interface ISpecksPaint extends ISpeckLook {
	kind: "specks";
	size: number;
	x: number;
	y: number;
}

/** A pixel picture laid across a box: only a shape's `pixels` gives one, so no document holds one. */
export interface IPixelsPaint {
	kind: "pixels";
	picture: IPixelPicture;
	x: number;
	y: number;
	width: number;
	height: number;
	/** Whether what it fills is that very box, so nothing of it is cut away. */
	isWhole: boolean;
}
