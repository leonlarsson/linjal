import { useEffect, useMemo, useRef, useState } from "react";

import type { IDisplayList } from "#/doc/displayList";
import type { IPatternPicture } from "#/editor/patternLink";

import { cardScaleNow, type IReadyFrame, keepReady } from "./gpu/drawPlaying";
import type { IGpuFrame } from "./gpu/encode";
import {
	frameNowOf,
	type IPatternLoop,
	newLoopFrames,
	PLAYED_FRAME_RATE,
	strideFor,
} from "./patternLoop";
import {
	type IKeptList,
	lazilyOpened,
	newListReceiver,
	openedList,
	type TOutlinePool,
} from "./patternWire";
import type { IPatternReply, IPatternRequest } from "./patternWorker";
import { listOfPicture } from "./pictureList";
import { playLog } from "./playLog";
import { isSmallDevice } from "./smallDevice";
import { startPatternWorker } from "./startPatternWorker";

/** A frame as it's kept: to draw by the canvas, and made ready for the graphics card. */
interface IKeptFrame {
	list: IKeptList;
	forCard: IReadyFrame | null;
}

type TFrames = ReturnType<typeof newLoopFrames<IKeptFrame>>;

/** What each list was made from, for whoever has to know what's shown while the next is made. */
const madeFrom = new WeakMap<IDisplayList, IPatternPicture>();
export const pictureOfList = (list: IDisplayList) => madeFrom.get(list);

const listFrom = (picture: IPatternPicture, made?: IKeptList | null) => {
	const list = made ? openedList(made) : listOfPicture(picture);
	madeFrom.set(list, picture);
	return list;
};

const listOfFrame = ({ list, forCard }: IKeptFrame) => {
	const opened = lazilyOpened(list);
	if (forCard) {
		keepReady(opened, forCard);
	}
	return opened;
};

const bytesOfReady = ({ numbers, ramps, steps }: IGpuFrame) =>
	numbers.byteLength + ramps.byteLength + steps.length * 300;

const workerOf = (): Worker | null => {
	try {
		return startPatternWorker();
	} catch {
		return null;
	}
};

/**
 * How many workers make a moving pattern's frames: frames don't wait on each other, so a few
 * make a loop that many times sooner. One makes everything else. Some of the computer is left for
 * showing them.
 */
const FRAME_WORKERS = (() => {
	const cores = typeof navigator === "undefined" ? 2 : navigator.hardwareConcurrency;
	return cores > 4 ? Math.min(cores - 2, isSmallDevice() ? 4 : 8) : Math.max(cores - 1, 1);
})();

/** How far back from the playhead a frame already made may stand in for the one not made yet. */
const STAND_IN_FRAMES = 24;

/**
 * How long a loop that's held has to stay the same before the rest of it is made: while something
 * in it is dragged it's another loop at every step, and only the frame it's held on is looked at.
 */
const LOOP_REST_MS = 400;

/** How many of those frames are made at a time: more would only be in each other's way. */
const HELD_WORKERS = 2;

/** How much memory a loop's frames take at most: a phone, or a small computer, has less to give. */
const mostBytesKept = () => (isSmallDevice() ? 96 : 512) * 1024 * 1024;

/**
 * What to draw for one pattern's picture (null for a grid, which draws its tiles itself). The
 * first is made at once, so the picture is there from the first frame; after that each is made
 * by a worker, so a slider dragged over a fine pattern keeps moving while the picture follows,
 * made for the latest settings whenever the one before is done (those passed on the way are
 * left out). Without workers, each is made at once, and so is the first after a grid, which
 * would otherwise go on showing the grid's tiles until the worker is done.
 *
 * A pattern that moves gives its `loop`: the workers make its frames in turn whenever they're
 * free, starting as far ahead of the playhead as one takes to make, so each is ready as the
 * playhead gets there, and as far apart as they can keep up with (`strideFor()`). What's made is
 * kept (`newLoopFrames()`), so the loop plays again from that alone. Until a frame is made, the
 * latest made just behind it is shown. It follows the loop's own clock, so only what draws the
 * list is drawn again for each frame; `picture` is then what it is at rest. While a setting is
 * dragged each step is a loop of its own, left before its first frame is made: those are shown as
 * they come, until the loop in hand has one, and one that's held makes no more than the frame it's
 * held on until the settings rest.
 *
 * With `waits` nothing is made at once: the list is null until the worker's first is done, for
 * a place with a picture to show meanwhile (a gallery's tile, pointed at in passing). While it
 * `rests` (it's paused, or out of view) no more of the loop is made than the frame it's held on.
 * While it `isIdle` nothing is made at all, as the picture is drawn elsewhere (`usePainter()`),
 * and the first after that is waited for in the same way.
 *
 * One that can't be made at all throws as it's drawn, wherever it was asked from, so the boundary
 * round the picture hears of it (`PictureBoundary`): the page makes its lists inside `setList()`.
 */
export const usePatternList = (
	picture: IPatternPicture,
	loop?: IPatternLoop,
	{ waits = false, rests = false, isIdle = false } = {},
): IDisplayList | null => {
	// A grid under finishes is drawn as one picture, as they lie over all of it.
	const isGrid = picture.grid.enabled && picture.settings.finishes.length === 0;
	const isWaiting = useRef(waits || isIdle);
	if (isIdle || isGrid) {
		isWaiting.current = isIdle;
	}
	const [list, setList] = useState<IDisplayList | null>(() =>
		isGrid || isWaiting.current ? null : listFrom(picture),
	);
	const workers = useRef<Worker[]>([]);
	/** What each worker is making (its id and when it began), and the latest picture asked for. */
	const busy = useRef(new Map<Worker, { id: number; since: number }>());
	const latest = useRef<{ id: number; picture: IPatternPicture } | null>(null);
	/** Pictures given to a worker that aren't the loop's, by id, made here if a worker can't. */
	const asked = useRef(new Map<number, IPatternPicture>());
	const shown = useRef<number>(0);
	const nextId = useRef(1);
	/** The loop that plays and what's made of its frames, by their places, and which are being made. */
	const playing = useRef<{ loop: IPatternLoop; frames: TFrames; since: number } | null>(null);
	const making = useRef(
		new Map<number, { place: number; frames: TFrames; isFirst: boolean; scale: number }>(),
	);
	const isResting = useRef(rests);
	isResting.current = rests;
	/** Starts the workers that make a loop's frames, once there's a worker at all. */
	const addWorkers = useRef(() => {});
	/** How long a worker takes over a frame, lately. */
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
			setList(listOfFrame(nearest.made));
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
			if (playLog.isOn) {
				playLog.making = {
					ms: frameTime.current,
					stride,
					workers: workers.current.length,
					...frames.held(),
				};
			}
			const next = frames.next({
				now: frameNowOf(from),
				// One takes that long, and one more to be safe.
				lag: runs ? Math.min(Math.ceil((frameTime.current / 1000) * PLAYED_FRAME_RATE) + 1, 60) : 0,
				stride,
				inHand: new Set(
					[...making.current.values()].flatMap((one) => (one.frames === frames ? one.place : [])),
				),
				isOne: isResting.current || isChanging,
			});
			// What can wait is made by no more workers than it takes to keep up: the rest of the
			// computer is for showing what's there.
			const enough =
				stride > 1 ? 1 : Math.ceil((frameTime.current / 1000) * PLAYED_FRAME_RATE * 1.1);
			if (!next || (next.canWait && making.current.size >= enough)) {
				return;
			}
			const { place, isFirst } = next;
			const id = nextId.current++;
			const cardScale = cardScaleNow() ?? undefined;
			making.current.set(id, { place, frames, isFirst, scale: cardScale ?? 1 });
			busy.current.set(made, { id, since });
			made.postMessage({
				id,
				picture: from.pictureAt(place),
				isFrame: true,
				cardScale,
			} satisfies IPatternRequest);
		}
	};

	useEffect(() => {
		const first = workerOf();
		if (!first) {
			return;
		}
		// The rest are started when a pattern first moves.
		workers.current = [first];
		const pool: TOutlinePool = new Map();
		const listen = (made: Worker) => {
			const received = newListReceiver(pool);
			made.onmessage = ({ data: { id, list, forCard } }: MessageEvent<IPatternReply>) =>
				answer(made, id, list && received(list), forCard ?? null);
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
		const answer = (made: Worker, id: number, list: IKeptList | null, ready: IGpuFrame | null) => {
			const took = performance.now() - (busy.current.get(made)?.since ?? performance.now());
			busy.current.delete(made);
			const frame = making.current.get(id);
			if (frame) {
				making.current.delete(id);
				frameTime.current += (took - frameTime.current) * 0.2;
				const kept = list && { list, forCard: ready && { frame: ready, scale: frame.scale } };
				if (kept && playing.current?.frames === frame.frames) {
					frame.frames.keep(
						frame.place,
						kept,
						list.bytes + (ready ? bytesOfReady(ready) : 0),
						frameNowOf(playing.current.loop),
					);
					showNearest();
				} else if (kept && playing.current && shownPlace.current === -1) {
					// Of a loop since left (a setting changed while it was made): nearer to what's wanted
					// than what's shown, while the loop in hand has nothing yet.
					if (frame.isFirst && id > shown.current) {
						shown.current = id;
						setList(listOfFrame(kept));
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
	}, []);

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
		// What a loop shows is its own frames.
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
		// The rest of it, once it has stayed the same for that long.
		const rest = window.setTimeout(pump, LOOP_REST_MS + 10);
		return () => {
			window.clearTimeout(rest);
			stop();
			playing.current = null;
		};
	}, [loop, isPlayed]);
	// All the workers, and off again with the loop where it was left.
	useEffect(() => {
		if (loop && isPlayed && !rests) {
			addWorkers.current();
			pump();
		}
	}, [loop, isPlayed, rests]);

	return isGrid || isIdle ? null : (list ?? madeNow);
};
