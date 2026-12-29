import { useEffect, useMemo, useRef, useState } from "react";

import type { IDisplayList } from "#/doc/display/drawList";
import type { IPatternPicture } from "#/editor/patterns/patternLink";

import { isMadeAtOnce, listOfPicture } from "../pictures/pictureList";
import type { IPatternReply, IPatternRequest } from "../workers/patternWorker";
import { isSmallDevice } from "../workers/smallDevice";
import { startPatternWorker } from "../workers/startPatternWorker";

import {
	frameNowOf,
	type IPatternLoop,
	newLoopFrames,
	PLAYED_FRAME_RATE,
	strideFor,
} from "./patternLoop";
import { type IKeptList, newListReceiver, openedList, type TOutlinePool } from "./patternWire";

type TFrames = ReturnType<typeof newLoopFrames<IKeptList>>;

const madeFrom = new WeakMap<IDisplayList, IPatternPicture>();
export const pictureOfList = (list: IDisplayList) => madeFrom.get(list);

const listFrom = (picture: IPatternPicture, made?: IKeptList | null) => {
	const list = made ? openedList(made) : listOfPicture(picture);
	madeFrom.set(list, picture);

	return list;
};

const workerOf = (): Worker | null => {
	try {
		return startPatternWorker();
	} catch {
		return null;
	}
};

/**
 * How many workers make a moving pattern's frames.
 * Frames don't wait on each other, so a few make a loop that many times sooner.
 * A phone has fewer: each takes memory, and it closes a page that takes too much.
 */
const FRAME_WORKERS = Math.max(
	1,
	Math.min(
		isSmallDevice() ? 2 : 4,
		(typeof navigator === "undefined" ? 2 : navigator.hardwareConcurrency) - 1,
	),
);

/** How far back from the playhead a frame already made may stand in for the one not made yet. */
const STAND_IN_FRAMES = 24;

/** How long a loop that's held has to stay the same before the rest of it is made. */
const LOOP_REST_MS = 400;

/** How many of those frames are made at a time: more would only be in each other's way. */
const HELD_WORKERS = 2;

const mostBytesKept = () => (isSmallDevice() ? 64 : 256) * 1024 * 1024;

/**
 * What to draw for one pattern's picture (null for a grid, which draws its tiles itself).
 * The first is made at once, so the picture is there from the first frame.
 */
export const usePatternList = (
	picture: IPatternPicture,
	loop?: IPatternLoop,
	{ waits = false, rests = false, isIdle = false } = {},
): IDisplayList | null => {
	const isMadeHere = isMadeAtOnce(picture);
	const isGrid = picture.grid.enabled && picture.settings.finishes.length === 0;
	const isWaiting = useRef(waits || isIdle);

	if (isIdle || isGrid) {
		isWaiting.current = isIdle;
	}

	const [list, setList] = useState<IDisplayList | null>(() =>
		isGrid || isWaiting.current ? null : listFrom(picture),
	);
	const workers = useRef<Worker[]>([]);
	const busy = useRef(new Map<Worker, { id: number; since: number }>());
	const latest = useRef<{ id: number; picture: IPatternPicture } | null>(null);
	/** Pictures given to a worker that aren't the loop's, by id, made here if a worker can't. */
	const asked = useRef(new Map<number, IPatternPicture>());
	const shown = useRef<number>(0);
	const nextId = useRef(1);
	const playing = useRef<{ loop: IPatternLoop; frames: TFrames; since: number } | null>(null);
	const making = useRef(new Map<number, { place: number; frames: TFrames; isFirst: boolean }>());
	const isResting = useRef(rests);
	isResting.current = rests;
	const addWorkers = useRef(() => {});
	const frameTime = useRef(60);
	const shownPlace = useRef(-1);
	/** One pattern's list made at once, when there's none yet: the first after a grid. */
	const madeNow = useMemo(
		() => (!isGrid && !isWaiting.current && list === null ? listFrom(picture) : null),
		[isGrid, isIdle, list, picture],
	);

	/** Shows the frame at the playhead, or the latest made just behind it, if it's another. */
	const showNearest = () => {
		if (!playing.current) {
			return;
		}

		const { loop: played, frames } = playing.current;
		const nearest = frames.nearest(frameNowOf(played), STAND_IN_FRAMES);

		if (nearest && nearest.place !== shownPlace.current) {
			shownPlace.current = nearest.place;
			shown.current = nextId.current++;
			setList(openedList(nearest.made));
		}
	};

	/** Gives each worker that's free its next picture: the latest asked for, else the loop's next frame not made. */
	const pump = () => {
		const played = playing.current;
		// The first worker alone while nothing moves, all of them for a loop.
		const free = workers.current
			.slice(0, played ? FRAME_WORKERS : 1)
			.filter((one) => !busy.current.has(one));

		for (const made of free) {
			const since = performance.now();
			const wanted = latest.current;

			if (wanted) {
				latest.current = null;
				asked.current.set(wanted.id, wanted.picture);
				busy.current.set(made, { id: wanted.id, since });
				made.postMessage({ id: wanted.id, picture: wanted.picture } satisfies IPatternRequest);
				continue;
			}

			if (!played) {
				return;
			}

			const { loop: from, frames } = played;
			const runs = from.clock.isRunning() && !isResting.current;
			const isChanging = !from.clock.isRunning() && since - played.since < LOOP_REST_MS;
			const firsts = [...making.current.values()].filter((one) => one.isFirst);

			if (isChanging && firsts.length >= HELD_WORKERS) {
				return;
			}

			// A tenth is left over for what else the computer does.
			const stride = strideFor((workers.current.length * 900) / frameTime.current);
			const next = frames.next({
				now: frameNowOf(from),
				lag: runs ? Math.min(Math.ceil((frameTime.current / 1000) * PLAYED_FRAME_RATE) + 1, 60) : 0,
				stride,
				inHand: new Set(
					[...making.current.values()].flatMap((one) => (one.frames === frames ? one.place : [])),
				),
				isOne: isResting.current || isChanging,
			});
			// What can wait is made by no more workers than it takes to keep up.
			// The rest of the computer is for showing what's there.
			const enough =
				stride > 1 ? 1 : Math.ceil((frameTime.current / 1000) * PLAYED_FRAME_RATE * 1.1);

			if (!next || (next.canWait && making.current.size >= enough)) {
				return;
			}

			const { place, isFirst } = next;
			const id = nextId.current++;
			making.current.set(id, { place, frames, isFirst });
			busy.current.set(made, { id, since });
			made.postMessage({
				id,
				picture: from.pictureAt(place),
				isFrame: true,
			} satisfies IPatternRequest);
		}
	};

	useEffect(() => {
		const first = isMadeHere ? null : workerOf();

		if (!first) {
			addWorkers.current = () => {};

			return;
		}

		workers.current = [first];
		const pool: TOutlinePool = new Map();
		const listen = (made: Worker) => {
			const received = newListReceiver(pool);
			made.onmessage = ({ data: { id, list } }: MessageEvent<IPatternReply>) =>
				answer(made, id, list && received(list));
		};
		listen(first);
		addWorkers.current = () => {
			while (workers.current.length < FRAME_WORKERS) {
				const more = workerOf();

				if (!more) {
					return;
				}

				listen(more);
				workers.current.push(more);
			}
		};
		const answer = (made: Worker, id: number, list: IKeptList | null) => {
			const took = performance.now() - (busy.current.get(made)?.since ?? performance.now());
			busy.current.delete(made);
			const frame = making.current.get(id);

			if (frame) {
				making.current.delete(id);
				frameTime.current += (took - frameTime.current) * 0.2;

				if (list && playing.current?.frames === frame.frames) {
					frame.frames.keep(frame.place, list, list.bytes, frameNowOf(playing.current.loop));
					showNearest();
				} else if (list && playing.current && shownPlace.current === -1) {
					// Of a loop since left.
					// Nearer to what's wanted than what's shown, while the loop in hand has nothing yet.
					if (frame.isFirst && id > shown.current) {
						shown.current = id;
						setList(openedList(list));
					}
				}
			} else {
				const picture = asked.current.get(id);
				asked.current.delete(id);

				if (picture && id > shown.current) {
					shown.current = id;
					setList(list ? listFrom(picture, list) : () => listFrom(picture));
				}
			}

			pump();
		};

		return () => {
			for (const made of workers.current) {
				made.terminate();
			}

			workers.current = [];
			busy.current.clear();
			making.current.clear();
		};
	}, [isMadeHere]);

	const isFirst = useRef(!isWaiting.current);
	useEffect(() => {
		if (isFirst.current) {
			isFirst.current = false;

			return;
		}

		if (isGrid || isIdle) {
			shown.current = nextId.current++;
			latest.current = null;
			setList(null);

			return;
		}

		if (madeNow) {
			shown.current = nextId.current++;
			latest.current = null;
			setList(madeNow);

			return;
		}

		if (loop) {
			return;
		}

		const id = nextId.current++;
		latest.current = { id, picture };

		if (workers.current.length === 0) {
			shown.current = id;
			latest.current = null;
			setList(() => listFrom(picture));

			return;
		}

		pump();
	}, [picture, isGrid, isIdle]);
	const isPlayed = !isGrid && !isIdle;
	useEffect(() => {
		if (!loop || !isPlayed) {
			return;
		}

		// Another loop (a setting changed): what was made of the last one is no use.
		playing.current = {
			loop,
			frames: newLoopFrames(loop, mostBytesKept()),
			since: performance.now(),
		};
		shownPlace.current = -1;
		latest.current = null;
		const follow = () => {
			if (workers.current.length === 0) {
				const now = loop.pictureAt(frameNowOf(loop));
				setList(() => listOfPicture(now));

				return;
			}

			showNearest();
			pump();
		};
		follow();
		const stop = loop.clock.listen(follow);
		const rest = window.setTimeout(pump, LOOP_REST_MS + 10);

		return () => {
			window.clearTimeout(rest);
			stop();
			playing.current = null;
		};
	}, [loop, isPlayed, isMadeHere]);
	useEffect(() => {
		if (loop && isPlayed && !rests) {
			addWorkers.current();
			pump();
		}
	}, [loop, isPlayed, rests, isMadeHere]);

	return isGrid || isIdle ? null : (list ?? madeNow);
};
