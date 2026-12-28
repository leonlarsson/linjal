/**
 * What a picture looks like, in a few numbers read off a small render of it: enough to say whether
 * two are alike to someone looking at them side by side, and whether one has anything in it.
 */

/** How wide the render to read is, in pixels; as tall as the picture's shape makes it. */
export const LOOK_WIDTH = 96;

/** Across, how many blocks its layout is read in. */
const BLOCKS_ACROSS = 16;

export interface IPictureLook {
	/** The mean color of each block, as three numbers (OKLab), row by row. */
	blocks: Float32Array;
	/** How much of it is each color, in coarse steps of lightness and hue; adds up to 1. */
	palette: Float32Array;
	/** How much neighbors differ, pixel by pixel and four pixels apart: fine or coarse. */
	fine: number;
	coarse: number;
	/** How much of it is anything but its commonest color. */
	covered: number;
	/** How far its colors spread, from one flat color at 0. */
	contrast: number;
	/** How light it is, all in all. */
	light: number;
}

const toLinear = Float32Array.from({ length: 256 }, (_, i) => {
	const channel = i / 255;

	return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
});

const HUES = 8;
const LIGHTS = 5;
/** The palette's steps: grays by lightness, then each hue by lightness. */
const STEPS = LIGHTS * (HUES + 1);

/** Reads a render's pixels (red, green, blue, alpha, as a canvas gives them). */
export const lookOfPixels = (
	pixels: ArrayLike<number>,
	width: number,
	height: number,
): IPictureLook => {
	const count = width * height;
	const labs = new Float32Array(count * 3);
	const palette = new Float32Array(STEPS);

	for (let i = 0; i < count; i++) {
		const r = toLinear[pixels[i * 4]];
		const g = toLinear[pixels[i * 4 + 1]];
		const b = toLinear[pixels[i * 4 + 2]];
		const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
		const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
		const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
		const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
		const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
		const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
		labs.set([L, A, B], i * 3);
		const light = Math.min(Math.floor(L * LIGHTS), LIGHTS - 1);
		const turn = (Math.atan2(B, A) / (Math.PI * 2) + 1) % 1;
		const hue = Math.hypot(A, B) < 0.035 ? 0 : 1 + Math.min(Math.floor(turn * HUES), HUES - 1);
		palette[hue * LIGHTS + light] += 1 / count;
	}

	const apart = (one: number, other: number) =>
		Math.hypot(
			labs[one * 3] - labs[other * 3],
			(labs[one * 3 + 1] - labs[other * 3 + 1]) * 1.5,
			(labs[one * 3 + 2] - labs[other * 3 + 2]) * 1.5,
		);
	const energyAt = (step: number) => {
		let sum = 0;
		let pairs = 0;

		for (let y = 0; y + step < height; y++) {
			for (let x = 0; x + step < width; x++) {
				const at = y * width + x;
				sum += apart(at, at + step) + apart(at, at + step * width);
				pairs += 2;
			}
		}

		return pairs === 0 ? 0 : sum / pairs;
	};
	// The commonest color, found by the pixels most others are close to, from a few of them.
	let commonest = 0;
	let closest = -1;
	const stride = Math.max(Math.floor(count / 97), 1);

	for (let one = Math.floor(stride / 2); one < count; one += stride) {
		let close = 0;

		for (let other = 0; other < count; other += stride) {
			close += apart(one, other) < 0.04 ? 1 : 0;
		}

		if (close > closest) {
			[commonest, closest] = [one, close];
		}
	}

	let covered = 0;
	let spread = 0;
	let light = 0;

	for (let i = 0; i < count; i++) {
		const off = apart(i, commonest);
		covered += off < 0.04 ? 0 : 1 / count;
		spread += off / count;
		light += labs[i * 3] / count;
	}

	const across = Math.min(BLOCKS_ACROSS, width);
	const down = Math.max(Math.round((across * height) / width), 1);
	const blocks = new Float32Array(across * down * 3);
	const sizes = new Float32Array(across * down);

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const block = Math.floor((y * down) / height) * across + Math.floor((x * across) / width);
			sizes[block]++;

			for (let axis = 0; axis < 3; axis++) {
				blocks[block * 3 + axis] += labs[(y * width + x) * 3 + axis];
			}
		}
	}

	for (let i = 0; i < blocks.length; i++) {
		blocks[i] /= Math.max(sizes[Math.floor(i / 3)], 1);
	}

	return {
		blocks,
		palette,
		fine: energyAt(1),
		coarse: energyAt(4),
		covered,
		contrast: spread,
		light,
	};
};

/** How far apart two amounts are, by how many times one is the other. */
const timesApart = (one: number, other: number) =>
	Math.abs(Math.log((one + 0.006) / (other + 0.006)));

/** How far apart the colors are, block by block. */
const layoutApart = (one: IPictureLook, other: IPictureLook) => {
	const count = Math.min(one.blocks.length, other.blocks.length) / 3;
	let layout = 0;

	for (let i = 0; i < count; i++) {
		layout +=
			Math.hypot(
				one.blocks[i * 3] - other.blocks[i * 3],
				(one.blocks[i * 3 + 1] - other.blocks[i * 3 + 1]) * 1.5,
				(one.blocks[i * 3 + 2] - other.blocks[i * 3 + 2]) * 1.5,
			) / count;
	}

	return layout;
};

/**
 * How different two pictures of the same shape look: 0 the same, about 0.1 a difference to look
 * for, 0.2 one nobody misses, 1 and up nothing alike. Where the parts of a texture lie counts
 * only as far as it shows from a step back, so a fine mosaic dealt again is the same mosaic, and
 * against how strong the pictures are, so a few pale marks somewhere else are as different as
 * bright ones.
 */
export const lookDistance = (one: IPictureLook, other: IPictureLook) => {
	const layout = layoutApart(one, other);
	let palette = 0;

	for (let i = 0; i < STEPS; i++) {
		palette += Math.abs(one.palette[i] - other.palette[i]) / 2;
	}

	const strength = (one.contrast + other.contrast) / 2;
	const texture =
		timesApart(one.fine, other.fine) * 0.5 + timesApart(one.coarse, other.coarse) * 0.5;

	return (
		layout * 1.5 +
		(layout / (strength + 0.03)) * 0.2 +
		palette * 0.35 +
		Math.min(texture, 1.5) * 0.4
	);
};

/** How much there is to see in a picture, from 0 (one flat color, or next to nothing on one) to 1. */
export const richnessOf = ({ covered, contrast, coarse }: IPictureLook) =>
	Math.min(covered / 0.12, 1) * 0.4 +
	Math.min(contrast / 0.12, 1) * 0.35 +
	Math.min(coarse / 0.05, 1) * 0.25;

/** Two whose colors and texture are this alike look the same beside each other. */
const SAME_TO_THE_EYE = 0.03;

/**
 * Whether two pictures are the same to someone looking from one to the other. `lookDistance()`
 * goes by how strong they are, so between two dim or pale ones it can be large where there's next
 * to nothing to see; this goes by what there is to see.
 */
export const isNearlySame = (one: IPictureLook, other: IPictureLook) =>
	layoutApart(one, other) + Math.abs(one.fine - other.fine) + Math.abs(one.coarse - other.coarse) <
	SAME_TO_THE_EYE;

/** Whether there's so little to see in a picture that from a step back it's one flat color. */
export const isNearlyBlank = ({ contrast }: IPictureLook) => contrast < 0.042;
