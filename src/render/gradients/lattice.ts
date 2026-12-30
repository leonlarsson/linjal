import { TAU } from "#/lib/math";

/** How many places each way the noise is worked out from, after which it comes round again. */
export const LATTICE_SIDE = 128;

const COUNT = LATTICE_SIDE * LATTICE_SIDE;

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

/** How far each direction sways at full sway, in radians. */
const WIDEST_SWAY = 2.4;

/**
 * The directions all of a gradient's noise is made of, two numbers a place.
 * They're worked out here and handed to the graphics card, once a frame.
 * So a pixel only looks them up, and every machine draws the same.
 * Each sways there and back as the loop goes round, and is where it began at its end.
 */
export const createLattice = () => {
	const directions = new Float32Array(COUNT * 2);
	const starts = new Float32Array(COUNT);
	const beats = new Float32Array(COUNT);
	let made = "";
	let madeSeed = -1;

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

				for (let i = 0; i < COUNT; i++) {
					starts[i] = chance() * TAU;
					beats[i] = chance() * TAU;
				}

				madeSeed = seed;
			}

			const far = sway * WIDEST_SWAY;

			for (let i = 0; i < COUNT; i++) {
				// At the loop's start nothing has swayed yet, so a still picture is the same at any sway.
				const swayed = Math.sin(turn + beats[i]) - Math.sin(beats[i]);
				const angle = starts[i] + far * swayed;
				directions[i * 2] = Math.cos(angle);
				directions[i * 2 + 1] = Math.sin(angle);
			}

			made = wanted;

			return true;
		},
	};
};
