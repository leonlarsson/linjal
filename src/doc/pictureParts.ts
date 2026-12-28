/**
 * Which part of a picture stands for all of it where there's only room for a small one: read off
 * a render of it, so it holds for any pattern without a word about its kind.
 */

import type { TVec } from "#/lib/math";

/** A render to read: red, green, blue and alpha for each pixel, as a canvas gives them. */
export interface IPixels {
	data: ArrayLike<number>;
	width: number;
	height: number;
}

/** A part of a picture, as shares of its width and height. */
export interface IPicturePart {
	x: number;
	y: number;
	width: number;
	height: number;
}

export const WHOLE_PICTURE: IPicturePart = { x: 0, y: 0, width: 1, height: 1 };

export interface IPictureReader {
	/**
	 * How much of what's in the picture is still there once its render is made `times` smaller,
	 * from 0 (all of it run together into one color) to 1.
	 */
	keptWhenSmaller: (times: number) => number;
	/**
	 * Where a window of this size (shares of the whole) looks most like the whole: with all its
	 * colors, each in the measure the whole has it, and near the middle among places as good. Where
	 * it only has to show them (`isFullest`), it's better the more there is well inside it, off its
	 * edges, on a picture that's mostly bare; else it's to be as full as the whole and no fuller.
	 * Its score goes from 0 to 1, and `covered` is how much of it, or of its inside where it's to be
	 * the fullest, is anything but the picture's commonest color. Where it is comes as shares of the
	 * way across and down (`at`), which `near` takes: it's then taken from elsewhere only where
	 * that's plainly more like the whole.
	 */
	partLike: (
		window: { width: number; height: number },
		isFullest: boolean,
		near?: TVec,
	) => { part: IPicturePart; score: number; covered: number; at: TVec };
}

const CHANNELS = [0, 1, 2];

/** How much better a part has to be to be taken from farther off the middle, or off a place asked for. */
const MIDDLE_PULL = 0.02;
const NEAR_PULL = 0.25;

/** How far a list of values spreads: its variance. */
const spreadOf = (values: ArrayLike<number>) => {
	let [sum, squares] = [0, 0];

	for (let i = 0; i < values.length; i++) {
		sum += values[i];
		squares += values[i] ** 2;
	}

	return squares / values.length - (sum / values.length) ** 2;
};

/** Each pixel's sum with all that's above and left of it, in one channel, and how far it spreads. */
const sumsOf = ({ data, width, height }: IPixels, channel: number) => {
	const sums = new Float64Array((width + 1) * (height + 1));
	const values = new Uint8Array(width * height);

	for (let y = 0; y < height; y++) {
		let row = 0;

		for (let x = 0; x < width; x++) {
			const value = data[(y * width + x) * 4 + channel];
			values[y * width + x] = value;
			row += value;
			sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
		}
	}

	return { sums, spread: spreadOf(values) };
};

/** How coarsely colors are told apart: three bits a channel. */
const BITS = 3;
/** How many pixels across a render is read at for its colors: enough for any window. */
const READ_ACROSS = 120;
/** How many places a window is tried at, each way. */
const PLACES = 9;
/** How far in from a window's edges its inside begins, as a share of its size. */
const INSET = 0.15;
/** A window with this much of its inside covered is full enough. */
const FULL = 0.05;

/** Each pixel's color in coarse steps, a pixel now and then, and how much there is of each. */
const colorsOf = ({ data, width, height }: IPixels) => {
	const step = Math.max(Math.floor(width / READ_ACROSS), 1);
	const [across, down] = [Math.floor(width / step), Math.floor(height / step)];
	const drop = 8 - BITS;
	const bins = new Uint16Array(across * down);
	const shares = new Float64Array(1 << (BITS * 3));

	for (let y = 0; y < down; y++) {
		for (let x = 0; x < across; x++) {
			const at = (y * step * width + x * step) * 4;
			const [r, g, b] = [data[at] >> drop, data[at + 1] >> drop, data[at + 2] >> drop];
			const bin = (r << (BITS * 2)) | (g << BITS) | b;
			bins[y * across + x] = bin;
			shares[bin] += 1 / bins.length;
		}
	}

	return { bins, across, down, shares, colors: [...shares.keys()].filter((bin) => shares[bin]) };
};

/** Reads a render once, to be asked about as many windows as there are to try. */
export const readPicture = (pixels: IPixels): IPictureReader => {
	const { width, height } = pixels;
	const channels = CHANNELS.map((channel) => sumsOf(pixels, channel));
	const whole = channels.reduce((sum, { spread }) => sum + spread, 0);
	const { bins, across, down, shares, colors } = colorsOf(pixels);
	const most = colors.reduce((sum, bin) => sum + Math.sqrt(shares[bin]), 0);
	const ground = colors.reduce((one, bin) => (shares[bin] > shares[one] ? bin : one));

	const keptWhenSmaller = (times: number) => {
		const [columns, rows] = [Math.floor(width / times), Math.floor(height / times)];

		if (times <= 1 || whole < 1 || columns < 1 || rows < 1) {
			return 1;
		}

		let kept = 0;

		for (const { sums } of channels) {
			const at = (x: number, y: number) => sums[y * (width + 1) + x];
			const cells = new Float64Array(columns * rows);

			for (let y = 0; y < rows; y++) {
				const [top, bottom] = [Math.round(y * times), Math.round((y + 1) * times)];

				for (let x = 0; x < columns; x++) {
					const [left, right] = [Math.round(x * times), Math.round((x + 1) * times)];
					cells[y * columns + x] =
						(at(right, bottom) - at(left, bottom) - at(right, top) + at(left, top)) /
						((right - left) * (bottom - top));
				}
			}

			kept += spreadOf(cells);
		}

		return kept / whole;
	};

	const partLike: IPictureReader["partLike"] = (window, isFullest, near) => {
		const [nearX, nearY] = near ?? [0.5, 0.5];
		const pull = near ? NEAR_PULL : MIDDLE_PULL;
		const wide = Math.max(Math.round(window.width * across), 1);
		const high = Math.max(Math.round(window.height * down), 1);
		const [insetX, insetY] = isFullest ? [wide * INSET, high * INSET] : [0, 0];
		const found = new Uint32Array(shares.length);
		let best: { score: number; covered: number; at: TVec } = { score: -1, covered: 0, at: [0, 0] };

		for (let row = 0; row < PLACES; row++) {
			for (let column = 0; column < PLACES; column++) {
				const [atX, atY] = [column / (PLACES - 1), row / (PLACES - 1)];
				const [left, top] = [Math.round((across - wide) * atX), Math.round((down - high) * atY)];
				found.fill(0);
				let [inside, marked] = [0, 0];

				for (let y = 0; y < high; y++) {
					for (let x = 0; x < wide; x++) {
						const bin = bins[(top + y) * across + left + x];
						found[bin]++;

						if (x >= insetX && x < wide - insetX && y >= insetY && y < high - insetY) {
							inside++;
							marked += bin === ground ? 0 : 1;
						}
					}
				}

				const covered = marked / Math.max(inside, 1);
				let score = 0;

				for (const bin of colors) {
					const times = found[bin] / (wide * high) / shares[bin];
					const like = isFullest || times <= 1 ? Math.min(times, 1) : 1 / times;
					score += (Math.sqrt(shares[bin]) / most) * like;
				}

				score *= isFullest ? 0.4 + 0.6 * Math.min(covered / FULL, 1) : 1;
				score -= pull * Math.hypot(atX - nearX, atY - nearY);

				if (score > best.score) {
					best = { score, covered, at: [atX, atY] };
				}
			}
		}

		const [x, y] = [(1 - window.width) * best.at[0], (1 - window.height) * best.at[1]];

		return { part: { x, y, ...window }, ...best };
	};

	return { keptWhenSmaller, partLike };
};

/** How far a picture's pixels are from its own average color, all in all: how much there is in it. */
const strengthOf = ({ data }: IPixels) => {
	let away = 0;

	for (const channel of CHANNELS) {
		let whole = 0;

		for (let at = channel; at < data.length; at += 4) {
			whole += data[at];
		}

		const average = (whole * 4) / data.length;

		for (let at = channel; at < data.length; at += 4) {
			away += Math.abs(data[at] - average);
		}
	}

	return away / data.length;
};

/** Less than this in both pictures is as good as nothing. */
const LEAST_STRENGTH = 0.4;

/**
 * How much of what's in two pictures of one size is different: 0 is nothing, and 1 about as much
 * as there is in them, however faint that is.
 */
export const changeBetween = (one: IPixels, other: IPixels) => {
	const strength = Math.max(strengthOf(one), strengthOf(other));

	if (strength < LEAST_STRENGTH) {
		return 0;
	}

	let change = 0;

	for (let at = 0; at < one.data.length; at++) {
		change += at % 4 === 3 ? 0 : Math.abs(one.data[at] - other.data[at]);
	}

	return change / one.data.length / strength;
};

/** How much has to be different for someone to see it. */
const LEAST_CHANGE = 0.14;

/**
 * Whether a setting's values can be told apart by the same place at each of them. It asks nothing
 * about the kind or the setting, so one is pictured wherever it does something that shows.
 */
export const isTold = (seen: IPixels[]) =>
	seen.some((one, i) =>
		seen.slice(i + 1).some((other) => changeBetween(one, other) >= LEAST_CHANGE),
	);

/** How much of each picture is anything but the color that's commonest in them all. */
const coveredIn = (seen: IPixels[]) => {
	const drop = 8 - BITS;
	const bins = seen.map(({ data }) =>
		Uint16Array.from(
			{ length: data.length / 4 },
			(_, i) =>
				((data[i * 4] >> drop) << (BITS * 2)) |
				((data[i * 4 + 1] >> drop) << BITS) |
				(data[i * 4 + 2] >> drop),
		),
	);
	const shares = new Uint32Array(1 << (BITS * 3));

	for (const all of bins) {
		for (const bin of all) {
			shares[bin]++;
		}
	}

	const ground = shares.indexOf(Math.max(...shares));

	return bins.map((all) => all.filter((bin) => bin !== ground).length / all.length);
};

/** A pixel is another color once its channels are this far off, added up, of 255 each. */
const ANOTHER_COLOR = 96;

/** How much of a picture is another color in the other one, as large: 0 for none of it. */
export const changedShareOf = (one: IPixels, other: IPixels) => {
	let changed = 0;

	for (let at = 0; at < one.data.length; at += 4) {
		const away = CHANNELS.reduce(
			(sum, channel) => sum + Math.abs(one.data[at + channel] - other.data[at + channel]),
			0,
		);
		changed += away >= ANOTHER_COLOR ? 1 : 0;
	}

	return (changed * 4) / one.data.length;
};

/** Two pictures' light and dark go together this much where they lie in the same places, of 1. */
const LAID_ALIKE = 0.8;

/** How far each pixel's brightness is from the picture's own middle. */
const lightIn = ({ data }: IPixels) => {
	const light = Array.from(
		{ length: data.length / 4 },
		(_, i) => 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2],
	);
	const mean = light.reduce((sum, one) => sum + one, 0) / light.length;

	return light.map((one) => one - mean);
};

/**
 * Whether two pictures drawn very small, so only where their large things lie is left of them, have
 * those in the same places, whatever colors they're in, dark on light or light on dark. In one
 * that's nearly even all over there's nothing to go by, so it's like no other.
 */
export const isLaidAlike = (one: IPixels, other: IPixels) => {
	const [here, there] = [lightIn(one), lightIn(other)];
	const together = (a: number[], b: number[]) =>
		a.reduce((sum, value, i) => sum + value * b[i], 0) / a.length;
	const [spreadHere, spreadThere] = [here, there].map((all) => Math.sqrt(together(all, all)));

	return (
		Math.min(spreadHere, spreadThere) > 1.5 &&
		Math.abs(together(here, there)) / (spreadHere * spreadThere) > LAID_ALIKE
	);
};

/** Whether there's about as much to see in each of a pattern's pieces, so none of them is a gap in it. */
export const areAllFilled = (pieces: IPixels[]) => {
	const spreads = pieces.map((piece) => {
		const light = lightIn(piece);

		return Math.sqrt(light.reduce((sum, one) => sum + one * one, 0) / light.length);
	});

	return Math.min(...spreads) >= 0.45 * Math.max(...spreads);
};

/** How much a pixel differs from the next one, across and down, on the average. */
export const edgesIn = ({ data, width, height }: IPixels) => {
	let sum = 0;

	for (let y = 1; y < height; y++) {
		for (let x = 1; x < width; x++) {
			const at = (y * width + x) * 4;

			for (const channel of CHANNELS) {
				const here = data[at + channel];
				sum += Math.abs(here - data[at + channel - 4]);
				sum += Math.abs(here - data[at + channel - width * 4]);
			}
		}
	}

	return sum / data.length;
};

/** Whether each is as much as the most before it, or near enough. */
const neverFalls = (values: number[]) =>
	values.every((value, i) => value >= 0.85 * Math.max(0, ...values.slice(0, i)));

/**
 * Whether pictures from the least to the most of a size, or of a count, look like it: nothing in
 * them seems to shrink, or to get fewer, on the way. A small piece of a large picture can lie about
 * that, by where the few large marks happen to be.
 */
export const looksLikeMore = (seen: IPixels[], of: "size" | "count") => {
	const edges = seen.map(edgesIn);
	// Marks as strong with fewer edges to them are larger ones.
	const sizes = seen.map((one, i) => strengthOf(one) / Math.max(edges[i], 0.1));

	return (
		neverFalls(coveredIn(seen)) ||
		(of === "size"
			? neverFalls(sizes)
			: neverFalls(edges) || neverFalls(sizes.map((one) => 1 / one)))
	);
};

/**
 * Whether one thing is another with nothing changed but amounts, as a dragged slider changes them:
 * a picture of the one then still says what the other looks like. A seed is no amount.
 */
export const isOnlyNudged = (before: unknown, after: unknown): boolean => {
	if (typeof before !== "object" || typeof after !== "object" || !before || !after) {
		return before === after || (typeof before === "number" && typeof after === "number");
	}

	const [was, is] = [Object.entries(before), new Map(Object.entries(after))];

	return (
		was.length === is.size &&
		was.every(([name, value]) =>
			name === "seed" ? value === is.get(name) : is.has(name) && isOnlyNudged(value, is.get(name)),
		)
	);
};
