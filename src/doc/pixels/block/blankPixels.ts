import type { IBlockImage } from "./block";

/** The pixels of a block's image with nothing in them yet, in as many layers as another image has. */
export const blankPixels = (size: number, like: IBlockImage) => ({
	of: new Int16Array(size).fill(-1),
	shade: new Float32Array(size),
	nx: new Float32Array(size),
	ny: new Float32Array(size),
	glows: new Uint8Array(size),
	darkens: like.darkens && new Float32Array(size),
	lit: like.lit && new Float32Array(size),
});
