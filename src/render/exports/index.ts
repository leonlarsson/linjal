import { atOwnSpeed } from "#/doc/animation/retime";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { blocksFor } from "#/doc/pixels/block/blockLoader";
import { PrintSettingsSchema } from "#/doc/print/paper";
import { type TDoc } from "#/doc/schema";
import { displayListToSvg } from "#/doc/svg/svg";

import { renderToCanvas } from "../canvas/drawCanvas";

import { breathe } from "./breathe";
import { canvasToBlob, pixelSizeOf, withResolution } from "./canvasLimits";
import { exportAnimatedSvg } from "./exportAnimatedSvg";
import { type IFrameMaker, openFrameMaker } from "./exportFrames";
import { exportGif } from "./exportGif";
import { mostLoopsOf } from "./exportLoops";
import { exportSpriteSheet } from "./exportSpriteSheet";
import { exportVideo } from "./exportVideo";
import { EXPORT_FORMATS, type IExportOptions } from "./formats";
import { glassAsImage } from "./layerPicture";
import { exportPdf } from "./printExport";
import { type ISpan, secondsOf, spanOf } from "./spans";

type TMovingFormat = "gif" | "video" | "animatedSvg" | "spriteSheet";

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
	const isAnimated = EXPORT_FORMATS.some((each) => each.id === options.format && each.isAnimated);
	const speed = (options.speed ?? 1) * (whole.animation.speed ?? 1);
	const doc = isAnimated ? atOwnSpeed(whole, options.speed) : whole;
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
