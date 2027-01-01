import { mixColors } from "#/lib/color";
import { lerp, turnBetween } from "#/lib/math";

import { bendSteps, rewoundShare, STEP_NUMBERS, stepsUpTo } from "./gradientBends";
import type {
	TEffectPlace,
	TGradient,
	TGradientEffect,
	TGradientLamp,
	TSecondShape,
} from "./gradientSchema";

/** The settings halfway between two are halfway themselves. */
const MIXED = [
	"shiftX",
	"shiftY",
	"softness",
	"folds",
	"detail",
	"light",
	"film",
	"grain",
	"exposure",
	"contrast",
	"saturation",
	"vividness",
	"blackness",
	"sway",
] as const;

export const countInLoop = ({ others }: TGradient) => others.length + 1;

/** How long a loop takes to play, in seconds: in one with several only what moves is faster, not the loop. */
export const playedSecondsOf = ({
	loopSeconds,
	speed,
	others,
}: Pick<TGradient, "loopSeconds" | "speed" | "others">) =>
	others.length > 0 ? loopSeconds : loopSeconds / speed;

/** How fast each one of a loop moves, or 1 for one by itself: that one's loop is shorter instead. */
export const speedsOf = ({ speed, others }: TGradient) =>
	others.length > 0 ? [speed, ...others.map((one) => one.speed)] : [1];

/** How long each one of a loop has beside the others, from the one in hand on. */
export const staysOf = ({ stay, others }: TGradient) =>
	others.length > 0 ? [stay, ...others.map((one) => one.stay)] : [1];

/** How long it is from the middle of each one's time to the middle of the next one's. */
const stretchesOf = (stays: number[]) =>
	stays.map((stay, i) => (stay + stays[(i + 1) % stays.length]) / 2);

const sumOf = (numbers: number[]) => numbers.reduce((sum, each) => sum + each, 0);

/** What share of the way round a loop one of it is in the middle of its time. */
export const middleOf = (stays: number[], which: number) =>
	sumOf(stretchesOf(stays).slice(0, which)) / sumOf(stays);

/** Where in a loop it's the same to see as it was before its gradients got other times. */
export const sameMomentIn = (time: number, before: number[], after: number[]) => {
	const [was, is] = [stretchesOf(before), stretchesOf(after)];
	const at = time * sumOf(before);
	const starts = was.map((_, i) => sumOf(was.slice(0, i)));
	const which = Math.max(starts.filter((start) => start <= at).length - 1, 0);
	const along = (at - starts[which]) / was[which];

	return (sumOf(is.slice(0, which)) + along * is[which]) / sumOf(after);
};

/**
 * How often everything sways there and back while a loop goes round.
 * One with several is longer, and would hardly move if it swayed only once.
 */
export const swaysOf = (gradient: TGradient) => {
	const stays = staysOf(gradient);
	const moved = sumOf(speedsOf(gradient).map((speed, i) => speed * stays[i]));

	return Math.max(Math.round(moved * 0.75), 1);
};

/**
 * How far everything has swayed at a share of the way round a loop, in whole sways by its end.
 * It goes faster while a faster one is there, and changes little by little on the way to the next.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const swayedAt = (time: number, speeds: number[], sways: number, stays: number[]) => {
	const count = stays.length;
	let along = (time - Math.floor(time)) * stays.reduce((sum, stay) => sum + stay, 0);
	let before = 0;
	let which = 0;

	// Half of its own time and half of the next one's, each at its own speed.
	for (; which < count - 1; which++) {
		const stretch = (stays[which] + stays[which + 1]) / 2;

		if (along < stretch) {
			break;
		}

		along -= stretch;
		before += (speeds[which] * stays[which] + speeds[which + 1] * stays[which + 1]) / 2;
	}

	const after = (which + 1) % count;
	// As in alongLoop(): how long it takes to become the next one.
	const change = 0.74 * Math.min(stays[which], stays[after]);
	const starts = (stays[which] - change) / 2;
	const part = Math.min(Math.max((along - starts) / change, 0), 1);
	// How much of the next one's speed there was so far: what alongLoop() says, added up.
	const next =
		change * part ** 4 * (part * (part - 3) + 2.5) + Math.max(along - starts - change, 0);
	const now = speeds[which] * (along - next) + speeds[after] * next;
	const all = speeds.reduce((sum, speed, i) => sum + speed * stays[i], 0);

	return (Math.floor(time) + (before + now) / all) * sways;
};

/** All of a loop, from the one in hand on, each as a gradient of its own. */
export const allInLoop = (gradient: TGradient): TGradient[] => {
	const { width, height, loopSeconds, followsDay, others } = gradient;

	return [
		gradient,
		...others.map(({ id: _id, ...look }) => ({
			...look,
			width,
			height,
			loopSeconds,
			followsDay,
			others: [],
			place: 0,
		})),
	];
};

/** What each one of a loop has for itself: the rest is the whole loop's. */
export const ownLookOf = ({
	width: _w,
	height: _h,
	loopSeconds: _s,
	followsDay: _f,
	others: _o,
	place: _p,
	...look
}: TGradient): Omit<TGradient["others"][number], "id"> => look;

/** The same loop with what was done to the one in hand done to all of it. */
export const bentAlike = (gradient: TGradient): TGradient => ({
	...gradient,
	others: gradient.others.map((one) => ({ ...one, bends: gradient.bends })),
});

/**
 * Which one of a loop it is at a share of the way round, and how far that has become the next.
 * Each is halfway to the next when its time is up, however long the next one has.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const alongLoop = (time: number, stays: number[]) => {
	const count = stays.length;
	let along = (time - Math.floor(time)) * stays.reduce((sum, stay) => sum + stay, 0);
	let which = 0;

	for (; which < count - 1; which++) {
		const stretch = (stays[which] + stays[which + 1]) / 2;

		if (along < stretch) {
			break;
		}

		along -= stretch;
	}

	const next = (which + 1) % count;
	// The rest of its time it stays as it is.
	const change = 0.74 * Math.min(stays[which], stays[next]);
	const part = (along - (stays[which] - change) / 2) / change;

	if (count === 1 || part <= 0) {
		return { which, by: 0 };
	}

	if (part >= 1) {
		return { which: next, by: 0 };
	}

	return { which, by: part * part * part * (part * (part * 6 - 15) + 10) };
};

/** The gradients of a loop with each effect at one speed all the way round: what falls would jump if it changed. */
export const atOneSpeed = (all: TGradient[]): TGradient[] => {
	const first = new Map<string, number>();

	for (const { kind, speed } of all.flatMap(({ effects }) => effects)) {
		first.set(kind, first.get(kind) ?? speed);
	}

	return all.map((one) =>
		one.effects.every(({ kind, speed }) => first.get(kind) === speed)
			? one
			: {
					...one,
					effects: one.effects.map((effect) => ({
						...effect,
						speed: first.get(effect.kind) ?? effect.speed,
					})),
				},
	);
};

/** What a loop is at a share of the way round it: one of its gradients, or on its way to the next. */
export const momentAt = (gradient: TGradient, time: number) => {
	const all = atOneSpeed(allInLoop(gradient));
	const { which, by } = alongLoop(time, staysOf(gradient));

	return { from: all[which], to: by > 0 ? all[(which + 1) % all.length] : null, by };
};

export type TMoment = ReturnType<typeof momentAt>;

/** The short way round from one angle to another, in degrees. */
const turnedTo = (from: number, to: number, by: number) => from + turnBetween(from, to) * by;

/** Each lamp on its way to where the other has one; what only one has lights up or goes out. */
const lampsBetween = (from: TGradientLamp[], to: TGradientLamp[], by: number) =>
	(from.length > to.length ? from : to).map((lamp, i) => {
		const a = from.at(i) ?? { ...lamp, brightness: 0 };
		const b = to.at(i) ?? { ...lamp, brightness: 0 };
		const between = (key: "x" | "y" | "brightness" | "reach" | "swing") => lerp(a[key], b[key], by);

		return {
			...lamp,
			x: between("x"),
			y: between("y"),
			brightness: between("brightness"),
			reach: between("reach"),
			swing: between("swing"),
			color: mixColors(a.color, b.color, by),
		};
	});

/** The same of an effect's places. */
const placesBetween = (from: TEffectPlace[], to: TEffectPlace[], by: number) =>
	(from.length > to.length ? from : to).map((place, i) => {
		const [a, b] = [from.at(i) ?? place, to.at(i) ?? place];

		return { ...place, x: lerp(a.x, b.x, by), y: lerp(a.y, b.y, by) };
	});

/** What only one of them has comes or goes little by little. */
const effectsBetween = (from: TGradientEffect[], to: TGradientEffect[], by: number) => {
	const isIn = (effects: TGradientEffect[], { kind }: TGradientEffect) =>
		effects.find((each) => each.kind === kind);

	return [...from, ...to.filter((effect) => !isIn(from, effect))].map((effect) => {
		const [a, b] = [isIn(from, effect), isIn(to, effect)];

		const isOther = a?.kind === "pattern" && (a.pattern !== b?.pattern || a.size !== b.size);

		// A pattern can't become another little by little, nor a place a line: the one goes, and then the other comes.
		if (a && b && (isOther || a.isLine !== b.isLine)) {
			return by < 0.5
				? { ...a, amount: a.amount * (1 - by * 2) }
				: { ...b, amount: b.amount * (by * 2 - 1) };
		}

		return {
			...effect,
			amount: lerp(a?.amount ?? 0, b?.amount ?? 0, by),
			size: lerp((a ?? effect).size, (b ?? effect).size, by),
			angle: turnedTo((a ?? effect).angle, (b ?? effect).angle, by),
			lamps: lampsBetween(a?.lamps ?? [], b?.lamps ?? [], by),
			trait: lerp((a ?? effect).trait, (b ?? effect).trait, by),
			// One that only comes or goes does so where it is.
			places: placesBetween((a ?? effect).places, (b ?? effect).places, by),
		};
	});
};

/**
 * Whether the shapes beside the own ones of two gradients are the same, so they needn't be drawn twice.
 * One that only one of them has comes or goes little by little.
 */
export const meetAlike = ({ moreShapes: from }: TGradient, { moreShapes: to }: TGradient) =>
	from.every((one, i) => {
		const other = to.at(i);

		return (
			!other || (one.shape === other.shape && one.seed === other.seed && one.meets === other.meets)
		);
	});

const moreShapesBetween = (from: TSecondShape[], to: TSecondShape[], by: number) =>
	(from.length > to.length ? from : to).map((one, i) => {
		const a = from.at(i) ?? { ...one, amount: 0 };
		const b = to.at(i) ?? { ...one, amount: 0 };

		return {
			...a,
			size: a.size * (b.size / a.size) ** by,
			turn: turnedTo(a.turn, b.turn, by),
			amount: lerp(a.amount, b.amount, by),
		};
	});

/** The settings some of the way from one gradient to another; its shape and colors are the first's. */
export const gradientBetween = (from: TGradient, to: TGradient, by: number): TGradient => ({
	...from,
	...Object.fromEntries(MIXED.map((key) => [key, lerp(from[key], to[key], by)])),
	size: from.size * (to.size / from.size) ** by,
	turn: turnedTo(from.turn, to.turn, by),
	hue: turnedTo(from.hue, to.hue, by),
	effects: effectsBetween(from.effects, to.effects, by),
	moreShapes: meetAlike(from, to)
		? moreShapesBetween(from.moreShapes, to.moreShapes, by)
		: from.moreShapes,
});

/**
 * The two sizes one that zooms is drawn at, and how far the second has opened up inside the first.
 * While the first goes past, the same comes up from its heart, and at the end that's as the first began.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const zoomedAt = (size: number, zoom: number, time: number) => {
	const times = 1 + Math.abs(zoom) * 3;
	const opened = zoom < 0 ? 1 - time : time;
	const outer = size * times ** opened;

	return { outer, inner: outer / times, opened };
};

/** Whether it goes into itself as it plays: one by itself, since a loop of several goes on to the next. */
export const zooms = ({ zoom, others }: Pick<TGradient, "zoom" | "others">) =>
	zoom !== 0 && others.length === 0;

/** How many numbers two begin with alike, by whole steps. */
const sharedBy = (one: Float32Array, other: Float32Array) => {
	const ends = one.findIndex((value, i) => value !== other[i]);
	const shared = ends < 0 ? one.length : ends;

	return shared - (shared % STEP_NUMBERS);
};

/**
 * What was done to the picture by hand, as much of it as there is at a moment of the loop.
 * In one that builds up, what was done to both of two stays while one becomes the other.
 */
export const stepsAt = (
	gradient: TGradient,
	time: number,
	{ from, to, by }: TMoment,
	buildsUp = false,
) => {
	if (countInLoop(gradient) === 1) {
		return stepsUpTo(bendSteps(gradient.bends), rewoundShare(gradient.rewind, time));
	}

	const before = bendSteps(from.bends);

	if (!to) {
		return before;
	}

	const after = bendSteps(to.bends);

	// What was done to both of them stays as it is.
	if (before.length === after.length && before.every((value, i) => value === after[i])) {
		return before;
	}

	const kept = buildsUp ? sharedBy(before, after) : 0;
	const left = stepsUpTo(before.slice(kept), 1 - by);
	const come = stepsUpTo(after.slice(kept), by);
	const steps = new Float32Array(kept + left.length + come.length);
	steps.set(before.subarray(0, kept));
	steps.set(left, kept);
	steps.set(come, kept + left.length);

	return steps;
};
