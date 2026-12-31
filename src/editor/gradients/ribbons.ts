import { bendSteps } from "#/doc/gradients/gradientBends";
import { carriedAlong, takenBack } from "#/doc/gradients/gradientCarried";
import {
	MOST_PATH,
	MOST_RIBBONS,
	type TGradient,
	type TGradientBend,
	type TGradientRibbon,
} from "#/doc/gradients/gradientSchema";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { writes } from "#/doc/gradients/gradientWords";
import { freeIdIn } from "#/doc/patterns/settings/items";
import {
	add,
	clamp,
	degToRad,
	distance,
	rotate,
	scale,
	sub,
	type TVec,
	thousandths,
} from "#/lib/math";

import { bendOf, movedWhole, withBend } from "./bends";

/** What the next ribbon is made of. */
export type TCloth = Pick<TGradientRibbon, "tone" | "twist">;

export const FIRST_CLOTH: TCloth = { tone: 0.5, twist: 0.5 };

export const RIBBON_WIDTH = { min: 0.03, max: 1 };

/** How far apart the places a hand draws a ribbon through are. */
const A_STEP = 0.055;
/** How near where it began a ribbon ends, against its width, for its ends to be joined. */
const JOINS_WITHIN = 1.1;
/** How many times that far it has to go first. */
const LEAST_ROUND = 6;

/**
 * A gradient with its ribbons as stirs, where they're seen, in place of its bends.
 * A hand takes hold of one as it does of those, and `withRibbonsInHand()` makes ribbons of them again.
 */
export const ribbonsInHand = (gradient: TGradient): TGradient => ({
	...gradient,
	bends: gradient.ribbons.map(({ id, path, width }): TGradientBend => {
		const seen =
			gradient.bends.length > 0 ? path.map(carriedAlong(bendSteps(gradient.bends))) : path;
		const [[x, y], [toX, toY]] = [seen[0], seen[seen.length - 1]];

		return {
			id,
			kind: "stir",
			x,
			y,
			toX,
			toY,
			path: seen.slice(1, -1),
			reach: width,
			turn: 0,
			growth: 1,
			tone: 0,
		};
	}),
});

const lengthOf = (path: TVec[]) =>
	path.reduce((sum, place, i) => (i === 0 ? 0 : sum + distance(path[i - 1], place)), 0);

const endsMeet = (path: TVec[], width: number) => {
	const near = Math.max(width * JOINS_WITHIN, 0.08);

	return distance(path[0], path[path.length - 1]) < near && lengthOf(path) > near * LEAST_ROUND;
};

/** The way of one in hand, with what it was turned and sized by since. */
const pathOf = ({ x, y, toX, toY, path, turn, growth }: TGradientBend): TVec[] => {
	const way: TVec[] = [[x, y], ...path, [toX, toY]];

	if (turn === 0 && growth === 1) {
		return way;
	}

	const [low, high] = [Math.min, Math.max].map((most) =>
		[0, 1].map((axis) => most(...way.map((place) => place[axis]))),
	);
	const middle: TVec = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2];

	return way.map((place) => {
		const moved = add(middle, scale(rotate(sub(place, middle), degToRad(turn)), growth));

		return [thousandths(moved[0]), thousandths(moved[1])];
	});
};

/** Whether a hand left one where it was. */
const isAsNear = (bend: TGradientBend, last: TGradientBend) => {
	const [way, before] = [pathOf(bend), pathOf(last)];

	return (
		way.length === before.length &&
		Math.abs(bend.reach - last.reach) < 0.0015 &&
		way.every((place, i) => distance(place, before[i]) < 0.0015)
	);
};

/** A gradient with its ribbons as a hand left them, and a new one of this cloth. */
export const withRibbonsInHand = (
	gradient: TGradient,
	held: TGradient,
	cloth: TCloth,
): TGradient => {
	const by: TVec = [held.shiftX - gradient.shiftX, held.shiftY - gradient.shiftY];
	const turn = held.turn - gradient.turn;
	const times = held.size / gradient.size;
	const isMoved = turn !== 0 || times !== 1 || by[0] !== 0 || by[1] !== 0;
	const about: TVec = [gradient.shiftX, gradient.shiftY];
	const moved = isMoved ? movedWhole(gradient, { about, by, turn, times }) : gradient;
	const known = new Map(moved.ribbons.map((ribbon) => [ribbon.id, ribbon]));
	const seen = new Map(ribbonsInHand(moved).bends.map((bend) => [bend.id, bend]));
	const back = moved.bends.length > 0 ? takenBack(bendSteps(moved.bends)) : null;

	return {
		...moved,
		ribbons: held.bends.slice(0, MOST_RIBBONS).map((own) => {
			const [before, last] = [known.get(own.id), seen.get(own.id)];
			// Letters grow with the whole by themselves, and how wide they are for their size stays.
			const isSized = times !== 1 && before && last && writes(before);
			const bend = isSized ? { ...own, reach: last.reach } : own;

			if (before && last && isAsNear(bend, last)) {
				return before;
			}

			const path = pathOf(bend);
			const width = thousandths(clamp(bend.reach, RIBBON_WIDTH.min, RIBBON_WIDTH.max));
			const isClosed = before ? before.isClosed : endsMeet(path, width);
			// It's kept as it was before hands bent the picture, and goes along with that.
			const flat = back ? path.map((place) => back(place).map(thousandths) as TVec) : path;

			return { ...cloth, text: "", ...before, id: bend.id, path: flat, width, isClosed };
		}),
	};
};

/** A ribbon as a hand goes on drawing it. */
export const drawnOn = (gradient: TGradient, id: string, to: TVec): TGradient => {
	const bend = bendOf(gradient, id);

	if (!bend) {
		return gradient;
	}

	const { x, y, path } = bend;
	const goesOn = distance(path.at(-1) ?? [x, y], to) >= A_STEP;
	// Longer than it has places for, it gets by with every other one so far.
	const isFull = path.length >= MOST_PATH - 3;
	const kept = isFull && goesOn ? path.filter((_, i) => i % 2 === 1) : path;

	return withBend(gradient, id, {
		toX: to[0],
		toY: to[1],
		path: goesOn ? [...kept, [thousandths(to[0]), thousandths(to[1])]] : kept,
	});
};

/** One moved as it is, not pulled by its end. */
export const carriedBy = (bend: TGradientBend, by: TVec): Partial<TGradientBend> => ({
	x: bend.x + by[0],
	y: bend.y + by[1],
	toX: bend.toX + by[0],
	toY: bend.toY + by[1],
	path: bend.path.map((place) => {
		const [x, y] = add(place, by);

		return [thousandths(x), thousandths(y)];
	}),
});

export const withRibbon = (
	gradient: TGradient,
	id: string,
	patch: Partial<TGradientRibbon>,
): TGradient => ({
	...gradient,
	ribbons: gradient.ribbons.map((ribbon) => (ribbon.id === id ? { ...ribbon, ...patch } : ribbon)),
});

/** What a ribbon writes, or a new one across the middle where none is in hand. */
export const written = (
	gradient: TGradient,
	id: string | null,
	text: string,
	made: TCloth & { width: number },
) => {
	const ribbon = gradient.ribbons.find((one) => one.id === id);

	if (ribbon) {
		return { gradient: withRibbon(gradient, ribbon.id, { text }), id: ribbon.id };
	}

	const { width, height } = gradient;
	const across = (width / unitsOf(width, height)) * 0.42;
	const added: TGradientRibbon = {
		...made,
		id: freeIdIn(gradient.ribbons, "b"),
		text,
		isClosed: false,
		path: Array.from({ length: 13 }, (_, i): TVec => {
			const share = i / 6 - 1;

			return [
				thousandths(across * share),
				thousandths(across * (0.05 * Math.sin(share * 3) - 0.16)),
			];
		}),
	};

	return { gradient: { ...gradient, ribbons: [...gradient.ribbons, added] }, id: added.id };
};

/** A ribbon laid across the middle, for a hand on the keyboard, to be moved, turned and sized. */
export const laidAcross = (gradient: TGradient, id: string): TGradient =>
	withBend(gradient, id, {
		x: -0.9,
		y: -0.2,
		toX: 0.9,
		toY: 0.2,
		path: Array.from({ length: 31 }, (_, i): TVec => {
			const x = (i + 1) / 16 - 1;

			return [thousandths(x * 0.9), thousandths(0.42 * Math.sin(x * 4.2))];
		}),
	});
