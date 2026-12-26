import type { ITool } from "../types";

/**
 * One of the pixel tools as the canvas works it. They have the names and the events of the editor's
 * own tools (`ITool`), so what holds for one holds for the other. A new one is a file like the ones
 * beside this, listed in `index.ts`: the rail, its key, the status bar and the palette follow.
 */
export interface IPixelHand extends Omit<ITool, "id" | "cursor"> {
	/** What's kept as the tool in hand (`usePixelOptions`). */
	id: string;
	/** What it's for, under its name in the rail. */
	about: string;
	/** Drops what the press that's going on has done so far, without a trace. */
	onDrop?: () => void;
}
