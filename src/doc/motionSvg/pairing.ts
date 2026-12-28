import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { isSameRow } from "#/lib/isSameRow";
import { distance, type TMatrix, type TVec } from "#/lib/math";

import { type IDrawItem, type IDrawLayer } from "../display/drawList";

import { boxOfShot, type IGroupTrack, type IShot, type ISlot, paintRow } from "./tracks";
import { FEWEST_STRIPES } from "./wholeMove";

export const middleOf = (shot: IShot, [a, b, c, d, e, f]: TMatrix): TVec => {
	const { minX, minY, maxX, maxY } = boxOfShot(shot);

	if (minX > maxX) {
		return [0, 0];
	}

	const [x, y] = [(minX + maxX) / 2, (minY + maxY) / 2];

	return [a * x + c * y + e, b * x + d * y + f];
};

/** A path's points where they are on the page; none of what isn't lines and curves alone. */
export const pointsOnPage = (shot: IShot | null, matrix: ArrayLike<number>) => {
	const [a, b, c, d, e, f] = Array.from(matrix);
	const points = new Float64Array(shot && !/[DO]/.test(shot.make) ? shot.row.length : 0);

	for (let i = 0; shot && i < points.length; i += 2) {
		const [x, y] = [shot.row[i], shot.row[i + 1]];
		points[i] = a * x + c * y + e;
		points[i + 1] = b * x + d * y + f;
	}

	return points;
};

/** Whether a group's things can be kept in one frame: plain ones, all in one place so far. */
export const canGoTogether = ({ from, slots }: IGroupTrack, items: IDrawItem[]) => {
	const isPlain = (paint?: TResolvedPaint) => !paint || paint.kind === "solid";
	const [first] = slots;

	return (
		!!first &&
		items.length >= FEWEST_STRIPES &&
		items.every(
			({ fill, stroke, clip, path }) =>
				!clip &&
				isPlain(fill?.paint) &&
				isPlain(stroke?.paint) &&
				path.every(([letter]) => letter !== "D" && letter !== "O"),
		) &&
		slots.every(
			(slot) =>
				slot.from === from &&
				!slot.clip &&
				!!slot.path.now &&
				!/[DO]/.test(slot.path.now.make) &&
				slot.matrix.isStill &&
				isSameRow(slot.matrix.row(0), first.matrix.row(0)),
		)
	);
};

export interface ITold {
	make: string;
	size: number;
	look: string;
	place: () => TVec;
	/** The one color it's filled with, as a row holds it, if it is. */
	color?: ArrayLike<number> | null;
	/** Drawn at the moment before. */
	isFresh?: boolean;
	/** Which of the things known it says it is, or -1. */
	known?: number;
}

/** A place worked out when it's first asked for, since most never are. */
export const once = (work: () => TVec) => {
	let place: TVec | null = null;

	return () => {
		place ??= work();

		return place;
	};
};

/** No color goes farther than this in a moment, of 255, or it's another thing that has it. */
const MOST_COLOR = 100;

export const isOtherColor = ({ color: one }: ITold, { color: other }: ITold) =>
	!!one && !!other && [0, 1, 2].some((i) => Math.abs(one[i] - other[i]) > MOST_COLOR);

/** The longest run of `values` that only grows, as their places; those under 0 are left out. */
export const longestRise = (values: number[]) => {
	const ends: number[] = [];
	const before = new Array<number>(values.length).fill(-1);
	values.forEach((value, i) => {
		if (value < 0) {
			return;
		}

		let low = 0;
		let high = ends.length;

		while (low < high) {
			const middle = (low + high) >> 1;

			if (values[ends[middle]] < value) {
				low = middle + 1;
			} else {
				high = middle;
			}
		}

		before[i] = low > 0 ? ends[low - 1] : -1;
		ends[low] = i;
	});
	const kept = new Set<number>();

	for (let at = ends[ends.length - 1] ?? -1; at >= 0; at = before[at]) {
		kept.add(at);
	}

	return kept;
};

const LOOKED_THROUGH = 40;

/** More ways than this of taking things in turn aren't weighed up: each takes the next there is. */
const MOST_TURNS = 2500;

/** A path of more than this share of another's numbers may as well be that one, a moment later. */
const ABOUT_AS_MUCH = 0.25;

const likestInTurn = (known: ITold[], free: number[], now: ITold[], from: number, to: number) => {
	const pairs: [now: number, known: number][] = [];
	const count = to - from;

	if (free.length * count > MOST_TURNS) {
		let next = 0;

		for (let i = from; i < to; i++) {
			let at = next;

			while (
				at < free.length &&
				(known[free[at]].look !== now[i].look || isOtherColor(known[free[at]], now[i]))
			) {
				at++;
			}

			if (at < free.length) {
				pairs.push([i, free[at]]);
				next = at + 1;
			}
		}

		return pairs;
	}

	const wide = free.length + 1;
	const best = new Float64Array((count + 1) * wide);
	const likeness = (i: number, j: number) => {
		const [one, other] = [now[from + i - 1], known[free[j - 1]]];
		const alike = (Math.min(one.size, other.size) + 1) / (Math.max(one.size, other.size) + 1);

		if (one.look !== other.look || isOtherColor(one, other)) {
			return -1;
		}

		return alike > ABOUT_AS_MUCH ? 1 : 0.01 + alike;
	};

	for (let i = 1; i <= count; i++) {
		for (let j = 1; j < wide; j++) {
			best[i * wide + j] = Math.max(
				best[(i - 1) * wide + j],
				best[i * wide + j - 1],
				best[(i - 1) * wide + j - 1] + likeness(i, j),
			);
		}
	}

	for (let i = count, j = free.length; i > 0 && j > 0; ) {
		const own = best[i * wide + j];

		if (own === best[(i - 1) * wide + j]) {
			i--;
		} else if (own === best[i * wide + j - 1]) {
			j--;
		} else {
			pairs.push([from + i - 1, free[j - 1]]);
			i--;
			j--;
		}
	}

	return pairs;
};

/** Which is which where nothing has come or gone, as nearly always, and each is where it was. */
const stillThere = (known: ITold[], now: ITold[], reach: number): number[] | null => {
	const fresh = known.flatMap((one, i) => (one.isFresh ? [i] : []));

	return fresh.length === now.length &&
		now.every(
			(one, i) =>
				one.make === known[fresh[i]].make &&
				(one.known === undefined || one.known < 0 || one.known === fresh[i]) &&
				!isOtherColor(one, known[fresh[i]]) &&
				(now.length === 1 || distance(one.place(), known[fresh[i]].place()) <= reach),
		)
		? fresh
		: null;
};

/**
 * Which of the things known (in the order they're drawn) each thing drawn now is, or -1 for a new one.
 * What says who it is is believed.
 */
export const pairedUp = (known: ITold[], now: ITold[], reach: number): number[] => {
	const all = stillThere(known, now, reach);

	if (all) {
		return all;
	}

	const pairs = now.map((one) => one.known ?? -1);
	const taken = new Set(pairs);
	const byMake = new Map<string, number[]>();
	known.forEach((one, i) => {
		const alike = byMake.get(one.make);

		if (alike) {
			alike.push(i);
		} else {
			byMake.set(one.make, [i]);
		}
	});
	const lately = new Map<string, number>();
	now.forEach((one, i) => {
		const alike = byMake.get(one.make);

		if (pairs[i] >= 0 || !alike) {
			return;
		}

		const middle = lately.get(one.make) ?? 0;
		let best = -1;
		let least = reach;

		for (
			let at = Math.max(middle - LOOKED_THROUGH, 0);
			at < Math.min(middle + LOOKED_THROUGH, alike.length);
			at++
		) {
			if (taken.has(alike[at])) {
				continue;
			}

			const away = distance(one.place(), known[alike[at]].place());

			if (away > reach / 50 && isOtherColor(one, known[alike[at]])) {
				continue;
			}

			// One that's still here before one that went away earlier.
			if (away + (known[alike[at]].isFresh ? 0 : reach / 4) < least) {
				least = away;
				best = at;
			}
		}

		if (best >= 0) {
			pairs[i] = alike[best];
			taken.add(alike[best]);
			lately.set(one.make, best + 1);
		}
	});
	const inOrder = longestRise(pairs);
	const sure = pairs.map((pair, i) => (inOrder.has(i) ? pair : -1));
	// What's left, between two that are sure: taken in turn, where it's the same kind of thing.
	const used = new Set(sure);
	let from = 0;

	while (from < now.length) {
		if (sure[from] >= 0) {
			from++;
			continue;
		}

		let to = from;

		while (to < now.length && sure[to] < 0) {
			to++;
		}

		const free: number[] = [];
		const end = to < now.length ? sure[to] : known.length;

		for (let at = from > 0 ? sure[from - 1] + 1 : 0; at < end; at++) {
			if (known[at].isFresh && !used.has(at)) {
				free.push(at);
			}
		}

		for (const [i, at] of likestInTurn(known, free, now, from, to)) {
			sure[i] = at;
			used.add(at);
		}

		from = to;
	}

	return sure;
};

/** Puts what's new in its place among what's known, after whatever it's drawn over. */
export const mergedInOrder = <TKnown>(known: TKnown[], drawn: { at: number; made: TKnown }[]) => {
	if (drawn.every(({ at }) => at >= 0)) {
		return known;
	}

	const merged: TKnown[] = [];
	let next = 0;

	for (const { at, made } of drawn) {
		if (at >= 0) {
			while (next <= at) {
				merged.push(known[next++]);
			}
		} else {
			merged.push(made);
		}
	}

	merged.push(...known.slice(next));

	return merged;
};

/** The color of an area of one color. Lines aren't told by theirs: nothing lies edge to edge there. */
export const colorOfItem = ({ fill }: IDrawItem) =>
	fill?.paint.kind === "solid" ? paintRow(fill.paint) : null;

export const colorOfSlot = ({ item, fill }: ISlot) =>
	fill && item.fill?.paint.kind === "solid" ? fill.row(fill.count - 1) : null;

export const placeOfSlot = (slot: ISlot): TVec => {
	const shot = slot.path.now;

	return shot
		? middleOf(shot, slot.matrix.row(slot.matrix.count - 1) as unknown as TMatrix)
		: [0, 0];
};

/** Whether a group drawn as one does more than fade, so what's in it can't do without it. */
export const doesMore = ({ blend, blur, clips, prints }: IDrawLayer) =>
	blend !== "normal" || !!blur || !!clips || !!prints;
