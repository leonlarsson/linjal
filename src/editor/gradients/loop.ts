import { allInLoop, countInLoop, ownLookOf } from "#/doc/gradients/gradientLoop";
import { LONGEST_LOOP, MOST_IN_LOOP, type TGradient } from "#/doc/gradients/gradientSchema";
import { usualSecondsOf } from "#/doc/gradients/gradientShapes";
import { clamp, mod } from "#/lib/math";

import { anotherGradient } from "./gradientThrows";

type TOther = TGradient["others"][number];

/** A row of gradients as one loop, with the one at `place` in hand. */
const loopOf = (row: TGradient[], place: number, loopSeconds: number): TGradient => {
	const { width, height } = row[place];
	const others = [...row.slice(place + 1), ...row.slice(0, place)].map(
		(gradient, i): TOther => ({ id: `o${i + 1}`, ...ownLookOf(gradient) }),
	);

	return { ...row[place], width, height, loopSeconds, others, place };
};

/** How long each has at least in a loop made of several at once, in seconds. */
const SECONDS_EACH = 9;

/** Some gradients as one loop, the first of them in hand. */
export const loopThrough = (gradients: TGradient[]) =>
	loopOf(
		gradients,
		0,
		gradients.reduce(
			(sum, { shape }) => sum + Math.max(SECONDS_EACH, usualSecondsOf(shape) / 2),
			0,
		),
	);

/** All of a loop in the order they're shown, each a gradient of its own. */
export const rowOf = (gradient: TGradient) => {
	const all = allInLoop({ ...gradient });
	const row = all.map((_, i) => all[mod(i - gradient.place, all.length)]);

	return row.map((one) => ({ ...one, others: [], place: 0 }));
};

/** The same loop with another one of it in hand. */
export const withInHand = (gradient: TGradient, place: number) =>
	loopOf(rowOf(gradient), place, gradient.loopSeconds);

/** The same loop with one of it faster or slower, and the same one in hand. */
export const withSpeedAt = (gradient: TGradient, place: number, speed: number): TGradient => {
	const after = mod(place - gradient.place, countInLoop(gradient));

	return after === 0
		? { ...gradient, speed }
		: {
				...gradient,
				others: gradient.others.map((one, i) => (i === after - 1 ? { ...one, speed } : one)),
			};
};

/** Each keeps the time it had, however many there come to be. */
const secondsFor = ({ loopSeconds }: TGradient, from: number, to: number) =>
	from < 2 || to < 2 ? loopSeconds : clamp(Math.round((loopSeconds * to) / from), 2, LONGEST_LOOP);

export const isLoopFull = (gradient: TGradient) => countInLoop(gradient) >= MOST_IN_LOOP;

/** Another gradient after the one in hand, which is then in hand itself. */
export const withAnother = (gradient: TGradient, added = anotherGradient(gradient)) => {
	const row = rowOf(gradient);
	const place = gradient.place + 1;

	return loopOf(
		[...row.slice(0, place), { ...added, others: [], place: 0 }, ...row.slice(place)],
		place,
		secondsFor(gradient, row.length, row.length + 1),
	);
};

/** The loop without the one in hand; the one before it is in hand then. */
export const withoutInHand = (gradient: TGradient) => {
	const row = rowOf(gradient);
	const left = row.filter((_, i) => i !== gradient.place);

	return loopOf(
		left,
		Math.max(gradient.place - 1, 0),
		secondsFor(gradient, row.length, left.length),
	);
};

/** One gradient put in the place of the one in hand, in the loop that one was in and as fast. */
export const inPlaceOf = (gradient: TGradient, next: TGradient): TGradient =>
	next.others.length > 0
		? next
		: {
				...next,
				speed: gradient.speed,
				others: gradient.others,
				place: gradient.place,
				loopSeconds: gradient.others.length > 0 ? gradient.loopSeconds : next.loopSeconds,
			};
