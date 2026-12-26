import { create } from "zustand";

import { newId } from "#/doc/ids";
import { framesOfClip } from "#/doc/pixels/clips";
import type { TFrameClip, TPixels } from "#/doc/pixels/schema";
import { keepOnHotReload } from "#/lib/hot";

import { goToFrame } from "./frames";
import { pickedFramesOf } from "./pickedFrames";
import { changePixels, frameInHand, type TPixelShape } from "./pictures";

/** The clip that's looked at: the frames' preview plays it alone. Null for all the frames. */
export const useClipInHand = keepOnHotReload("clip-in-hand", () =>
	create<{ clipId: string | null }>()(() => ({ clipId: null })),
);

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

const freeNameOf = ({ clips }: TPixels) => {
	const names = new Set(clips.map(({ name }) => name));
	let number = 1;
	while (names.has(`Animation ${number}`)) {
		number += 1;
	}
	return `Animation ${number}`;
};

/** Makes one of the frames picked, from the first of them to the last. */
export const addClip = (shape: TPixelShape) => {
	const { pixels } = shape;
	const picked = new Set(pickedFramesOf(pixels, frameInHand(pixels)));
	const places = pixels.frames.flatMap(({ id }, i) => (picked.has(id) ? [i] : []));
	const clip: TFrameClip = {
		id: newId(),
		name: freeNameOf(pixels),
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
