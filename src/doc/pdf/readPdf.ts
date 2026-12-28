import { thousandths } from "#/lib/math";

import { GRAY } from "./pdfColors";
import { drawContent, type IDrawing } from "./pdfContent";
import {
	entryOf,
	firstPageOf,
	type IPdfFile,
	numberOf,
	objectsOf,
	resolve,
	streamBytes,
	unpackObjectStreams,
} from "./pdfFile";
import { binaryOf, isDict } from "./pdfValues";

/** The SVG a page makes, how large the page is, and how many things were left out. */
export interface IPdfArtwork {
	svg: string;
	width: number;
	height: number;
	skippedCount: number;
}

/** Whether these bytes are a PDF (as an .ai file saved the usual way is). */
export const isPdf = (bytes: Uint8Array) => binaryOf(bytes.subarray(0, 1024)).includes("%PDF-");

/** The first page's artwork as SVG, or null when the file can't be read as a PDF. */
export const pdfToSvg = async (bytes: Uint8Array): Promise<IPdfArtwork | null> => {
	if (!isPdf(bytes)) {
		return null;
	}

	const text = binaryOf(bytes);
	const file: IPdfFile = { objects: objectsOf(bytes, text) };
	await unpackObjectStreams(file);
	const page = firstPageOf(file);

	if (!page) {
		return null;
	}

	const box = entryOf(file, page, "CropBox") ?? entryOf(file, page, "MediaBox");
	const [x0, y0, x1, y1] =
		Array.isArray(box) && box.length === 4
			? box.map((n) => numberOf(resolve(file, n), 0))
			: [0, 0, 612, 792];
	const left = Math.min(x0, x1);
	const top = Math.max(y0, y1);
	const width = Math.abs(x1 - x0);
	const height = Math.abs(y1 - y0);
	const drawing: IDrawing = { file, page: [1, 0, 0, -1, -left, top], paths: [], skippedCount: 0 };
	const contents = entryOf(file, page, "Contents");
	const parts = (Array.isArray(contents) ? contents : [contents]).map((part) =>
		resolve(file, part),
	);
	let content = "";

	for (const part of parts) {
		if (isDict(part)) {
			const bytes = await streamBytes(file, part);

			if (bytes) {
				content += `${binaryOf(bytes)}\n`;
			}
		}
	}

	await drawContent(
		drawing,
		content,
		entryOf(file, page, "Resources"),
		{
			matrix: [1, 0, 0, 1, 0, 0],
			fillSpace: GRAY,
			strokeSpace: GRAY,
			fill: [0, 0, 0],
			stroke: [0, 0, 0],
			fillAlpha: 1,
			strokeAlpha: 1,
			lineWidth: 1,
			cap: 0,
			join: 0,
			miterLimit: 10,
			dash: [],
			dashOffset: 0,
		},
		0,
	);
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${thousandths(width)}" height="${thousandths(height)}" viewBox="0 0 ${thousandths(width)} ${thousandths(height)}">${drawing.paths.join("")}</svg>`;

	return { svg, width, height, skippedCount: drawing.skippedCount };
};
