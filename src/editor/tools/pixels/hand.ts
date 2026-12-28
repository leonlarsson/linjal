import type { ITool } from "../types";

/**
 * One of the pixel tools as the canvas works it.
 * They have the names and the events of the editor's own tools (`ITool`).
 * So what holds for one holds for the other.
 */
export interface IPixelHand extends Omit<ITool, "id" | "cursor"> {
	/** What's kept as the tool in hand (`usePixelOptions`). */
	id: string;
	about: string;
	/** Drops what the press that's going on has done so far, without a trace. */
	onDrop?: () => void;
}
