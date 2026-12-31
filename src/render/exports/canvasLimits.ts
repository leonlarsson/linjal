import { withPixelsPerInch } from "#/doc/print/pngSize";
import { type TDoc } from "#/doc/schema";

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

export const canvasToBlob = (canvas: HTMLCanvasElement, type = "image/png", quality?: number) =>
	new Promise<Blob>((resolve, reject) => {
		canvas.toBlob(
			(blob) => (blob?.type === type ? resolve(blob) : reject(new Error("no picture"))),
			type,
			quality,
		);
	});

export const withResolution = async (png: Blob, pixelsPerInch: number | undefined) => {
	if (pixelsPerInch === undefined) {
		return png;
	}

	const parts = withPixelsPerInch(new Uint8Array(await png.arrayBuffer()), pixelsPerInch);

	return new Blob(parts as Uint8Array<ArrayBuffer>[], { type: "image/png" });
};

/** How large a picture of the document is, in pixels, as `renderToCanvas()` makes it. */
export const pixelSizeOf = (doc: TDoc, scale: number) => ({
	width: Math.max(Math.round(doc.width * scale), 1),
	height: Math.max(Math.round(doc.height * scale), 1),
});

export const COPY_SCALE = 0.25;
