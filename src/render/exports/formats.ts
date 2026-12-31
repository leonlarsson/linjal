import { rateOfFrames } from "#/doc/pixels/picture/frames";
import { type TPrintSettings } from "#/doc/print/paper";
import { type TDoc } from "#/doc/schema";
import { hidesSvg } from "#/doc/svg/hidesSvg";
import { type ISvgWidth } from "#/doc/svg/svg";

import { type ISpan } from "./spans";

/**
 * Pictures and animations out of a document.
 * Every one of them draws the same display list the editor shows.
 * So what comes out is what was on screen.
 */

export type TExportFormat = "png" | "svg" | "pdf" | "gif" | "video" | "animatedSvg" | "spriteSheet";

export interface IExportFormat {
	id: TExportFormat;
	label: string;
	noun: string;
	description: string;
	extension: string;
	isAnimated: boolean;
	/** Vector formats have no pixels to scale. */
	hasScale: boolean;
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

/** The formats a document is offered in: no SVG where that would only hold a picture. */
export const exportFormatsOf = (doc: TDoc) => {
	const isWithoutSvg = hidesSvg(doc);

	return EXPORT_FORMATS.filter(({ extension }) => extension !== "svg" || !isWithoutSvg);
};

/** How closely a video keeps to what's drawn, best first: closer makes a larger file. */
export const VIDEO_QUALITIES = [
	{ id: "highest", label: "Highest", level: 1.5 },
	{ id: "veryHigh", label: "Very high", level: "very-high" },
	{ id: "high", label: "High", level: "high" },
	{ id: "medium", label: "Medium", level: "medium" },
	{ id: "low", label: "Low", level: "low" },
] as const;

export type TVideoQuality = (typeof VIDEO_QUALITIES)[number]["id"];

export interface IExportOptions {
	format: TExportFormat;
	scale: number;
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
	/** How closely a video keeps to what's drawn; `veryHigh` if left out. */
	quality?: TVideoQuality;
	/** What's heard in a video, as long as the video is. */
	sound?: AudioBuffer;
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
 * The rate a format starts on.
 * Where only a pixel picture's frames move, one frame of a file is one of those.
 * But for video, which players expect to be smooth.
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

/** One of each kind of film there is to make, as small as any that's asked for. */
const VIDEO_CODECS = ["avc1.42001f", "vp8", "vp09.00.10.08", "av01.0.04M.08"];

/** Some browsers have an encoder that knows no kind of film. It's only known once they've been asked. */
let hasVideoCodec = true;

/** Whether this browser can make video at all, as far as that's known (`askForVideo()`). */
export const canExportVideo = () => typeof VideoEncoder !== "undefined" && hasVideoCodec;

/** Asks the browser whether it can make any kind of film, and says so. */
export const askForVideo = async () => {
	if (typeof VideoEncoder === "undefined") {
		return false;
	}

	const answers = await Promise.all(
		VIDEO_CODECS.map((codec) =>
			VideoEncoder.isConfigSupported({ codec, width: 640, height: 360 }).catch(() => null),
		),
	);
	hasVideoCodec = answers.some((answer) => answer?.supported);

	return hasVideoCodec;
};

let makesWebp: boolean | undefined;

/** Whether this browser can make WebP: Safari only shows them. */
export const canMakeWebp = () => {
	if (makesWebp === undefined) {
		const canvas = document.createElement("canvas");
		[canvas.width, canvas.height] = [1, 1];
		makesWebp = canvas.toDataURL("image/webp").startsWith("data:image/webp");
	}

	return makesWebp;
};

/** What to end the file's name with: video comes out as MP4 or WebM, whichever the browser makes. */
export const fileExtensionOf = (format: IExportFormat, blob: Blob) =>
	blob.type === "video/webm" ? "webm" : format.extension;
