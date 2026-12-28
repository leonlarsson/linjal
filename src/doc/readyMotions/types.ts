import { type TMotionOrder } from "../schema/animation";

import type { TStage } from "./stage";

/** Whether a motion brings a drawing in, or keeps one alive that's there all along. */
export type TMotionFamily = "in" | "alive";

export interface IReadyMotion {
	id: string;
	name: string;
	family: TMotionFamily;
	/** One plain sentence on what's seen. */
	hint: string;
	/** How long it usually takes, in seconds: all of it coming in, or once round. */
	length: number;
	/** How much of the time one part's turn takes when there are many. */
	turnShare: number;
	/** How much of its turn something has had before what lies on it begins; a quarter unless said. */
	waitsShare?: number;
	/** The order it's made for; null goes by the drawing. */
	order: Exclude<TMotionOrder, "auto"> | null;
	/** A text, or a word that's one path, goes letter by letter. */
	cutsWords: boolean;
	/** Why it can't be put on this drawing, or null when it can. */
	whyOff?: (stage: TStage) => string | null;
	make: (stage: TStage) => void;
}
