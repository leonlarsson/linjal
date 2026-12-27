import { useEffect, useMemo, useRef, useState } from "react";

import type { IDisplayList } from "#/doc/displayList";
import type { IPatternPicture } from "#/editor/patternLink";

import { cardScaleNow, listForCard } from "./gpu/drawPlaying";
import type { IGlided } from "./gpu/glide";
import { bytesOfPacked, type IPackedFrame, newFrameReceiver } from "./gpu/packed";
import {
	frameNowOf,
	glideFor,
	type IPatternLoop,
	lagOfRow,
	newLoopFrames,
	PLAYED_FRAME_RATE,
	ROW_GAPS,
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

/** A frame as it's kept: for the graphics card, or a list for the canvas to draw. */
type TKeptFrame = { forCard: IPackedFrame } | { list: IKeptList };

/** A row of a loop's frames one worker is making, with those between them (`gpu/glide.ts`). */
interface IRow {
	frames: TFrames;
	every: number;
	/** The frame it begins at, how many it has made, and how many it's to make. */
	start: number;
	at: number;
	count: number;
	/** The scale all of it is made for: numbers for another don't go together. */
	scale: number;
}

/** Gaps in a row that couldn't be filled, past which a loop is made frame by frame. */
const MOST_FAILED = 3;

type TFrames = ReturnType<typeof newLoopFrames<TKeptFrame>>;

/** What each list was made from, for whoever has to know what's shown while the next is made. */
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
 * playhead gets there, and as far apart as they can keep up with (`strideFor()`). Where the graphics
 * card draws and frames can't all be made in time, each worker makes a row of them a few apart and
 * works out those between (`gpu/glide.ts`), if the pattern moves evenly enough. What's made is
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
 * A loop's frames are made ready for the graphics card where there's one (`drawPlaying()`), and
 * then for it alone: what they come as is a list only that draws, but for the one it's held on.
 * With `isDrawnOver` they're lists for the canvas whatever there is, for a place that puts more
 * over them than the card does.
 *
 * One that can't be made at all throws as it's drawn, wherever it was asked from, so the boundary
 * round the picture hears of it (`PictureBoundary`): the page makes its lists inside `setList()`.
 */
export const usePatternList = (
	picture: IPatternPicture,
	loop?: IPatternLoop,
	{ waits = false, rests = false, isIdle = false, isDrawnOver = false } = {},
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
	const playing = useRef<{
		loop: IPatternLoop;
		frames: TFrames;
		since: number;
		/** The gaps that can't be filled, and how many of them came one after another. */
		failed: Set<number>;
		failures: number;
		/** Some of its frames are for the graphics card alone. */
		isForCard: boolean;
	} | null>(null);
	/** The row each worker is on. */
	const rows = useRef(new Map<Worker, IRow>());
	const making = useRef(
		new Map<number, { place: number; frames: TFrames; isFirst: boolean; row?: IRow }>(),
	);
	const isResting = useRef(rests);
	isResting.current = rests;
	const isForCanvas = useRef(isDrawnOver);
	isForCanvas.current = isDrawnOver;
	/** Starts the workers that make a loop's frames, once there's a worker at all. */
	const addWorkers = useRef(() => {});
	/** How long a worker takes over a frame, lately. */
	const frameTime = useRef(60);
	/** The latest list shown that the canvas can draw. */
	const standIn = useRef<IDisplayList | null>(null);
	/** The frame that's shown, and none before the loop in hand has one. */
	const shownFrame = useRef<TKeptFrame | null>(null);
	/** One pattern's list made at once, when there's none yet: the first after a grid. */
	const madeNow = useMemo(
		() => (!isGrid && !isWaiting.current && list === null ? listFrom(picture) : null),
		[isGrid, isIdle, list, picture],
	);

	const showFrame = (frame: TKeptFrame) => {
		if ("forCard" in frame) {
			setList(listForCard(frame.forCard, standIn.current));
			return;
		}
		standIn.current = lazilyOpened(frame.list);
		setList(standIn.current);
	};

	/** Shows the frame at the playhead, or the latest made just behind it, if it's another. */
	const showNearest = () => {
		if (!playing.current) {
			return;
		}
		const { loop: played, frames } = playing.current;
		const nearest = frames.nearest(frameNowOf(played), STAND_IN_FRAMES);
		if (nearest && nearest.made !== shownFrame.current) {
			shownFrame.current = nearest.made;
			shown.current = nextId.current++;
			showFrame(nearest.made);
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
			const cardScale = isForCanvas.current ? null : cardScaleNow();
			if (cardScale === null && played.isForCard) {
				// The card was lost, or something is drawn over it now: the canvas has nothing to draw.
				played.frames = newLoopFrames(played.loop, mostBytesKept());
				played.isForCard = false;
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
			// One takes that long, and one more to be safe.
			const lag = runs
				? Math.min(Math.ceil((frameTime.current / 1000) * PLAYED_FRAME_RATE) + 1, 60)
				: 0;
			const inHand = new Set(
				[...making.current.values()].flatMap((one) => (one.frames === frames ? one.place : [])),
			);
			for (const row of rows.current.values()) {
				for (let i = 0; row.frames === frames && i < (row.count - 1) * row.every; i++) {
					inHand.add(frames.placeOf(row.start + i));
				}
			}
			// Where frames can't all be made in time, those between are worked out if they can be.
			let row = rows.current.get(made);
			if (row && (row.frames !== frames || isResting.current || isChanging)) {
				rows.current.delete(made);
				row = undefined;
			}
			// What's held is made before anything else.
			const isHeldToMake = !runs && !row && frames.isToMake(frameNowOf(from), inHand);
			const canGlide = cardScale && stride > 1 && played.failures < MOST_FAILED;
			if (!row && canGlide && !isHeldToMake && !isResting.current && !isChanging) {
				const every = glideFor((workers.current.length * 1000) / frameTime.current);
				const start = frames.nextRow({
					now: frameNowOf(from),
					lag: runs ? Math.min(lagOfRow(frameTime.current, every), from.count >> 1) : 0,
					every,
					inHand,
					failed: played.failed,
				});
				if (start !== null) {
					const count = Math.min(ROW_GAPS, Math.floor((from.count - start) / every)) + 1;
					row = { frames, every, start, at: 0, count, scale: cardScale };
				}
			}
			if (row && row.count > 2) {
				rows.current.set(made, row);
				const place = row.start + row.at * row.every;
				const id = nextId.current++;
				making.current.set(id, { place, frames, isFirst: false, row });
				busy.current.set(made, { id, since });
				made.postMessage({
					id,
					picture: from.pictureAt(place),
					isFrame: true,
					cardScale: row.scale,
					glide: {
						every: row.every,
						isFirst: row.at === 0,
						isLast: row.at === row.count - 1,
					},
				} satisfies IPatternRequest);
				row.at += 1;
				continue;
			}
			const next = frames.next({
				now: frameNowOf(from),
				lag,
				stride,
				inHand,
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
			const held = runs ? null : frames.placeOf(frameNowOf(from));
			const id = nextId.current++;
			making.current.set(id, { place, frames, isFirst });
			busy.current.set(made, { id, since });
			made.postMessage({
				id,
				picture: from.pictureAt(place),
				isFrame: true,
				// What's held is drawn by the canvas, as every still is.
				cardScale: (place === held ? null : cardScale) ?? undefined,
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
			const receivedFrame = newFrameReceiver();
			made.onmessage = ({ data }: MessageEvent<IPatternReply>) => {
				const { id, list, forCard, glided = [] } = data;
				// In the order they were sent: each outline left out is the one before it.
				const frame = forCard && receivedFrame(forCard);
				const between = glided.map(({ back, frames }) => ({
					back,
					frames: frames?.map(receivedFrame) ?? null,
				}));
				answer(made, id, frame ? { forCard: frame } : list && { list: received(list) }, between);
			};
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
		/** Keeps the frames a row's worker worked out between those it made. */
		const keepGlided = (row: IRow, glided: IGlided[]) => {
			const played = playing.current;
			if (played?.frames !== row.frames) {
				return;
			}
			const { frames, every } = row;
			for (const { back, frames: between } of glided) {
				const start = row.start + (row.at - 1 - back) * every;
				played.failures = between ? 0 : played.failures + 1;
				if (!between) {
					played.failed.add(start);
				}
				for (const [i, frame] of (between ?? []).entries()) {
					frames.keep(
						frames.placeOf(start + i + 1),
						{ forCard: frame },
						bytesOfPacked(frame),
						frameNowOf(played.loop),
						true,
					);
				}
			}
		};
		const answer = (made: Worker, id: number, kept: TKeptFrame | null, glided: IGlided[]) => {
			const took = performance.now() - (busy.current.get(made)?.since ?? performance.now());
			busy.current.delete(made);
			const frame = making.current.get(id);
			if (frame) {
				making.current.delete(id);
				frameTime.current += (took - frameTime.current) * 0.2;
				const { row } = frame;
				if (row && kept) {
					keepGlided(row, glided);
				}
				if (row && (!kept || row.at === row.count) && rows.current.get(made) === row) {
					rows.current.delete(made);
				}
				if (kept && playing.current?.frames === frame.frames) {
					playing.current.isForCard ||= "forCard" in kept;
					frame.frames.keep(
						row ? frame.frames.placeOf(frame.place) : frame.place,
						kept,
						"list" in kept ? kept.list.bytes : bytesOfPacked(kept.forCard),
						frameNowOf(playing.current.loop),
						"forCard" in kept,
					);
					showNearest();
				} else if (kept && playing.current && shownFrame.current === null) {
					// Of a loop since left (a setting changed while it was made): nearer to what's wanted
					// than what's shown, while the loop in hand has nothing yet.
					if (frame.isFirst && id > shown.current) {
						shown.current = id;
						showFrame(kept);
					}
				}
			} else {
				const picture = asked.current.get(id);
				asked.current.delete(id);
				if (picture && id > shown.current) {
					shown.current = id;
					const list = kept && "list" in kept ? kept.list : null;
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
			rows.current.clear();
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
			failed: new Set(),
			failures: 0,
			isForCard: false,
		};
		shownFrame.current = null;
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
