import { degToRad, distance, lerpVec, type TVec } from "#/lib/math";

import { BEND_KINDS, type TGradientBend } from "./gradientSchema";

/** How many numbers a step is: from, to, reach, turn in radians, growth as a logarithm, and its kind. */
export const STEP_NUMBERS = 8;
/** The most steps all the bends of a gradient are drawn in. */
export const MOST_STEPS = 1024;

/** How long a step of a stir is against its reach: longer, and what's stirred would tear. */
const STEP_LENGTH = 0.3;

/** The way a hand went, from where it took hold to where it let go. */
export const wayOf = ({ x, y, toX, toY, path }: TGradientBend): TVec[] => [
	[x, y],
	...path,
	[toX, toY],
];

export const lengthOf = (way: TVec[]) =>
	way.reduce((sum, place, i) => sum + (i > 0 ? distance(way[i - 1], place) : 0), 0);

/** A stir as far as a hand had come by a length of its way. */
export const stirredUpTo = (bend: TGradientBend, length: number): TGradientBend => {
	const way = wayOf(bend);
	let left = length;

	for (let i = 1; i < way.length; i++) {
		const far = distance(way[i - 1], way[i]);

		if (left < far) {
			const [toX, toY] = lerpVec(way[i - 1], way[i], left / far);

			return { ...bend, path: bend.path.slice(0, i - 1), toX, toY };
		}

		left -= far;
	}

	return bend;
};

/** A stir as short steps, each no longer than `most`. */
const stepsOf = (bend: TGradientBend, most: number) => {
	const way = wayOf(bend);
	const steps: [TVec, TVec][] = [];
	let from = way[0];
	let left = most;

	for (const place of way.slice(1)) {
		let start = from;
		let far = distance(start, place);

		while (far >= left) {
			const to = lerpVec(start, place, left / far);
			steps.push([from, to]);
			from = to;
			start = to;
			far = distance(start, place);
			left = most;
		}

		// What's left of this piece is the start of the next step, straight across the corner.
		left -= far;

		if (place === way[way.length - 1] && far > 0) {
			steps.push([from, place]);
		}
	}

	return steps;
};

/** All that was done to a gradient as the graphics card undoes it, step by step, the last one last. */
export const bendSteps = (bends: TGradientBend[]) => {
	const stirs = bends.filter(({ kind }) => kind === "stir");
	const wanted = stirs.reduce(
		(sum, bend) => sum + lengthOf(wayOf(bend)) / (bend.reach * STEP_LENGTH) + 2,
		0,
	);
	const room = MOST_STEPS - (bends.length - stirs.length);
	const longer = Math.max(wanted / room, 1);
	const rows = bends.flatMap((bend) => {
		const { reach, turn, growth, kind } = bend;
		const rest = [reach, degToRad(turn), Math.log(growth), BEND_KINDS.indexOf(kind)];
		const steps: [TVec, TVec][] =
			kind === "stir"
				? stepsOf(bend, reach * STEP_LENGTH * longer)
				: [
						[
							[bend.x, bend.y],
							[bend.toX, bend.toY],
						],
					];

		return steps.map(([from, to]) => [...from, ...to, ...rest]);
	});

	return new Float32Array(rows.slice(-MOST_STEPS).flat());
};
