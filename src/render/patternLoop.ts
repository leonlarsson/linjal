import type { IPatternPicture } from "#/editor/patternLink";

/** The frames a second a pattern plays at, where they can be made in time. */
export const PLAYED_FRAME_RATE = 60;

/** How many frames apart they're made at first where they can't: every second, fourth or eighth. */
const LONGEST_STRIDE = 8;

/**
 * Where a loop is as it plays, in seconds. Only what draws each frame listens to it: a page whose
 * every panel is drawn again for each frame has no time left for the picture.
 */
export interface IPlayClock {
	now: () => number;
	/** It's playing, so the time is another in a moment; else it's held on the frame it's at. */
	isRunning: () => boolean;
	set: (time: number, isRunning?: boolean) => void;
	listen: (listener: () => void) => () => void;
}

export const newPlayClock = (startsAt = 0): IPlayClock => {
	let time = startsAt;
	let runs = false;
	const listeners = new Set<() => void>();
	return {
		now: () => time,
		isRunning: () => runs,
		set: (next, isRunning = false) => {
			if (next === time && isRunning === runs) {
				return;
			}
			time = next;
			runs = isRunning;
			for (const listener of listeners) {
				listener();
			}
		},
		listen: (listener) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
	};
};

/** A pattern's loop: how many frames it has, the picture at each, and the clock it plays by. */
export interface IPatternLoop {
	count: number;
	/** The picture at a frame, posed when it's asked for; `count` itself is the loop's very end. */
	pictureAt: (frame: number) => IPatternPicture;
	clock: IPlayClock;
}

/** The frame a loop's clock is on. Held at the end it's the end, not the start again. */
export const frameNowOf = ({ count, clock }: IPatternLoop) => {
	const frame = Math.floor(clock.now() * PLAYED_FRAME_RATE + 1e-6);
	return clock.isRunning() ? frame % count : Math.min(frame, count);
};

/** How many frames ahead of the playhead are enough for a loop that's made as fast as it plays. */
const WELL_AHEAD = 90;

/**
 * How many frames apart to make them, so they're there in time and evenly spaced: made one after
 * another by workers that can't keep up, they'd come in bursts. `perSecond` is how many are made.
 */
export const strideFor = (perSecond: number) => {
	let stride = 1;
	while (stride < LONGEST_STRIDE && PLAYED_FRAME_RATE / stride > perSecond) {
		stride *= 2;
	}
	return stride;
};

/**
 * How many frames apart to make them where those between can be worked out from them
 * (`gpu/glide.ts`): the further, the fewer to make, but the less they say of what's between. A row
 * makes one more than it has gaps, so not all of what's made counts.
 */
export const glideFor = (perSecond: number) =>
	PLAYED_FRAME_RATE / 4 <= perSecond * (ROW_GAPS / (ROW_GAPS + 1)) ? 4 : 8;

/** How many gaps a worker fills in a row, each frame it makes ending one and beginning the next. */
export const ROW_GAPS = 4;

/**
 * How many frames ahead of the playhead a row has to begin for the last of it to be there in time:
 * a gap takes the frame at its end and one more, and the playhead passes several while one's made.
 */
export const lagOfRow = (frameMs: number, every: number) => {
	const each = (frameMs / 1000) * PLAYED_FRAME_RATE;
	return Math.ceil(Math.max(each * 3, each * (ROW_GAPS + 1) - every * (ROW_GAPS - 1))) + 1;
};

interface INextRow {
	now: number;
	lag: number;
	every: number;
	/** The frames being made or already claimed, by their places. */
	inHand: ReadonlySet<number>;
	/** The gaps that were tried and can't be filled, by the frame each begins at. */
	failed: ReadonlySet<number>;
}

interface INextFrame {
	/** The frame at the playhead, and how many it moves on while one is made; none while it's held. */
	now: number;
	lag: number;
	stride: number;
	inHand: ReadonlySet<number>;
	/** The frame at the playhead alone: nothing plays. */
	isOne?: boolean;
}

export interface IFrameToMake {
	place: number;
	/**
	 * Nothing waits for it: it's far ahead, or one of those between that make 60 a second of a loop
	 * whole at 30. Making it mustn't hold up what plays.
	 */
	canWait: boolean;
	/** It's the one the playhead is on, or gets to first. */
	isFirst: boolean;
}

/**
 * The frames made of a loop, kept so it plays again from them alone: as many as `mostBytes` has
 * room for. Frames alike are made once, for the first of them asked about (their place).
 */
export const newLoopFrames = <T>(
	{ count, pictureAt }: Pick<IPatternLoop, "count" | "pictureAt">,
	mostBytes: number,
) => {
	const placeOfFrame: number[] = [];
	const framesAt = new Map<number, number[]>();
	const placeOfPicture = new Map<string, number>();
	const kept = new Map<number, { made: T; bytes: number; isForCard: boolean }>();
	let bytes = 0;

	const placeOf = (frame: number) => {
		const known = placeOfFrame[frame];
		if (known !== undefined) {
			return known;
		}
		const key = JSON.stringify(pictureAt(frame));
		const place = placeOfPicture.get(key) ?? frame;
		placeOfPicture.set(key, place);
		placeOfFrame[frame] = place;
		framesAt.set(place, [...(framesAt.get(place) ?? []), frame]);
		return place;
	};

	/** How many frames it is until the playhead gets to one like it. */
	const aheadOf = (place: number, now: number) =>
		Math.min(...(framesAt.get(place) ?? []).map((frame) => (frame - now + count) % count));

	const dropLast = (now: number) => {
		let last = -1;
		let furthest = -1;
		for (const place of kept.keys()) {
			const ahead = aheadOf(place, now);
			if (ahead > furthest) {
				[last, furthest] = [place, ahead];
			}
		}
		bytes -= kept.get(last)?.bytes ?? 0;
		kept.delete(last);
	};

	/** Whether the list of a frame it's held on is still to be made: the canvas draws what stands still. */
	const isToMake = (frame: number, inHand: ReadonlySet<number>) => {
		const place = placeOf(frame);
		return !inHand.has(place) && (kept.get(place)?.isForCard ?? true);
	};

	return {
		isToMake,
		/** How many frames there are, and what they take. */
		held: () => ({ kept: kept.size, bytes }),
		/** The latest frame made at the playhead, or up to so many before it, and its place. */
		nearest: (now: number, mostBack: number) => {
			if (kept.size === 0) {
				return null;
			}
			for (let back = 0; back <= Math.min(mostBack, count - 1); back++) {
				const place = placeOf(back === 0 ? now : (now - back + count) % count);
				const known = kept.get(place);
				if (known) {
					return { place, made: known.made };
				}
			}
			return null;
		},
		/**
		 * Keeps a frame. Past what there's room for, those the playhead gets to last go. One for the
		 * card alone never takes the place of a list, which is what's drawn of one that's held.
		 */
		keep: (place: number, made: T, size: number, now: number, isForCard = false) => {
			const before = kept.get(place);
			if (isForCard && before && !before.isForCard) {
				return;
			}
			bytes += size - (before?.bytes ?? 0);
			kept.set(place, { made, bytes: size, isForCard });
			while (bytes > mostBytes && kept.size > 1) {
				dropLast(now);
			}
		},
		placeOf,
		/**
		 * The next row to work frames out in: the frame it begins at, with nothing between it and the
		 * next made or claimed yet. Null when there's none, or no room for more.
		 */
		nextRow: ({ now, lag, every, inHand, failed }: INextRow): number | null => {
			// What doesn't come out even at the loop's end is made frame by frame.
			const gaps = Math.floor(count / every);
			const room = kept.size === 0 ? count : Math.floor((mostBytes / bytes) * kept.size);
			const most = room >= count ? gaps : Math.floor((room - lag) / every) - ROW_GAPS * 2;
			const first = Math.floor((now + lag) / every);
			for (let gap = 0; gap < most; gap++) {
				const start = ((first + gap) % gaps) * every;
				const between = placeOf(start + every / 2);
				if (!failed.has(start) && !kept.has(between) && !inHand.has(between)) {
					// Two frames say nothing of how it moves: a row's no shorter than three.
					return Math.min(start, Math.max(count - every * 2, 0));
				}
			}
			return null;
		},
		/**
		 * The frame to make next, by its place: the one it's held on first, then those the playhead
		 * comes to, `stride` apart. Once the loop is whole at that, those between, if there's room
		 * for all of them. Null when all that's wanted is there.
		 */
		next: ({ now, lag, stride, inHand, isOne }: INextFrame): IFrameToMake | null => {
			const isWanted = (place: number) => !kept.has(place) && !inHand.has(place);
			if (lag === 0 || isOne) {
				const held = placeOf(now);
				const isHeldToMake = isToMake(now, inHand);
				if (isHeldToMake || isOne) {
					return isHeldToMake ? { place: held, canWait: false, isFirst: true } : null;
				}
			}
			const room = kept.size === 0 ? count : Math.floor((mostBytes / bytes) * kept.size);
			for (let every = stride; every >= 1; every /= 2) {
				const slots = Math.ceil(count / every);
				if (every < stride && slots > room) {
					return null;
				}
				const first = Math.ceil((now + lag) / every);
				// Where not all of it has room, a few short of that: some are being made already.
				const most = slots <= room ? slots : Math.max(room - Math.ceil(lag / every) - 8, 1);
				for (let slot = 0; slot < most; slot++) {
					const place = placeOf(((first + slot) % slots) * every);
					if (isWanted(place)) {
						const isBetween = every === 1 && stride > 1;
						const canWait = isBetween || (stride === 1 && slot > WELL_AHEAD);
						return { place, canWait, isFirst: slot === 0 && every === stride };
					}
				}
			}
			return null;
		},
	};
};
