import { type TMatrix } from "#/lib/math";

import { type IGlassPane } from "../finishes/finishGlass";
import { type TPath } from "../geometry/path";
import { type TResolvedPaint } from "../look/paint";
import { type TBlend } from "../schema/look";

/**
 * The display list: a document at one moment, as plain things to draw. This is the only place
 * that decides what a document looks like; the canvas and the SVG writer each just draw the
 * list, so the editor, PNG, GIF and SVG can't disagree.
 */

/**
 * Corners sharper than this are cut off flat instead of pointed: how long the point may be, in
 * widths of the line. Said outright everywhere it's drawn, since a canvas and an SVG each have
 * another of their own.
 */
export const MITER_LIMIT = 10;

export interface IDrawItem {
	path: TPath;
	/** From the path's own space to the document's. */
	matrix: TMatrix;
	/**
	 * Filled with the even-odd rule, or with the nonzero rule where `isNonzero` says so (an
	 * outline that may fold over itself). `hasSeam` asks for a hairline of the same colour,
	 * which hides the gaps between surfaces that share an edge.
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

/** One shape's items, drawn together: faded, blended and glowing as one thing. */
/** A group that fades or blends as one thing: what's in it is drawn together first, then mixed in. */
export interface IDrawLayer {
	/** The group's id: neighbours in the list with the same one are drawn together. */
	id: string;
	opacity: number;
	blend: TBlend;
	/** How far it's blurred once it's drawn, in the document's px (what a glow's radius is). */
	blur?: number;
	/** Paths (in the document's space, even-odd) all of which it shows inside alone. */
	clips?: TPath[];
	/** Put down this many times in place of once, each blended in by itself (a misprint's inks). */
	prints?: IPrint[];
	/** Seen through a pane of ribbed glass, which also says how far it's blurred. */
	glass?: IGlassPane;
}

/** How a print of what's drawn differs from it: where it lies, and how light its colors come out. */
export interface IPrint {
	/** In the document's space. */
	matrix: TMatrix;
	/**
	 * For red, green and blue, what each value from 0 to 1 becomes: values the same way apart, and
	 * straight from one to the next. What SVG's own filters read, so both draw the same.
	 */
	curves: [number[], number[], number[]];
}

export interface IDrawGroup {
	shapeId: string;
	/** For what isn't a shape itself (a rider's trail): the shape it's drawn with, just above it. */
	drawnWithId?: string;
	/** The groups it's in that are drawn as one, the outermost first. */
	layers?: IDrawLayer[];
	opacity: number;
	blend: TBlend;
	glow: { color: string | null; radius: number; strength: number } | null;
	/**
	 * Masks: the group shows only inside every one of these paths (in the document's space,
	 * even-odd). From the clipped groups the shape is in.
	 */
	clips?: TPath[];
	items: IDrawItem[];
}

export interface IDisplayList {
	width: number;
	height: number;
	/** The background colour and its pattern; empty when the document is see-through. */
	backdrop: IDrawItem[];
	groups: IDrawGroup[];
}
