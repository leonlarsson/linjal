import { create } from "zustand";

import { clipTimesOf, freeClipName } from "#/doc/animation/clips";
import { newId } from "#/doc/ids";
import { keepOnHotReload } from "#/lib/hot";

import { useEditor } from "../store/store";

/** The animation that's looked at, a drawing's or a picture's: Play plays it alone. Null for the whole loop. */
export const useClipInHand = keepOnHotReload("clip-in-hand", () =>
	create<{ clipId: string | null }>()(() => ({ clipId: null })),
);

const animation = () => useEditor.getState().doc.animation;
const oneFrame = () => 1 / animation().framesPerSecond;
const onFrame = (time: number) =>
	Math.round(Math.round(time / oneFrame()) * oneFrame() * 1000) / 1000;

/** When the animation in hand plays; null for the whole loop. */
export const clipTimesInHand = () => {
	const { clipId } = useClipInHand.getState();

	return clipId === null
		? null
		: (clipTimesOf(useEditor.getState().doc).find(({ id }) => id === clipId) ?? null);
};

/** Takes one in hand, and the playhead to where it starts unless it's in it already. */
export const pickClip = (clipId: string | null) => {
	useClipInHand.setState({ clipId });
	const clip = clipTimesInHand();
	const { time, setTime } = useEditor.getState();

	if (clip && (time < clip.start || time >= clip.end)) {
		setTime(clip.start);
	}
};

/** From the first to the last of the selected keyframes; null where they're all at one moment. */
const spanOfSelectedKeys = () => {
	const picked = new Set(useEditor.getState().selectedKeyIds);
	const times = animation().tracks.flatMap(({ keys }) =>
		keys.flatMap(({ id, time }) => (picked.has(id) ? [time] : [])),
	);
	const [start, end] = [Math.min(...times), Math.max(...times)];

	return end - start >= oneFrame() - 1e-6 ? { start, end } : null;
};

/** Makes one: around the keyframes selected, else from the playhead to the next one's start or the loop's end. */
export const addClip = () => {
	const { commit, time } = useEditor.getState();
	const { duration, clips = [] } = animation();
	const from = onFrame(Math.min(time, duration));
	const start = from > duration - oneFrame() ? 0 : from;
	const next = clips.map((clip) => clip.start).filter((at) => at > start + 1e-6);
	const span = spanOfSelectedKeys() ?? { start, end: Math.min(duration, ...next) };
	const id = newId();
	const name = freeClipName(clipTimesOf(useEditor.getState().doc));
	commit((doc) => {
		doc.animation.clips = [...(doc.animation.clips ?? []), { id, name, ...span }];
	});
	pickClip(id);
};

export const renameClip = (clipId: string, name: string) =>
	useEditor.getState().commit((doc) => {
		for (const clip of doc.animation.clips ?? []) {
			clip.name = clip.id === clipId ? name : clip.name;
		}
	});

/** Takes the name off; the keyframes stay. */
export const removeClip = (clipId: string) => {
	useEditor.getState().commit((doc) => {
		const kept = (doc.animation.clips ?? []).filter(({ id }) => id !== clipId);
		doc.animation.clips = kept.length > 0 ? kept : undefined;
	});
	useClipInHand.setState({ clipId: null });
};

/**
 * Moves where one starts or ends, or both, on whole frames: at least one long, and inside the loop. All
 * that's done in one drag, by its name, is one step of undo.
 */
export const setClipTimes = (
	clipId: string,
	times: { start?: number; end?: number },
	drag?: string,
) => {
	const { duration, clips = [] } = animation();
	const clip = clips.find(({ id }) => id === clipId);

	if (!clip) {
		return;
	}

	const least = oneFrame();
	let { start, end } = { ...clip, ...times };

	if (times.start !== undefined && times.end !== undefined) {
		// Moved as it is, it keeps its length at either end of the loop.
		const length = Math.min(end - start, duration);
		start = onFrame(Math.min(Math.max(start, 0), duration - length));
		end = start + length;
	} else if (times.start !== undefined) {
		start = onFrame(Math.min(Math.max(start, 0), end - least));
	} else {
		end = onFrame(Math.min(Math.max(end, start + least), duration));
	}

	if (start !== clip.start || end !== clip.end) {
		useEditor.getState().commit(
			(doc) => {
				for (const one of doc.animation.clips ?? []) {
					if (one.id === clipId) {
						one.start = start;
						one.end = end;
					}
				}
			},
			drag ? { coalesce: `clip-times:${drag}` } : undefined,
		);
	}
};
