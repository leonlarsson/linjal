import {
	MOST_BENDS,
	type TGradient,
	type TGradientBend,
} from "#/doc/gradients/gradientSchema";
import { add, clamp, rotate, scale, sub, type TVec, thousandths } from "#/lib/math";

/** What a hand does to the picture where it takes hold of it. */
export type TGradientTool = "pull" | "twirl" | "swell" | "move";

const REACH = { min: 0.1, max: 3 };
const GROWTH = { min: 0.2, max: 5 };
const MOST_TURN = 720;
const SIZE = { min: 0.25, max: 4 };
const FARTHEST_SHIFT = 20;

const freeId = (bends: TGradientBend[]) => {
	const taken = new Set(bends.map(({ id }) => id));
	let count = bends.length + 1;

	while (taken.has(`b${count}`)) {
		count++;
	}

	return `b${count}`;
};

export const isFull = ({ bends }: TGradient) => bends.length >= MOST_BENDS;

export const bendOf = ({ bends }: TGradient, id: string | null) =>
	bends.find((bend) => bend.id === id);

/** A gradient taken hold of in one more place, with nothing done to it there yet. */
export const takenHold = (gradient: TGradient, [x, y]: TVec, reach: number) => {
	const bend: TGradientBend = {
		id: freeId(gradient.bends),
		x: thousandths(x),
		y: thousandths(y),
		toX: thousandths(x),
		toY: thousandths(y),
		reach,
		turn: 0,
		growth: 1,
	};

	return { id: bend.id, gradient: { ...gradient, bends: [...gradient.bends, bend] } };
};

/** With one of its bends changed, as far as each part of it goes. */
export const withBend = (
	gradient: TGradient,
	id: string,
	patch: Partial<TGradientBend>,
): TGradient => ({
	...gradient,
	bends: gradient.bends.map((bend) => {
		if (bend.id !== id) {
			return bend;
		}

		const next = { ...bend, ...patch };

		return {
			...next,
			toX: thousandths(next.toX),
			toY: thousandths(next.toY),
			reach: thousandths(clamp(next.reach, REACH.min, REACH.max)),
			growth: thousandths(clamp(next.growth, GROWTH.min, GROWTH.max)),
			turn: Math.round(clamp(next.turn, -MOST_TURN, MOST_TURN) * 10) / 10,
		};
	}),
});

export const withoutBend = (gradient: TGradient, id: string): TGradient => ({
	...gradient,
	bends: gradient.bends.filter((bend) => bend.id !== id),
});

export const reachWithin = (reach: number) => thousandths(clamp(reach, REACH.min, REACH.max));

interface IWholeMove {
	/** The place that stays where it is as the whole is turned and sized. */
	about: TVec;
	by?: TVec;
	/** In degrees, against the clock. */
	turn?: number;
	times?: number;
}

/** The whole of it moved, turned and sized, along with all that was done to it. */
export const movedWhole = (
	gradient: TGradient,
	{ about, by = [0, 0], turn = 0, times = 1 }: IWholeMove,
): TGradient => {
	const size = clamp(gradient.size * times, SIZE.min, SIZE.max);
	const grown = size / gradient.size;
	const moved = (place: TVec): TVec =>
		add(add(about, by), scale(rotate(sub(place, about), (turn * Math.PI) / 180), grown));
	const [shiftX, shiftY] = moved([gradient.shiftX, gradient.shiftY]);
	const whole = gradient.turn + turn;

	return {
		...gradient,
		size: thousandths(size),
		turn: Math.round((((((whole + 180) % 360) + 360) % 360) - 180) * 10) / 10,
		shiftX: thousandths(clamp(shiftX, -FARTHEST_SHIFT, FARTHEST_SHIFT)),
		shiftY: thousandths(clamp(shiftY, -FARTHEST_SHIFT, FARTHEST_SHIFT)),
		bends: gradient.bends.map((bend) => {
			const [x, y] = moved([bend.x, bend.y]);
			const [toX, toY] = moved([bend.toX, bend.toY]);

			return {
				...bend,
				x: thousandths(x),
				y: thousandths(y),
				toX: thousandths(toX),
				toY: thousandths(toY),
				reach: reachWithin(bend.reach * grown),
			};
		}),
	};
};
