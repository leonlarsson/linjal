import { clipTimesOf, freeClipName } from "#/doc/animation/clips";
import { newId } from "#/doc/ids";
import { framesOfClip } from "#/doc/pixels/picture/clips";
import type { TFrameClip, TPixels } from "#/doc/pixels/schema";

import { useClipInHand } from "../animating/clips";
import { useEditor } from "../store/store";

import { goToFrame } from "./frames";
import { pickedFramesOf } from "./pickedFrames";
import { changePixels, frameInHand, type TPixelShape } from "./pictures";

export const clipInHand = ({ clips }: TPixels, clipId = useClipInHand.getState().clipId) =>
	clips.find(({ id }) => id === clipId) ?? null;

/** Takes a clip in hand and goes to its first frame, unless one of its own shows already. */
export const pickClip = (shape: TPixelShape, clipId: string | null) => {
	useClipInHand.setState({ clipId });
	const clip = clipInHand(shape.pixels, clipId);
	const frames = clip ? framesOfClip(shape.pixels, clip) : [];

	if (frames.length > 0 && !frames.some(({ id }) => id === frameInHand(shape.pixels))) {
		goToFrame(shape, frames[0].id);
	}
};

/** Makes one of the frames picked, from the first of them to the last. */
export const addClip = (shape: TPixelShape) => {
	const { pixels } = shape;
	const picked = new Set(pickedFramesOf(pixels, frameInHand(pixels)));
	const places = pixels.frames.flatMap(({ id }, i) => (picked.has(id) ? [i] : []));
	const clip: TFrameClip = {
		id: newId(),
		name: freeClipName(clipTimesOf(useEditor.getState().doc)),
		frameIds: pixels.frames.slice(places[0], (places.at(-1) ?? 0) + 1).map(({ id }) => id),
	};
	changePixels(shape.id, ({ clips }) => {
		clips.push(clip);
	});
	useClipInHand.setState({ clipId: clip.id });
};

export const renameClip = (shape: TPixelShape, clipId: string, name: string) =>
	changePixels(shape.id, ({ clips }) => {
		for (const clip of clips) {
			clip.name = clip.id === clipId ? name : clip.name;
		}
	});

/** Takes the name off; its frames stay. */
export const removeClip = (shape: TPixelShape, clipId: string) => {
	changePixels(shape.id, (now) => {
		now.clips = now.clips.filter(({ id }) => id !== clipId);
	});
	useClipInHand.setState({ clipId: null });
};
