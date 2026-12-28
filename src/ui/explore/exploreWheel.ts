/** Turns further apart than this are never one scroll: a glide sends one a frame. */
const LEAST_APART = 160;
/** How much stronger than the weakest since the pause a turn has to be to be a push of its own. */
const PUSHED = 1.8;
/** And how strong beside the strongest: the end of a glide jitters between next to nothing and less. */
const LEAST_PUSHED = 0.3;
/** Weaker than this beside the strongest of its scroll, a turn is what's left of it gliding on. */
const FALLING = 0.85;

/**
 * Which turns of the wheel are asked for. A trackpad glides on long after the fingers have let go,
 * so once a wall is reached what's left of that scroll is passed over, however long it lasts, until
 * someone scrolls again: after a rest, or by pushing harder than it had come down to. A wheel that's
 * kept turning, notch by notch and each as strong as the last, goes on once the pause is over.
 */
export const wheelTurns = () => {
	let last = Number.NEGATIVE_INFINITY;
	let strongest = 0;
	let weakest = 0;
	let isPaused = false;
	let pausedUntil = 0;

	return {
		/** A wall has been reached: nothing more for so long, or until another scroll. */
		pause: (until: number) => {
			isPaused = true;
			pausedUntil = until;
			weakest = Number.POSITIVE_INFINITY;
		},
		/** Heard again at once: it's somewhere else altogether. */
		resume: () => {
			isPaused = false;
		},
		/** Whether a turn this strong is one to go by. */
		isAsked: (strength: number, now: number) => {
			const isNew = now - last > LEAST_APART;
			last = now;
			strongest = isNew ? strength : Math.max(strongest, strength);

			if (!isPaused) {
				return true;
			}

			const isPushed = strength > weakest * PUSHED && strength > strongest * LEAST_PUSHED;
			weakest = Math.min(weakest, strength);
			const isKeptUp = now >= pausedUntil && strength >= strongest * FALLING;

			if (!isNew && !isPushed && !isKeptUp) {
				return false;
			}

			isPaused = false;
			strongest = strength;

			return true;
		},
	};
};
