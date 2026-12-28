import { pngChunk } from "../look/grain";

import { MM_PER_INCH } from "./paper";

/** What every PNG starts with. */
const SIGNATURE_LENGTH = 8;

/**
 * A PNG that says how many of its pixels go to an inch, in pieces to make a file of. A program
 * that prints then opens it at its real size, where without it one picture is as good as any
 * other of as many pixels. The picture itself isn't touched.
 */
export const withPixelsPerInch = (png: Uint8Array, pixelsPerInch: number): Uint8Array[] => {
	const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
	const typeAt = (at: number) => String.fromCharCode(...png.subarray(at + 4, at + 8));
	const endOf = (at: number) => at + 12 + view.getUint32(at);
	// Kept in whole pixels to a metre: 300 to an inch is 11811, which programs show as 300.
	const perMetre = Math.round((pixelsPerInch * 1000) / MM_PER_INCH);
	const said = new Uint8Array(9);
	const saidView = new DataView(said.buffer);
	saidView.setUint32(0, perMetre);
	saidView.setUint32(4, perMetre);
	said[8] = 1;
	// Right after the header, and in place of one that's there: a file has no more than one, and
	// it comes before the pixels.
	const headerEnd = endOf(SIGNATURE_LENGTH);
	const parts = [png.subarray(0, headerEnd), pngChunk("pHYs", said)];
	let at = headerEnd;

	while (at < png.length && typeAt(at) !== "IDAT") {
		if (typeAt(at) !== "pHYs") {
			parts.push(png.subarray(at, endOf(at)));
		}

		at = endOf(at);
	}

	return [...parts, png.subarray(at)];
};
