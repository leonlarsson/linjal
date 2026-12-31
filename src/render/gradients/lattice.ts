/** How many places each way the noise is worked out from, after which it comes round again. */
export const LATTICE_SIDE = 128;

/**
 * The directions noise is made of, each beside the next one's, as they're looked up by twos.
 * They sway there and back as the loop goes round, and are where they began at its end.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const createLattice = (side: number) => {
	const count = side * side;
	/** How far each direction sways at full sway, in radians. */
	const widest = 2.4;
	const directions = new Float32Array(count * 4);
	/** Where each direction starts and what beat it sways to, by the seed: of the last few. */
	const thrown = new Map<number, Float32Array>();
	let made = "";
	/** Numbers that look like chance and are the same on every machine for one seed. */
	const chancesOf = (seed: number) => {
		let state = (seed * 2654435761 + 0x9e3779b9) >>> 0;

		return () => {
			state = (state + 0x6d2b79f5) >>> 0;
			let mixed = Math.imul(state ^ (state >>> 15), state | 1);
			mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

			return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
		};
	};

	const thrownBy = (seed: number) => {
		let numbers = thrown.get(seed);

		if (!numbers) {
			const chance = chancesOf(seed);
			numbers = Float32Array.from({ length: count * 2 }, () => chance() * Math.PI * 2);

			if (thrown.size > 5) {
				thrown.clear();
			}

			thrown.set(seed, numbers);
		}

		return numbers;
	};
	/** From one angle some of the way to another, the short way round. */
	const between = (from: number, to: number, by: number) => {
		const way = to - from;
		const short = way > Math.PI ? way - Math.PI * 2 : way < -Math.PI ? way + Math.PI * 2 : way;

		return from + short * by;
	};

	return {
		directions,
		/** Whether they changed since the last time. They may be some of the way to another seed's. */
		update: (seed: number, turn: number, sway: number, next = seed, by = 0) => {
			const wanted = `${seed}:${sway === 0 ? 0 : turn}:${sway}:${by === 0 ? seed : next}:${by}`;

			if (wanted === made) {
				return false;
			}

			const from = thrownBy(seed);
			const to = by === 0 ? from : thrownBy(next);

			for (let i = 0; i < count; i++) {
				const beat = between(from[i * 2 + 1], to[i * 2 + 1], by);
				// At the loop's start nothing has swayed yet, so a still picture is the same at any sway.
				const swayed = Math.sin(turn + beat) - Math.sin(beat);
				const angle = between(from[i * 2], to[i * 2], by) + sway * widest * swayed;
				const last = i % side === 0 ? i + side - 1 : i - 1;
				directions[i * 4] = directions[last * 4 + 2] = Math.cos(angle);
				directions[i * 4 + 1] = directions[last * 4 + 3] = Math.sin(angle);
			}

			made = wanted;

			return true;
		},
	};
};
