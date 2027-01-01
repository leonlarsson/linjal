import { retimedClips } from "#/doc/animation/clips";
import { retimed } from "#/doc/animation/retime";
import { keptSpeed } from "#/doc/animation/speed";
import { paced } from "#/doc/pixels/picture/frames";
import type { TDoc } from "#/doc/schema";
import { clamp } from "#/lib/math";

import { SAME_TIME } from "../animating/animate";
import { editor } from "../store/store";

/** How many keyframes sit past the end of the loop, where the playhead can't get to. */
export const keysPastEnd = (doc: TDoc) =>
	doc.animation.tracks.reduce(
		(count, track) =>
			count + track.keys.filter((key) => key.time > doc.animation.duration + SAME_TIME).length,
		0,
	);

/**
 * Sets how long the loop is.
 * With the `lengthStretchesKeys` preference every keyframe keeps its place in the loop.
 * So the whole animation slows down or speeds up.
 */
export const setLoopLength = (seconds: number) => {
	const state = editor();
	const length = clamp(seconds, 0.25, 120);
	const before = state.doc.animation.duration;

	if (length === before) {
		return;
	}

	const stretches = state.preferences.lengthStretchesKeys;
	state.commit(
		(doc) => {
			if (stretches) {
				for (const track of doc.animation.tracks) {
					for (const key of track.keys) {
						key.time = retimed(key.time, length / before);
					}
				}

				for (const shape of doc.shapes) {
					if (shape.pixels) {
						shape.pixels = paced(shape.pixels, length / before);
					}
				}

				Object.assign(doc.animation, retimedClips(doc.animation, length / before));

				for (const motion of doc.animation.readyMotions ?? []) {
					motion.length = clamp((motion.length * length) / before, 0.1, 60);
					motion.startTime = clamp((motion.startTime * length) / before, 0, 120);
				}
			}

			doc.animation.duration = length;
		},
		{ coalesce: "animation-duration" },
	);
	// The playhead keeps its place in the loop too.
	const now = editor();
	now.setTime(stretches ? (now.time * length) / before : now.time);
};

/** Sets how fast the loop plays, with its length and every keyframe as they are. */
export const setSpeed = (speed: number) =>
	editor().commit(
		(doc) => {
			doc.animation.speed = keptSpeed(speed);
		},
		{ coalesce: "animation-speed" },
	);

/** Squeezes every keyframe into the loop, so the last one lands on its end. */
export const fitKeysToLoop = () => {
	const state = editor();
	const { duration, framesPerSecond } = state.doc.animation;
	const last = Math.max(
		...state.doc.animation.tracks.flatMap((track) => track.keys.map((key) => key.time)),
		0,
	);

	if (last <= duration + SAME_TIME) {
		return;
	}

	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			const kept: typeof track.keys = [];

			for (const key of track.keys) {
				key.time = Math.round((key.time / last) * duration * framesPerSecond) / framesPerSecond;

				if (kept.length > 0 && Math.abs(kept[kept.length - 1].time - key.time) < SAME_TIME) {
					kept.pop();
				}

				kept.push(key);
			}

			track.keys = kept;
		}

		Object.assign(doc.animation, retimedClips(doc.animation, duration / last));
	});
};

/** Removes the keyframes past the end of the loop. */
export const deleteKeysPastEnd = () => {
	const state = editor();
	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			track.keys = track.keys.filter((key) => key.time <= doc.animation.duration + SAME_TIME);
		}

		doc.animation.tracks = doc.animation.tracks.filter((track) => track.keys.length > 0);
	});
};

export const stepFrame = (frames: number) => {
	const state = editor();
	const { duration, framesPerSecond } = state.doc.animation;
	const count = Math.round(duration * framesPerSecond);
	const frame = Math.round(state.time * framesPerSecond) + frames;
	state.setPlaying(false);
	state.setTime((((frame % count) + count) % count) / framesPerSecond);
};

export const togglePlaying = () => {
	const state = editor();
	state.setPlaying(!state.isPlaying);
};
