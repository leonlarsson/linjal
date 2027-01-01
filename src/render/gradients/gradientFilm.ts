import { allInLoop, playedSecondsOf } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { heardBy, type IFollowed } from "#/doc/gradients/gradientSound";
import { trailOf } from "#/doc/gradients/gradientTrails";
import type { ITimeLapse } from "#/editor/gradients/timeLapse";
import { clamp } from "#/lib/math";
import type { ISize } from "#/lib/size";

import type { TGradientEngine } from "./engine";
import type { ISong } from "./song";

/** How many looks at it a frame is averaged from, so its edges are smooth. */
const FRAME_LOOKS = 5;
/** The same for one with trails, which are made of all of them. */
export const TRAIL_LOOKS = 256;
/** The longest one frame can be after another for its trails to go on from there, in seconds. */
const MOST_BETWEEN = 0.2;
/** How long what came of a time lapse takes to come out of the last of it, in seconds. */
const COMES_OUT = 0.6;

/** The part of a song a film is made of, and how strongly the gradient moves to it. */
export interface ISongPart extends IFollowed {
	song: ISong;
	/** In seconds. */
	start: number;
	seconds: number;
}

interface IFrameOptions extends ISize {
	/** Whether a shader that's still being made is waited for, or the frame is left out. */
	waits: boolean;
}

/** What draws the frames of a gradient's film, for its file and for the preview of that alike. */
export const createFilm = (gradient: TGradient, part?: ISongPart, lapse?: ITimeLapse | null) => {
	const hasTrails = allInLoop(gradient).some((one) => trailOf(one) > 0);
	/** The last frame that was drawn: when it was, and how far round the loop. */
	let last: { time: number; at: number } | null = null;
	/** Whether the last of a time lapse is kept for what came of it to come out of. */
	let isHeld = false;
	/** Draws a frame of what was done to it, at a second of that. */
	const drawMaking = (
		engine: TGradientEngine,
		{ made, making }: ITimeLapse,
		time: number,
		options: IFrameOptions,
	) => {
		const { length } = made.others;

		return engine.draw(made, {
			...options,
			time: (Math.min(time / making, 1) * length) / (length + 1),
			looks: FRAME_LOOKS,
			buildsUp: true,
		});
	};

	return {
		/** Draws the frame at a second of it, and says whether it could. */
		draw: (engine: TGradientEngine, second: number, options: IFrameOptions) => {
			const time = second - (lapse?.making ?? 0);

			if (lapse && time < 0) {
				isHeld = false;
				last = null;

				return drawMaking(engine, lapse, second, options);
			}

			if (lapse && !isHeld) {
				if (!drawMaking(engine, lapse, lapse.making, options)) {
					return false;
				}

				engine.holdBefore(false);
				isHeld = true;
			}

			const heard = part && heardBy(gradient, part.song.sound, part.start + time, part);
			const at = heard?.time ?? (time / playedSecondsOf(gradient)) % 1;
			const isNext = last !== null && time > last.time && time - last.time < MOST_BETWEEN;
			const goesOn = hasTrails && isNext;
			const isDrawn = engine.draw(heard?.gradient ?? gradient, {
				...options,
				time: at,
				swells: heard?.swells,
				looks: hasTrails && !goesOn ? TRAIL_LOOKS : FRAME_LOOKS,
				hasLooked: goesOn ? TRAIL_LOOKS : 0,
				since: goesOn ? last?.at : undefined,
				arrived: lapse ? clamp(time / COMES_OUT, 0, 1) : 1,
			});
			last = isDrawn ? { time, at } : null;

			return isDrawn;
		},
	};
};
