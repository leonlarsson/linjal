import { nearestOnSegment } from "#/doc/geometry/bezier";
import { wayOf } from "#/doc/gradients/gradientBends";
import {
	FARTHEST_PLACE,
	MOST_BENDS,
	MOST_PATH,
	type TBendKind,
	type TGradient,
	type TGradientBend,
} from "#/doc/gradients/gradientSchema";
import { writes } from "#/doc/gradients/gradientWords";
import { freeIdIn } from "#/doc/patterns/settings/items";
import {
	add,
	angleOf,
	clamp,
	degToRad,
	distance,
	length,
	mod,
	rotate,
	scale,
	sub,
	type TVec,
	thousandths,
	turnBetween,
} from "#/lib/math";

/** What a hand does to the picture where it takes hold of it. */
export type TGradientTool =
	| "pull"
	| "twirl"
	| "swell"
	| "stir"
	| "comb"
	| "drop"
	| "draw"
	| "place"
	| "move";

/** A color of a mesh is placed as a drop is let fall, and a ribbon goes the way of a stir. */
const KINDS: Partial<Record<TGradientTool, TBendKind>> = {
	stir: "stir",
	comb: "comb",
	drop: "drop",
	draw: "stir",
	place: "drop",
};

export const kindOf = (tool: TGradientTool): TBendKind => KINDS[tool] ?? "pull";

const REACH = { min: 0.03, max: 3 };
const GROWTH = { min: 0.2, max: 5 };
const MOST_TURN = 720;
const SIZE = { min: 0.25, max: 4 };
const FARTHEST_SHIFT = 20;
/** How far apart the places a stir goes through are, against its reach. */
const PATH_STEP = 0.4;
/** How long what's stirred goes on at the speed it was let go of, and how far at the most. */
const FLOW_SECONDS = 0.13;
const FARTHEST_FLOW = 0.8;

const placed = (place: TVec): TVec =>
	place.map((value) => thousandths(clamp(value, -FARTHEST_PLACE, FARTHEST_PLACE))) as TVec;

export const isFull = ({ bends }: TGradient, most = MOST_BENDS) => bends.length >= most;

export const bendOf = ({ bends }: TGradient, id: string | null) =>
	bends.find((bend) => bend.id === id);

/** The color of the next drop: the darkest, the lightest and so on inward, so each shows on the last. */
const nextTone = ({ bends, colors }: TGradient) => {
	const tones = colors.map(({ at }) => at).sort((a, b) => a - b);
	const next = bends.filter(({ kind }) => kind === "drop").length % tones.length;

	return tones[next % 2 === 0 ? next / 2 : tones.length - (next + 1) / 2];
};

/** A gradient taken hold of in one more place, with nothing done to it there yet. */
export const takenHold = (
	gradient: TGradient,
	[x, y]: TVec,
	reach: number,
	kind: TBendKind = "pull",
) => {
	const bend: TGradientBend = {
		id: freeIdIn(gradient.bends, "b"),
		kind,
		path: [],
		x: thousandths(x),
		y: thousandths(y),
		toX: thousandths(x),
		toY: thousandths(y),
		reach,
		turn: 0,
		growth: 1,
		tone: kind === "drop" ? nextTone(gradient) : 0,
	};

	return { id: bend.id, gradient: { ...gradient, bends: [...gradient.bends, bend] } };
};

/** With one of its bends changed, as far as each part of it goes. */
/** The one of what was placed that's nearest to a spot, by any part of its way; none farther than `most`. */
export const bendNear = ({ bends }: TGradient, spot: TVec, most: number) => {
	const near = bends.map((bend) => {
		const way = wayOf(bend);
		const away = way.slice(1).map((end, i) => nearestOnSegment(way[i], end, spot).distance);

		return { bend, far: Math.min(...away) };
	});

	// Of two as near, the last one placed lies over the other.
	return near.reduceRight<(typeof near)[number] | null>(
		(best, one) => (one.far < (best?.far ?? most) ? one : best),
		null,
	)?.bend;
};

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
		const [x, y] = placed([next.x, next.y]);
		const [toX, toY] = placed([next.toX, next.toY]);

		return {
			...next,
			x,
			y,
			toX,
			toY,
			reach: thousandths(clamp(next.reach, REACH.min, REACH.max)),
			growth: thousandths(clamp(next.growth, GROWTH.min, GROWTH.max)),
			turn: Math.round(clamp(next.turn, -MOST_TURN, MOST_TURN) * 10) / 10,
		};
	}),
});

/** A stir as a hand goes on with it. */
export const stirredOn = (gradient: TGradient, id: string, to: TVec): TGradient => {
	const bend = bendOf(gradient, id);

	if (!bend) {
		return gradient;
	}

	const { x, y, path, reach } = bend;
	const last = path.at(-1) ?? [x, y];
	const goesOn = distance(last, to) >= reach * PATH_STEP && path.length < MOST_PATH;

	return withBend(gradient, id, {
		toX: to[0],
		toY: to[1],
		path: goesOn ? [...path, placed(to)] : path,
	});
};

/** What a stir goes on by when the hand that lets go of it still moves, in units a second. */
export const flowedOn = (gradient: TGradient, id: string, speed: TVec): TGradient => {
	const bend = bendOf(gradient, id);
	const far = Math.min(length(speed) * FLOW_SECONDS, FARTHEST_FLOW);

	if (!bend || far < 0.02) {
		return gradient;
	}

	const count = Math.ceil(far / (bend.reach * PATH_STEP * 1.01));
	const by = scale(speed, far / length(speed));

	return Array.from({ length: count }).reduce<TGradient>(
		(made, _, i) => stirredOn(made, id, add([bend.toX, bend.toY], scale(by, (i + 1) / count))),
		gradient,
	);
};

/** A bend turned by so many degrees; a drop goes round its colors instead. */
export const turnedBy = ({ kind, turn, tone }: TGradientBend, by: number) =>
	kind === "drop" ? { tone: thousandths(mod(tone + by / 360, 1)) } : { turn: turn + by };

/** Whether a stir has gone through as many places as it can. */
export const isWayFull = (bend: TGradientBend) => bend.path.length >= MOST_PATH;

/** A bend with its end pulled somewhere else; a stir is turned and sized to end there. */
export const endedAt = (bend: TGradientBend, to: TVec): Partial<TGradientBend> => {
	const [toX, toY] = to;

	if (bend.kind === "drop") {
		return { x: toX, y: toY, toX, toY };
	}

	const start: TVec = [bend.x, bend.y];
	const before = sub([bend.toX, bend.toY], start);
	const after = sub(to, start);
	const by = length(after) / Math.max(length(before), 0.05);
	const turn = angleOf(after) - angleOf(before);

	return {
		toX,
		toY,
		path: bend.path.map((place) => placed(add(start, scale(rotate(sub(place, start), turn), by)))),
	};
};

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
	const wanted = (place: TVec): TVec =>
		add(add(about, by), scale(rotate(sub(place, about), degToRad(turn)), grown));
	const goal = wanted([gradient.shiftX, gradient.shiftY]);
	const shift = goal.map((value) => clamp(value, -FARTHEST_SHIFT, FARTHEST_SHIFT)) as TVec;
	// Where the picture goes no farther, what was done to it doesn't either.
	const moved = (place: TVec) => placed(add(wanted(place), sub(shift, goal)));

	return {
		...gradient,
		size: thousandths(size),
		turn: Math.round(turnBetween(0, gradient.turn + turn) * 10) / 10,
		shiftX: thousandths(shift[0]),
		shiftY: thousandths(shift[1]),
		bends: gradient.bends.map((bend) => {
			const [x, y] = moved([bend.x, bend.y]);
			const [toX, toY] = moved([bend.toX, bend.toY]);

			return {
				...bend,
				x,
				y,
				toX,
				toY,
				path: bend.path.map(moved),
				reach: reachWithin(bend.reach * grown),
			};
		}),
		ribbons: gradient.ribbons.map((ribbon) => ({
			...ribbon,
			path: ribbon.path.map(moved),
			// What writes is as wide as its letters are large, which grow along.
			width: writes(ribbon) ? ribbon.width : thousandths(clamp(ribbon.width * grown, REACH.min, 1)),
		})),
	};
};
