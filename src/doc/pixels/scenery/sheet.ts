import type { IBlockImage } from "../block";
import { ditherAt, hashAt, noiseAt } from "../field";
import { MATERIALS, type TMaterial } from "../ramps";

/** What pieces of a landscape are painted on: a block's image, pixel by pixel, from the back to the front. */

const placeOf = new Map<TMaterial, number>(MATERIALS.map((material, i) => [material, i]));
/** How far a shade strays to dither into the next one. */
const DOTS = 0.75;

export interface ISheet {
	readonly width: number;
	readonly height: number;
	/** Paints a pixel; its shade goes over into the next in dots, unless it's to be exact. */
	put: (
		x: number,
		y: number,
		of: TMaterial,
		shade: number,
		options?: { isExact?: boolean },
	) => void;
	/** Lighter or darker where there's something. */
	tint: (x: number, y: number, by: number) => void;
	isFilled: (x: number, y: number) => boolean;
	image: IBlockImage;
}

/** An empty sheet whose foot is in the middle of its lower edge. */
export const newSheet = (width: number, height: number): ISheet => {
	const size = width * height;
	const image: IBlockImage = {
		width,
		height,
		footX: Math.round(width / 2),
		footY: height,
		of: new Int8Array(size).fill(-1),
		shade: new Float32Array(size),
		nx: new Float32Array(size),
		ny: new Float32Array(size),
		glows: new Uint8Array(size),
		lamps: [],
	};
	const isIn = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height;

	return {
		width,
		height,
		image,
		put: (x, y, of, shade, { isExact = false } = {}) => {
			if (isIn(x, y)) {
				const at = y * width + x;
				image.of[at] = placeOf.get(of) ?? 0;
				image.shade[at] = isExact ? shade : shade + (ditherAt(x, y) - 0.5) * DOTS;
			}
		},
		tint: (x, y, by) => {
			if (isIn(x, y)) {
				image.shade[y * width + x] += by;
			}
		},
		isFilled: (x, y) => isIn(x, y) && (image.of[y * width + x] ?? -1) >= 0,
	};
};

/** Noise in noise: hills, and smaller ones on them. */
export const layeredNoise = (x: number, y: number, salt: number, octaves = 4) => {
	let sum = 0;
	let most = 0;

	for (let i = 0; i < octaves; i++) {
		const by = 0.5 ** i;
		sum += noiseAt(x * 2 ** i, y * 2 ** i, salt + i) * by;
		most += by;
	}

	return sum / most;
};

/** The same with sharp crests, as mountains have them. */
export const ridgedNoise = (x: number, y: number, salt: number, octaves = 5) => {
	let sum = 0;
	let most = 0;
	let last = 1;

	for (let i = 0; i < octaves; i++) {
		const by = 0.52 ** i;
		// Turned a little each time, so the crests don't lie along the noise's own rows.
		const [c, s] = [Math.cos(i * 0.9 + 0.4), Math.sin(i * 0.9 + 0.4)];
		const crest =
			1 - Math.abs(noiseAt((x * c - y * s) * 2 ** i, (x * s + y * c) * 2 ** i, salt + i) * 2 - 1);
		// Fine crests only on the large ones, so the valleys stay smooth.
		sum += crest * crest * by * last;
		last = Math.min(crest * 1.4, 1);
		most += by;
	}

	return sum / most;
};

export { hashAt, noiseAt };
