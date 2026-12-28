import { keepLately } from "../picture/keep";

import type { IBlockImage } from "./block";

/**
 * Rough looks of a built block from other angles, made before they're asked for.
 * So turning it shows the next one at once.
 * There are dozens, so they're kept small: each number of a pixel in a byte.
 */

interface ISmallImage
	extends Pick<IBlockImage, "width" | "height" | "footX" | "footY" | "of" | "glows" | "lamps"> {
	shade: Int8Array;
	nx: Int8Array;
	ny: Int8Array;
	darkens?: Int8Array;
	lit?: Int8Array;
}

/** So many steps to a shade, and to all the way a pixel can face. */
const SHADE_STEPS = 12;
const FACING_STEPS = 100;

const small = (from: Float32Array, steps: number) => {
	const to = new Int8Array(from.length);

	for (let i = 0; i < from.length; i++) {
		to[i] = Math.max(Math.min(Math.round(from[i] * steps), 127), -127);
	}

	return to;
};

const whole = (from: Int8Array, steps: number) => {
	const to = new Float32Array(from.length);

	for (let i = 0; i < from.length; i++) {
		to[i] = from[i] / steps;
	}

	return to;
};

/** The most of them kept, in pixels of seven bytes. */
export const MOST_AHEAD = 10_000_000;
const ahead = keepLately<string, ISmallImage>(MOST_AHEAD);

export const hasAhead = (key: string) => ahead.get(key) !== undefined;

export const keepAhead = (key: string, image: IBlockImage) => {
	const { shade, nx, ny, darkens, lit, ...rest } = image;
	ahead.set(
		key,
		{
			...rest,
			shade: small(shade, SHADE_STEPS),
			nx: small(nx, FACING_STEPS),
			ny: small(ny, FACING_STEPS),
			darkens: darkens && small(darkens, SHADE_STEPS),
			lit: lit && small(lit, SHADE_STEPS),
		},
		image.width * image.height,
	);
};

/** The one asked for last, so it's the same one for as long as it's looked at. */
let shown: { key: string; image: IBlockImage } | null = null;

export const imageAhead = (key: string): IBlockImage | null => {
	const found = ahead.get(key);

	if (!found || shown?.key === key) {
		return found && shown ? shown.image : null;
	}

	const image = {
		...found,
		shade: whole(found.shade, SHADE_STEPS),
		nx: whole(found.nx, FACING_STEPS),
		ny: whole(found.ny, FACING_STEPS),
		darkens: found.darkens && whole(found.darkens, SHADE_STEPS),
		lit: found.lit && whole(found.lit, SHADE_STEPS),
	};
	shown = { key, image };

	return image;
};
