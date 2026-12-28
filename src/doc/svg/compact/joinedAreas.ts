import { type IRun, type ISide } from "#/doc/geometry/pathRuns";
import { simplified } from "#/doc/patterns/shared/outlines";
import { type TVec } from "#/lib/math";

/** Twice the area a run goes round, more than 0 one way round and less the other. */
const turnOf = ({ sides }: IRun) =>
	sides.reduce((sum, { from, to, handles }) => {
		const spots = handles ? [from, ...handles, to] : [from, to];

		return spots.slice(1).reduce((all, [x, y], i) => all + spots[i][0] * y - x * spots[i][1], sum);
	}, 0);

const reversed = ({ sides, isClosed }: IRun): IRun => ({
	isClosed,
	sides: sides
		.map(({ from, to, handles }) => ({
			from: to,
			to: from,
			handles: handles && ([handles[1], handles[0]] as [TVec, TVec]),
		}))
		.reverse(),
});

const holds = ({ sides }: IRun, [x, y]: TVec) =>
	sides.reduce((isIn, { from: [ax, ay], to: [bx, by] }) => {
		const isCrossed = ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax;

		return isCrossed ? !isIn : isIn;
	}, false);

export const isFolded = ({ sides }: IRun) => {
	const across = (a: TVec, b: TVec, c: TVec) =>
		(b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

	return (
		sides.length > 3 &&
		sides.length < 40 &&
		sides.some((one, i) =>
			sides
				.slice(i + 2)
				.some(
					(other) =>
						across(one.from, one.to, other.from) * across(one.from, one.to, other.to) < -1e-6 &&
						across(other.from, other.to, one.from) * across(other.from, other.to, one.to) < -1e-6,
				),
		)
	);
};

/**
 * An area's outlines, each turned so that the nonzero rule fills what the even-odd one does.
 * Turned so, areas can lie over one another in one path and none cuts a hole in the next.
 */
export const turnedAlike = (runs: IRun[]): IRun[] =>
	runs.map((run) => {
		const [first] = run.sides;
		const depth = runs.filter((other) => other !== run && holds(other, first.from)).length;
		const isForward = turnOf(run) > 0;

		return isForward === (depth % 2 === 0) ? run : reversed(run);
	});

export const placeKey = ([x, y]: TVec) => `${Math.round(x * 50)},${Math.round(y * 50)}`;

const sideKey = (from: TVec, to: TVec, handles: [TVec, TVec] | null) =>
	[from, ...(handles ?? []), to].map(placeKey).join();

const isStraightOn = (a: ISide, b: ISide) => {
	if (a.handles || b.handles) {
		return false;
	}

	const [one, two] = [a, b].map(({ from, to }): TVec => [to[0] - from[0], to[1] - from[1]]);
	const long = Math.hypot(two[0] + one[0], two[1] + one[1]) || 1;
	const off = Math.abs(one[0] * two[1] - one[1] * two[0]) / long;

	return off < 5e-3 && one[0] * two[0] + one[1] * two[1] > 0;
};

const withoutBreaks = (run: IRun): IRun => {
	const sides: ISide[] = [];

	for (const side of run.sides) {
		const last = sides[sides.length - 1];

		if (last && isStraightOn(last, side)) {
			sides[sides.length - 1] = { ...last, to: side.to };
		} else {
			sides.push(side);
		}
	}

	const [first, last] = [sides[0], sides[sides.length - 1]];

	if (run.isClosed && sides.length > 3 && isStraightOn(last, first)) {
		sides[0] = { ...first, from: last.from };
		sides.pop();
	}

	return { ...run, sides };
};

/** A run of more sides than this is a curve drawn in short straight pieces. */
const MANY_SIDES = 12;

/** How far from where it was a line drawn in short pieces may be left with fewer of them, in px. */
const TOLERANCE = 0.05;

/** A curve in short straight pieces (a line that tapers) with only as many as it takes to look the same. */
export const withFewerSides = (run: IRun): IRun => {
	const { sides } = run;

	if (sides.length <= MANY_SIDES || sides.some(({ handles }) => handles)) {
		return run;
	}

	const all = [...sides.map(({ from }) => from), sides[sides.length - 1].to];
	// One that comes back to where it began has no line from end to end to be held against.
	// So it's taken in two, out to its farthest place and home.
	const outFrom = all.map(([x, y]) => Math.hypot(x - all[0][0], y - all[0][1]));
	const farthest = outFrom.indexOf(Math.max(...outFrom));
	const spots = [
		...simplified(all.slice(0, farthest + 1), TOLERANCE),
		...simplified(all.slice(farthest), TOLERANCE).slice(1),
	];

	return {
		...run,
		sides: spots.slice(1).map((to, i) => ({ from: spots[i], to, handles: null })),
	};
};

/**
 * Areas of one color as one outline.
 * A side two of them share is run along once each way, which leaves the area whole without it.
 * What's left is followed round, whichever way it's joined.
 */
export const joinedAreas = (runs: IRun[]): IRun[] => {
	const left = new Map<string, ISide[]>();

	for (const side of runs.flatMap(({ sides }) => sides)) {
		const back = sideKey(side.to, side.from, side.handles && [side.handles[1], side.handles[0]]);
		const others = left.get(back);

		if (others?.length) {
			others.pop();
			continue;
		}

		const key = sideKey(side.from, side.to, side.handles);
		left.set(key, [...(left.get(key) ?? []), side]);
	}

	const onward = new Map<string, ISide[]>();

	for (const side of [...left.values()].flat()) {
		const key = placeKey(side.from);
		onward.set(key, [...(onward.get(key) ?? []), side]);
	}

	const joined: IRun[] = [];

	for (const waiting of onward.values()) {
		while (waiting.length > 0) {
			const sides = [waiting.pop() as ISide];

			for (;;) {
				const next = onward.get(placeKey(sides[sides.length - 1].to))?.pop();

				if (!next) {
					break;
				}

				sides.push(next);
			}

			joined.push(withoutBreaks({ sides, isClosed: true }));
		}
	}

	return joined;
};
