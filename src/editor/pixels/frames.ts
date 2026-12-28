import { create } from "zustand";

import { docMoves } from "#/doc/animation/pose";
import { newId } from "#/doc/ids";
import { withFullTurn } from "#/doc/pixels/blockFrames";
import { blocksHere } from "#/doc/pixels/blockLoader";
import { withClipsKept } from "#/doc/pixels/clips";
import {
	loopFor,
	spansOf,
	USUAL_SECONDS,
	withFrameAdded,
	withFrames,
	withOwnSheet,
} from "#/doc/pixels/frames";
import { isBlockLayer, type TPaintLayer, type TPixels } from "#/doc/pixels/schema";
import type { TDoc } from "#/doc/schema";
import { keepOnHotReload } from "#/lib/hot";

import { editor } from "../store/store";

import { numbersOf, pickedBlocks } from "./blocks";
import { commitPixels } from "./live";
import { pixelOptions } from "./options";
import { pickedFramesOf } from "./pickedFrames";
import {
	frameInHand,
	layerInHand,
	newPicture,
	paintLayerFor,
	pictureInHand,
	type TPixelShape,
} from "./pictures";

/**
 * The frames of the picture that's drawn on. The one that's worked on is the one at the playhead, so
 * going to a frame moves the playhead there.
 */

/** Whether the frames next to the one drawn on show faintly behind it. */
export const useOnionSkin = keepOnHotReload("onion-skin", () =>
	create<{ showsBefore: boolean; showsAfter: boolean }>()(() => ({
		showsBefore: true,
		showsAfter: false,
	})),
);

/** The shortest loop that's made for a picture's own frames. */
const SHORTEST_LOOP = 0.25;

/** Whether anything but this picture's frames moves in a document. */
const movesOtherwise = (doc: TDoc, shapeId: string) =>
	docMoves({ ...doc, shapes: doc.shapes.filter(({ id }) => id !== shapeId) }) ||
	docMoves({
		...doc,
		shapes: doc.shapes
			.filter(({ id }) => id === shapeId)
			.map((shape) => ({ ...shape, pixels: undefined })),
	});

export const goToFrame = ({ pixels }: Pick<TPixelShape, "pixels">, frameId: string) => {
	const state = editor();
	const { duration, framesPerSecond } = state.doc.animation;
	const span = spansOf(pixels, duration).find(({ id }) => id === frameId);

	if (!span) {
		return;
	}

	state.setPlaying(false);
	// On one of the document's frames where one falls inside it.
	const whole = Math.ceil(span.from * framesPerSecond - 1e-4) / framesPerSecond;

	if (whole < span.to) {
		state.setTime(whole);
	} else {
		state.setTimeBetweenFrames((span.from + span.to) / 2);
	}
};

/** Other frames for a picture. While nothing else moves, the loop is as long as they are. */
const changeFrames = (shape: TPixelShape, next: TPixels, frameId: string, coalesce?: string) => {
	const isAlone = !movesOtherwise(editor().doc, shape.id);
	commitPixels({ shape, isNew: !editor().doc.shapes.some(({ id }) => id === shape.id) }, next, {
		coalesce,
		also: ({ animation }) => {
			if (isAlone && next.frames.length > 1) {
				animation.duration = Math.min(loopFor(next, SHORTEST_LOOP), 120);
			}
		},
	});
	goToFrame({ pixels: next }, frameId);
};

export const shapeHere = () => pictureInHand(editor());

/** A new frame after the one in hand: the same, or with nothing on the layer that's drawn on. */
export const addFrame = (isEmpty = false) => {
	const inHand = shapeHere();
	const shape = inHand ?? newPicture(editor().doc);
	const onto = layerInHand(shape.pixels, pixelOptions().layerId);
	// With a layer of blocks in hand it's they that go on from here, and nothing is to be drawn.
	const { pixels, layer } =
		onto && isBlockLayer(onto)
			? { pixels: shape.pixels, layer: undefined }
			: paintLayerFor(shape.pixels, pixelOptions().layerId);
	const { next, frameId } = withFrameAdded(pixels, frameInHand(pixels), layer?.id, isEmpty);

	if (layer) {
		pixelOptions().set({ layerId: layer.id });
	}

	const copy = { id: frameId, of: frameInHand(pixels) };
	changeFrames(shape, withClipsKept(next, { copy }), frameId);

	if (!inHand) {
		editor().select({ shapeIds: [shape.id] });
	}
};

/** With fewer frames than this a whole turn is a few jumps, so it's given as many as it looks well in. */
const FEWEST_FOR_TURN = 8;
const FRAMES_OF_TURN = 24;

/** How many frames a whole turn takes in a picture: those it has, or as many as are added for it. */
export const framesForTurn = ({ frames }: TPixels) =>
	frames.length < FEWEST_FOR_TURN ? FRAMES_OF_TURN : frames.length;

/** The picked blocks that can be turned go once round over all the frames, with more of them where there are few. */
export const turnAllRound = () => {
	const kit = blocksHere();
	const { shape, blocks } = pickedBlocks();

	if (!kit || !shape) {
		return;
	}

	const { pixels } = shape;
	const picked = new Set(blocks.map(({ id }) => id));
	const { seconds } = pixels.frames[pixels.frames.length - 1];
	const added = Array.from({ length: framesForTurn(pixels) - pixels.frames.length }, () => ({
		id: newId(),
		seconds,
	}));
	const frames = [...pixels.frames, ...added];
	const layers = pixels.layers.map((layer) =>
		isBlockLayer(layer)
			? {
					...layer,
					blocks: layer.blocks.map((placed) => {
						const turn = picked.has(placed.id)
							? numbersOf(kit, placed).find(({ id }) => id === "turn")
							: undefined;

						return turn ? withFullTurn(placed, frames, turn) : placed;
					}),
				}
			: layer,
	);
	changeFrames(shape, { ...pixels, frames, layers }, frames[0].id);
};

/** Deletes the frame in hand, and those picked with it; one always stays. */
export const removeFrame = () => {
	const shape = shapeHere();

	if (!shape) {
		return;
	}

	const { frames } = shape.pixels;
	const picked = new Set(pickedFramesOf(shape.pixels, frameInHand(shape.pixels)));
	const kept = frames.filter(({ id }) => !picked.has(id));

	if (kept.length === 0) {
		return;
	}

	const at = frames.findIndex(({ id }) => picked.has(id));
	changeFrames(shape, withClipsKept(withFrames(shape.pixels, kept)), kept[Math.max(at - 1, 0)].id);
};

/** Moves a frame to another place in the row. */
export const moveFrame = (frameId: string, to: number) => {
	const shape = shapeHere();
	const frame = shape?.pixels.frames.find(({ id }) => id === frameId);

	if (!shape || !frame || shape.pixels.frames[to] === frame || to < 0) {
		return;
	}

	const frames = shape.pixels.frames.filter(({ id }) => id !== frameId);
	frames.splice(to, 0, frame);
	const next = withClipsKept(withFrames(shape.pixels, frames), { movedId: frameId });
	changeFrames(shape, next, frameId);
};

/** How long a frame shows, and those picked with it; of all of them, when `isAll`. */
export const setFrameSeconds = (frameId: string, seconds: number, isAll = false) => {
	const shape = shapeHere();

	if (shape) {
		const picked = new Set(pickedFramesOf(shape.pixels, frameId));
		const frames = shape.pixels.frames.map((frame) =>
			isAll || picked.has(frame.id) ? { ...frame, seconds: seconds || USUAL_SECONDS } : frame,
		);
		changeFrames(
			shape,
			{ ...shape.pixels, frames },
			frameId,
			`pixels:${shape.id}:frame ${frameId}`,
		);
	}
};

/** Has the layer in hand hold the drawing before, or have one of its own in the frame in hand. */
export const setOwnSheet = (shape: TPixelShape, layer: TPaintLayer, isOwn: boolean) => {
	const frameId = frameInHand(shape.pixels);
	changeFrames(shape, withOwnSheet(shape.pixels, layer, frameId, isOwn), frameId);
};

/** To the next frame of the picture in hand, or the one before; false when it has just one. */
export const stepPixelFrame = (by: 1 | -1) => {
	const shape = editor().isInPixels ? shapeHere() : null;
	const frames = shape?.pixels.frames ?? [];

	if (!shape || frames.length < 2) {
		return false;
	}

	const at = frames.findIndex(({ id }) => id === frameInHand(shape.pixels));
	goToFrame(shape, frames[(at + by + frames.length) % frames.length].id);

	return true;
};
