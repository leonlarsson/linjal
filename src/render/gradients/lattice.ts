/** How many places each way the noise is worked out from, after which it comes round again. */
export const LATTICE_SIDE = 128;

/**
 * The directions noise is made of, each beside the next one's, which sway and are back at the loop's end.
 * They're half floats, or whole ones, which are quicker to look up without a graphics card.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const createLattice = (side: number, isWhole = false) => {
	const count = side * side;
	/** How far each direction sways at full sway, in radians. */
	const widest = 2.4;
	const directions = isWhole ? new Float32Array(count * 4) : new Uint16Array(count * 4);
	/** The sine of so many even parts of a turn, since tens of thousands are needed for each frame. */
	const parts = 4096;
	const sines = Float32Array.from({ length: parts + 1 }, (_, i) =>
		Math.sin((i / parts) * Math.PI * 2),
	);
	const sineOf = (angle: number) => {
		const at = (angle / (Math.PI * 2)) * parts;
		const low = Math.floor(at);
		const from = sines[low & (parts - 1)];

		return from + (sines[(low & (parts - 1)) + 1] - from) * (at - low);
	};
	const whole = new Float32Array(1);
	const bits = new Int32Array(whole.buffer);
	/** A number from -1 to 1 as it's kept: as it is, or as the bits of a half float. */
	const kept = (value: number) => {
		if (isWhole) {
			return value;
		}

		whole[0] = value;
		const sign = (bits[0] >>> 16) & 0x8000;
		const size = bits[0] & 0x7fffffff;

		// Less than a half float can say but as a part of its least is as good as nothing.
		return size < 0x38800000 ? sign : sign | ((size - 0x37fff000) >> 13);
	};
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
				const swayed = sineOf(turn + beat) - sineOf(beat);
				const angle = between(from[i * 2], to[i * 2], by) + sway * widest * swayed;
				const last = i % side === 0 ? i + side - 1 : i - 1;
				directions[i * 4] = directions[last * 4 + 2] = kept(sineOf(angle + Math.PI / 2));
				directions[i * 4 + 1] = directions[last * 4 + 3] = kept(sineOf(angle));
			}

			made = wanted;

			return true;
		},
	};
};
