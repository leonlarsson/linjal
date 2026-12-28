import type { TFollow } from "../schema/shape";
import type { TMeasuredPath } from "../text/textOnPath";

import { ease } from "./easing";

/** How far through its lap a rider is at `time`, from 0 to 1, before where it starts is counted. */
const lapOf = (follow: TFollow, time: number, duration: number) => {
	const turn = duration > 0 ? (time / duration) * follow.lapCount : 0;

	return turn - Math.floor(turn);
};

const eased = (follow: TFollow, way: number) =>
	follow.ease === "linear"
		? way
		: Math.min(Math.max(ease(follow.ease, way, follow.easeCurve), 0), 1);

/**
 * How far along its line something that follows one is at `time`, as a share of the line from
 * 0 to 1. It goes round a whole number of times per loop, so the loop's end meets its start;
 * back and forth, each lap is a trip out and home. The ease paces each trip along the line (or
 * each way, back and forth) in time: slow where the ease is flat, fast where it's steep. It
 * belongs to the line, from its first point to its last, wherever on it the rider starts.
 */
export const shareAlong = (follow: TFollow, time: number, duration: number) => {
	const lap = lapOf(follow, time, duration);

	if (follow.goesBackAndForth) {
		const gone = eased(follow, 1 - Math.abs(1 - lap * 2));
		const share = follow.startShare + (follow.isReversed ? -gone : gone);

		// Out and home again never leaves the line: it turns round at an end.
		return Math.abs(((((share + 1) % 2) + 2) % 2) - 1);
	}

	const share = follow.startShare + (follow.isReversed ? -lap : lap);
	const along = share - Math.floor(share);

	// Reversed, the trip runs from the line's end to its start, and is eased in that order.
	return follow.isReversed ? 1 - eased(follow, 1 - along) : eased(follow, along);
};

/** Whether it's on its way back at `time`: it then faces the other way. */
export const isHeadingBack = (follow: TFollow, time: number, duration: number) => {
	if (!follow.goesBackAndForth) {
		return follow.isReversed;
	}

	return lapOf(follow, time, duration) >= 0.5 !== follow.isReversed;
};

/**
 * Where a rider would have to start to be at `wanted` (a share of its line) at `time`. Where
 * several starts would do (back and forth, one for each way it could be heading), the one
 * nearest where it starts now, so dragging it doesn't flip it. On a closed line the two ends
 * are one place.
 */
export const startFor = (
	follow: TFollow,
	wanted: number,
	time: number,
	duration: number,
	isClosed: boolean,
) => {
	const missBy = (startShare: number) => {
		const gap = Math.abs(shareAlong({ ...follow, startShare }, time, duration) - wanted);

		return isClosed ? Math.min(gap, 1 - gap) : gap;
	};
	const awayFromNow = (startShare: number) => {
		const gap = Math.abs(startShare - follow.startShare);

		return isClosed ? Math.min(gap, 1 - gap) : gap;
	};
	// Coarsely over every start: the best of them, and any other about as good that's nearer now.
	const COARSE = 400;
	const tries = Array.from({ length: COARSE + 1 }, (_, i) => i / COARSE);
	const least = Math.min(...tries.map(missBy));
	let best = follow.startShare;
	let away = Number.POSITIVE_INFINITY;

	for (const start of tries) {
		if (missBy(start) <= least + 1.5 / COARSE && awayFromNow(start) < away) {
			best = start;
			away = awayFromNow(start);
		}
	}

	// Then finely around that one.
	let miss = missBy(best);
	const around = best;

	for (let i = -200; i <= 200; i++) {
		const start = Math.min(Math.max(around + (i / 200) * (2 / COARSE), 0), 1);
		const gap = missBy(start);

		if (gap < miss) {
			miss = gap;
			best = start;
		}
	}

	return best;
};

/**
 * How far along a measured line a share of it is, by the rider's pace: a share of its length,
 * or a share of its curves, each curve taking the same time whatever its length.
 */
export const distanceOfShare = (path: TMeasuredPath, share: number, pace: TFollow["pace"]) => {
	if (pace === "even" || path.lengths.length < 2) {
		return share * path.total;
	}

	const at = Math.min(Math.max(share, 0), 1) * (path.lengths.length - 1);
	const before = Math.min(Math.floor(at), path.lengths.length - 2);
	const from = path.lengths[before];

	return from + (path.lengths[before + 1] - from) * (at - before);
};

/** The other way round: the share of the line that a distance along it is, by the rider's pace. */
export const shareOfDistance = (path: TMeasuredPath, distance: number, pace: TFollow["pace"]) => {
	if (path.total <= 0) {
		return 0;
	}

	const along = Math.min(Math.max(distance, 0), path.total);

	if (pace === "even" || path.lengths.length < 2) {
		return along / path.total;
	}

	let i = 1;

	while (i < path.lengths.length - 1 && path.lengths[i] < along) {
		i += 1;
	}

	const span = path.lengths[i] - path.lengths[i - 1] || 1;

	return (i - 1 + (along - path.lengths[i - 1]) / span) / (path.lengths.length - 1);
};

/** A trail is this many times its set length at least and at most, as its rider slows and speeds up. */
const STRETCH_RANGE = [0.3, 2.5] as const;

/** One unbroken stretch of a trail along its line. */
export interface ITrailRun {
	/** Distances along the measured line, from the end of the run further back in time to the nearer. */
	from: number;
	to: number;
	/** How far along the whole trail those are: 0 is its far end, 1 is at the rider. */
	fromShare: number;
	toShare: number;
}

/** A trail is traced back through at most this many moments. */
const TRAIL_MOMENT_COUNT = 600;

/**
 * What a rider's trail covers at `time`: the way it has just come, `trail.length` of it, traced
 * back through where it was a moment ago, and a moment before that. That's one stretch behind
 * it, or more where it has turned round (the trail folds back along the line) or started over
 * on an open line (the rest is still at the end it left by, running out there). Oldest first.
 * On a closed line a run's distances may be below zero or past the line's length: it then runs
 * across where the line closes.
 */
export const trailRuns = (
	follow: TFollow,
	path: TMeasuredPath,
	time: number,
	duration: number,
	/** How many times larger the line is drawn than it's measured. */
	lineScale: number,
): ITrailRun[] => {
	const { total } = path;

	if (total <= 0 || duration <= 0) {
		return [];
	}

	const at = (moment: number) =>
		distanceOfShare(path, shareAlong(follow, moment, duration), follow.pace);
	const wraps = path.isClosed && !follow.goesBackAndForth;
	/** How far it went from an older place to a newer one, the short way round a closed line. */
	const moved = (older: number, newer: number) =>
		wraps ? newer - older - Math.round((newer - older) / total) * total : newer - older;
	/** Started over: off one end of an open line and back on at the other. */
	const isJump = (by: number) => !wraps && Math.abs(by) > total / 2;
	const head = at(time);
	const average = (total * follow.lapCount * (follow.goesBackAndForth ? 2 : 1)) / duration;
	let length = follow.trail.length / (lineScale || 1);

	if (follow.trail.stretchesWithSpeed) {
		// Its speed now against its speed on average: from where it was a moment ago, or where
		// it'll be a moment on when it has only just started over.
		const moment = duration / 2000;
		const since = moved(at(time - moment), head);
		const speed = Math.abs(isJump(since) ? moved(head, at(time + moment)) : since) / moment;
		length *= Math.min(Math.max(speed / average, STRETCH_RANGE[0]), STRETCH_RANGE[1]);
	}

	length = Math.min(length, total);

	if (length <= 0) {
		return [];
	}

	// Newest first: each run with how much of the trail lies between the rider and its two ends.
	const runs: { from: number; to: number; way: number; nearGone: number; farGone: number }[] = [
		{ from: head, to: head, way: 0, nearGone: 0, farGone: 0 },
	];
	let gone = 0;
	let last = head;
	const startRun = (from: number) => {
		runs.push({ from, to: from, way: 0, nearGone: gone, farGone: gone });
	};
	/** Takes the newest run further back along the line, to `older`. */
	const reach = (older: number) => {
		const by = moved(older, last);
		last = older;

		if (by === 0) {
			return;
		}

		const way = Math.sign(by);
		let run = runs[runs.length - 1];

		if (run.way !== 0 && run.way !== way) {
			// It turned round here.
			startRun(run.from);
			run = runs[runs.length - 1];
		}

		const take = Math.min(Math.abs(by), length - gone);
		run.from -= way * take;
		run.way = way;
		gone += take;
		run.farGone = gone;
	};
	const step = length / average / 48;

	for (let i = 1; i <= TRAIL_MOMENT_COUNT && gone < length - 1e-9; i++) {
		const older = at(time - i * step);

		if (isJump(moved(older, last))) {
			// Back to the end it came on at, then on from the end it had left by.
			const cameOnAt = older > total / 2 ? 0 : total;
			reach(cameOnAt);

			if (gone >= length - 1e-9) {
				break;
			}

			startRun(total - cameOnAt);
			last = total - cameOnAt;
		}

		reach(older);
	}

	if (gone <= 0) {
		return [];
	}

	return runs
		.filter((run) => run.from !== run.to)
		.map((run) => ({
			from: run.from,
			to: run.to,
			fromShare: 1 - run.farGone / gone,
			toShare: 1 - run.nearGone / gone,
		}))
		.reverse();
};
