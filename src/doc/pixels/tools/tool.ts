import type { ICanvas } from "./canvas";
import type { TToolSets, TToolSetting } from "./ownSettings";
import type { TSpot } from "./places";
import type { ISight } from "./sight";

export type TToolGroup = "draw" | "nature" | "light" | "change";
/** `tip` is a brush whose shape and hardness are one's own, besides its size. */
type TOption = "size" | "tip" | "color" | "ink" | "fill" | "text" | "stamp";

/** How a tool's picture is made: by itself, with this instead of what would do for most. */
export interface IToolSample {
	/** What's there to work on. */
	on?: "wall" | "ball";
	of?: string;
	size?: number;
	/** Where a drag or a press goes. */
	from?: TSpot;
	to?: TSpot;
	/** How far down a stroke runs level; without it, in a wave. */
	level?: number;
	/** Where the wall begins. */
	wallTop?: number;
}

export interface IPixelTool {
	id: string;
	name: string;
	group: TToolGroup;
	hint: string;
	/** Words to find it by, besides its name. */
	tags?: string;
	key?: string;
	sample?: IToolSample;
	takes: readonly TOption[];
	/** What only it can be set to, in the order the options bar shows them. */
	settings?: readonly TToolSetting[];
	/** What to say, in two parts, when a stroke found nothing to work on. */
	foundNothing?: readonly [string, string];
	size?: number;
	/** How hard its tip is until it's changed; solid unless given. */
	hardness?: number;
	/**
	 * What it goes by of what's there: the whole picture, or the thing it's pressed on, which is what's
	 * painted on the layer in hand or the blocks under it (`editor/pixels/under.ts`).
	 */
	sees?: "picture" | "thing";
	/** For one that only works along edges: whether there's one here. The canvas shows them (`editor/pixels/edges.ts`). */
	worksAt?: (sight: ISight, x: number, y: number, sets: TToolSets) => boolean;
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
