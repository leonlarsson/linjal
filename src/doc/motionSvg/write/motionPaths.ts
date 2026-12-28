import { isSameRow } from "#/lib/isSameRow";

import { withFewerPoints } from "../fewerPoints";
import { evenKeys, looseKeys } from "../fit";
import { type ILoopTrack, LoopFinder, type TApart } from "../loops";
import { areTiles, markBunchesOf } from "../marks";
import { isSameMove, moveOfPath } from "../moves";
import { type INode, node, nodeText, saidOnce } from "../nodes";
import { slidesAlong } from "../outline";
import { marksData, pathData } from "../pathWords";
import { joinedRuns, joiningWork } from "../stretches";
import { type IPathRun, type ISlot, PathTrack, Rows } from "../tracks";

import { MotionMoves } from "./motionMoves";
import { decimalsFor, FITTED, pathDecimalsFor } from "./precision";
import {
	asStored,
	finished,
	IDENTITY_ROW,
	type IDrawnPath,
	type ISaid,
	type IWritten,
	isOpaque,
	placesOf,
	SEAM_WIDTH,
	stillTrack,
	type TWork,
} from "./written";

/** Outlines that change, each in the way that takes the least. */
export class MotionPaths extends MotionMoves {
	protected *pathOf(
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		isMarks = false,
	): TWork<IWritten> {
		const known = this.drawnPaths.get(track) ?? [];
		this.drawnPaths.set(track, known);
		const same = known.find(
			(one) =>
				one.isMarks === isMarks &&
				one.isUnseen === isUnseen &&
				Math.abs(one.tolerance - tolerance) < tolerance * 0.05,
		);

		if (same) {
			return same.written;
		}

		const written = yield* this.writtenPath(track, tolerance, isUnseen, (make, rows, decimals) => {
			if (isMarks) {
				return marksData(rows, decimals);
			}

			const less = withFewerPoints({ make, rows }, tolerance * LEFT_OUT);

			return pathData(less.make, less.rows, decimals);
		});
		known.push({ isMarks, isUnseen, tolerance, written });

		return written;
	}

	protected *writtenPath(
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		dataOf: (make: string, rows: ArrayLike<number>[], decimals: number) => string[],
	): TWork<IWritten> {
		const isMoving = track.runs.length > 1 || !track.runs[0].rows.isStill;
		const decimals = isMoving ? pathDecimalsFor(tolerance) : decimalsFor(tolerance);
		const { from, runs } = track;
		const what = 'animate attributeName="d"';

		if (runs.length === 1) {
			const [{ make, rows }] = runs;
			const written = (all: ArrayLike<number>[]) => dataOf(make, all, decimals);

			return this.fitted(what, rows, from, tolerance * FITTED, isUnseen, written, make);
		}

		const inFrames = (make: string, row: ArrayLike<number>) => dataOf(make, [row], decimals)[0];
		const joined = this.runsOfPath(track);

		if (!joined) {
			return yield* this.framesOfPath(track, isUnseen, inFrames);
		}

		if (joined.length === 1) {
			const [{ make, rows }] = joined;
			const written = (all: ArrayLike<number>[]) => dataOf(make, all, decimals);

			return this.fitted(what, rows, from, tolerance * FITTED, isUnseen, written, make);
		}

		const gliding = joined.reduce((sum, { rows }) => sum + rows.count - 1, 0);

		if (gliding < (this.moments - from) * LEAST_GLIDING && joined.length > 4) {
			return yield* this.framesOfPath(track, isUnseen, inFrames);
		}

		const keys: ISaid[] = [];
		joined.forEach((run, i) => {
			const next = joined[i + 1];
			const { rows } = run;
			const count = Math.min(rows.stored, next ? next.from - run.from + 1 : rows.stored);
			const said = (moment: number, text: string) => {
				keys.push({ time: this.times[moment], text, curve: null });
			};

			if (rows.isStill || count === 1) {
				const [text] = dataOf(run.make, [rows.row(0)], decimals);
				said(run.from, text);
				said(next ? next.from : this.moments - 1, text);

				return;
			}

			const seen = { size: rows.size, count, data: rows.data };
			const options = {
				times: this.times.subarray(run.from),
				tolerance: tolerance * FITTED,
				isUnseen: (at: number) => isUnseen(run.from + at - from),
				slides: slidesAlong(run.make, seen, tolerance * FITTED),
			};
			const even = evenKeys(seen, options);
			const fitted = (even.length > 3 && looseKeys(seen, options, even.length)) || even;
			const texts = dataOf(
				run.make,
				fitted.map(({ row }) => row),
				decimals,
			);
			fitted.forEach(({ time }, j) => {
				keys.push({ time, text: texts[j], curve: null });
			});

			if (next && run.from + count - 1 < next.from) {
				said(next.from, texts[texts.length - 1]);
			}
		});
		const glided = { first: keys[0].text, motion: this.motion(what, keys) };

		if (glided.motion.length > LONG_MOTION) {
			const stepped = yield* this.framesOfPath(track, isUnseen, inFrames);

			if (stepped.motion.length * WORTH_GLIDING < glided.motion.length) {
				return stepped;
			}
		}

		return glided;
	}

	/** How far a path's points may go in a moment and still be the same points. */
	protected reach() {
		return Math.max(this.follower.width, this.follower.height) * MOST_TRAVELED;
	}

	/** A path's runs with those that go on into one another joined; null when it's too much work. */
	protected runsOfPath(track: PathTrack) {
		const known = this.pathRuns.get(track);

		if (known) {
			return known;
		}

		if (track.runs.length > 1) {
			const work = joiningWork(track.runs, this.reach());

			if (work > this.joiningLeft) {
				return null;
			}

			this.joiningLeft -= work;
		}

		const joined = joinedRuns(track.runs, this.reach());
		this.pathRuns.set(track, joined);

		return joined;
	}

	/**
	 * A path of many loops as paths of their own, each with keyframes where it needs them.
	 * Those that keep time together are one.
	 * Null when that says no less than the one path does.
	 */
	protected *loopNodes(
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		apart: TApart,
	): TWork<INode[] | null> {
		const isMoving = track.runs.length > 1 || !track.runs[0].rows.isStill;
		const loops = isMoving ? yield* new LoopFinder(track, this.moments, apart).found() : null;

		if (!loops) {
			return null;
		}

		const nodes: INode[] = [];
		const rest = yield* this.loopsMoved(loops, track.from, tolerance, isUnseen, nodes);
		const together = new Map<string, ILoopTrack[]>();

		for (const [i, loop] of rest.entries()) {
			const key = this.timingOf(loop, tolerance, track.from, isUnseen) ?? `by itself ${i}`;
			yield;
			const known = together.get(key);

			if (known) {
				known.push(loop);
			} else {
				together.set(key, [loop]);
			}
		}

		for (const alike of together.values()) {
			const [{ isThere, path }] = alike;
			const sight = this.sightOf(isThere, 0);
			const isHidden = (at: number) =>
				sight(at + path.from) || isUnseen(at + path.from - track.from);
			const whole = alike.length > 1 ? this.oneTrackOf(alike) : path;
			const { first, motion } = yield* this.pathOf(whole, tolerance, isHidden);
			const drawn = node("path", [["d", first]], [], motion ? [motion] : []);
			this.putPresence(drawn, isThere);
			nodes.push(drawn);
			yield;
		}

		return nodes;
	}

	/** At which moments a loop isn't seen, counted from its own first, as its path's are. */
	protected hiddenLoop(
		{ path, isThere }: ILoopTrack,
		from: number,
		isUnseen: (at: number) => boolean,
	) {
		return (at: number) => !isThere[at + path.from] || isUnseen(at + path.from - from);
	}

	/**
	 * Draws the loops that only turn and slide as what they are, if that says them in less.
	 * Gives back the others.
	 */
	protected *loopsMoved(
		loops: ILoopTrack[],
		from: number,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		nodes: INode[],
	): TWork<ILoopTrack[]> {
		const bunches: { loops: ILoopTrack[]; move: Rows; isHidden: (at: number) => boolean }[] = [];
		const rest: ILoopTrack[] = [];

		for (const loop of loops) {
			const { path, isThere } = loop;
			const [run] = path.runs;
			const isHidden = this.hiddenLoop(loop, from, isUnseen);
			const move =
				path.runs.length === 1 && !run.rows.isStill && bunches.length < MOST_MOVED
					? moveOfPath(run, tolerance * FITTED, true, isHidden)
					: null;
			yield;

			if (!move) {
				rest.push(loop);
				continue;
			}

			const places = placesOf(stillTrack(path), IDENTITY_ROW, isHidden);
			const bunch = bunches.find(
				(one) =>
					one.loops[0].path.from === path.from &&
					isSameRow(one.loops[0].isThere, isThere) &&
					isSameMove(one.move, move, places, tolerance / 3, isHidden),
			);

			if (bunch) {
				bunch.loops.push(loop);
			} else {
				bunches.push({ loops: [loop], move, isHidden });
			}
		}

		for (const { loops: alike, move, isHidden } of bunches) {
			const whole = this.oneTrackOf(alike);
			const asPath = yield* this.pathOf(whole, tolerance, isHidden);

			// A straight slide is as short as that already.
			if (asPath.motion.length < SHORT_MOTION) {
				rest.push(...alike);
				continue;
			}

			const still = stillTrack(whole);
			const { first } = yield* this.pathOf(still, tolerance, isHidden);
			const drawn = node("path", [["d", first]]);
			this.putPresence(drawn, alike[0].isThere);
			const places = placesOf(still, IDENTITY_ROW, isHidden);
			const moved = yield* this.moved(move, whole.from, places, isHidden, [drawn]);
			const length = moved.reduce((sum, one) => sum + nodeText(one).length, 0);

			if (length < asPath.motion.length + asPath.first.length) {
				nodes.push(...moved);
			} else {
				rest.push(...alike);
			}
		}

		return rest;
	}

	/** When a loop comes, goes and has keyframes; null when it isn't one make all through. */
	protected timingOf(
		loop: ILoopTrack,
		tolerance: number,
		from: number,
		isUnseen: (at: number) => boolean,
	): string | null {
		const { path, isThere } = loop;
		const joined = this.runsOfPath(path);

		if (joined?.length !== 1) {
			return null;
		}

		const turns = isThere.reduce<number[]>(
			(all, there, at) => (there === (all.length & 1) ? all : [...all, at]),
			[],
		);
		const [{ make, rows }] = joined;
		const stored = asStored(rows);
		const allowed = tolerance * FITTED;
		const keys = rows.isStill
			? []
			: evenKeys(stored, {
					times: this.times.subarray(path.from),
					tolerance: allowed,
					isUnseen: this.hiddenLoop(loop, from, isUnseen),
					slides: slidesAlong(make, stored, allowed),
				});

		return `${turns.join(" ")}:${keys.map(({ time }) => time).join(" ")}`;
	}

	/** Loops that keep time together, as one path. */
	protected oneTrackOf(loops: ILoopTrack[]) {
		const [{ path }] = loops;
		const all = loops.map((loop) => (this.runsOfPath(loop.path) as IPathRun[])[0]);
		const rows = new Rows(all.reduce((sum, run) => sum + run.rows.size, 0));
		const stored = Math.max(...all.map((run) => run.rows.stored));
		const row = new Float64Array(rows.size);

		for (let at = 0; at < stored; at++) {
			let to = 0;

			for (const run of all) {
				row.set(run.rows.row(at), to);
				to += run.rows.size;
			}

			rows.push(row);
		}

		rows.holdTo(this.moments - path.from);
		const one = new PathTrack(path.from);
		one.runs.push({ from: path.from, make: all.map((run) => run.make).join(""), rows });

		return one;
	}

	protected *framesOfPath(
		{ runs, from }: PathTrack,
		isUnseen: (at: number) => boolean,
		dataOf: (make: string, row: ArrayLike<number>) => string,
	): TWork<IWritten> {
		const frames: ISaid[] = [];
		let lastRun = -1;
		let lastRow: ArrayLike<number> = [];
		let nth = 0;

		for (let at = from; at < this.moments; at++) {
			while (runs[nth + 1] && runs[nth + 1].from <= at) {
				nth++;
			}

			const isJump = at > 0 && this.times[at] === this.times[at - 1];

			if (isUnseen(at - from) || !(this.follower.isFrame[at] || isJump || lastRun < 0)) {
				continue;
			}

			const run = runs[nth];
			const row = run.rows.row(at - run.from);

			if (lastRun === nth && isSameRow(lastRow, row)) {
				continue;
			}

			lastRun = nth;
			lastRow = row;
			frames.push({ time: this.times[at], text: dataOf(run.make, row), curve: null });
			yield;
		}

		return frames.length === 0
			? { first: "", motion: "" }
			: {
					first: frames[0].text,
					motion: this.motion('animate attributeName="d"', frames, true),
				};
	}

	protected *drawnPath(
		slot: ISlot,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	): TWork<IDrawnPath> {
		const { fill, stroke } = slot.item;
		const isDotted =
			!!fill &&
			!stroke &&
			fill.paint.kind === "solid" &&
			track.runs.every(({ make }) => make === "Dcircle" || make === "Dsquare") &&
			track.runs.every(({ make }) => make === track.runs[0].make);

		if (!isDotted) {
			return { drawn: yield* this.loopedPath(slot, track, tolerance, isUnseen), size: null };
		}

		const isTiled = areTiles(track);
		const isSolid = !!slot.fill && isOpaque(fill?.paint, slot.fill);
		const bunches =
			isTiled && !isSolid
				? null
				: this.bunchNodes(track, tolerance, (row, decimals) => marksData([row], decimals));
		const drawn = yield* this.shorter(bunches, track, tolerance, isUnseen, true);
		// Squares side by side that aren't one path any more close the gap as surfaces do.
		const more = isTiled && drawn.tag === "g" ? SEAM_WIDTH : 0;
		const size = new Rows(1);

		for (const run of track.runs) {
			for (let i = 0; i < run.rows.stored; i++) {
				size.push([run.rows.row(i)[0] + more]);
			}

			size.holdTo(run.from + run.rows.count - track.from);
		}

		drawn.attributes.set("fill", "none");
		drawn.attributes.set("stroke-linecap", track.runs[0].make === "Dcircle" ? "round" : "square");

		return { drawn, size };
	}

	protected bunchNodes(
		track: PathTrack,
		tolerance: number,
		dataOf: (row: number[], decimals: number) => string[],
	): INode[] | null {
		const isMoving = track.runs.length > 1 || !track.runs[0].rows.isStill;
		const bunches = isMoving ? markBunchesOf(track, this.moments) : null;

		if (!bunches) {
			return null;
		}

		const [size] = track.runs[0].rows.row(0);

		return bunches.map(({ places, turns }) => {
			const isThere = new Uint8Array(this.moments);

			for (let i = 0; i < turns.length; i += 2) {
				isThere.fill(1, turns[i], turns[i + 1]);
			}

			const [data] = dataOf([size, ...places], pathDecimalsFor(tolerance));
			const drawn = node("path", [["d", data]]);
			this.putPresence(drawn, isThere);

			return drawn;
		});
	}

	protected *shorter(
		parts: INode[] | null,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
		isMarks = false,
	): TWork<INode> {
		const group = parts && node("g", [], saidOnce(parts));
		const length = group ? nodeText(group).length : Number.POSITIVE_INFINITY;
		const numbers = track.runs.reduce((sum, { rows }) => sum + rows.size * rows.stored, 0);
		const isPlain =
			numbers > QUICK_TO_WRITE &&
			length < numbers * (track.runs.length > 1 ? LESS_THAN_FRAMES : PLAINLY_LESS);

		if (group && isPlain) {
			return group;
		}

		const { first, motion } = yield* this.pathOf(track, tolerance, isUnseen, isMarks);
		const one = node("path", [["d", first]], [], motion ? [motion] : []);

		return group && length < nodeText(one).length ? group : one;
	}

	protected *loopedPath(
		slot: ISlot,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	): TWork<INode> {
		// One stroke over another can't be told from the two as one, unless they're see-through.
		// Those of one color are drawn solid, and their group is what's see-through.
		const lined = slot.item.stroke?.paint;
		const isStroke =
			!slot.fill && !!slot.stroke && (lined?.kind === "solid" || isOpaque(lined, slot.stroke));
		const isFill = !!slot.fill && !slot.stroke;
		const filled = slot.item.fill;
		const isPlain = !!slot.fill && filled?.isNonzero && isOpaque(filled.paint, slot.fill);
		const apart = isStroke ? "always" : isPlain ? "alike" : "uncrossed";
		let parts = this.takenApart.get(track);

		if (parts === undefined) {
			const { make, rows } = track.runs[0];
			// Marks that aren't dots say their size in the path itself.
			const isMarks = make.startsWith("D") && track.runs.every((run) => run.make === make);
			const hasOneSize = track.runs.every((run) =>
				Array.from({ length: run.rows.stored }, (_, i) => run.rows.row(i)[0]).every(
					(size) => size === rows.row(0)[0],
				),
			);
			parts =
				isMarks && hasOneSize
					? this.bunchNodes(track, tolerance, (row, decimals) => pathData(make, [row], decimals))
					: isStroke || isFill
						? yield* this.loopNodes(track, tolerance, isUnseen, apart)
						: null;
			this.takenApart.set(track, parts);
		}

		return yield* this.shorter(parts, track, tolerance, isUnseen);
	}

	protected clipIdOf(track: PathTrack, tolerance: number, isUnseen: (at: number) => boolean) {
		const known = this.clipIds.get(track);

		if (known) {
			return known;
		}

		const { first, motion } = finished(this.pathOf(track, tolerance, isUnseen));
		const id = this.define(
			node("clipPath", [], [node("path", [["d", first]], [], motion ? [motion] : [])]),
		);
		this.clipIds.set(track, id);

		return id;
	}
}

const LEFT_OUT = 0.4;

/** Past so many ways of going, a path's loops aren't looked at for turning and sliding. */
const MOST_MOVED = 100;

const SHORT_MOTION = 300;

/** A path of so few numbers, over all its moments, is written both ways to see. */
const QUICK_TO_WRITE = 200_000;

/** So few characters for each of a path's numbers at every moment, and nothing says it shorter. */
const PLAINLY_LESS = 0.4;

const LESS_THAN_FRAMES = 1.5;

/** A path that jumps for more than the rest of its moments has no motion to speak of. */
const LEAST_GLIDING = 0.5;

/** A path's motion longer than this is written frame by frame too, to see if that's shorter. */
const LONG_MOTION = 40_000;

/** How many times longer than frame by frame it may be, for gliding. */
const WORTH_GLIDING = 2;

/** How far a path's points may go in a moment and still be the same path's, by the picture's size. */
const MOST_TRAVELED = 0.08;
