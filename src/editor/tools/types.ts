import type { TCurve } from "#/doc/geometry/bezier";
import { type TShape } from "#/doc/schema/shape";
import type { IBounds, TMatrix, TVec } from "#/lib/math";

import type { TToolId } from "../store/store";

/** A pointer event as tools see it. */
export interface IPointer {
	/** In the viewport's own pixels. */
	screen: TVec;
	/** In document space, not snapped. */
	doc: TVec;
	shift: boolean;
	alt: boolean;
	/** Ctrl, or Cmd on a Mac. */
	mod: boolean;
	button: number;
	/** 2 for a double click. */
	clickCount: number;
	/** How hard a pen is pressed, from 0 to 1; not there for a mouse or a finger, which say nothing of it. */
	pressure?: number;
	/** It's the end of a pen that rubs out. */
	isEraser?: boolean;
	/** Where it was since the last move, when it went there faster than the page is told. */
	passed?: { doc: TVec; pressure?: number }[];
}

export interface ITool {
	id: TToolId;
	name: string;
	/** The key that picks it. */
	key: string;
	/** What it does, for the status bar. */
	hint: string;
	cursor: string;
	onDown?: (pointer: IPointer) => void;
	/** Whether a press that otherwise opens the canvas's menu is the tool's own. */
	takesMenuPress?: (pointer: IPointer) => boolean;
	/** Every pointer move, pressed or not. */
	onMove?: (pointer: IPointer, isDown: boolean) => void;
	onUp?: (pointer: IPointer) => void;
	/** The pointer left the canvas, with nothing pressed. */
	onOut?: () => void;
	/** Enter: finish what's being drawn. */
	onConfirm?: () => void;
	/** Escape: drop what's in progress. Returns whether it did anything. */
	onCancel?: () => boolean;
	/** Another tool was picked: tidy up what was in progress. It must not pick a tool itself. */
	onLeave?: () => void;
}

/**
 * What the tool in hand wants drawn over the artwork: previews and guides, in document space.
 * Tools write it and ask for a redraw; the overlay draws it.
 */
export interface IToolOverlay {
	/** Lines and curves not yet part of the document. */
	lines: [TVec, TVec][];
	curves: TCurve[];
	/** A freehand trail. */
	trail: TVec[];
	/**
	 * Where copies of the lines, curves and trail show too, when what's drawn repeats: from the
	 * page to each copy, the drawn one itself left out.
	 */
	copies: TMatrix[];
	/** The shape being drawn, as it'll look: drawn over the artwork as the artwork is. */
	drawnShape: TShape | null;
	/** A box being dragged out: a selection box, or a shape's frame. */
	box: IBounds | null;
	isSelectionBox: boolean;
	/** An outline being dragged out, as closed polygons or curves. */
	ghost: TVec[][];
	/** Where the pointer has snapped to, and to what. */
	snap: { at: TVec; kind: "point" | "edge" | "guide" | "grid" } | null;
	/** Handles shown while dragging a curve out. */
	handles: [TVec, TVec][];
	/** A point, an edge or a surface the pointer is over, to light up. */
	hover: {
		shapeId: string;
		pointId?: string;
		edgeId?: string;
		surfaceKey?: string;
		/** The shape is what a click would take (a line for text to follow): drawn to stand out. */
		isTarget?: boolean;
	} | null;
	/** Dots that would be made, shown before they are (a scatter being set up). */
	dots: TVec[];
	/** Shapes pointed at somewhere other than the canvas (a row of the layers list), to outline. */
	pointedIds: string[];
	/** What a brush touches, outlined under the pointer pixel by pixel. */
	brush: {
		outline: [TVec, TVec][];
		/** Round the block a stroke here is painted on, none when it goes on a layer; left out by what paints nothing. */
		onBlock?: [TVec, TVec][];
		/** While its size and the like are dragged: what it would paint, and its numbers in words beside it. */
		resizing:
			| ({ words: string[] } & (
					| { cells: TVec[][] }
					| {
							/** Its pixels, row by row: 1 is painted. `place` is from them to the page. */
							tip: { size: number; inked: Uint8Array; place: TMatrix };
					  }
			  ))
			| null;
	} | null;
	/** A cursor for the moment, over the tool's own: a resize arrow over a handle. */
	cursor: string | null;
	/**
	 * The colors under the pointer, shown beside it: what the eyedropper would take, or has
	 * taken (`isTaken`). A null color is none there.
	 */
	sample: { at: TVec; fill: string | null; stroke: string | null; isTaken: boolean } | null;
}
