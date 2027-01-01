import { clamp, mod, seededRandom, smooth, type TVec } from "#/lib/math";

import { lengthOfLine, partOfLine } from "../shared/lattice";

import type { IMetroParts } from "./metroParts";
import type { IMetroOptions } from "./metroSchema";

/** What moves on a Metro: trains along its lines, and the lines themselves while they're drawn. */

/** How long a carriage is, the gap after it, and how far apart trains are, in steps. */
const CARRIAGE = { long: 1, gap: 0.14 };

const BETWEEN_TRAINS = 26;

/** The carriages on a line, each as a part of it. */
export const carriagesOf = (
	{ metro, seed, flowShift }: IMetroOptions,
	{ layout, spots }: IMetroParts,
	line: number,
): TVec[][] | null => {
	const random = seededRandom(seed * 53 + line * 31 + 7);
	const [hasTrains, starts, turned] = [random(), random(), random()];

	if (hasTrains >= metro.trainShare) {
		return null;
	}

	const { step } = layout.grid;
	const { isLoop } = layout.lines[line].route.plan;
	const course = turned < 0.5 ? spots[line] : [...spots[line]].reverse();
	const long = lengthOfLine(course);
	const many = Math.max(Math.round(metro.trainLength / (CARRIAGE.long + CARRIAGE.gap)), 1);
	const carriage = (metro.trainLength * step) / (many + (many - 1) * CARRIAGE.gap);
	const train = metro.trainLength * step;
	const round = isLoop ? long : long + train;
	const trains = Math.max(Math.round(long / (BETWEEN_TRAINS * step)), 1);

	return Array.from({ length: trains }, (_, i) => i).flatMap((i) => {
		const front = mod(flowShift * metro.trainRounds + starts + i / trains, 1) * round;

		return Array.from({ length: many }, (_, k) => k).flatMap((k) => {
			const to = front - k * carriage * (1 + CARRIAGE.gap);
			const parts = [[to - carriage, to]];

			if (isLoop && to - carriage < 0) {
				parts.push([to - carriage + long, to + long]);
			}

			return parts
				.map(([from, end]) => partOfLine(course, Math.max(from, 0), Math.min(end, long)))
				.filter((part) => part.length > 1);
		});
	});
};

/** How far along a line the spot on it is that's nearest to another. */
const alongOf = (spots: TVec[], [x, y]: TVec) => {
	let [best, least, gone] = [0, Number.POSITIVE_INFINITY, 0];

	for (let i = 1; i < spots.length; i++) {
		const [[ax, ay], [bx, by]] = [spots[i - 1], spots[i]];
		const [dx, dy] = [bx - ax, by - ay];
		const long = Math.hypot(dx, dy);
		const share = clamp(((x - ax) * dx + (y - ay) * dy) / (long * long || 1), 0, 1);
		const off = Math.hypot(ax + dx * share - x, ay + dy * share - y);

		if (off < least - 1e-6) {
			[best, least] = [gone + long * share, off];
		}

		gone += long;
	}

	return best;
};

/** How long an interchange takes to grow, and a stop once its line is there, in steps. */
const GROWING = { interchange: 1.5, stop: 0.6 };

/** How far a map has been drawn: out from every interchange at once, along each of its lines. */
export const drawingOf = ({ metro }: IMetroOptions, { layout, spots }: IMetroParts) => {
	const { drawn } = metro;

	if (drawn >= 1) {
		return {
			linePartsOf: (line: number) => [spots[line]],
			shownAt: (_at: TVec, _on: number[]) => 1,
			interchangeShown: 1,
		};
	}

	const { grid, stations, lines } = layout;
	const { step } = grid;
	const starts = spots.map((course, line) => {
		const met = stations
			.filter((one) => one.kind === "interchange" && one.lines.includes(line))
			.map(({ place }) => alongOf(course, grid.placeAt(...place)));
		const long = lengthOfLine(course);
		const own = met.length > 0 ? met : [long / 2];

		// A loop's interchange is at both ends of it, if it's where the loop was begun.
		return {
			long,
			own: lines[line].route.plan.isLoop ? own.flatMap((at) => [at - long, at, at + long]) : own,
		};
	});
	const leastFrom = (line: number, along: number) =>
		Math.min(...starts[line].own.map((at) => Math.abs(at - along)));
	const furthest = Math.max(
		...starts.map(({ long, own }, line) => {
			const sorted = [...own].sort((a, b) => a - b);
			const between = sorted.slice(1).map((at, i) => (at + sorted[i]) / 2);

			return Math.max(
				...[0, long, ...between.filter((at) => at > 0 && at < long)].map((at) =>
					leastFrom(line, at),
				),
			);
		}),
		0,
	);
	const gone = drawn * (furthest + (GROWING.interchange + GROWING.stop) * step);
	const reached = Math.max(gone - GROWING.interchange * step, 0);

	return {
		linePartsOf: (line: number): TVec[][] => {
			if (reached === 0) {
				return [];
			}

			const { long, own } = starts[line];
			const parts: [number, number][] = [];

			for (const at of [...own].sort((a, b) => a - b)) {
				const [from, to] = [Math.max(at - reached, 0), Math.min(at + reached, long)];
				const last = parts[parts.length - 1];

				if (last && from <= last[1]) {
					last[1] = Math.max(last[1], to);
				} else if (to > from) {
					parts.push([from, to]);
				}
			}

			return parts
				.map(([from, to]) => partOfLine(spots[line], from, to))
				.filter((part) => part.length > 1);
		},
		/** How much there is of a mark on some lines, from none until all of them have reached it. */
		shownAt: (at: TVec, on: number[]) =>
			smooth(
				clamp(
					Math.min(...on.map((line) => reached - leastFrom(line, alongOf(spots[line], at)))) /
						(GROWING.stop * step),
					0,
					1,
				),
			),
		interchangeShown: smooth(clamp(gone / (GROWING.interchange * step), 0, 1)),
	};
};
