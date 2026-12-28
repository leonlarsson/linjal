import { clamp, type IBounds, lerp, mod, type TVec } from "#/lib/math";

/**
 * A picture as a screen gets it: not shapes but light, one row after the other, each row a run of
 * pixels. Shapes are laid into it one over another, and what comes out is asked for its light at
 * any place along a row. The strokes a screen is drawn with are made from that
 * (`doc/finishes/screenStrokes.ts`), and know nothing of what's on it.
 *
 * Lengths are in rows both ways, so a circle is a circle: `x` from 0 to `width`, `y` from 0 to
 * `rows`.
 */

export interface IScreenView {
	rows: number;
	/** How wide the screen is, in rows. */
	width: number;
	/** How many pixels a row has, and how wide each is, in rows. */
	pixels: number;
	pixel: number;
	/** Pixels as fine as the screen's own cells: a shape's edge then covers a part of one. */
	isFine: boolean;
	/** Where the part that's looked at lies in it, in rows: there are a few more round it. */
	frame: IBounds;
	/** One row of coverage, used over and over. */
	covered: Float32Array;
}

export const newScreenView = (view: Omit<IScreenView, "covered">): IScreenView => ({
	...view,
	covered: new Float32Array(view.pixels),
});

/** Answers that tie by design are settled by more than a last digit. */
const HAIR = 1e-6;

/** Something laid into the light, a row at a time. */
export interface ILightLayer {
	/** The first row it's in, and the first it isn't in any more. */
	from: number;
	to: number;
	/** Adds how much of each pixel of a row it covers, and says from which pixel to which. */
	cover: (row: number, covered: Float32Array) => [from: number, to: number] | null;
	/** How bright it is somewhere, from 0 to 1; all of it where it's left out. */
	lightAt?: (x: number, y: number) => number;
	/** How much of each channel it lights: all of every one where it's left out. */
	shares?: number[];
	/** What it covers can't be seen, rather than its light being added to what's there. */
	isOver: boolean;
}

/** How many times a row is looked at where edges cover a part of a pixel. */
const LOOKS = 3;

/** Covers a stretch of a row; `share` is how much of the row's height it's in. */
const coverStretch = (
	{ pixel, pixels, isFine }: IScreenView,
	covered: Float32Array,
	from: number,
	to: number,
	share: number,
	touched: [number, number],
) => {
	const [a, b] = [Math.max(from / pixel, 0), Math.min(to / pixel, pixels)];

	if (b <= a) {
		return;
	}

	if (isFine) {
		const [first, last] = [Math.floor(a), Math.min(Math.floor(b), pixels - 1)];

		for (let i = first; i <= last; i++) {
			covered[i] += (Math.min(b, i + 1) - Math.max(a, i)) * share;
		}

		touched[0] = Math.min(touched[0], first);
		touched[1] = Math.max(touched[1], last + 1);

		return;
	}

	// Whole pixels: those whose middle it's over.
	const [first, last] = [Math.ceil(a - 0.5 - HAIR), Math.ceil(b - 0.5 - HAIR)];

	for (let i = first; i < last; i++) {
		covered[i] += share;
	}

	touched[0] = Math.min(touched[0], first);
	touched[1] = Math.max(touched[1], last);
};

const rowsBetween = ({ rows }: IScreenView, from: number, to: number) => ({
	from: clamp(Math.floor(from), 0, rows),
	to: clamp(Math.ceil(to), 0, rows),
});

type TCovering = Pick<ILightLayer, "from" | "to" | "cover">;

/** What a shape lies on in each row, given as the stretches it has at a height. */
export const stretched = (
	view: IScreenView,
	from: number,
	to: number,
	stretchesAt: (y: number) => TVec[],
): TCovering => {
	const looks = view.isFine ? LOOKS : 1;

	return {
		...rowsBetween(view, from, to),
		cover: (row, covered) => {
			const touched: [number, number] = [view.pixels, 0];

			for (let look = 0; look < looks; look++) {
				for (const [a, b] of stretchesAt(row + (look + 0.5) / looks)) {
					coverStretch(view, covered, a, b, 1 / looks, touched);
				}
			}

			return touched[1] > touched[0] ? touched : null;
		},
	};
};

/** The area outlines enclose, a place inside two of them being outside. */
export const filled = (view: IScreenView, loops: TVec[][]): TCovering => {
	let from = Number.POSITIVE_INFINITY;
	let to = Number.NEGATIVE_INFINITY;

	for (const loop of loops) {
		for (const [, y] of loop) {
			from = Math.min(from, y);
			to = Math.max(to, y);
		}
	}

	return stretched(view, from, to, (height) => {
		// A corner right at the height that's looked at is on one side of it for both its edges.
		const y = height + HAIR;
		const crossings: number[] = [];

		for (const loop of loops) {
			let [ax, ay] = loop[loop.length - 1];

			for (const [bx, by] of loop) {
				if (ay <= y !== by <= y) {
					crossings.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
				}

				[ax, ay] = [bx, by];
			}
		}

		crossings.sort((a, b) => a - b);
		const stretches: TVec[] = [];

		for (let i = 0; i + 1 < crossings.length; i += 2) {
			stretches.push([crossings[i], crossings[i + 1]]);
		}

		return stretches;
	});
};

/**
 * A line one row high: on each row it passes, a level dash from where it comes in to where it
 * goes out, at least `least` wide. A slanting line is a staircase of them.
 */
export const dashed = (view: IScreenView, a: TVec, b: TVec, least: number): TCovering => {
	const [top, foot] = a[1] <= b[1] ? [a, b] : [b, a];
	const [low, high] = [Math.floor(top[1] + HAIR), Math.floor(foot[1] + HAIR)];
	const slope = foot[1] - top[1] > HAIR ? (foot[0] - top[0]) / (foot[1] - top[1]) : 0;
	const half = Math.max(least, view.pixel) / 2;

	return {
		from: clamp(low, 0, view.rows),
		to: clamp(high + 1, 0, view.rows),
		cover: (row, covered) => {
			const at = (y: number) => top[0] + (clamp(y, top[1], foot[1]) - top[1]) * slope;
			const [one, other] = low === high ? [top[0], foot[0]] : [at(row), at(row + 1)];
			const [from, to] = one <= other ? [one, other] : [other, one];
			const middle = (from + to) / 2;
			const touched: [number, number] = [view.pixels, 0];
			let [start, end] = [Math.min(from, middle - half), Math.max(to, middle + half)];

			if (!view.isFine) {
				// As many whole pixels wherever it lies in them, so a line is as thick all along it.
				const count = Math.max(Math.round((end - start) / view.pixel), 1);
				start = Math.round((start + end) / 2 / view.pixel - count / 2 + HAIR) * view.pixel;
				end = start + count * view.pixel;
			}

			coverStretch(view, covered, start, end, 1, touched);

			return touched[1] > touched[0] ? touched : null;
		},
	};
};

/** All of the screen, for what's told by its light alone. */
export const everywhere = (view: IScreenView, from = 0, to = view.rows): TCovering => ({
	...rowsBetween(view, from, to),
	cover: (_, covered) => {
		covered.fill(1);

		return [0, view.pixels];
	},
});

/** The light on a screen: a row at a time, for each of its channels. */
export type TScreenLight = Float32Array[];

export const noLight = ({ pixels, rows }: IScreenView, channels: number): TScreenLight =>
	Array.from({ length: channels }, () => new Float32Array(pixels * rows));

/**
 * Lays a thing into the light. `strength` below 0 takes light away from what's there; `shares`
 * is how much of each channel it's in.
 */
export const layInto = (
	light: TScreenLight,
	view: IScreenView,
	layer: ILightLayer,
	strength: number,
	shares: number[],
) => {
	const { pixels, pixel, covered } = view;

	for (let row = layer.from; row < layer.to; row++) {
		const touched = layer.cover(row, covered);

		if (!touched) {
			continue;
		}

		for (let i = touched[0]; i < touched[1]; i++) {
			const share = Math.min(covered[i], 1);
			covered[i] = 0;

			if (share <= 0) {
				continue;
			}

			const bright = layer.lightAt ? clamp(layer.lightAt((i + 0.5) * pixel, row + 0.5), 0, 1) : 1;
			const at = row * pixels + i;

			for (let channel = 0; channel < light.length; channel++) {
				const values = light[channel];
				const own = shares[channel] * (layer.shares?.[channel] ?? 1);

				if (strength < 0) {
					values[at] *= 1 + strength * share * bright * own;
				} else if (layer.isOver) {
					values[at] = lerp(values[at], bright * strength * own, share);
				} else {
					values[at] = Math.max(values[at], bright * strength * own * share);
				}
			}
		}
	}
};

/**
 * Reads a row of light anywhere along it, softened over `soft` rows' heights, as a beam does that
 * can't go on and off at once. Past an end the row goes round where it's told to, else on as it was.
 */
export const newRowReader = (view: IScreenView, soft: number) => {
	const { pixels, pixel } = view;
	const sums = new Float64Array(pixels + 1);
	const half = Math.max(soft, 0) / 2 / pixel;
	/** All the light from the row's start to a place, in pixels. */
	const sumTo = (at: number) => {
		if (at <= 0) {
			return at * (sums[1] - sums[0]);
		}

		if (at >= pixels) {
			return sums[pixels] + (at - pixels) * (sums[pixels] - sums[pixels - 1]);
		}

		const i = Math.floor(at);

		return sums[i] + (at - i) * (sums[i + 1] - sums[i]);
	};

	return {
		read: (values: Float32Array, row: number) => {
			const from = row * pixels;

			for (let i = 0; i < pixels; i++) {
				sums[i + 1] = sums[i] + values[from + i];
			}
		},
		at: (x: number, goesRound = false) => {
			const place = goesRound ? mod(x / pixel, pixels) : x / pixel;

			if (half < 0.01) {
				const i = clamp(Math.floor(place + HAIR), 0, pixels - 1);

				return sums[i + 1] - sums[i];
			}

			return (sumTo(place + half) - sumTo(place - half)) / (half * 2);
		},
	};
};
