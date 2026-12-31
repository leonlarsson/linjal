import { allInLoop } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { heardBy } from "#/doc/gradients/gradientSound";
import { trailOf } from "#/doc/gradients/gradientTrails";
import type { ISize } from "#/lib/size";

import type { TGradientEngine } from "./engine";
import type { ISong } from "./song";

/** How many looks at it a frame is averaged from, so its edges are smooth. */
const FRAME_LOOKS = 5;
/** The same for one with trails, which are made of all of them. */
export const TRAIL_LOOKS = 256;
/** The longest one frame can be after another for its trails to go on from there, in seconds. */
const MOST_BETWEEN = 0.2;

/** The part of a song a film is made of, and how strongly the gradient moves to it. */
export interface ISongPart {
	song: ISong;
	strength: number;
	/** In seconds. */
	start: number;
	seconds: number;
}

interface IFrameOptions extends ISize {
	/** Whether a shader that's still being made is waited for, or the frame is left out. */
	waits: boolean;
}

/** What draws the frames of a gradient's film, for its file and for the preview of that alike. */
export const createFilm = (gradient: TGradient, part?: ISongPart) => {
	const hasTrails = allInLoop(gradient).some((one) => trailOf(one) > 0);
	/** The last frame that was drawn: when it was, and how far round the loop. */
	let last: { time: number; at: number } | null = null;

	return {
		/** Draws the frame at a second of it, and says whether it could. */
		draw: (engine: TGradientEngine, time: number, options: IFrameOptions) => {
			const heard = part && heardBy(gradient, part.song.sound, part.start + time, part.strength);
			const at = heard?.time ?? (time / gradient.loopSeconds) % 1;
			const isNext = last !== null && time > last.time && time - last.time < MOST_BETWEEN;
			const goesOn = hasTrails && isNext;
			const isDrawn = engine.draw(heard?.gradient ?? gradient, {
				...options,
				time: at,
				swells: heard?.swells,
				looks: hasTrails && !goesOn ? TRAIL_LOOKS : FRAME_LOOKS,
				hasLooked: goesOn ? TRAIL_LOOKS : 0,
				since: goesOn ? last?.at : undefined,
			});
			last = isDrawn ? { time, at } : null;

			return isDrawn;
		},
	};
};
