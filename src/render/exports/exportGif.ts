import { quantize } from "gifenc";

import { type TDoc } from "#/doc/schema";

import { COPY_SCALE, pixelSizeOf } from "./canvasLimits";
import { type IFrameMaker } from "./exportFrames";
import { type IGifLook, openingLengthOf, type TPixels } from "./exportWork";
import { defaultFrameRateOf, type IExportOptions } from "./formats";
import { differentFramesOf, framesToHold, gatherColors } from "./gifFrames";
import { frameCountOf, type ISpan, timeOfFrame } from "./spans";

const GIF_END = 0x3b;

export const exportGif = async (
	doc: TDoc,
	span: ISpan,
	{ scale, onProgress, framesPerSecond, loops = 1, signal }: IExportOptions,
	frames: IFrameMaker,
) => {
	// Each frame stays up a whole number of hundredths of a second.
	const hundredths = Math.max(
		Math.round(100 / (framesPerSecond ?? defaultFrameRateOf("gif", doc))),
		2,
	);
	const count = frameCountOf(doc, 100 / hundredths, span);
	const seeThrough = doc.background.isTransparent;
	const format = seeThrough ? "rgba4444" : "rgb565";
	const different = differentFramesOf(count, span.playback === "backAndForth");
	const { width, height } = pixelSizeOf(doc, scale);
	const timeOf = (frame: number) => timeOfFrame(span, frame, count);
	const toHold = [...framesToHold(different, width * height * 4)];
	const isHeld = new Set(toHold);
	const others = Array.from({ length: different }, (_, frame) => frame).filter(
		(frame) => !isHeld.has(frame),
	);
	const perFrame = Math.max(Math.floor(400_000 / toHold.length), 2_000);
	const everySoMany = (pixels: TPixels) =>
		Math.max(Math.floor((pixels.width * pixels.height) / perFrame), 1);
	const held = new Map<number, TPixels>();
	const LESS = 0.3;
	const work = different * (1 + LESS) + others.length * LESS;
	let done = 0;
	const step = (by: number) => {
		done += by;
		onProgress?.(Math.min(done / work, 1));
	};
	// One palette for the whole loop, from a sample of every frame.
	// A palette per frame makes still areas shimmer.
	const colors = gatherColors();
	await frames.each(
		"pixels",
		toHold.length,
		(at) => ({ time: timeOf(toHold[at]), scale }),
		(pixels, at) => {
			held.set(toHold[at], pixels);
			colors.addFrame(pixels.data, everySoMany(pixels));
			step(1);
		},
	);
	await frames.each(
		"pixels",
		others.length,
		(at) => ({ time: timeOf(others[at]), scale: scale * COPY_SCALE }),
		(copy) => {
			colors.addCopy(copy.data, everySoMany(copy));
			step(LESS);
		},
	);
	const palette = quantize(colors.pixels(), 256, { format, oneBitAlpha: seeThrough });
	const look: IGifLook = {
		palette,
		format,
		delay: hundredths * 10,
		repeats: span.playback !== "once",
		clearIndex: seeThrough ? palette.findIndex((color) => color[3] === 0) : -1,
	};
	// Every frame is a whole picture.
	// So its bytes can be put in again wherever the same picture comes round.
	const out: Uint8Array<ArrayBuffer>[] = [];
	await frames.each(
		"gifFrame",
		different,
		(frame) => {
			const pixels = held.get(frame) ?? null;
			held.delete(frame);

			return { time: timeOf(frame), scale, look, pixels, isFirst: frame === 0 };
		},
		(bytes, frame) => {
			out.push(bytes);
			step(isHeld.has(frame) ? LESS : 1 + LESS);
		},
	);
	onProgress?.(1);
	signal?.throwIfAborted();
	const openingLength = openingLengthOf(out[0], look.repeats);
	const opening = out[0].subarray(0, openingLength);
	// Without what a GIF opens with, so the loops after it can start on it too.
	out[0] = out[0].subarray(openingLength);
	const home = Array.from({ length: count - different }, (_, i) => out[different - 2 - i]);

	return new Blob(
		[
			opening,
			...Array.from({ length: loops }, () => [...out, ...home]).flat(),
			new Uint8Array([GIF_END]),
		],
		{ type: "image/gif" },
	);
};
