import type { IBlockImage } from "./block";

/**
 * A block's image turned round its foot by any angle. Every pixel of it is one that was there, whole:
 * the one that takes the most of its place, so nothing's mixed and thin lines don't fall apart.
 */

/** How many places a side are looked at in a pixel to find what takes the most of it. */
const LOOKS = 3;

/** Clockwise by degrees, as `[across, down]` of a unit step across. */
export const wayOf = (degrees: number): [cos: number, sin: number] => {
	const quarters = degrees / 90;

	if (Number.isInteger(quarters)) {
		// Exact, so a quarter turn moves pixels and changes none.
		return (
			[
				[1, 0],
				[0, 1],
				[-1, 0],
				[0, -1],
			] as const
		)[((quarters % 4) + 4) % 4] as [number, number];
	}

	const angle = (degrees * Math.PI) / 180;

	return [Math.cos(angle), Math.sin(angle)];
};

/** An angle from -180 up to 180, in tenths; not there at 0, as for a block nobody turned. */
export const keptRotation = (degrees: number) => {
	const round = Math.round((((((degrees + 180) % 360) + 360) % 360) - 180) * 10) / 10;

	return round === 0 ? undefined : round;
};

const CHANNELS = ["of", "shade", "glows", "darkens", "lit"] as const;

export const turnedImage = (image: IBlockImage, degrees: number): IBlockImage => {
	const [cos, sin] = wayOf(degrees);

	if (cos === 1) {
		return image;
	}

	const { footX, footY } = image;
	const corners = [
		[-footX, -footY],
		[image.width - footX, -footY],
		[-footX, image.height - footY],
		[image.width - footX, image.height - footY],
	].map(([x, y]) => [x * cos - y * sin, x * sin + y * cos]);
	const [across, down] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
	const left = Math.floor(Math.min(...across) + 1e-6);
	const top = Math.floor(Math.min(...down) + 1e-6);
	const width = Math.max(1, Math.ceil(Math.max(...across) - 1e-6) - left);
	const height = Math.max(1, Math.ceil(Math.max(...down) - 1e-6) - top);
	const size = width * height;
	const made: IBlockImage = {
		width,
		height,
		footX: -left,
		footY: -top,
		of: new Int16Array(size).fill(-1),
		shade: new Float32Array(size),
		nx: new Float32Array(size),
		ny: new Float32Array(size),
		glows: new Uint8Array(size),
		darkens: image.darkens && new Float32Array(size),
		lit: image.lit && new Float32Array(size),
		lamps: image.lamps.map((lamp) => {
			const [x, y] = [lamp.x + 0.5 - footX, lamp.y + 0.5 - footY];

			return {
				...lamp,
				x: Math.floor(x * cos - y * sin - left),
				y: Math.floor(x * sin + y * cos - top),
			};
		}),
	};
	const isStraight = cos === 0 || sin === 0;
	const looks = isStraight ? 1 : LOOKS;
	/** The pixels seen in one, those of one color and shade counted together. */
	const kinds = new Int32Array(looks * looks);
	const places = new Int32Array(looks * looks);
	const counts = new Uint8Array(looks * looks);

	for (let to = 0; to < size; to++) {
		const [x, y] = [(to % width) + left, Math.floor(to / width) + top];
		let kindCount = 0;

		for (let look = 0; look < looks * looks; look++) {
			const u = x + ((look % looks) + 0.5) / looks;
			const v = y + (Math.floor(look / looks) + 0.5) / looks;
			const fromX = Math.floor(u * cos + v * sin + footX);
			const fromY = Math.floor(v * cos - u * sin + footY);
			const isIn = fromX >= 0 && fromY >= 0 && fromX < image.width && fromY < image.height;
			const from = isIn ? fromY * image.width + fromX : -1;
			const kind =
				from < 0 || image.of[from] < 0 ? -1 : image.of[from] * 64 + Math.round(image.shade[from]);
			let at = 0;

			while (at < kindCount && kinds[at] !== kind) {
				at += 1;
			}

			if (at === kindCount) {
				kinds[at] = kind;
				places[at] = from;
				counts[at] = 0;
				kindCount += 1;
			}

			counts[at] += 1;
		}

		let empty = 0;
		let best = -1;

		for (let at = 0; at < kindCount; at++) {
			if (kinds[at] === -1) {
				empty = counts[at];
			}

			// What's there comes before what isn't, unless that takes more than half.
			if (kinds[at] !== -1 && (best < 0 || counts[at] > counts[best])) {
				best = at;
			}
		}

		if (best < 0 || empty * 2 > looks * looks) {
			best = kinds.subarray(0, kindCount).indexOf(-1);
		}

		const from = places[best];

		if (from < 0) {
			continue;
		}

		for (const channel of CHANNELS) {
			const [read, write] = [image[channel], made[channel]];

			if (read && write) {
				write[to] = read[from];
			}
		}

		made.nx[to] = image.nx[from] * cos - image.ny[from] * sin;
		made.ny[to] = image.nx[from] * sin + image.ny[from] * cos;
	}

	return made;
};
