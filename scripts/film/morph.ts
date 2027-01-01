import { alongLoop, playedSecondsOf } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { loopThrough } from "#/editor/gradients/loop";
import { lerp, mod } from "#/lib/math";
import type { ISize } from "#/lib/size";
import type { createGradientEngine } from "#/render/gradients/engine";

import type { IGradientShot } from "./film";

/** When in a loop of two the first begins to become the second, and when it has. */
const TURNS = { from: 0.13 / 2, until: 0.87 / 2 };

interface IMorphedFilm {
	shots: IGradientShot[];
	framesPerSecond: number;
	morphSeconds: number;
}

/** How far a shot has become the next, 0 to 1 and evenly: it has as its last frame is over. */
export const turnedAt = ({ seconds }: IGradientShot, at: number, morphSeconds: number) =>
	Math.max(1 - (seconds - at) / morphSeconds, 0);

/**
 * Gradients that become each other, as those of a loop in the app do.
 * All of them sway as one, each at its own speed, in whole sways by the end, so the film loops.
 */
export const createMorphs = ({ shots, framesPerSecond, morphSeconds }: IMorphedFilm) => {
	const speeds = shots.map(({ gradient, speed = 1 }) => speed / playedSecondsOf(gradient));
	const timeAt = (at: number, frame: number) =>
		lerp(TURNS.from, TURNS.until, turnedAt(shots[at], frame / framesPerSecond, morphSeconds));
	let all = 0;
	const swayed = shots.map(({ seconds }, at) =>
		Array.from({ length: Math.round(seconds * framesPerSecond) }, (_, frame) => {
			const before = all;
			const { by } = alongLoop(timeAt(at, frame), [1, 1]);
			all += lerp(speeds[at], speeds[(at + 1) % shots.length], by) / framesPerSecond;

			return before;
		}),
	);
	const toWhole = Math.max(Math.round(all), 1) / all;
	const madeAt = ({ gradient, changed }: IGradientShot, seconds: number): TGradient =>
		changed?.(seconds) ?? gradient;

	return {
		draw: (
			engine: NonNullable<ReturnType<typeof createGradientEngine>>,
			{ at, frame }: { at: number; frame: number },
			view: ISize & { looks: number },
		) => {
			const next = shots[(at + 1) % shots.length];
			engine.draw(loopThrough([madeAt(shots[at], frame / framesPerSecond), madeAt(next, 0)]), {
				...view,
				time: timeAt(at, frame),
				swayed: mod(swayed[at][frame] * toWhole, 1),
				waits: true,
			});
		},
	};
};
