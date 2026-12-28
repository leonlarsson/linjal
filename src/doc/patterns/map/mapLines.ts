import { clamp, lerp, type TVec } from "#/lib/math";

import { turnOf } from "../coral/coralGrowth";
import { type IContourGrid } from "../shared/contours";
import { simplified } from "../shared/outlines";

export const far = ([ax, ay]: TVec, [bx, by]: TVec) =>
	Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

export const lengthOf = (spots: TVec[]) =>
	spots.reduce((sum, spot, i) => (i === 0 ? 0 : sum + far(spots[i - 1], spot)), 0);

/** A loop with fewer points: thinned in two halves, since a line back to its own start has no length to go by. */
export const slimLoop = (spots: TVec[], tolerance: number): TVec[] => {
	const middle = Math.floor(spots.length / 2);

	return [
		...simplified(spots.slice(0, middle + 1), tolerance).slice(0, -1),
		...simplified([...spots.slice(middle), spots[0]], tolerance).slice(0, -1),
	];
};

/** Places in an order to visit them, each the nearest to the last, as long as none is too far off. */
export const chainOf = (spots: TVec[], most: number, reach = Number.POSITIVE_INFINITY): TVec[] => {
	const left = [...spots];
	const chain: TVec[] = left.splice(0, 1);

	while (left.length > 0 && chain.length < most) {
		const [x, y] = chain[chain.length - 1];
		const far = left.map((spot) => (spot[0] - x) ** 2 + (spot[1] - y) ** 2);
		const nearest = Math.min(...far);

		if (nearest > reach * reach) {
			break;
		}

		chain.push(...left.splice(far.indexOf(nearest), 1));
	}

	return chain;
};

/** The place a share of the way along a line, and the way it runs there. */
export const alongLine = (spots: TVec[], share: number): { at: TVec; way: TVec } => {
	let left = lengthOf(spots) * clamp(share, 0, 1);

	for (let i = 1; i < spots.length; i++) {
		const [a, b] = [spots[i - 1], spots[i]];
		const long = far(a, b);

		if (left <= long || i === spots.length - 1) {
			const t = long === 0 ? 0 : Math.min(left / long, 1);

			return {
				at: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)],
				way: long === 0 ? [1, 0] : [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
			};
		}

		left -= long;
	}

	return { at: spots[0] ?? [0, 0], way: [1, 0] };
};

/** Places evenly along a line. */
export const spacedAlong = (spots: TVec[], apart: number) => {
	const all: { at: TVec; way: TVec }[] = [];
	let left = apart / 2;

	for (let i = 1; i < spots.length; i++) {
		const [a, b] = [spots[i - 1], spots[i]];
		const long = far(a, b);

		if (long === 0) {
			continue;
		}

		const way: TVec = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];

		while (left <= long) {
			all.push({ at: [a[0] + way[0] * left, a[1] + way[1] * left], way });
			left += apart;
		}

		left -= long;
	}

	return all;
};

/** A line made rounder by cutting its corners. */
export const rounder = (spots: TVec[], isClosed: boolean, passes = 2): TVec[] => {
	let now = spots;

	for (let pass = 0; pass < passes; pass++) {
		const count = isClosed ? now.length : now.length - 1;
		const cut = Array.from({ length: count }, (_, i): TVec[] => {
			const [[ax, ay], [bx, by]] = [now[i], now[(i + 1) % now.length]];

			return [
				[ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25],
				[ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75],
			];
		}).flat();
		now = isClosed ? cut : [now[0], ...cut, now[now.length - 1]];
	}

	return now;
};

export const ringOf = ([x, y]: TVec, radius: number, sides = 40): TVec[] =>
	Array.from({ length: sides }, (_, i) => {
		const [cos, sin] = turnOf(i / sides);

		return [x + cos * radius, y + sin * radius];
	});

/** An outline round a place that isn't quite a circle. */
export const blobOf = (
	[x, y]: TVec,
	radius: number,
	random: () => number,
	{ squash = 1, unevenness = 0.35, sides = 11 } = {},
): TVec[] =>
	rounder(
		Array.from({ length: sides }, (_, i): TVec => {
			const [cos, sin] = turnOf(i / sides);
			const out = radius * (1 + (random() - 0.5) * 2 * unevenness);

			return [x + cos * out, y + sin * out * squash];
		}),
		true,
	);

/** A grid with a rim of the lowest round it, so every area on it is closed. */
export const rimmed = ({ columns, rows, values, at }: IContourGrid): IContourGrid => {
	const wide = columns + 3;
	const all = new Float64Array(wide * (rows + 3)).fill(-99);

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			all[(r + 1) * wide + c + 1] = values[r * (columns + 1) + c];
		}
	}

	return { columns: columns + 2, rows: rows + 2, values: all, at: (c, r) => at(c - 1, r - 1) };
};
