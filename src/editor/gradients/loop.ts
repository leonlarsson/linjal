import { allInLoop, countInLoop, ownLookOf } from "#/doc/gradients/gradientLoop";
import { LONGEST_LOOP, MOST_IN_LOOP, type TGradient } from "#/doc/gradients/gradientSchema";
import { usualSecondsOf } from "#/doc/gradients/gradientShapes";
import { clamp, mod, round } from "#/lib/math";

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
		gradients.map((one) => ({ ...one, stay: 1 })),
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

/** The same loop with one of it at another place in the row, and the same one in hand. */
export const withMovedTo = (gradient: TGradient, from: number, to: number): TGradient => {
	const places = rowOf(gradient).map((_, place) => place);
	places.splice(to, 0, ...places.splice(from, 1));
	const row = rowOf(gradient);

	return loopOf(
		places.map((place) => row[place]),
		places.indexOf(gradient.place),
		gradient.loopSeconds,
	);
};

/** The same loop with something of one of it set, and the same one in hand. */
const withSetAt = (
	gradient: TGradient,
	place: number,
	set: Partial<Pick<TGradient, "speed" | "stay">>,
): TGradient => {
	const after = mod(place - gradient.place, countInLoop(gradient));

	return after === 0
		? { ...gradient, ...set }
		: {
				...gradient,
				others: gradient.others.map((one, i) => (i === after - 1 ? { ...one, ...set } : one)),
			};
};

/** The same loop with one of it faster or slower. */
export const withSpeedAt = (gradient: TGradient, place: number, speed: number) =>
	withSetAt(gradient, place, { speed });

const staysIn = (row: TGradient[]) => row.reduce((sum, { stay }) => sum + stay, 0);

/** How many seconds each of a loop has, in the order they're shown. */
export const secondsIn = (gradient: TGradient) => {
	const row = rowOf(gradient);

	return row.map(({ stay }) => round((gradient.loopSeconds * stay) / staysIn(row), 2));
};

/** The least one of a loop can have, in seconds. */
export const LEAST_SECONDS = 1;

/** The most one of a loop can have, in seconds: what the others leave of the longest loop. */
export const mostSecondsAt = (gradient: TGradient, place: number) => {
	const seconds = secondsIn(gradient);
	const rest = seconds.reduce((sum, each, i) => (i === place ? sum : sum + each), 0);

	return Math.max(Math.floor(LONGEST_LOOP - rest), LEAST_SECONDS);
};

/** The same loop with one of it there for longer or shorter, and so the loop: the others keep their time. */
export const withSecondsAt = (gradient: TGradient, place: number, seconds: number): TGradient => {
	const row = rowOf(gradient);
	const secondsOfOne = gradient.loopSeconds / staysIn(row);
	const wanted = clamp(seconds, LEAST_SECONDS, mostSecondsAt(gradient, place));
	const made = withSetAt(gradient, place, { stay: wanted / secondsOfOne });

	return {
		...made,
		loopSeconds: clamp(round(staysIn(rowOf(made)) * secondsOfOne, 3), 2, LONGEST_LOOP),
	};
};

/** Each keeps the time it had, however many there come to be. */
const secondsFor = ({ loopSeconds }: TGradient, from: TGradient[], to: TGradient[]) =>
	from.length < 2 || to.length < 2
		? loopSeconds
		: clamp(round((loopSeconds * staysIn(to)) / staysIn(from), 3), 2, LONGEST_LOOP);

/** One by itself has all the time there is, so what it had in a loop is nothing to keep. */
const alone = (gradient: TGradient): TGradient => ({ ...gradient, stay: 1, others: [], place: 0 });

export const isLoopFull = (gradient: TGradient) => countInLoop(gradient) >= MOST_IN_LOOP;

/** Another gradient after the one in hand, which is then in hand itself. */
export const withAnother = (gradient: TGradient, added = anotherGradient(gradient)) => {
	const row = gradient.others.length > 0 ? rowOf(gradient) : [alone(gradient)];
	const place = gradient.place + 1;
	const more = [...row.slice(0, place), alone(added), ...row.slice(place)];

	return loopOf(more, place, secondsFor(gradient, row, more));
};

/** The loop without the one in hand; the one before it is in hand then. */
export const withoutInHand = (gradient: TGradient) => {
	const row = rowOf(gradient);
	const left = row.filter((_, i) => i !== gradient.place);

	return loopOf(
		left.length > 1 ? left : left.map(alone),
		Math.max(gradient.place - 1, 0),
		secondsFor(gradient, row, left),
	);
};

/** One gradient put in the place of the one in hand, in the loop that one was in, as fast and for as long. */
export const inPlaceOf = (gradient: TGradient, next: TGradient): TGradient =>
	next.others.length > 0
		? next
		: {
				...next,
				speed: gradient.speed,
				stay: gradient.stay,
				others: gradient.others,
				place: gradient.place,
				loopSeconds: gradient.others.length > 0 ? gradient.loopSeconds : next.loopSeconds,
			};
