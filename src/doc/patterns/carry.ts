import {
	applyMatrix,
	applyToDirection,
	around,
	degToRad,
	multiply,
	rotation,
	scaling,
	type TVec,
	translation,
} from "#/lib/math";

import { type TShape, type TTransform } from "../schema/shape";

import { placesAsMade } from "./ids";
import { makePattern } from "./makePattern";
import type { TPattern } from "./patternSchema";
import { type ICarried } from "./remake";
import { type IPatternMade } from "./shared/parts";

/** In how many of a shape's points it's asked how far the shape is from where it was made. */
const PLACES_ASKED = 9;

/** How near those answers must be to each other, in px, for the shape to have moved as it was. */
const SAME_PLACE = 0.5;

const matrixOfTurn = ({ rotation: degrees, scaleX, scaleY }: ICarried["turn"]) =>
	multiply(rotation(degToRad(degrees)), scaling(scaleX, scaleY));

/** How one shape was moved from as it was made; null when its points say it was changed otherwise. */
const carriedShape = (shape: TShape, made: TShape): ICarried | null => {
	const count = made.points.length;

	if (count === 0 || shape.points.length !== count) {
		return null;
	}

	// What it's made with (a sound that has gone by a little) is no move of it.
	const own = made.transform;
	const turn = {
		rotation: shape.transform.rotation - own.rotation,
		scaleX: shape.transform.scaleX / (own.scaleX || 1),
		scaleY: shape.transform.scaleY / (own.scaleY || 1),
	};
	const matrix = matrixOfTurn(turn);
	const placed = ({ transform, origin }: TShape) =>
		multiply(translation(transform.x, transform.y), around(origin, matrixOfTurn(transform)));
	const [onPage, atFirst] = [placed(shape), placed(made)];
	const moves = Array.from({ length: Math.min(PLACES_ASKED, count) }, (_, i): TVec => {
		const at = Math.floor((i * count) / Math.min(PLACES_ASKED, count));
		const now = applyMatrix(onPage, [shape.points[at].x, shape.points[at].y]);
		const then = applyToDirection(
			matrix,
			applyMatrix(atFirst, [made.points[at].x, made.points[at].y]),
		);

		return [now[0] - then[0], now[1] - then[1]];
	});
	const middle = (axis: 0 | 1) =>
		moves.map((move) => move[axis]).sort((a, b) => a - b)[moves.length >> 1];
	const by: TVec = [middle(0), middle(1)];
	const alike = moves.filter(
		(move) => Math.max(Math.abs(move[0] - by[0]), Math.abs(move[1] - by[1])) <= SAME_PLACE,
	);

	return alike.length * 2 > moves.length ? { turn, by } : null;
};

/** Patterns as their settings make them, kept while the settings are the same. */
const asMade = new WeakMap<TPattern, TShape[]>();

/** What was done to a pattern in a document since it was made. */
interface IDoneTo {
	shapes: TShape[];
	/** What its settings make, in their order. */
	made: TShape[];
	/** For each of its shapes, its place among those; null for one that isn't of them. */
	madeAt: (number | null)[];
	/** How it has been moved, null when it's where it was made. */
	carried: ICarried | null;
	/** Which of its shapes were hidden by hand (or by Solo), by place: a kind hides some itself. */
	hidden: Set<number>;
}

/** That, for the very shapes it was asked about last. */
export const doneKnown = new WeakMap<TPattern, IDoneTo>();

/**
 * How a pattern in a document has been moved from where its settings put it, as most of its shapes
 * have; null when it's where it was made. It's read off its points and not its transforms alone,
 * since resizing the artboard moves the settings' box along with the shapes.
 */
const carriedAmong = (
	made: TShape[],
	shapes: TShape[],
	madeAt: (number | null)[],
): ICarried | null => {
	const found = new Map<string, { carried: ICarried; times: number }>();

	for (const [i, shape] of shapes.entries()) {
		const at = madeAt[i];
		const carried = at === null ? null : carriedShape(shape, made[at]);

		if (carried) {
			const { turn, by } = carried;
			const key = [turn.rotation, turn.scaleX, turn.scaleY, by[0], by[1]]
				.map((value) => value.toFixed(2))
				.join();
			const same = found.get(key);
			found.set(key, { carried, times: (same?.times ?? 0) + 1 });
		}
	}

	const [most] = [...found.values()].sort((a, b) => b.times - a.times);

	if (!most) {
		return null;
	}

	const { turn, by } = most.carried;
	const isWhereMade =
		Math.max(Math.abs(by[0]), Math.abs(by[1])) < 0.01 &&
		turn.rotation === 0 &&
		turn.scaleX === 1 &&
		turn.scaleY === 1;

	return isWhereMade ? null : most.carried;
};

export const doneTo = (pattern: TPattern, shapes: TShape[]): IDoneTo => {
	const known = doneKnown.get(pattern);

	if (
		known &&
		known.shapes.length === shapes.length &&
		known.shapes.every((one, i) => one === shapes[i])
	) {
		return known;
	}

	let made = asMade.get(pattern);

	if (!made) {
		made = makePattern(pattern).shapes;
		asMade.set(pattern, made);
	}

	const madeAt = placesAsMade(shapes, made);
	const hidden = new Set<number>();

	for (const [i, shape] of shapes.entries()) {
		const at = madeAt[i];

		if (shape.isHidden && !(at !== null && made[at].isHidden)) {
			hidden.add(i);
		}
	}

	const done = { shapes, made, madeAt, carried: carriedAmong(made, shapes, madeAt), hidden };
	doneKnown.set(pattern, done);

	return done;
};

/**
 * The transform that carries a shape just made to where the pattern has been moved, over the one
 * it's made with, where it has one.
 */
export const transformCarried = (
	{ turn, by }: ICarried,
	origin: TVec,
	own?: TTransform,
): TTransform => {
	const place: TVec = [origin[0] + (own?.x ?? 0), origin[1] + (own?.y ?? 0)];
	const at = applyToDirection(matrixOfTurn(turn), place);

	return {
		x: at[0] + by[0] - origin[0],
		y: at[1] + by[1] - origin[1],
		rotation: turn.rotation + (own?.rotation ?? 0),
		scaleX: turn.scaleX * (own?.scaleX ?? 1),
		scaleY: turn.scaleY * (own?.scaleY ?? 1),
	};
};

export const AT_REST: TTransform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };

/**
 * A pattern just made, moved, turned and resized as one: `turn` round the page's corner, then `by`.
 * It's as if someone had done it by hand, so it stays there when it's made again.
 */
export const carriedPattern = (
	made: IPatternMade,
	turn: ICarried["turn"],
	by: TVec,
): IPatternMade => ({
	...made,
	shapes: made.shapes.map((shape) => ({
		...shape,
		transform: transformCarried({ turn, by }, shape.origin, shape.transform),
	})),
});
