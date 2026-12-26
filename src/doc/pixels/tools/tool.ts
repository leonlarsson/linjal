import type { ICanvas } from "./canvas";
import type { TSpot } from "./places";

export type TToolGroup = "draw" | "nature" | "light" | "change";
/** `tip` is a brush whose shape and hardness are one's own, besides its size. */
type TOption = "size" | "tip" | "color" | "ink" | "fill" | "text" | "stamp";

export interface IPixelTool {
	id: string;
	name: string;
	group: TToolGroup;
	hint: string;
	/** Words to find it by, besides its name. */
	tags?: string;
	key?: string;
	takes: readonly TOption[];
	size?: number;
	/** How hard its tip is until it's changed; solid unless given. */
	hardness?: number;
	/** The color it starts with, until another is picked for it. */
	of?: string;
	/** What it goes by of what's there: the whole picture, or only the layer it paints on. */
	sees?: "picture" | "layer";
	/** How far apart its dabs are, as a share of its size. */
	gap?: number;
	/** What Shift makes of a drag: a square of it, and not a straight line. */
	isBoxed?: boolean;
	/** One pixel wide it takes out doubled corners, so a line drawn by hand is never two thick. */
	isCleanLine?: boolean;
	/** The pixels a dab reaches, where they aren't its tip's. */
	reach?: (size: number) => TSpot[];
	/** Drawn as one goes: a dab at every step. */
	dab?: (canvas: ICanvas, x: number, y: number, dx: number, dy: number) => void;
	/** Drawn from where one pressed to where one is, again at every move. */
	drag?: (canvas: ICanvas, from: TSpot, to: TSpot) => void;
	/** Drawn at once where one presses. */
	press?: (canvas: ICanvas, x: number, y: number) => void;
}
