import { clamp, type IBounds, type TVec } from "#/lib/math";

/**
 * What nearer things leave in sight of what's behind them, for a scene that stands on the ground
 * and is seen from above, taken from the front to the back. Whatever stands on the ground hides
 * all that's under its own top edge, so all that has to be known is one line across the picture,
 * how high up it's covered so far: the horizon. What of a face lies over it is seen, exactly.
 *
 * So nothing drawn lies over anything else, and the order it's drawn in stops mattering: a whole
 * city can be gathered by color.
 */

/** Closer than this, in px, two places are one. */
const HAIR = 1e-4;
/** What's seen of a face is left out when it's no larger than this, in px². */
const LEAST_AREA = 0.02;

/** A face as its upper and its lower edge, each from left to right between the same two ends. */
export interface IFace {
	upper: TVec[];
	lower: TVec[];
}

const tidied = (value: number) => Math.round(value * 100) / 100 + 0;

const areaOf = (spots: TVec[]) => {
	let sum = 0;

	for (let i = 0; i < spots.length; i++) {
		const [x, y] = spots[i];
		const [nextX, nextY] = spots[(i + 1) % spots.length];
		sum += x * nextY - nextX * y;
	}

	return Math.abs(sum) / 2;
};

/** Leaves out corners that are one with the last, or on the straight line between their neighbors. */
const cleaned = (spots: TVec[]): TVec[] => {
	const kept: TVec[] = [];

	for (const [x, y] of spots) {
		const spot: TVec = [tidied(x), tidied(y)];
		const last = kept[kept.length - 1];

		if (last && Math.abs(last[0] - spot[0]) < 0.011 && Math.abs(last[1] - spot[1]) < 0.011) {
			continue;
		}

		const before = kept[kept.length - 2];

		if (before && isBetween(before, last, spot)) {
			kept.pop();
		}

		kept.push(spot);
	}

	while (
		kept.length > 2 &&
		Math.abs(kept[0][0] - kept[kept.length - 1][0]) < 0.011 &&
		Math.abs(kept[0][1] - kept[kept.length - 1][1]) < 0.011
	) {
		kept.pop();
	}

	if (kept.length > 3 && isBetween(kept[kept.length - 2], kept[kept.length - 1], kept[0])) {
		kept.pop();
	}

	if (kept.length > 3 && isBetween(kept[kept.length - 1], kept[0], kept[1])) {
		kept.shift();
	}

	return kept;
};

/** Whether the middle one of three places is on the straight way between the others, or all but. */
const isBetween = (a: TVec, b: TVec, c: TVec) => {
	const long = Math.hypot(c[0] - a[0], c[1] - a[1]);
	const off = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

	return Math.abs(off) <= 0.012 * Math.max(long, 0.05);
};

/** The upper and lower edge of a face with no hollows, whichever way round its corners are given. */
export const faceOf = (corners: TVec[]): IFace => {
	const count = corners.length;
	let left = 0;
	let right = 0;
	let turn = 0;

	for (let i = 0; i < count; i++) {
		const [x, y] = corners[i];
		const [nextX, nextY] = corners[(i + 1) % count];
		turn += x * nextY - nextX * y;

		if (x < corners[left][0]) {
			left = i;
		}

		if (x > corners[right][0]) {
			right = i;
		}
	}

	const walk = (step: 1 | -1) => {
		const spots: TVec[] = [];

		for (let i = left; ; i = (i + step + count) % count) {
			spots.push(corners[i]);

			if (i === right) {
				return spots;
			}
		}
	};
	// With y down the page, a way round that adds up to more than 0 is clockwise: over the top.
	const [over, under] = turn > 0 ? [walk(1), walk(-1)] : [walk(-1), walk(1)];

	return { upper: over, lower: under };
};

/** How high up the page an edge is at a place, along the piece of it that starts at `i`. */
const heightOn = (edge: TVec[], i: number, x: number) => {
	const a = edge[i];
	const b = edge[i + 1];
	const width = b[0] - a[0];

	return width < HAIR ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / width;
};

export interface IHorizon {
	/** What's seen of a face, each piece an outline. */
	seenOf: (face: IFace) => TVec[][];
	/** Covers all under a face's upper edge. */
	cover: (face: IFace) => void;
	/** Whether a place is in sight. */
	isSeen: (x: number, y: number) => boolean;
	/** It as it is now between two places, to take up again later (`newHorizon()`). */
	partOf: (from: number, to: number) => IHorizonPart;
}

/** A stretch of a horizon as it was once: what comes to stand there later is hidden by the same. */
export interface IHorizonPart {
	box: IBounds;
	xs: number[];
	ys: number[];
}

/** The horizon over a picture's bottom edge, before anything stands in it, or a part of one. */
export const newHorizon = (whole: IBounds, part?: IHorizonPart): IHorizon => {
	const box = part?.box ?? whole;
	// Its corners from left to right; two over one another where it jumps.
	const xs: number[] = part ? [...part.xs] : [box.minX, box.maxX];
	const ys: number[] = part ? [...part.ys] : [box.maxY, box.maxY];

	/** The last corner at or before a place. */
	const cornerBefore = (x: number) => {
		let low = 0;
		let high = xs.length - 1;

		while (low < high) {
			const middle = (low + high + 1) >> 1;

			if (xs[middle] <= x + HAIR) {
				low = middle;
			} else {
				high = middle - 1;
			}
		}

		return Math.min(low, xs.length - 2);
	};
	const heightAt = (i: number, x: number) => {
		const width = xs[i + 1] - xs[i];

		return width < HAIR ? ys[i + 1] : ys[i] + ((ys[i + 1] - ys[i]) * (x - xs[i])) / width;
	};

	/** Goes along a face in stretches over which its edges and the horizon are all straight. */
	const alongEach = (
		upper: TVec[],
		lower: TVec[] | null,
		each: (
			x0: number,
			x1: number,
			u0: number,
			u1: number,
			l0: number,
			l1: number,
			h0: number,
			h1: number,
		) => void,
	) => {
		const from = Math.max(upper[0][0], box.minX);
		const to = Math.min(upper[upper.length - 1][0], box.maxX);

		if (to - from < HAIR) {
			return;
		}

		let u = 0;
		let l = 0;
		let h = cornerBefore(from);
		let x = from;

		while (x < to - HAIR) {
			while (u < upper.length - 2 && upper[u + 1][0] <= x + HAIR) {
				u++;
			}

			while (lower && l < lower.length - 2 && lower[l + 1][0] <= x + HAIR) {
				l++;
			}

			while (h < xs.length - 2 && xs[h + 1] <= x + HAIR) {
				h++;
			}

			let next = Math.min(to, upper[u + 1][0], xs[h + 1]);

			if (lower) {
				next = Math.min(next, lower[l + 1][0]);
			}

			if (next <= x + HAIR) {
				next = to;
			}

			each(
				x,
				next,
				heightOn(upper, u, x),
				heightOn(upper, u, next),
				lower ? heightOn(lower, l, x) : 0,
				lower ? heightOn(lower, l, next) : 0,
				heightAt(h, x),
				heightAt(h, next),
			);
			x = next;
		}
	};

	const seenOf = ({ upper, lower }: IFace): TVec[][] => {
		const pieces: TVec[][] = [];
		let over: TVec[] = [];
		let under: TVec[] = [];
		const close = () => {
			if (over.length > 0) {
				const outline = cleaned([...over, ...under.reverse()]);

				if (outline.length > 2 && areaOf(outline) > LEAST_AREA) {
					pieces.push(outline);
				}
			}

			over = [];
			under = [];
		};
		/** A stretch where the upper edge and what's under it are both straight. */
		const add = (x0: number, x1: number, u0: number, u1: number, b0: number, b1: number) => {
			const [d0, d1] = [b0 - u0, b1 - u1];

			if (d0 <= HAIR && d1 <= HAIR) {
				close();

				return;
			}

			if (d0 < -HAIR || d1 < -HAIR) {
				const t = d0 / (d0 - d1);
				const x = x0 + (x1 - x0) * t;
				const y = u0 + (u1 - u0) * t;

				if (d0 < 0) {
					close();
					over.push([x, y]);
					over.push([x1, u1]);
					under.push([x1, b1]);
				} else {
					over.push([x0, u0], [x, y]);
					under.push([x0, b0]);
					close();
				}

				return;
			}

			over.push([x0, u0], [x1, u1]);
			under.push([x0, b0], [x1, b1]);
		};
		alongEach(upper, lower, (x0, x1, u0, u1, l0, l1, h0, h1) => {
			const [d0, d1] = [l0 - h0, l1 - h1];

			if ((d0 > HAIR && d1 < -HAIR) || (d0 < -HAIR && d1 > HAIR)) {
				// The face's lower edge goes in under the horizon, or comes out from it.
				const t = d0 / (d0 - d1);
				const x = x0 + (x1 - x0) * t;
				const u = u0 + (u1 - u0) * t;
				const l = l0 + (l1 - l0) * t;
				add(x0, x, u0, u, Math.min(l0, h0), l);
				add(x, x1, u, u1, l, Math.min(l1, h1));

				return;
			}

			add(x0, x1, u0, u1, Math.min(l0, h0), Math.min(l1, h1));
		});
		close();

		return pieces;
	};

	const cover = ({ upper }: IFace) => {
		const from = Math.max(upper[0][0], box.minX);
		const to = Math.min(upper[upper.length - 1][0], box.maxX);

		if (to - from < HAIR) {
			return;
		}

		const [nextXs, nextYs]: [number[], number[]] = [[], []];
		let hasChanged = false;
		const put = (x: number, y: number) => {
			const last = nextXs.length - 1;

			if (last >= 0 && Math.abs(nextXs[last] - x) < HAIR && Math.abs(nextYs[last] - y) < HAIR) {
				return;
			}

			if (last > 0) {
				const width = x - nextXs[last - 1];
				const share = width < HAIR ? 0 : (nextXs[last] - nextXs[last - 1]) / width;
				const onLine = nextYs[last - 1] + (y - nextYs[last - 1]) * share;

				if (width >= HAIR && Math.abs(onLine - nextYs[last]) < HAIR) {
					nextXs.pop();
					nextYs.pop();
				}
			}

			nextXs.push(x);
			nextYs.push(y);
		};
		alongEach(upper, null, (x0, x1, u0, u1, _l0, _l1, h0, h1) => {
			const [d0, d1] = [h0 - u0, h1 - u1];
			hasChanged ||= d0 > HAIR || d1 > HAIR;
			put(x0, Math.min(u0, h0));

			if ((d0 > HAIR && d1 < -HAIR) || (d0 < -HAIR && d1 > HAIR)) {
				const t = d0 / (d0 - d1);
				put(x0 + (x1 - x0) * t, u0 + (u1 - u0) * t);
			}

			put(x1, Math.min(u1, h1));
		});

		if (!hasChanged) {
			return;
		}

		// The corners strictly between the two ends go, and what it was at the ends stays beside them.
		let first = cornerBefore(from);
		const startsAt = heightAt(first, from);

		while (first > 0 && xs[first] > from - HAIR) {
			first--;
		}

		const isAtStart = xs[first] > from - HAIR;
		const last = (() => {
			let i = first;

			while (i < xs.length && xs[i] < to + HAIR) {
				i++;
			}

			return i;
		})();
		const keepsStart = isAtStart ? first : first + 1;
		const before = heightBefore(from, startsAt);
		const after = heightAfter(to);

		if (from > box.minX + HAIR && Math.abs(before - nextYs[0]) > HAIR) {
			nextXs.unshift(from);
			nextYs.unshift(before);
		}

		if (to < box.maxX - HAIR && Math.abs(after - nextYs[nextYs.length - 1]) > HAIR) {
			nextXs.push(to);
			nextYs.push(after);
		}

		xs.splice(keepsStart, last - keepsStart, ...nextXs);
		ys.splice(keepsStart, last - keepsStart, ...nextYs);
	};

	/** What the horizon comes to just left of a place, and just right of it. */
	const heightBefore = (x: number, otherwise: number) => {
		let i = cornerBefore(x);

		while (i > 0 && xs[i] > x - HAIR) {
			i--;
		}

		return xs[i + 1] === undefined ? otherwise : heightAt(i, Math.min(x, xs[i + 1]));
	};
	const heightAfter = (x: number) => {
		const i = cornerBefore(x);

		return heightAt(i, clamp(x, xs[i], xs[i + 1]));
	};

	return {
		seenOf,
		cover,
		partOf: (from, to) => {
			const minX = clamp(from, box.minX, box.maxX);
			const maxX = clamp(to, minX, box.maxX);
			const first = cornerBefore(minX);
			const last = Math.min(cornerBefore(maxX) + 1, xs.length - 1);

			return {
				box: { ...box, minX, maxX },
				xs: xs.slice(first, last + 1),
				ys: ys.slice(first, last + 1),
			};
		},
		isSeen: (x, y) => {
			if (x < box.minX || x > box.maxX || y < box.minY) {
				return false;
			}

			return y < heightAt(cornerBefore(x), x);
		},
	};
};
