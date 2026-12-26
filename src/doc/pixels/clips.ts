import type { TDoc } from "../schema";

import { spansOf } from "./frames";
import type { TFrameClip, TPixels } from "./schema";

/**
 * A picture's frames often hold several animations one after another: standing, walking, a jump. Each is
 * a clip, a run of frames with a name, that can be played and exported alone.
 */

/** The frames of a clip, in the picture's order. */
export const framesOfClip = ({ frames }: Pick<TPixels, "frames">, { frameIds }: TFrameClip) => {
	const ids = new Set(frameIds);
	return frames.filter(({ id }) => ids.has(id));
};

/**
 * A picture's clips after its frames changed: each a run still, with what was put inside it. `moved` was
 * taken from its place, so it leaves a clip unless it landed in or beside it; a copy joins what it's a copy of.
 */
export const withClipsKept = (
	pixels: TPixels,
	{ movedId, copy }: { movedId?: string; copy?: { id: string; of: string } } = {},
): TPixels => {
	if (pixels.clips.length === 0) {
		return pixels;
	}
	const clips = pixels.clips.flatMap((clip) => {
		const ids = new Set(clip.frameIds);
		if (copy && ids.has(copy.of)) {
			ids.add(copy.id);
		}
		if (movedId && ids.size > 1) {
			ids.delete(movedId);
		}
		const places = pixels.frames.flatMap(({ id }, i) => (ids.has(id) ? [i] : []));
		let [from, to] = [places[0] ?? 0, places.at(-1) ?? -1];
		if (movedId && clip.frameIds.includes(movedId) && to >= from) {
			// At either end of its own it's still in it.
			from -= pixels.frames[from - 1]?.id === movedId ? 1 : 0;
			to += pixels.frames[to + 1]?.id === movedId ? 1 : 0;
		}
		const run = pixels.frames.slice(from, to + 1);
		return run.length > 0 ? [{ ...clip, frameIds: run.map(({ id }) => id) }] : [];
	});
	return { ...pixels, clips };
};

/** The clips of all the pictures in a document, and when each plays the first time, in its seconds. */
export const clipTimesOf = ({ shapes, animation }: TDoc) =>
	shapes.flatMap(({ pixels }) => {
		if (!pixels || pixels.clips.length === 0) {
			return [];
		}
		const spans = new Map(spansOf(pixels, animation.duration).map((span) => [span.id, span]));
		return pixels.clips.flatMap((clip) => {
			const frames = framesOfClip(pixels, clip);
			const from = spans.get(frames[0]?.id ?? "");
			const to = spans.get(frames.at(-1)?.id ?? "");
			return from && to ? [{ id: clip.id, name: clip.name, start: from.from, end: to.to }] : [];
		});
	});
