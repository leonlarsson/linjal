/** How many places each way the noise is worked out from, after which it comes round again. */
export const LATTICE_SIDE = 128;

/**
 * The directions all of a gradient's noise is made of, two numbers a place.
 * They're worked out here and handed to the graphics card, once a frame.
 * So a pixel only looks them up, and every machine draws the same.
 * Each sways there and back as the loop goes round, and is where it began at its end.
 *
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const createLattice = (side: number) => {
	const count = side * side;
	/** How far each direction sways at full sway, in radians. */
	const widest = 2.4;
	const directions = new Float32Array(count * 2);
	const starts = new Float32Array(count);
	const beats = new Float32Array(count);
	let made = "";
	let madeSeed = -1;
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

	return {
		directions,
		/** Whether they changed since the last time. */
		update: (seed: number, turn: number, sway: number) => {
			const wanted = `${seed}:${sway === 0 ? 0 : turn}:${sway}`;

			if (wanted === made) {
				return false;
			}

			if (seed !== madeSeed) {
				const chance = chancesOf(seed);

				for (let i = 0; i < count; i++) {
					starts[i] = chance() * Math.PI * 2;
					beats[i] = chance() * Math.PI * 2;
				}

				madeSeed = seed;
			}

			for (let i = 0; i < count; i++) {
				// At the loop's start nothing has swayed yet, so a still picture is the same at any sway.
				const swayed = Math.sin(turn + beats[i]) - Math.sin(beats[i]);
				const angle = starts[i] + sway * widest * swayed;
				directions[i * 2] = Math.cos(angle);
				directions[i * 2 + 1] = Math.sin(angle);
			}

			made = wanted;

			return true;
		},
	};
};
