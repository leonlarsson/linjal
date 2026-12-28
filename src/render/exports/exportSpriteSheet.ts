import { type TDoc } from "#/doc/schema";

import { canvasToBlob, pixelSizeOf } from "./canvasLimits";
import { type IFrameMaker } from "./exportFrames";
import { defaultFrameRateOf, type IExportOptions } from "./formats";
import { frameCountOf, type ISpan, spanOf, timeOfFrame } from "./spans";

/** How a sprite sheet is laid out: frames left to right, top to bottom. */
export const sheetLayoutOf = (doc: TDoc, span = spanOf(doc)) => {
	const count = frameCountOf(doc, defaultFrameRateOf("spriteSheet", doc), span);
	const columns = Math.ceil(Math.sqrt(count));

	return { count, columns, rows: Math.ceil(count / columns) };
};

export const exportSpriteSheet = async (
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
