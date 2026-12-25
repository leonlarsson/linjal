import { newId } from "../ids";
import type { TDoc } from "../schema";

import { isPaintLayer, sheetAt, type TPaintLayer, type TPixelFrame, type TPixels } from "./schema";

/**
 * A picture's frames in time. They play on their own, a whole number of times in the document's
 * loop, so a picture that's one step of something never jumps where the loop starts over.
 */

/** How long a new frame shows: an eighth of a second, which falls on whole frames at 24 a second. */
export const USUAL_SECONDS = 0.125;

const secondsOf = ({ frames }: TPixels) =>
	frames.reduce((total, { seconds }) => total + seconds, 0);

/** How many times the frames play in a loop, and how long each of those comes out at. */
export const lapsOf = (pixels: TPixels, duration: number) => {
	const seconds = secondsOf(pixels);
	const count = Math.max(1, Math.round(duration / seconds));
	return { count, seconds: duration / count, pace: duration / count / seconds };
};

/** A picture whose frames show that much longer or shorter. */
export const paced = (pixels: TPixels, factor: number): TPixels =>
	pixels.frames.length === 1
		? pixels
		: {
				...pixels,
				frames: pixels.frames.map((frame) => ({
					...frame,
					seconds: Math.min(Math.max(frame.seconds * factor, 0.01), 60),
				})),
			};

/** When each frame begins and ends in the first lap, in the document's seconds. */
export const spansOf = (pixels: TPixels, duration: number) => {
	const { pace } = lapsOf(pixels, duration);
	let at = 0;
	return pixels.frames.map(({ id, seconds }) => {
		const from = at;
		at += seconds * pace;
		return { id, from, to: at };
	});
};

/** So a moment that's a hair short of where a frame begins is in that frame. */
const A_HAIR = 1e-6;

/** Which frame shows at a moment. */
export const frameAt = (pixels: TPixels, time: number, duration: number): string => {
	const { frames } = pixels;
	if (frames.length === 1) {
		return frames[0].id;
	}
	const lap = lapsOf(pixels, duration).seconds;
	const into = (((time + A_HAIR) % lap) + lap) % lap;
	return (spansOf(pixels, duration).find(({ to }) => into < to) ?? frames[0]).id;
};

/** A length for the loop in which the frames play at just their own pace: once, or as often as fits. */
export const loopFor = (pixels: TPixels, least: number) => {
	const seconds = secondsOf(pixels);
	return Number((seconds * Math.max(1, Math.ceil(least / seconds - A_HAIR))).toFixed(4));
};

const greatestShared = (a: number, b: number): number => (b === 0 ? a : greatestShared(b, a % b));

/**
 * The fewest frames a second that hold a drawing whose only motion is one picture's frames: one for
 * each where they show as long as each other, else one for each stretch they all last a whole number
 * of. Null where anything else moves, which has to be drawn as often as ever.
 */
export const rateOfFrames = ({ shapes, groups, animation }: TDoc): number | null => {
	const shown = shapes.filter(({ isHidden }) => !isHidden);
	const isMoved = [...shown, ...groups].some(
		({ effects, follow }) => follow !== null || effects.some(({ enabled }) => enabled),
	);
	const moving = shown.flatMap(({ pixels }) =>
		pixels && pixels.frames.length > 1 ? [pixels] : [],
	);
	if (isMoved || animation.tracks.length > 0 || moving.length !== 1) {
		return null;
	}
	const [pixels] = moving;
	const step = pixels.frames
		.map(({ seconds }) => Math.round(seconds * 1000))
		.reduce(greatestShared);
	return 1000 / (step * lapsOf(pixels, animation.duration).pace);
};

/**
 * A picture with other frames, or the same in another order. Each goes on showing what it showed:
 * where a layer had none of its own there and what came before it is another now, it's given one.
 */
export const withFrames = (pixels: TPixels, frames: TPixelFrame[]): TPixels => ({
	...pixels,
	frames,
	layers: pixels.layers.map((layer) => {
		if (!isPaintLayer(layer)) {
			return layer;
		}
		const sheets: TPaintLayer["sheets"] = [];
		let shown: TPaintLayer["sheets"][number]["paint"] | null = null;
		for (const { id } of frames) {
			const own = layer.sheets.find(({ frameId }) => frameId === id);
			const isKnown = pixels.frames.some((one) => one.id === id);
			const was = own ?? (isKnown ? sheetAt(pixels, layer, id) : null);
			if (own || (was && was.paint !== shown)) {
				sheets.push({ ...was, frameId: id, paint: was?.paint ?? [] });
				shown = was?.paint ?? null;
			}
		}
		return { ...layer, sheets };
	}),
});

/** What a layer has in a frame that's its own to draw on, from here on. */
const withSheet = (
	pixels: TPixels,
	layerId: string | undefined,
	frameId: string,
	paint: TPaintLayer["sheets"][number]["paint"],
): TPixels => ({
	...pixels,
	layers: pixels.layers.map((layer) =>
		layer.id === layerId && isPaintLayer(layer)
			? {
					...layer,
					sheets: [
						...layer.sheets.filter((sheet) => sheet.frameId !== frameId),
						{ frameId, paint },
					],
				}
			: layer,
	),
});

/**
 * A frame after another, with the same length. On the layer that's drawn on it has a drawing of its
 * own, the same as there or empty; the other layers hold theirs, so a background is drawn once.
 */
export const withFrameAdded = (
	pixels: TPixels,
	afterId: string,
	layerId: string | undefined,
	isEmpty = false,
) => {
	const at = pixels.frames.findIndex(({ id }) => id === afterId);
	const after = pixels.frames[at] ?? pixels.frames[pixels.frames.length - 1];
	const frame: TPixelFrame = { id: newId(), seconds: after.seconds };
	const next = pixels.frames[at + 1];
	const layer = pixels.layers.find(({ id }) => id === layerId);
	const isPaint = layer !== undefined && isPaintLayer(layer);
	const paint = (isPaint && !isEmpty && sheetAt(pixels, layer, after.id)?.paint) || [];
	const frames = [...pixels.frames];
	frames.splice(at + 1, 0, frame);
	// The one after it holds what it held, which isn't the new one's.
	const kept =
		isPaint && next && !layer.sheets.some(({ frameId }) => frameId === next.id)
			? withSheet(pixels, layerId, next.id, sheetAt(pixels, layer, next.id)?.paint ?? [])
			: pixels;
	return { frameId: frame.id, next: withSheet({ ...kept, frames }, layerId, frame.id, paint) };
};

/** Whether a layer has a drawing of its own in a frame, or holds the one before. */
export const hasOwnSheet = (layer: TPaintLayer, frameId: string) =>
	layer.sheets.some((sheet) => sheet.frameId === frameId);

/** Gives a layer a drawing of its own in a frame, a copy of the one it holds there; or takes it away. */
export const withOwnSheet = (
	pixels: TPixels,
	layer: TPaintLayer,
	frameId: string,
	isOwn: boolean,
): TPixels => {
	if (isOwn) {
		return withSheet(pixels, layer.id, frameId, sheetAt(pixels, layer, frameId)?.paint ?? []);
	}
	return {
		...pixels,
		layers: pixels.layers.map((one) =>
			one.id === layer.id && isPaintLayer(one)
				? { ...one, sheets: one.sheets.filter((sheet) => sheet.frameId !== frameId) }
				: one,
		),
	};
};
