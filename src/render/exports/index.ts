import { quantize } from "gifenc";
import type { EncodedPacket } from "mediabunny";

import { retimeDoc } from "#/doc/animation/retime";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { blocksFor } from "#/doc/pixels/blockLoader";
import { rateOfFrames } from "#/doc/pixels/frames";
import { PrintSettingsSchema, type TPrintSettings } from "#/doc/print/paper";
import { withPixelsPerInch } from "#/doc/print/pngSize";
import type { TDoc } from "#/doc/schema";
import { displayListToSvg, type ISvgWidth } from "#/doc/svg/svg";

import { renderToCanvas } from "../canvas/drawCanvas";

import { type IFrameMaker, openFrameMaker } from "./exportFrames";
import {
	framesFor,
	lastingFramesOf,
	mostLoopsOf,
	shareOfFrame,
	type TPlayback,
} from "./exportLoops";
import { type IGifLook, openingLengthOf, type TPixels } from "./exportWork";
import { differentFramesOf, framesToHold, gatherColors } from "./gifFrames";
import { glassAsImage } from "./layerPicture";
import { exportPdf } from "./printExport";

/**
 * Pictures and animations out of a document. Every one of them draws the same display list
 * the editor shows, so what comes out is what was on screen.
 */

export type TExportFormat = "png" | "svg" | "pdf" | "gif" | "video" | "animatedSvg" | "spriteSheet";

export interface IExportFormat {
	id: TExportFormat;
	label: string;
	/** Its name inside a sentence: "Export animated SVG". */
	noun: string;
	description: string;
	extension: string;
	isAnimated: boolean;
	/** Vector formats have no pixels to scale. */
	hasScale: boolean;
	/** The file can hold its loop several times over, for a longer one. */
	canRepeat: boolean;
}

export const EXPORT_FORMATS: IExportFormat[] = [
	{
		id: "png",
		label: "PNG",
		noun: "PNG",
		description: "The frame at the playhead as an image.",
		extension: "png",
		isAnimated: false,
		hasScale: true,
		canRepeat: false,
	},
	{
		id: "svg",
		label: "SVG",
		noun: "SVG",
		description: "The frame at the playhead as vectors. Scales to any size.",
		extension: "svg",
		isAnimated: false,
		hasScale: false,
		canRepeat: false,
	},
	{
		id: "pdf",
		label: "PDF",
		noun: "PDF",
		description: "The frame at the playhead on paper, for a printer or a print shop.",
		extension: "pdf",
		isAnimated: false,
		hasScale: false,
		canRepeat: false,
	},
	{
		id: "gif",
		label: "GIF",
		noun: "GIF",
		description: "The whole loop as an animated image.",
		extension: "gif",
		isAnimated: true,
		hasScale: true,
		canRepeat: true,
	},
	{
		id: "video",
		label: "Video",
		noun: "video",
		description: "The whole loop as MP4 or WebM, up to 60 fps.",
		extension: "mp4",
		isAnimated: true,
		hasScale: true,
		canRepeat: true,
	},
	{
		id: "animatedSvg",
		label: "Animated SVG",
		noun: "animated SVG",
		description: "The whole loop as vectors that play in a browser, as smoothly as the screen can.",
		extension: "svg",
		isAnimated: true,
		hasScale: false,
		canRepeat: false,
	},
	{
		id: "spriteSheet",
		label: "Sprite sheet",
		noun: "sprite sheet",
		description: "Every frame of the loop in one PNG, for game engines.",
		extension: "png",
		isAnimated: true,
		hasScale: true,
		canRepeat: false,
	},
];

/** How closely a video keeps to what's drawn, best first: closer makes a larger file. */
export const VIDEO_QUALITIES = [
	{ id: "best", label: "Best", level: "very-high" },
	{ id: "high", label: "High", level: "high" },
	{ id: "medium", label: "Medium", level: "medium" },
	{ id: "low", label: "Low", level: "low" },
] as const;
export type TVideoQuality = (typeof VIDEO_QUALITIES)[number]["id"];

/** A stretch of the loop, in seconds. */
export interface ISpan {
	start: number;
	end: number;
	/** What the file does at the end of it; it loops if left out. */
	playback?: TPlayback;
}

/** How long a span plays, in seconds. */
export const secondsOf = ({ start, end, playback }: ISpan) =>
	(end - start) * (playback === "backAndForth" ? 2 : 1);

/** A span kept inside the loop and never shorter than a hundredth of a second; the whole loop without one. */
export const spanOf = (doc: TDoc, span?: ISpan): ISpan => {
	const { duration } = doc.animation;

	if (!span) {
		return { start: 0, end: duration };
	}

	const start = Math.min(Math.max(span.start, 0), Math.max(duration - 0.01, 0));
	const end = Math.min(Math.max(span.end, start + 0.01), duration);

	return { start, end, playback: span.playback };
};

export interface IExportOptions {
	format: TExportFormat;
	/** Pixels per document unit, for the formats made of pixels. */
	scale: number;
	/** The moment to draw, for the formats that are one frame. */
	time: number;
	/** The paper a PDF is laid on; A4 if left out. */
	print?: TPrintSettings;
	/** How many of a PNG's pixels go to an inch, which the file then says; if left out it doesn't. */
	pixelsPerInch?: number;
	/** How wide an SVG is in the real world; as many px as the document if left out. */
	svgWidth?: ISvgWidth;
	/** How many frames a second, for the formats that offer a choice; else the document's own. */
	framesPerSecond?: number;
	/** How fast the loop plays, for the formats that move: 0.5 is half speed, and twice as long. */
	speed?: number;
	/** The part of the loop to export, in the document's own seconds; the whole loop if left out. */
	range?: ISpan;
	/** How many times over the file holds its loop, for the formats that can repeat; once if left out. */
	loops?: number;
	/** How closely a video keeps to what's drawn; the best if left out. */
	quality?: TVideoQuality;
	onProgress?: (share: number) => void;
	/** Stops the export where it is: `exportDoc()` then throws, and nothing is made. */
	signal?: AbortSignal;
}

/** A GIF times its frames in hundredths of a second, so these are the only rates it can hold. */
const GIF_FRAME_RATES = [10, 12.5, 20, 25, 100 / 3, 50];
const VIDEO_FRAME_RATES = [24, 30, 60];
/** From few enough to keep a file small. */
const SVG_FRAME_RATES = [12, 15, 24, 30, 60];

/** Whether a GIF can hold a rate: as it is, its frames being whole hundredths of a second long. */
const isGifRate = (rate: number) =>
	rate <= 50 && Math.abs(100 / rate - Math.round(100 / rate)) < 1e-6;

/** The frame rates a format can be made at. Empty for the formats that use the document's own. */
export const frameRatesOf = (format: TExportFormat, doc: TDoc): number[] => {
	const ofFrames = rateOfFrames(doc);

	if (format === "gif") {
		return ofFrames !== null && isGifRate(ofFrames)
			? [...new Set([...GIF_FRAME_RATES, ofFrames])].sort((a, b) => a - b)
			: GIF_FRAME_RATES;
	}

	if (format === "video" || format === "animatedSvg") {
		const own = doc.animation.framesPerSecond;
		const rates = format === "video" ? VIDEO_FRAME_RATES : SVG_FRAME_RATES;
		const besides = format === "animatedSvg" && ofFrames !== null ? [own, ofFrames] : [own];

		return [...new Set([...rates, ...besides])].sort((a, b) => a - b);
	}

	return [];
};

/**
 * The rate a format starts on: the nearest to the document's for a GIF, the smoothest for video,
 * the document's own for the rest. Where only a pixel picture's frames move, one frame of a file is one
 * of those, but for video, which players expect to be smooth.
 */
export const defaultFrameRateOf = (format: TExportFormat, doc: TDoc) => {
	const own = doc.animation.framesPerSecond;
	const ofFrames = rateOfFrames(doc);

	if (ofFrames !== null && format !== "video" && (format !== "gif" || isGifRate(ofFrames))) {
		return ofFrames;
	}

	if (format === "gif") {
		return GIF_FRAME_RATES.reduce((best, rate) =>
			Math.abs(rate - own) < Math.abs(best - own) ? rate : best,
		);
	}

	return format === "video" ? Math.max(...VIDEO_FRAME_RATES, own) : own;
};

/** How many frames one loop has, or a part of it. */
export const frameCountOf = (
	doc: TDoc,
	framesPerSecond = doc.animation.framesPerSecond,
	span = spanOf(doc),
) => framesFor(Math.max(Math.round((span.end - span.start) * framesPerSecond), 1), span.playback);

/** Frames are spread evenly over the span, so a whole loop closes on itself whatever the rate. */
export const timeOfFrame = (span: ISpan, frame: number, count: number) =>
	span.start + shareOfFrame(frame, count, span.playback) * (span.end - span.start);

/** The longest side, in px, of the pictures compared to see whether a loop closes. */
const SEAM_SIZE = 160;

/** How much a picture changes, as a share of all it could, before it reads as a jump. */
const LEAST_JUMP = 0.0007;

/**
 * Whether what's drawn at a span's end is what's drawn at its start, so that it can repeat with
 * no jump. The pictures are compared, not the settings: a part of a loop may close by itself (a
 * pulse that beats twice), and what's out of sight or faded out doesn't matter.
 */
export const closesOnItself = (doc: TDoc, span: ISpan) => {
	if (span.playback === "backAndForth") {
		return true;
	}

	const scale = Math.min(SEAM_SIZE / Math.max(doc.width, doc.height), 1);
	const [first, last] = [span.start, span.end].map((time) => {
		const canvas = renderToCanvas(buildDisplayList(doc, time), scale);

		return canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;
	});

	if (!first || !last) {
		return true;
	}

	// By how much each place changes as well as how many do: a dot that hops from one side to the
	// other counts, a petal's outline a shade off or a window's light changing color doesn't.
	let change = 0;

	for (let i = 0; i < first.length; i += 4) {
		const most = Math.max(
			...[0, 1, 2, 3].map((channel) => Math.abs(first[i + channel] - last[i + channel])),
		);
		change += (most / 255) ** 2;
	}

	return change / (first.length / 4) < LEAST_JUMP;
};

/** Whether this browser can make video at all. */
export const canExportVideo = () => typeof VideoEncoder !== "undefined";

/** What to end the file's name with: video comes out as MP4 or WebM, whichever the browser makes. */
export const fileExtensionOf = (format: IExportFormat, blob: Blob) =>
	blob.type === "video/webm" ? "webm" : format.extension;

/** How long an export works before the page gets a turn, in ms: less than a frame of the screen. */
const TURN = 10;
let lastTurn = 0;

/**
 * Lets the page breathe between frames, so the progress bar moves, the tab doesn't freeze and
 * Cancel can be pressed: an export that was stopped goes no further than this. Small frames share
 * a turn. It waits for a message and not a timer, which a browser holds back for 4 ms each time,
 * and for a second in a tab that isn't in front.
 */
const breathe = async (signal?: AbortSignal) => {
	if (performance.now() - lastTurn > TURN) {
		await new Promise<void>((resolve) => {
			const { port1, port2 } = new MessageChannel();
			port1.onmessage = () => {
				port1.close();
				resolve();
			};
			port2.postMessage(null);
		});
		lastTurn = performance.now();
	}

	signal?.throwIfAborted();
};

/** The largest picture a browser's canvas reliably makes: its longer side, and its pixels in all. */
const MOST_CANVAS_SIDE = 16384;
const MOST_CANVAS_PIXELS = 120_000_000;

/** Whether a browser reliably makes a picture of this size. */
export const fitsInCanvas = (width: number, height: number) =>
	Math.max(width, height) <= MOST_CANVAS_SIDE && width * height <= MOST_CANVAS_PIXELS;

/** How many times larger than this a picture can be before `fitsInCanvas()` says no. */
export const largestInCanvas = (width: number, height: number) =>
	Math.min(
		MOST_CANVAS_SIDE / Math.max(width, height),
		Math.sqrt(MOST_CANVAS_PIXELS / (width * height)),
	);

const canvasToBlob = (canvas: HTMLCanvasElement) =>
	new Promise<Blob>((resolve, reject) => {
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/png");
	});

/** A PNG that says how large it is in the real world, where that's asked for. */
const withResolution = async (png: Blob, pixelsPerInch: number | undefined) => {
	if (pixelsPerInch === undefined) {
		return png;
	}

	const parts = withPixelsPerInch(new Uint8Array(await png.arrayBuffer()), pixelsPerInch);

	return new Blob(parts as Uint8Array<ArrayBuffer>[], { type: "image/png" });
};

/** How large a picture of the document is, in pixels, as `renderToCanvas()` makes it. */
const pixelSizeOf = (doc: TDoc, scale: number) => ({
	width: Math.max(Math.round(doc.width * scale), 1),
	height: Math.max(Math.round(doc.height * scale), 1),
});

/** How large the copies are that a large GIF's colors are looked for in, of the frame itself. */
const COPY_SCALE = 0.25;

/** The byte a GIF ends with. */
const GIF_END = 0x3b;

const exportGif = async (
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
	// How far along it is: a frame drawn counts as one, a small copy or a frame written as less.
	const LESS = 0.3;
	const work = different * (1 + LESS) + others.length * LESS;
	let done = 0;
	const step = (by: number) => {
		done += by;
		onProgress?.(Math.min(done / work, 1));
	};
	// One palette for the whole loop, from a sample of every frame: a palette per frame makes
	// still areas shimmer.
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
	// Every frame is a whole picture, so its bytes can be put in again wherever the same picture
	// comes round.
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
	// Back and forth, the way home: the frames between the two ends, the last first.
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

/** A frame of a film as the encoder gave it, with what it said about it. */
interface IPacket {
	packet: EncodedPacket;
	meta: EncodedVideoChunkMetadata | undefined;
}

/**
 * The loop as a film. The browser's own encoder makes it: MP4 where it can (it plays anywhere),
 * WebM where it can't.
 */
const exportVideo = async (
	doc: TDoc,
	span: ISpan,
	{ scale, onProgress, framesPerSecond, loops = 1, quality = "best", signal }: IExportOptions,
	frames: IFrameMaker,
) => {
	if (!canExportVideo()) {
		throw new Error("no video encoder");
	}

	const {
		BufferTarget,
		CanvasSource,
		EncodedVideoPacketSource,
		getFirstEncodableVideoCodec,
		Mp4OutputFormat,
		Output,
		Quality,
		WebMOutputFormat,
	} = await import("mediabunny");
	const { level } = VIDEO_QUALITIES.find((each) => each.id === quality) ?? VIDEO_QUALITIES[0];
	const rate = framesPerSecond ?? defaultFrameRateOf("video", doc);
	const count = frameCountOf(doc, rate, span);
	// Encoders want even sizes.
	const width = Math.max(Math.round((doc.width * scale) / 2) * 2, 2);
	const height = Math.max(Math.round((doc.height * scale) / 2) * 2, 2);
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");

	if (!ctx) {
		throw new Error("no canvas");
	}

	const choices = [
		{ format: new Mp4OutputFormat(), codecs: ["avc"] as const },
		{ format: new WebMOutputFormat(), codecs: ["vp9", "vp8", "av1"] as const },
	];

	for (const { format, codecs } of choices) {
		const codec = await getFirstEncodableVideoCodec([...codecs], { width, height });

		if (!codec) {
			continue;
		}

		const target = new BufferTarget();
		const output = new Output({ format, target });
		// Each frame as it's encoded, to be put in again for every loop after the first.
		const packets: IPacket[] = [];
		const source = new CanvasSource(canvas, {
			codec,
			quality: new Quality(level),
			onEncodedPacket: (packet, meta) => {
				if (loops > 1) {
					packets.push({ packet, meta });
				}
			},
		});
		output.addVideoTrack(source, { frameRate: rate });
		await output.start();
		const frameLength = secondsOf(span) / lastingFramesOf(count, span.playback);

		try {
			await frames.each(
				"picture",
				count,
				(frame) => ({ time: timeOfFrame(span, frame, count), scale }),
				async (picture, frame) => {
					// Film has no see-through: the background's colour is under everything.
					ctx.fillStyle = doc.background.color.slice(0, 7);
					ctx.fillRect(0, 0, width, height);
					ctx.drawImage(picture, 0, 0, width, height);
					await source.add(frame * frameLength, frameLength);
					onProgress?.((frame + 1) / count);
				},
			);
		} catch (error) {
			// The encoder is let go of, whether it was stopped or failed.
			await output.cancel();
			throw error;
		}

		await output.finalize();
		const whole = loops > 1 ? new BufferTarget() : target;

		if (loops > 1) {
			// The loop starts on a frame that needs none before it, as every film does, so it can
			// follow itself: the frames are only given later times, not drawn or encoded again.
			const longer = new Output({ format, target: whole });
			const repeated = new EncodedVideoPacketSource(codec);
			longer.addVideoTrack(repeated, { frameRate: rate });
			await longer.start();

			for (let loop = 0; loop < loops; loop++) {
				for (const { packet, meta } of packets) {
					const timestamp = packet.timestamp + (loop * count) / rate;
					await repeated.add(packet.clone({ timestamp }), loop === 0 ? meta : undefined);
				}

				await breathe(signal);
			}

			await longer.finalize();
		}

		if (!whole.buffer) {
			throw new Error("no video");
		}

		return new Blob([whole.buffer], { type: format.mimeType.split(";")[0] });
	}

	throw new Error("no video codec");
};

/** Of an animated SVG's progress, what looking at every moment is; writing it down is the rest. */
const LOOKING_SHARE = 0.75;

/** What's drawn is followed from moment to moment and written as motion (`doc/motionSvg`). */
const exportAnimatedSvg = async (
	doc: TDoc,
	span: ISpan,
	{ framesPerSecond, onProgress, signal }: IExportOptions,
	frames: IFrameMaker,
) => {
	const { momentsOf, startMotionSvg } = await import("#/doc/motionSvg");
	const count = frameCountOf(doc, framesPerSecond, { ...span, playback: "loop" });
	const moments = momentsOf(doc, span.start, span.end, count, span.playback === "once");
	const svg = startMotionSvg(secondsOf(span), { title: doc.name, playback: span.playback });
	await frames.each(
		"list",
		moments.length,
		(at) => ({ time: moments[at].time }),
		(list, at) => {
			svg.add(list, moments[at]);
			onProgress?.(((at + 1) / moments.length) * LOOKING_SHARE);
		},
	);
	// None of them has more to do: what's left is the page's.
	frames.close();
	const writing = svg.write();
	let step = writing.next();

	while (!step.done) {
		onProgress?.(LOOKING_SHARE + step.value * (1 - LOOKING_SHARE));
		await breathe(signal);
		step = writing.next();
	}

	return new Blob([step.value], { type: "image/svg+xml" });
};

/** How a sprite sheet is laid out: frames left to right, top to bottom. */
export const sheetLayoutOf = (doc: TDoc, span = spanOf(doc)) => {
	const count = frameCountOf(doc, defaultFrameRateOf("spriteSheet", doc), span);
	const columns = Math.ceil(Math.sqrt(count));

	return { count, columns, rows: Math.ceil(count / columns) };
};

const exportSpriteSheet = async (
	doc: TDoc,
	span: ISpan,
	{ scale, onProgress }: IExportOptions,
	frames: IFrameMaker,
) => {
	const { count, columns, rows } = sheetLayoutOf(doc, span);
	const { width: cellWidth, height: cellHeight } = pixelSizeOf(doc, scale);
	const sheet = document.createElement("canvas");
	sheet.width = cellWidth * columns;
	sheet.height = cellHeight * rows;
	const ctx = sheet.getContext("2d");

	if (!ctx) {
		throw new Error("no canvas");
	}

	await frames.each(
		"picture",
		count,
		(frame) => ({ time: timeOfFrame(span, frame, count), scale }),
		(cell, frame) => {
			ctx.drawImage(cell, (frame % columns) * cellWidth, Math.floor(frame / columns) * cellHeight);
			onProgress?.((frame + 1) / count);
		},
	);

	return canvasToBlob(sheet);
};

type TMovingFormat = "gif" | "video" | "animatedSvg" | "spriteSheet";

/** The formats that move, each put together from its frames as they're made. */
const MOVING: Record<
	TMovingFormat,
	(doc: TDoc, span: ISpan, options: IExportOptions, frames: IFrameMaker) => Promise<Blob>
> = {
	gif: exportGif,
	video: exportVideo,
	animatedSvg: exportAnimatedSvg,
	spriteSheet: exportSpriteSheet,
};

const exportMoving = async (
	doc: TDoc,
	span: ISpan,
	{ format, ...options }: IExportOptions & { format: TMovingFormat },
) => {
	const { width, height } = pixelSizeOf(doc, options.scale);
	const frames = openFrameMaker(doc, {
		frameBytes: format === "animatedSvg" ? 0 : width * height * 4,
		breathe: () => breathe(options.signal),
		signal: options.signal,
	});

	try {
		return await MOVING[format](doc, span, { ...options, format }, frames);
	} finally {
		frames.close();
	}
};

/** The document in a format, as a file's contents. */
export const exportDoc = async (whole: TDoc, options: IExportOptions): Promise<Blob> => {
	await blocksFor(whole);
	// A slower or faster loop is the same document with its loop that much longer or shorter.
	const isAnimated = EXPORT_FORMATS.some((each) => each.id === options.format && each.isAnimated);
	const speed = options.speed ?? 1;
	const doc = isAnimated ? retimeDoc(whole, 1 / speed) : whole;
	// The part to export is picked in the document's own seconds: slowed down, it's that much later.
	const span = spanOf(
		doc,
		options.range && {
			...options.range,
			start: options.range.start / speed,
			end: options.range.end / speed,
		},
	);
	const seconds = secondsOf(span);
	const wanted = span.playback === "once" ? 1 : Math.round(options.loops ?? 1);
	const loops = Math.min(Math.max(wanted, 1), mostLoopsOf(seconds));
	const { format } = options;

	switch (format) {
		case "png":
			return withResolution(
				await canvasToBlob(renderToCanvas(buildDisplayList(doc, options.time), options.scale)),
				options.pixelsPerInch,
			);
		case "svg":
			return new Blob(
				[
					displayListToSvg(buildDisplayList(doc, options.time), {
						title: doc.name,
						width: options.svgWidth,
						drawGlass: glassAsImage,
					}),
				],
				{
					type: "image/svg+xml",
				},
			);
		case "pdf":
			return exportPdf(doc, {
				time: options.time,
				settings: options.print ?? PrintSettingsSchema.parse({}),
				breathe: () => breathe(options.signal),
				onProgress: options.onProgress,
			});
		default:
			return exportMoving(doc, span, { ...options, format, loops });
	}
};
