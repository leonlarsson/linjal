import { useEffect, useMemo, useRef, useState } from "react";

import type { IDisplayList } from "#/doc/displayList";
import type { IPatternPicture } from "#/editor/patternLink";

import type { IPatternReply, IPatternRequest } from "./patternWorker";
import { listOfPicture, unpackedList } from "./pictureList";

const workerOf = (): Worker | null => {
	try {
		return new Worker(new URL("./patternWorker.ts", import.meta.url), { type: "module" });
	} catch {
		return null;
	}
};

/**
 * How many workers make a moving pattern's frames: frames don't wait on each other, so a few
 * make a loop that many times sooner. One makes everything else.
 */
const FRAME_WORKERS = Math.max(
	1,
	Math.min(4, (typeof navigator === "undefined" ? 2 : navigator.hardwareConcurrency) - 1),
);

/** How far back from the playhead a frame already made may stand in for the one not made yet. */
const STAND_IN_FRAMES = 12;

/**
 * What to draw for one pattern's picture (null for a grid, which draws its tiles itself). The
 * first is made at once, so the picture is there from the first frame; after that each is made
 * by a worker, so a slider dragged over a fine pattern keeps moving while the picture follows,
 * made for the latest settings whenever the one before is done (those passed on the way are
 * left out). Without workers, each is made at once, and so is the first after a grid, which
 * would otherwise go on showing the grid's tiles until the worker is done.
 *
 * A pattern that moves gives its loop's frames (`loop`, the picture at each, as it plays): the
 * worker makes them in turn whenever it's free, starting as far ahead of the playhead as one
 * takes it to make, so each is ready as the playhead gets there; every frame made is kept, so
 * the loop plays again from them alone. Until a frame is made, the latest made just behind it
 * is shown.
 *
 * With `waits` nothing is made at once: the list is null until the worker's first is done, for
 * a place with a picture to show meanwhile (a gallery's tile, pointed at in passing). While it
 * `isIdle` nothing is made at all, as the picture is drawn elsewhere (`usePainter()`), and the
 * first after that is waited for in the same way.
 */
export const usePatternList = (
	picture: IPatternPicture,
	loop?: IPatternPicture[],
	{ waits = false, isIdle = false } = {},
): IDisplayList | null => {
	// A grid under finishes is drawn as one picture, as they lie over all of it.
	const isGrid = picture.grid.enabled && picture.settings.finishes.length === 0;
	const isWaiting = useRef(waits || isIdle);
	if (isIdle || isGrid) {
		isWaiting.current = isIdle;
	}
	const [list, setList] = useState<IDisplayList | null>(() =>
		isGrid || isWaiting.current ? null : listOfPicture(picture),
	);
	const workers = useRef<Worker[]>([]);
	/** What each worker is making (its id and when it began), and the latest picture asked for. */
	const busy = useRef(new Map<Worker, { id: number; since: number }>());
	const latest = useRef<{ id: number; picture: IPatternPicture } | null>(null);
	/** Pictures given to a worker that aren't the loop's, by id, made here if a worker can't. */
	const asked = useRef(new Map<number, IPatternPicture>());
	const shown = useRef<number>(0);
	const nextId = useRef(1);
	/** The loop's frames by their place, those made, which the worker is making, and where the playhead is. */
	const frames = useRef<{ keys: string[]; pictures: IPatternPicture[] }>({
		keys: [],
		pictures: [],
	});
	const kept = useRef(new Map<number, IDisplayList>());
	const making = useRef(new Map<number, number>());
	const at = useRef({ frame: -1, since: 0 });
	/** Starts the workers that make a loop's frames, once there's a worker at all. */
	const addWorkers = useRef(() => {});
	/** How many frames the playhead moves while the worker makes one. */
	const lag = useRef(4);
	const shownFrame = useRef(-1);
	/** One pattern's list made at once, when there's none yet: the first after a grid. */
	const madeNow = useMemo(
		() => (!isGrid && !isWaiting.current && list === null ? listOfPicture(picture) : null),
		[isGrid, isIdle, list, picture],
	);
	const loopKeys = useMemo(() => loop?.map((frame) => JSON.stringify(frame)) ?? [], [loop]);
	if (frames.current.keys !== loopKeys) {
		// Another loop (a setting changed): what was made of the last one is no use.
		frames.current = { keys: loopKeys, pictures: loop ?? [] };
		kept.current.clear();
		making.current.clear();
		shownFrame.current = -1;
	}

	/** Shows the frame at the playhead, or the latest made just behind it, if it's newer. */
	const showNearest = () => {
		const count = frames.current.keys.length;
		const { frame } = at.current;
		if (frame < 0 || count === 0) {
			return;
		}
		for (let back = 0; back <= Math.min(STAND_IN_FRAMES, count - 1); back++) {
			const place = (frame - back + count) % count;
			const made = kept.current.get(place);
			if (made) {
				if (place !== shownFrame.current) {
					shownFrame.current = place;
					shown.current = nextId.current++;
					setList(made);
				}
				return;
			}
		}
	};

	/** Gives each worker that's free its next picture: the latest asked for, else the loop's next frame not made. */
	const pump = () => {
		const count = frames.current.keys.length;
		// The first worker alone while nothing moves, all of them for a loop.
		const free = workers.current
			.slice(0, count > 0 ? FRAME_WORKERS : 1)
			.filter((one) => !busy.current.has(one));
		for (const made of free) {
			const wanted = latest.current;
			if (wanted) {
				latest.current = null;
				asked.current.set(wanted.id, wanted.picture);
				busy.current.set(made, { id: wanted.id, since: performance.now() });
				made.postMessage({ id: wanted.id, picture: wanted.picture } satisfies IPatternRequest);
				continue;
			}
			if (count === 0 || kept.current.size + making.current.size >= count) {
				return;
			}
			// Held still on a frame (paused), that one first; playing, as far ahead as one takes.
			const isHeld = performance.now() - at.current.since > 150;
			const from = Math.max(at.current.frame, 0) + (isHeld ? 0 : lag.current);
			const inHand = new Set(making.current.values());
			for (let step = 0; step < count; step++) {
				const place = (from + step) % count;
				if (!kept.current.has(place) && !inHand.has(place)) {
					const id = nextId.current++;
					making.current.set(id, place);
					busy.current.set(made, { id, since: performance.now() });
					made.postMessage({
						id,
						picture: frames.current.pictures[place],
					} satisfies IPatternRequest);
					break;
				}
			}
		}
	};

	useEffect(() => {
		const first = workerOf();
		if (!first) {
			return;
		}
		// The rest are started when a pattern first moves.
		workers.current = [first];
		const listen = (made: Worker) => {
			made.onmessage = (event: MessageEvent<IPatternReply>) => answer(made, event.data);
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
		const answer = (made: Worker, data: IPatternReply) => {
			const took = performance.now() - (busy.current.get(made)?.since ?? performance.now());
			busy.current.delete(made);
			const list = data.list && unpackedList(made, data.list);
			const place = making.current.get(data.id);
			if (place !== undefined) {
				making.current.delete(data.id);
				// A frame's time, at 30 a second, rounded up, and one more to be safe.
				lag.current = Math.min(Math.ceil((took / 1000) * 30) + 1, 30);
				if (list) {
					kept.current.set(place, list);
				}
				showNearest();
			} else {
				const picture = asked.current.get(data.id);
				asked.current.delete(data.id);
				// Not a frame of a loop since left (a setting changed while it was made).
				if (picture && data.id > shown.current) {
					shown.current = data.id;
					setList(list ?? listOfPicture(picture));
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
		// A frame of the loop: shown from what's made, the worker making the rest in turn.
		const frame = frames.current.keys.indexOf(JSON.stringify(picture));
		if (frame >= 0) {
			addWorkers.current();
			if (frame !== at.current.frame) {
				at.current = { frame, since: performance.now() };
			}
			latest.current = null;
			showNearest();
			pump();
			return;
		}
		at.current = { frame: -1, since: performance.now() };
		const id = nextId.current++;
		latest.current = { id, picture };
		if (workers.current.length === 0) {
			shown.current = id;
			latest.current = null;
			setList(listOfPicture(picture));
			return;
		}
		pump();
	}, [picture, isGrid, isIdle]);

	return isGrid || isIdle ? null : (list ?? madeNow);
};
