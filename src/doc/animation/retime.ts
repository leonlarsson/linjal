import { paced } from "../pixels/picture/frames";
import type { TDoc } from "../schema";

import { retimedClips } from "./clips";

/** Keyframe times are kept to a thousandth of a second, so retiming twice doesn't drift. */
export const retimed = (time: number, factor: number) => Math.round(time * factor * 1000) / 1000;

/**
 * The document with its loop made `factor` times as long and everything in it slowed to match.
 * A factor of 2 plays at half speed.
 */
export const retimeDoc = (doc: TDoc, factor: number): TDoc => {
	if (factor === 1 || !(factor > 0)) {
		return doc;
	}

	return {
		...doc,
		shapes: doc.shapes.map((shape) =>
			shape.pixels ? { ...shape, pixels: paced(shape.pixels, factor) } : shape,
		),
		animation: {
			...doc.animation,
			duration: doc.animation.duration * factor,
			tracks: doc.animation.tracks.map((track) => ({
				...track,
				keys: track.keys.map((key) => ({ ...key, time: retimed(key.time, factor) })),
			})),
			...retimedClips(doc.animation, factor),
			// What ready-made motions are made from, or they'd be as quick as before once made again.
			...(doc.animation.readyMotions && {
				readyMotions: doc.animation.readyMotions.map((motion) => ({
					...motion,
					length: Math.min(Math.max(motion.length * factor, 0.1), 60),
					startTime: Math.min(motion.startTime * factor, 120),
				})),
			}),
		},
	};
};

/** The document with its loop as long as it takes to play, `by` times as fast as it does. */
export const atOwnSpeed = (doc: TDoc, by = 1): TDoc => {
	const { speed = 1, ...animation } = doc.animation;

	return retimeDoc(speed === 1 ? doc : { ...doc, animation }, 1 / (speed * by));
};
