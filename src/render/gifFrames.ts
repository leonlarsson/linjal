/**
 * Which frames of a GIF are drawn, and when. Drawing is most of what an export takes, and a GIF's
 * colors have to be picked before its first frame is written, so frames drawn for their colors are
 * held on to until they're written, as many as there's room for. The rest are looked at as small
 * copies, which cost less: none is passed over, or the color of a short flash would be missed.
 */

/** The most room the frames held on to take, in bytes of pixels. A phone's tab has little more. */
const MOST_HELD_BYTES = 128 * 1024 * 1024;

/** How many different frames there are among so many: the way home is the way out again. */
export const differentFramesOf = (count: number, isBackAndForth: boolean) =>
	isBackAndForth ? Math.floor(count / 2) + 1 : count;

/** The frames to hold on to: all of them, or as many as there's room for, spread over the loop. */
export const framesToHold = (count: number, frameBytes: number) => {
	const room = Math.max(Math.floor(MOST_HELD_BYTES / frameBytes), 1);

	if (room >= count) {
		return new Set(Array.from({ length: count }, (_, i) => i));
	}

	return new Set(
		Array.from({ length: room }, (_, i) =>
			room === 1 ? 0 : Math.round((i * (count - 1)) / (room - 1)),
		),
	);
};

/** How many colors there are to tell apart when asking whether one is new: 16 levels a channel. */
const LEVELS = 16;
/** The place of a pixel that's see-through, after those of the colors. */
const CLEAR = LEVELS ** 3;

/** Which of the colors told apart a pixel is. */
const placeOf = (data: Uint8ClampedArray, at: number) =>
	data[at + 3] < 128
		? CLEAR
		: ((data[at] >> 4) * LEVELS + (data[at + 1] >> 4)) * LEVELS + (data[at + 2] >> 4);

/** A color and those a level away from it, each way. */
const placesAround = (place: number) => {
	if (place === CLEAR) {
		return [CLEAR];
	}

	const channels = [place >> 8, (place >> 4) % LEVELS, place % LEVELS];
	const [reds, greens, blues] = channels.map((level) =>
		[level - 1, level, level + 1].filter((near) => near >= 0 && near < LEVELS),
	);

	return reds.flatMap((r) =>
		greens.flatMap((g) => blues.map((b) => (r * LEVELS + g) * LEVELS + b)),
	);
};

/**
 * Gathers the pixels a GIF's colors are picked from. A frame at full size gives every so many of
 * its pixels. A small copy gives only colors nothing at full size is near: made small, it mixes
 * colors side by side into ones the GIF never shows, which would take the place of ones it does.
 */
export const gatherColors = () => {
	const parts: Uint8ClampedArray[] = [];
	const known = new Uint8Array(CLEAR + 1);
	const near = new Uint8Array(CLEAR + 1);

	return {
		addFrame: (data: Uint8ClampedArray, every: number) => {
			const part = new Uint8ClampedArray(Math.ceil(data.length / 4 / every) * 4);

			for (let to = 0; to < part.length; to += 4) {
				const from = to * every;
				part.set(data.subarray(from, from + 4), to);
				const place = placeOf(data, from);

				if (!known[place]) {
					known[place] = 1;

					for (const around of placesAround(place)) {
						near[around] = 1;
					}
				}
			}

			parts.push(part);
		},
		/** To be called once every frame at full size is in. */
		addCopy: (data: Uint8ClampedArray, every: number) => {
			const news: number[] = [];

			for (let at = 0; at < data.length; at += every * 4) {
				if (!near[placeOf(data, at)]) {
					news.push(data[at], data[at + 1], data[at + 2], data[at + 3]);
				}
			}

			parts.push(new Uint8ClampedArray(news));
		},
		pixels: () => {
			const all = new Uint8ClampedArray(parts.reduce((size, part) => size + part.length, 0));
			let to = 0;

			for (const part of parts) {
				all.set(part, to);
				to += part.length;
			}

			return all;
		},
	};
};
