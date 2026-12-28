import { framesOfClip } from "../pixels/clips";
import { spansOf } from "../pixels/frames";
import { type TDoc } from "../schema";
import { type TAnimationClip } from "../schema/animation";

/**
 * A document's animations with names of their own: parts of its loop that can be played and exported
 * alone. A drawing's are kept as times, as keyframes are. A picture made of pixels names runs of its
 * frames (`pixels/clips.ts`), so those go where the frames go. Whoever shows, plays or exports them asks
 * here, and needn't know which it is.
 */
export interface IClipTimes {
	id: string;
	name: string;
	/** In the document's seconds, inside its loop. */
	start: number;
	end: number;
	/** The picture whose frames it names; null for one of the document's own. */
	shapeId: string | null;
}

/** Shorter than any frame can be: nothing's left to play. */
const NO_TIME = 1e-3;

/** One inside the loop as it is now. What's past its end is kept in the document, as keyframes there are. */
const inLoop = ({ start, end, ...clip }: IClipTimes, duration: number): IClipTimes[] => {
	const to = Math.min(end, duration);

	return to - start > NO_TIME ? [{ ...clip, start, end: to }] : [];
};

export const clipTimesOf = ({ shapes, animation }: Pick<TDoc, "shapes" | "animation">) => {
	const { duration, clips = [] } = animation;

	return [
		...clips.flatMap(({ id, name, start, end }) =>
			inLoop({ id, name, start, end, shapeId: null }, duration),
		),
		...shapes.flatMap(({ id: shapeId, pixels }) => {
			if (!pixels || pixels.clips.length === 0) {
				return [];
			}

			const spans = new Map(spansOf(pixels, duration).map((span) => [span.id, span]));

			return pixels.clips.flatMap((clip) => {
				const frames = framesOfClip(pixels, clip);
				const start = spans.get(frames[0]?.id ?? "")?.from;
				const end = spans.get(frames.at(-1)?.id ?? "")?.to;

				return start === undefined || end === undefined
					? []
					: inLoop({ id: clip.id, name: clip.name, start, end, shapeId }, duration);
			});
		}),
	];
};

/** An animation's clips in a loop that's `factor` times as long; nothing for one that has none. */
export const retimedClips = (
	{ clips }: Pick<TDoc["animation"], "clips">,
	factor: number,
): { clips?: TAnimationClip[] } => {
	const at = (time: number) => Math.min(Math.round(time * factor * 1000) / 1000, 120);

	return clips
		? { clips: clips.map((clip) => ({ ...clip, start: at(clip.start), end: at(clip.end) })) }
		: {};
};

/** A name none of them has yet. */
export const freeClipName = (clips: readonly { name: string }[]) => {
	const names = new Set(clips.map(({ name }) => name));
	let number = 1;

	while (names.has(`Animation ${number}`)) {
		number += 1;
	}

	return `Animation ${number}`;
};
