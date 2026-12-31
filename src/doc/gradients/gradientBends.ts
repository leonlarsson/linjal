import { degToRad, distance, lerpVec, TAU, type TVec } from "#/lib/math";

import { BEND_KINDS, type TGradientBend } from "./gradientSchema";

/**
 * How many numbers a step is: from, to, reach, turn in radians, growth as a logarithm, and its kind.
 * A drop's third is its tone.
 */
export const STEP_NUMBERS = 8;
/** The most steps all the bends of a gradient are drawn in. */
export const MOST_STEPS = 1024;

/** The kind of a step no hand makes: a wave that goes out from a place, as a beat of a song sends one. */
export const RIPPLE = BEND_KINDS.length;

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

		if (kind === "drop") {
			return [[bend.x, bend.y, bend.tone, 0, ...rest]];
		}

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

/** How much of what was done is there at a share of the way round a loop: all of it at both ends. */
export const rewoundShare = (rewind: number, time: number) =>
	1 - rewind * (0.5 - 0.5 * Math.cos(time * TAU));

/**
 * The steps as far as they're done when only a share of them is, the last one of those in part.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const stepsUpTo = (steps: Float32Array<ArrayBuffer>, share: number) => {
	const size = 8;
	const count = steps.length / size;
	// What's done in one go takes as long as a few steps of a stir.
	const lengthAt = (i: number) => (steps[i * size + 7] === 1 ? 1 : 8);
	let left = 0;

	for (let i = 0; i < count; i++) {
		left += lengthAt(i);
	}

	left *= share;

	for (let i = 0; i < count; i++) {
		const part = left / lengthAt(i);

		if (part <= 0) {
			return steps.slice(0, i * size);
		}

		if (part < 1) {
			const done = steps.slice(0, (i + 1) * size);
			const at = i * size;

			// A drop grows by its area.
			if (done[at + 7] === 3) {
				done[at + 4] *= Math.sqrt(part);

				return done;
			}

			done[at + 2] = done[at] + (done[at + 2] - done[at]) * part;
			done[at + 3] = done[at + 1] + (done[at + 3] - done[at + 1]) * part;
			done[at + 5] *= part;
			done[at + 6] *= part;

			return done;
		}

		left -= lengthAt(i);
	}

	return steps;
};
