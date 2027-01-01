import type { TVec } from "#/lib/math";

/** Lines that run over a grid of places, and what's done with such a line. */

/** The steps a line can take from a place, going round, and how far it may turn at once. */
export interface ILattice {
	steps: TVec[];
	/** Where a step of 1, 0 and of 0, 1 lead, in places. */
	across: TVec;
	down: TVec;
}

const EIGHTHS: TVec[] = [
	[1, 0],
	[1, 1],
	[0, 1],
	[-1, 1],
	[-1, 0],
	[-1, -1],
	[0, -1],
	[1, -1],
];

export const LATTICES = {
	eighths: { steps: EIGHTHS, across: [1, 0], down: [0, 1] },
	square: { steps: EIGHTHS.filter((_, i) => i % 2 === 0), across: [1, 0], down: [0, 1] },
	hex: {
		steps: [
			[1, 0],
			[0, 1],
			[-1, 1],
			[-1, 0],
			[0, -1],
			[1, -1],
		],
		across: [1, 0],
		down: [0.5, Math.sqrt(3) / 2],
	},
} satisfies Record<string, ILattice>;

export type TLatticeName = keyof typeof LATTICES;

/** Only the places where a route turns, and its ends. */
export const cornersOfRoute = (places: TVec[]) =>
	places.filter((at, i) => {
		const [before, after] = [places[i - 1], places[i + 1]];

		return (
			!before ||
			!after ||
			at[0] - before[0] !== after[0] - at[0] ||
			at[1] - before[1] !== after[1] - at[1]
		);
	});

/** Which step leads closest to a way. */
export const stepTowards = ({ steps, across, down }: ILattice, [x, y]: TVec) => {
	let [best, most] = [0, Number.NEGATIVE_INFINITY];
	steps.forEach(([a, b], i) => {
		const to: TVec = [a * across[0] + b * down[0], a * across[1] + b * down[1]];
		const alike = (to[0] * x + to[1] * y) / Math.hypot(...to);

		if (alike > most + 1e-9) {
			[best, most] = [i, alike];
		}
	});

	return best;
};

/** A line's corners rounded: each cut off by up to `reach`, and a curve put in as short pieces. */
export const roundedLine = (spots: TVec[], reach: number, pieces = 5): TVec[] =>
	reach <= 0
		? spots
		: spots.flatMap((at, i) => {
				const [before, after] = [spots[i - 1], spots[i + 1]];

				if (!before || !after) {
					return [at];
				}

				const cut = (to: TVec): TVec => {
					const far = Math.hypot(to[0] - at[0], to[1] - at[1]) || 1;
					const by = Math.min(reach, far / 2) / far;

					return [at[0] + (to[0] - at[0]) * by, at[1] + (to[1] - at[1]) * by];
				};
				const [from, to] = [cut(before), cut(after)];

				return Array.from({ length: pieces + 1 }, (_, k): TVec => {
					const t = k / pieces;
					const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];

					return [from[0] * a + at[0] * b + to[0] * c, from[1] * a + at[1] * b + to[1] * c];
				});
			});

/** The part of a line from one length along it to another; nothing where that's off its ends. */
export const partOfLine = (spots: TVec[], from: number, to: number): TVec[] => {
	const part: TVec[] = [];
	let gone = 0;

	for (let i = 1; i < spots.length; i++) {
		const [a, b] = [spots[i - 1], spots[i]];
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
		const [start, end] = [Math.max(from - gone, 0), Math.min(to - gone, length)];

		if (end > start && length > 0) {
			const at = (far: number): TVec => [
				a[0] + ((b[0] - a[0]) * far) / length,
				a[1] + ((b[1] - a[1]) * far) / length,
			];

			if (part.length === 0) {
				part.push(at(start));
			}

			part.push(at(end));
		}

		gone += length;
	}

	return part;
};

export const lengthOfLine = (spots: TVec[]) =>
	spots.reduce(
		(sum, [x, y], i) => (i === 0 ? 0 : sum + Math.hypot(x - spots[i - 1][0], y - spots[i - 1][1])),
		0,
	);
