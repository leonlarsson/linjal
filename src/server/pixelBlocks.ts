import { pngOf } from "#/doc/grain";
import { pictureOf, rgbaOf } from "#/doc/pixels/draw";
import { newPixels, PlacedBlockSchema, type TPixels } from "#/doc/pixels/schema";

/** The largest side of a picture that's sent, in px. */
const MOST_ACROSS = 1600;

/** A pixel picture as a PNG, each of its pixels a whole number of the PNG's, as many as asked or fit. */
export const pngOfPixels = (pixels: TPixels, scale: number, frameId?: string) => {
	const picture = pictureOf(pixels, frameId);
	const data = rgbaOf(picture);
	const { width, height } = picture;
	const most = Math.floor(MOST_ACROSS / Math.max(width, height));
	const by = Math.max(1, Math.min(Math.round(scale) || 1, most));
	if (by === 1) {
		return pngOf(data, width, height);
	}
	const large = new Uint8ClampedArray(width * by * height * by * 4);
	const from = new Uint32Array(data.buffer);
	const to = new Uint32Array(large.buffer);
	for (let y = 0; y < height * by; y++) {
		const row = Math.floor(y / by) * width;
		for (let x = 0; x < width * by; x++) {
			to[y * width * by + x] = from[row + Math.floor(x / by)];
		}
	}
	return pngOf(large, width * by, height * by);
};

export const pngAnswer = (png: Uint8Array, seconds: number) =>
	new Response(png as Uint8Array<ArrayBuffer>, {
		headers: {
			"Content-Type": "image/png",
			"Cache-Control": seconds > 0 ? `public, max-age=${seconds}` : "no-store",
			"Access-Control-Allow-Origin": "*",
			"X-Content-Type-Options": "nosniff",
			"X-Robots-Tag": "noindex",
		},
	});

/** A picture with one block in it, cut to the block. The blocks have to be here. */
export const pixelsWithBlock = (
	{ block, version, seed }: { block: string; version: string; seed: number },
	image: { width: number; height: number; footX: number; footY: number },
	paletteId?: string,
): TPixels => {
	const pixels = newPixels(Math.max(image.width, 1), Math.max(image.height, 1));
	return {
		...pixels,
		...(paletteId && { paletteId }),
		// Lit from high at the right, as in a large picture.
		lights: pixels.lights.map((light) => ({ ...light, x: 260, y: -120 })),
		layers: [
			{
				id: "blocks",
				name: "",
				kind: "blocks",
				isHidden: false,
				isLocked: false,
				clipsToBelow: false,
				blocks: [
					PlacedBlockSchema.parse({
						id: "block",
						block,
						version,
						seed,
						x: image.footX,
						y: image.footY,
					}),
				],
			},
		],
	};
};
