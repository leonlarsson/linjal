import type { IDisplayList } from "#/doc/displayList";
import type { INamePlan } from "#/editor/names/doc";

import { createNameMaker, type INameReply, type INameRequest } from "./maker";
import { createUnpacker, type IPackedList } from "./pack";

/** The frames a second a word's picture moves at, where it can be made as fast as that. */
export const NAME_FRAME_RATE = 60;

/** Every frame, every other or every fourth: how closely a loop is made, the finest first. */
const STEPS = [1, 2, 4] as const;

/** A picture stays up this long before the next, so typing fast never makes the page flicker. */
const LEAST_SHOWN_MS = 340;

/** The most a loop's frames may take in all, in bytes: past it, only those coming up are kept. */
const MOST_KEPT = 96 * 1024 * 1024;

/** How much of the time the makers have goes to keeping up, the rest being to spare. */
const KEEPING_UP = 0.75;

/** What makes frames: a worker, or the page itself where there are none. */
export interface INameHand {
	ask: (request: INameRequest) => void;
	onReply: (reply: INameReply) => void;
	stop: () => void;
}

/** Makes frames on the page itself, one to a task. */
export const localHand = (): INameHand => {
	const make = createNameMaker();
	const hand: INameHand = {
		ask: (request) => {
			setTimeout(() => hand.onReply(make(request)), 0);
		},
		onReply: () => {},
		stop: () => {
			hand.onReply = () => {};
		},
	};
	return hand;
};

/** A worker as a hand, which the page stands in for if the worker can't start. */
const workerHand = (): INameHand => {
	let worker: Worker;
	try {
		worker = new Worker(new URL("./nameWorker.ts", import.meta.url), { type: "module" });
	} catch {
		return localHand();
	}
	let asked: INameRequest | null = null;
	let plan: INamePlan | undefined;
	let standIn: INameHand | null = null;
	const hand: INameHand = {
		ask: (request) => {
			asked = request;
			plan = request.plan ?? plan;
			if (standIn) {
				standIn.ask(request);
			} else {
				worker.postMessage(request);
			}
		},
		onReply: () => {},
		stop: () => {
			worker.terminate();
			standIn?.stop();
		},
	};
	worker.onmessage = (event: MessageEvent<INameReply>) => hand.onReply(event.data);
	worker.onerror = () => {
		if (!standIn) {
			standIn = localHand();
			standIn.onReply = (reply) => hand.onReply(reply);
			if (asked) {
				standIn.ask({ ...asked, plan });
			}
		}
	};
	return hand;
};

/** How many make a loop's frames at once: frames don't wait on each other. */
const handsToHave = () => Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));

interface IPicture {
	id: number;
	plan: INamePlan;
	/** How many frames its loop has. */
	count: number;
	/** The frames made, by their place in the loop, with the hand that made each. */
	made: Map<number, { list: IPackedList; hand: number }>;
	/** How many of them are there for each of `STEPS`. */
	madeAt: number[];
	inHand: Set<number>;
	/** What each hand has sent of it. */
	outlines: Map<number, ReturnType<typeof createUnpacker>>;
	/** How long a frame takes to make, in ms, once its first has been. */
	took: number | null;
	/** How far ahead of the playhead frames are made: all the way round, until that's too much. */
	reach: number;
	/** One of its frames couldn't be made, so no more are asked for. */
	isFailed: boolean;
}

export interface INameFrame {
	/** The picture it's of, which may be the one before while the next is made. */
	plan: INamePlan;
	/** What to draw: the same one as last time while nothing has changed. */
	list: IDisplayList;
	/** The playhead has got ahead of what's made: it waits rather than skip. */
	isBehind: boolean;
}

interface INameFramesOptions {
	/** There's something new to draw: another picture, or the frame that was waited for. */
	onChange: () => void;
	createHand?: () => INameHand;
	hands?: number;
}

/**
 * The frames of a word's picture, made as they're needed. `show()` a picture and its first frame
 * is made before anything else, the one before staying up until then, and pictures asked for in
 * between passed over. `run()` makes the rest of the loop, from the playhead on: every frame if
 * they can be made in time, else every other or every fourth, the ones between once there's time
 * to spare. What's made is kept, so the loop goes round again from that alone.
 */
export const createNameFrames = ({
	onChange,
	createHand = workerHand,
	hands: mostHands = handsToHave(),
}: INameFramesOptions) => {
	let latest: IPicture | null = null;
	let shown: IPicture | null = null;
	let shownAt = Number.NEGATIVE_INFINITY;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let playhead = 0;
	let isRunning = false;
	/** The last frame given to draw, for while there's none at the playhead. */
	let drawn: { from: IPackedList; plan: INamePlan; list: IDisplayList } | null = null;
	let nextId = 1;
	const hands: { hand: INameHand; isBusy: boolean; has: number }[] = [];

	const paceOf = ({ took }: IPicture) =>
		STEPS.find(
			(step) =>
				((took ?? 25) * NAME_FRAME_RATE) / step / 1000 <= Math.max(hands.length, 1) * KEEPING_UP,
		) ?? STEPS[STEPS.length - 1];

	const isWhole = ({ madeAt, count }: IPicture, step: (typeof STEPS)[number]) =>
		madeAt[STEPS.indexOf(step)] >= count / step;

	/** The next frame to make, or null while there's nothing to do. */
	const nextOf = (picture: IPicture): number | null => {
		const { made, inHand, count, reach, isFailed } = picture;
		if (isFailed) {
			return null;
		}
		const isWanted = (place: number) => !made.has(place) && !inHand.has(place);
		if (picture !== shown && made.size + inHand.size === 0) {
			return 0;
		}
		if (!isRunning) {
			return picture === shown && isWanted(playhead) ? playhead : null;
		}
		const pace = paceOf(picture);
		for (const step of [...STEPS].reverse()) {
			if (step > pace) {
				continue;
			}
			// One that isn't up yet starts at its first frame, wherever the one that is has got to.
			const from = picture === shown ? Math.ceil(playhead / step) * step : 0;
			for (let ahead = 0; ahead < reach; ahead += step) {
				const place = (from + ahead) % count;
				if (isWanted(place)) {
					return place;
				}
			}
			if (reach < count) {
				return null;
			}
		}
		return null;
	};

	const pump = () => {
		if (!latest) {
			return;
		}
		// One to begin with; the rest once something moves.
		while (hands.length < (isRunning ? mostHands : 1)) {
			addHand();
		}
		for (const one of hands) {
			const frame = one.isBusy ? null : nextOf(latest);
			if (frame !== null) {
				latest.inHand.add(frame);
				one.isBusy = true;
				one.hand.ask({
					picture: latest.id,
					frame,
					time: frame / NAME_FRAME_RATE,
					...(one.has !== latest.id && { plan: latest.plan }),
				});
				one.has = latest.id;
			}
		}
	};

	/** Puts up the latest picture once it has a frame, and the one before has been up for a while. */
	const showLatest = () => {
		clearTimeout(timer);
		if (!latest || latest === shown || !latest.made.has(0)) {
			return;
		}
		const left = shownAt + LEAST_SHOWN_MS - performance.now();
		if (left > 0) {
			timer = setTimeout(showLatest, left);
			return;
		}
		shown = latest;
		shownAt = performance.now();
		playhead = 0;
		pump();
		onChange();
	};

	const count = (picture: IPicture, place: number, by: 1 | -1) => {
		STEPS.forEach((step, index) => {
			picture.madeAt[index] += place % step === 0 ? by : 0;
		});
	};

	/** Lets go of the frames furthest off when there's too much to keep, and makes no further than that. */
	const makeRoom = (picture: IPicture) => {
		const { made, outlines } = picture;
		const weight = () => [...outlines.values()].reduce((sum, one) => sum + one.weight(), 0);
		while (weight() > MOST_KEPT && made.size > 1) {
			const aheadOf = (place: number) => (place - playhead + picture.count) % picture.count;
			const furthest = [...made.keys()].reduce((far, place) =>
				aheadOf(place) > aheadOf(far) ? place : far,
			);
			const frame = made.get(furthest);
			if (frame) {
				outlines.get(frame.hand)?.drop(frame.list);
			}
			made.delete(furthest);
			count(picture, furthest, -1);
			picture.reach = Math.min(picture.reach, Math.max(aheadOf(furthest), STEPS[2]));
		}
	};

	const addHand = () => {
		const index = hands.length;
		const one = { hand: createHand(), isBusy: false, has: 0 };
		one.hand.onReply = ({ picture: id, frame, list, took }) => {
			one.isBusy = false;
			const picture = latest?.id === id ? latest : null;
			if (picture) {
				picture.inHand.delete(frame);
				if (list) {
					const outlines = picture.outlines.get(index) ?? createUnpacker();
					picture.outlines.set(index, outlines);
					outlines.take(list);
					picture.made.set(frame, { list, hand: index });
					count(picture, frame, 1);
					if (picture.made.size > 1) {
						picture.took = picture.took === null ? took : picture.took * 0.8 + took * 0.2;
					}
					makeRoom(picture);
				} else {
					picture.isFailed = true;
				}
				if (picture !== shown) {
					showLatest();
				} else if (!isRunning) {
					onChange();
				}
			}
			pump();
		};
		hands.push(one);
	};

	return {
		show: (plan: INamePlan) => {
			latest = {
				id: nextId++,
				plan,
				count: Math.round(plan.duration * NAME_FRAME_RATE),
				made: new Map(),
				madeAt: STEPS.map(() => 0),
				inHand: new Set(),
				outlines: new Map(),
				took: null,
				reach: Math.round(plan.duration * NAME_FRAME_RATE),
				isFailed: false,
			};
			isRunning = false;
			pump();
		},
		/** Makes the loop's frames ahead of the playhead, or only the one it's on. */
		run: (next: boolean) => {
			isRunning = next;
			pump();
		},
		/** The picture that's up, which is the one before until the next has a frame. */
		shownPlan: () => shown?.plan ?? null,
		/** What to draw with the playhead here. */
		at: (time: number): INameFrame | null => {
			if (!shown) {
				return null;
			}
			const { made, count: length, outlines, plan } = shown;
			playhead = Math.round(time * NAME_FRAME_RATE) % length;
			const picture = shown;
			const step = isRunning
				? (STEPS.find((one) => isWhole(picture, one)) ?? paceOf(picture))
				: STEPS[0];
			const wanted = Math.floor(playhead / step) * step;
			// The frame itself, or the one just before it that's there.
			let back = 0;
			while (back < NAME_FRAME_RATE / 4 && !made.has((wanted - back + length) % length)) {
				back += 1;
			}
			const frame = made.get((wanted - back + length) % length);
			if (frame && drawn?.from !== frame.list) {
				const list = outlines.get(frame.hand)?.listOf(frame.list);
				drawn = list ? { from: frame.list, plan, list } : drawn;
			}
			pump();
			return drawn && { plan: drawn.plan, list: drawn.list, isBehind: !frame || back > 0 };
		},
		stop: () => {
			clearTimeout(timer);
			for (const { hand } of hands) {
				hand.stop();
			}
			hands.length = 0;
		},
	};
};

export type TNameFrames = ReturnType<typeof createNameFrames>;
