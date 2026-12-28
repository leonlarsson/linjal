import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import type { TMatrix } from "#/lib/math";

import type { IGlassPane } from "../finishes/finishGlass";
import type { TPath } from "../geometry/path";
import type { TBlend } from "../schema/look";

/**
 * The display list: a document at one moment, as plain things to draw.
 * This is the only place that decides what a document looks like.
 */

/**
 * Corners sharper than this are cut off flat instead of pointed.
 * Said outright everywhere it's drawn, since a canvas and an SVG each have another of their own.
 */
export const MITER_LIMIT = 10;

export interface IDrawItem {
	path: TPath;
	matrix: TMatrix;
	/**
	 * Filled with the even-odd rule, or with the nonzero rule where `isNonzero` says so.
	 * `hasSeam` asks for a hairline of the same colour.
	 */
	fill?: { paint: TResolvedPaint; hasSeam: boolean; isNonzero?: boolean };
	stroke?: {
		paint: TResolvedPaint;
		width: number;
		cap: "butt" | "round" | "square";
		join: "miter" | "round" | "bevel";
		dash: [number, number] | null;
		dashOffset: number;
	};
	/** Only what's inside this path (in the same space, even-odd) is drawn. */
	clip?: TPath;
	/** Its edges aren't softened where a file can say so: pixels side by side show no seam. */
	isCrisp?: boolean;
}

/** A group that fades or blends as one thing: what's in it is drawn together first, then mixed in. */
export interface IDrawLayer {
	id: string;
	opacity: number;
	blend: TBlend;
	/** How far it's blurred once it's drawn, in the document's px (what a glow's radius is). */
	blur?: number;
	/** Paths (in the document's space, even-odd) all of which it shows inside alone. */
	clips?: TPath[];
	prints?: IPrint[];
	glass?: IGlassPane;
}

/** How a print of what's drawn differs from it: where it lies, and how light its colors come out. */
export interface IPrint {
	matrix: TMatrix;
	/** For red, green and blue, what each value from 0 to 1 becomes. */
	curves: [number[], number[], number[]];
}

export interface IDrawGroup {
	shapeId: string;
	/** For what isn't a shape itself (a rider's trail): the shape it's drawn with, just above it. */
	drawnWithId?: string;
	layers?: IDrawLayer[];
	opacity: number;
	blend: TBlend;
	glow: { color: string | null; radius: number; strength: number } | null;
	/**
	 * Masks: the group shows only inside every one of these paths (in the document's space, even-odd).
	 * From the clipped groups the shape is in.
	 */
	clips?: TPath[];
	items: IDrawItem[];
}

export interface IDisplayList {
	width: number;
	height: number;
	backdrop: IDrawItem[];
	groups: IDrawGroup[];
}
