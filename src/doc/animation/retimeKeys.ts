import { newId } from "../ids";
import { type TEase, type TKeyframe, type TTrack } from "../schema/animation";

/** Keyframes closer than this are at the same time. */
const SAME_TIME = 1e-6;

/** The first and last time among the picked keyframes of some tracks; null with fewer than two times. */
export const spanOfKeys = (tracks: TTrack[], picked: Set<string>) => {
	const times = tracks.flatMap((track) =>
		track.keys.filter((key) => picked.has(key.id)).map((key) => key.time),
	);

	if (times.length < 2) {
		return null;
	}

	const start = Math.min(...times);
	const end = Math.max(...times);

	return end - start > SAME_TIME ? { start, end } : null;
};

const BACKWARDS: Partial<Record<TEase, TEase>> = { easeIn: "easeOut", easeOut: "easeIn" };

/** A keyframe's way to the next one, as it is when played the other way round. */
const easeBackwards = (key: TKeyframe): Pick<TKeyframe, "ease" | "easeCurve"> => {
	if (key.ease === "custom" && key.easeCurve) {
		const [x1, y1, x2, y2] = key.easeCurve;

		return { ease: "custom", easeCurve: [1 - x2, 1 - y2, 1 - x1, 1 - y1] };
	}

	return { ease: BACKWARDS[key.ease] ?? key.ease, easeCurve: undefined };
};

/**
 * The picked keyframes of a track played backwards over the same stretch of time: the last
 * value comes first, and each way from one keyframe to the next is the old way mirrored.
 */
export const reverseKeys = (track: TTrack, picked: Set<string>, start: number, end: number) => {
	const those = track.keys.filter((key) => picked.has(key.id));

	if (those.length < 2) {
		return;
	}

	const before = those.map((key) => ({ ...key }));
	const count = those.length;
	those.forEach((key, i) => {
		const from = before[count - 1 - i];
		key.time = start + end - from.time;
		key.value = from.value;
		// The way on from here was the way into `from`, which its neighbour before it held.
		// The last one keeps the way on to whatever comes after the stretch.
		const last = before[count - 1];
		const way =
			i < count - 1
				? easeBackwards(before[count - 2 - i])
				: { ease: last.ease, easeCurve: last.easeCurve };
		key.ease = way.ease;

		if (way.easeCurve) {
			key.easeCurve = way.easeCurve;
		} else {
			delete key.easeCurve;
		}
	});
	track.keys.sort((a, b) => a.time - b.time);
};

/**
 * The picked keyframes of a track again and again until the loop's end, each run starting
 * where the one before stopped. Keyframes of the track already in the way give way. Returns
 * the ids of the keyframes made.
 */
export const repeatKeys = (
	track: TTrack,
	picked: Set<string>,
	start: number,
	end: number,
	duration: number,
) => {
	const run = track.keys.filter((key) => picked.has(key.id));
	const length = end - start;

	if (run.length === 0 || length <= SAME_TIME) {
		return [];
	}

	const made: TKeyframe[] = [];

	for (let turn = 1; start + turn * length < duration + SAME_TIME; turn++) {
		for (const key of run) {
			const time = key.time + turn * length;
			// A run's first keyframe lands on the last of the run before: that one stays.
			const isJoin =
				Math.abs(key.time - start) < SAME_TIME &&
				run.some((other) => Math.abs(other.time - end) < SAME_TIME);

			if (time > duration + SAME_TIME || isJoin) {
				continue;
			}

			// Copied as plain data: the keyframe may be a draft of the document being changed.
			const copy: TKeyframe = JSON.parse(JSON.stringify(key));
			made.push({ ...copy, id: newId(), time: Math.min(time, duration) });
		}
	}

	// Where a join was skipped, the keyframe at the run's end leads on as the first one did.
	const first = run.find((key) => Math.abs(key.time - start) < SAME_TIME);

	if (first) {
		for (const key of [...run, ...made]) {
			if (Math.abs(((key.time - start) / length) % 1) < 1e-4 && key.time - start > SAME_TIME) {
				key.ease = first.ease;

				if (first.easeCurve) {
					key.easeCurve = [...first.easeCurve] as TKeyframe["easeCurve"];
				} else {
					delete key.easeCurve;
				}
			}
		}
	}

	const taken = new Set(run.map((key) => key.id));
	track.keys = [
		...track.keys.filter(
			(key) => taken.has(key.id) || key.time <= end + SAME_TIME || key.time > duration + SAME_TIME,
		),
		...made,
	].sort((a, b) => a.time - b.time);

	return made.map((key) => key.id);
};

/**
 * Where keyframes go when one of them is dragged with the others stretching: times scale
 * about the far end of the picked stretch from the grabbed one.
 */
export const stretchedTimes = (
	times: Map<string, number>,
	grabbedTime: number,
	movedBy: number,
): Record<string, number> => {
	const all = [...times.values()];
	const start = Math.min(...all);
	const end = Math.max(...all);
	const anchor = Math.abs(grabbedTime - start) < SAME_TIME ? end : start;
	const reach = grabbedTime - anchor;
	const out: Record<string, number> = {};

	if (Math.abs(reach) < SAME_TIME) {
		for (const [id, time] of times) {
			out[id] = time + movedBy;
		}

		return out;
	}

	// Never through the anchor: the order of the keyframes holds.
	const factor = Math.max((reach + movedBy) / reach, 0.02);

	for (const [id, time] of times) {
		out[id] = anchor + (time - anchor) * factor;
	}

	return out;
};
