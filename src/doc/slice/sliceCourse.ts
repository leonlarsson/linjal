import { add, clamp, cross, distance, dot, normalize, scale, sub, type TVec } from "#/lib/math";

/**
 * What a cut of a slice runs along: a straight line, or one bent into the arc of a circle, that
 * goes on straight past its two ends. Seen along it, it's always the graph of one height over the
 * way, so it has two sides and everything is on one of them.
 */

/** The most an arc bows, beside how long it is across: a little short of half a circle. */
export const MOST_BULGE = 0.4;
/** One that bows less is straight: nobody would have meant it. */
export const LEAST_BULGE = 0.02;

/** How far a side of an arc's outline is off the arc itself, in px. */
const OFF_ARC = 0.06;

export interface ICourse {
	/** The side it bows to: its right for 1. Heights are measured to there. */
	bow: 1 | -1;
	/** How far along it a place is from its start, and how high. */
	placeOf: (at: TVec) => [along: number, height: number];
	/** Its own height so far along, moved aside by `shift`. */
	heightAt: (along: number, shift?: number) => number;
	/** The highest it gets. */
	rise: number;
	/** How far along it runs just as steeply as a line does; null for one that's steeper than all of it. */
	alongAsSteep: (steepness: number, shift?: number) => number | null;
	at: (along: number, shift?: number) => TVec;
	/** The way it runs so far along. */
	wayAt: (along: number) => TVec;
	/** The places on its arc between two, in order, for an outline that follows it. */
	between: (from: number, to: number, shift?: number) => TVec[];
}

/** The course through two places, with an arc that bows so much of the way between them to its right. */
export const courseOf = (
	[from, to]: [TVec, TVec],
	bulge = 0,
	{ off = OFF_ARC }: { off?: number } = {},
): ICourse => {
	const way = normalize(sub(to, from));
	const bow = bulge < 0 ? -1 : 1;
	const right: TVec = [-way[1] * bow, way[0] * bow];
	const half = distance(from, to) / 2;
	const rise = Math.min(Math.abs(bulge), MOST_BULGE) * half * 2;
	const placeOf = (at: TVec): [number, number] => {
		const by = sub(at, from);

		return [dot(way, by), cross(way, by) * bow];
	};
	const spot = (along: number, height: number) =>
		add(from, add(scale(way, along), scale(right, height)));

	if (rise === 0) {
		return {
			bow,
			placeOf,
			heightAt: (_, shift = 0) => shift,
			rise: 0,
			alongAsSteep: () => null,
			at: (along, shift = 0) => spot(along, shift),
			wayAt: () => way,
			between: () => [],
		};
	}

	const radius = (half * half + rise * rise) / (2 * rise);
	/** How far its middle is on the other side of the line between its ends. */
	const drop = radius - rise;
	const slope = half / drop;
	const radiusAt = (shift: number) => Math.max(radius + shift, radius * 0.05);
	const heightAt = (along: number, shift = 0) => {
		const by = radiusAt(shift);
		const reach = (half * by) / radius;
		const x = Math.abs(along - half);

		return x <= reach
			? Math.sqrt(by * by - x * x) - drop
			: (drop * by) / radius - drop - (x - reach) * slope;
	};
	const turn = Math.asin(half / radius);
	const steps = Math.max(4, Math.ceil(turn / Math.sqrt((2 * off) / radius)));

	return {
		bow,
		placeOf,
		heightAt,
		rise,
		alongAsSteep: (steepness, shift = 0) =>
			Math.abs(steepness) >= slope
				? null
				: half - (steepness * radiusAt(shift)) / Math.sqrt(1 + steepness * steepness),
		at: (along, shift = 0) => spot(along, heightAt(along, shift)),
		wayAt: (along) => {
			const x = clamp(along - half, -half, half);
			const fall = -x / Math.sqrt(radius * radius - x * x);

			return normalize(add(way, scale(right, fall)));
		},
		between: (a, b, shift = 0) => {
			const by = radiusAt(shift);
			const [low, high] = [Math.min(a, b) + 1e-6, Math.max(a, b) - 1e-6];
			const spots = Array.from({ length: steps + 1 }, (_, index) => {
				const angle = turn * ((2 * index) / steps - 1);

				return [half + by * Math.sin(angle), by * Math.cos(angle) - drop];
			})
				.filter(([along]) => along > low && along < high)
				.map(([along, height]) => spot(along, height));

			return a > b ? spots.reverse() : spots;
		},
	};
};

/** Where between two places `isPast` turns from false to true, as a share of the way. */
const turnOf = (isPast: (share: number) => boolean, from: number, to: number) => {
	let [low, high] = [from, to];

	for (let step = 0; step < 40; step++) {
		const middle = (low + high) / 2;

		if (isPast(middle)) {
			high = middle;
		} else {
			low = middle;
		}
	}

	return (low + high) / 2;
};

interface ICrossing {
	at: TVec;
	/** How far along the course it is. */
	along: number;
	/** Whether the outline goes to the higher side there. */
	isUp: boolean;
}

/** A place of an outline, and where that is along a course and how high. */
interface IOnCourse {
	at: TVec;
	along: number;
	height: number;
	/** How far over the course that is. */
	over: number;
}

const onCourse = (outline: TVec[], course: ICourse, shift: number): IOnCourse[] =>
	outline.map((at) => {
		const [along, height] = course.placeOf(at);

		return { at, along, height, over: height - course.heightAt(along, shift) };
	});

const NONE: ICrossing[] = [];

/** Where one side of an outline crosses a course that's moved aside by `shift`, in order. */
const crossingsOn = (course: ICourse, a: IOnCourse, b: IOnCourse, shift: number): ICrossing[] => {
	const [isOver, isOverNext] = [a.over >= 0, b.over >= 0];

	// Under it is all one bow, so a side with both ends there stays there; one over it may dip in.
	if (
		isOver === isOverNext &&
		(!isOver || course.rise === 0 || Math.min(a.height, b.height) >= course.rise + shift)
	) {
		return NONE;
	}

	const [far, up] = [b.along - a.along, b.height - a.height];
	const over = (share: number) =>
		a.height + up * share - course.heightAt(a.along + far * share, shift);
	const crossing = (share: number, isUp: boolean): ICrossing => ({
		at: add(a.at, scale(sub(b.at, a.at), share)),
		along: a.along + far * share,
		isUp,
	});

	if (isOver !== isOverNext) {
		return [
			crossing(
				course.rise === 0
					? a.over / (a.over - b.over)
					: turnOf((share) => over(share) >= 0 === isOverNext, 0, 1),
				isOverNext,
			),
		];
	}

	// It's nearest to the course, or deepest under it, where that runs the same way.
	const along = Math.abs(far) < 1e-9 ? null : course.alongAsSteep(up / far, shift);
	const deepest = along === null ? 0 : (along - a.along) / far;

	return deepest <= 0 || deepest >= 1 || over(deepest) >= 0
		? NONE
		: [
				crossing(
					turnOf((share) => over(share) < 0, 0, deepest),
					false,
				),
				crossing(
					turnOf((share) => over(share) >= 0, deepest, 1),
					true,
				),
			];
};

/** How far along a course each place is where an outline crosses it. */
export const crossingsOf = (outline: TVec[], course: ICourse) => {
	const placed = onCourse(outline, course, 0);

	return placed.flatMap((one, index) =>
		crossingsOn(course, one, placed[(index + 1) % placed.length], 0).map(({ along }) => along),
	);
};

/** The part of an outline to one side of a course (its right for 1), at least so far from it. */
export const sideOf = (outline: TVec[], course: ICourse, side: 1 | -1, inset = 0): TVec[] => {
	const isHigher = side === course.bow;
	const shift = isHigher ? inset : -inset;
	const placed = onCourse(outline, course, shift);
	const kept: (TVec | ICrossing)[] = [];

	for (const [index, one] of placed.entries()) {
		// On the line itself is on both sides.
		if (isHigher ? one.over >= 0 : one.over <= 0) {
			kept.push(one.at);
		}

		kept.push(...crossingsOn(course, one, placed[(index + 1) % placed.length], shift));
	}

	// Where it leaves the side it comes back at the next crossing, along the course.
	return kept.flatMap((one, index) => {
		if (Array.isArray(one)) {
			return [one];
		}

		const next = kept[(index + 1) % kept.length];

		return one.isUp === isHigher || Array.isArray(next)
			? [one.at]
			: [one.at, ...course.between(one.along, next.along, shift)];
	});
};

/** A stretch of a course as one of its own: its two ends, and how far it bows between them. */
export const stretchOf = (
	course: ICourse,
	from: number,
	to: number,
): { ends: [TVec, TVec]; bulge: number } => {
	const ends: [TVec, TVec] = [course.at(from), course.at(to)];
	const way = normalize(sub(ends[1], ends[0]));
	const far = course
		.between(from, to)
		.reduce((most, at) => Math.max(most, Math.abs(cross(way, sub(at, ends[0])))), 0);
	const bulge = Math.min(far / Math.max(distance(...ends), 1), MOST_BULGE);

	return { ends, bulge: bulge < LEAST_BULGE ? 0 : bulge * course.bow };
};

/** A circle as an outline. */
export const circleOf = ([x, y]: TVec, radius: number, off = OFF_ARC): TVec[] => {
	const count = Math.max(24, Math.ceil(Math.PI / Math.sqrt((2 * off) / Math.max(radius, 1))));

	return Array.from({ length: count }, (_, index) => {
		const turn = (index / count) * Math.PI * 2;

		return [x + radius * Math.cos(turn), y + radius * Math.sin(turn)];
	});
};
