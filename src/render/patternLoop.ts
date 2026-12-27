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
	const kept = new Map<number, { made: T; bytes: number }>();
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

	return {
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
		/** Keeps a frame. Past what there's room for, those the playhead gets to last go. */
		keep: (place: number, made: T, size: number, now: number) => {
			bytes += size - (kept.get(place)?.bytes ?? 0);
			kept.set(place, { made, bytes: size });
			while (bytes > mostBytes && kept.size > 1) {
				dropLast(now);
			}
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
				if (isWanted(held) || isOne) {
					return isWanted(held) ? { place: held, canWait: false, isFirst: true } : null;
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
