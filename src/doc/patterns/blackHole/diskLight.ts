import { clamp, clamp01, lerp, mod, seededRandom, smooth, TAU } from "#/lib/math";

import type { TPattern } from "../patternSchema";

const PLACES = 128;

/**
 * How bright a disk is at a place, by where between its edges that is and how far round.
 * It's made of rings that each go round a whole number of times a loop, the inner ones faster.
 */
export const diskLightOf = ({ seed, flowShift, blackHole: own }: TPattern, index: number) => {
	const random = seededRandom(seed * 577 + index * 7919 + 5);
	const rings = own.ringCount + 1;
	const [levels, pushes] = [new Float32Array(rings), new Float32Array(rings)];
	const streaks = new Float32Array(rings * PLACES);
	const coarse = Math.round(lerp(34, 4, own.streakLength));

	for (let ring = 0; ring < rings; ring++) {
		const [light, start] = [random(), random()];
		const rough = Array.from({ length: coarse }, random);
		const fine = Array.from({ length: coarse * 3 }, random);
		const at = (values: number[], share: number) => {
			const along = share * values.length;
			const i = Math.floor(along);

			return lerp(values[i % values.length], values[(i + 1) % values.length], smooth(along - i));
		};
		levels[ring] = 1 - own.ringContrast * light ** 1.3;
		// The inner third goes round three times, the middle twice and the rest once.
		pushes[ring] = start + flowShift * Math.max(3 - Math.floor((ring / rings) * 3), 1);

		for (let i = 0; i < PLACES; i++) {
			const share = i / PLACES;
			streaks[ring * PLACES + i] = at(rough, share) * 0.65 + at(fine, share) * 0.35 - 0.5;
		}
	}

	const streakAt = (ring: number, round: number) => {
		const along = mod(round - pushes[ring], 1) * PLACES;
		const i = Math.floor(along);
		const start = ring * PLACES;

		return lerp(streaks[start + (i % PLACES)], streaks[start + ((i + 1) % PLACES)], along - i);
	};

	return (share: number, around: number) => {
		// Rings are closer together further in, where there's more to see.
		const along = Math.sqrt(share) * own.ringCount;
		const ring = Math.min(Math.floor(along), rings - 1);
		const next = Math.min(ring + 1, rings - 1);
		const between = smooth(along - ring);
		const round = around / TAU;
		let light =
			Math.min(share / 0.05 + 0.12, 1) * (1 - share) ** (0.35 + own.diskFade * 3) +
			(1 - own.diskFade) * 0.12 * Math.min((1 - share) * 8, 1);
		light *= lerp(levels[ring], levels[next], between);

		if (own.streaks > 0) {
			const streak = lerp(streakAt(ring, round), streakAt(next, round), between);
			light *= clamp(1 + streak * own.streaks * 3.4, 0.06, 2.6);
		}

		if (own.armCount > 0 && own.armStrength > 0) {
			const turn = round * own.armCount - share * own.armWinding * 2 - flowShift;
			const arm = (0.5 + 0.5 * Math.cos(TAU * turn)) ** 1.7;
			light *= lerp(1, arm * 1.7, own.armStrength);
		}

		if (own.waveCount > 0 && own.waveStrength > 0) {
			const wave = (0.5 + 0.5 * Math.cos(TAU * (share * own.waveCount - flowShift))) ** 1.5;
			light *= lerp(1, wave * 1.7, own.waveStrength);
		}

		return Math.max(light, 0);
	};
};

/** How bright a jet is at a place beside the hole, `up` along its axis. */
export const jetLightOf = (
	{ flowShift }: TPattern,
	{ length, edge }: { length: number; edge: number },
) => {
	const long = length * edge;

	return (across: number, up: number) => {
		const far = Math.abs(up);

		if (far > long) {
			return 0;
		}

		const wide = edge * (0.1 + 0.055 * (far / edge) ** 0.8);
		const knots = 0.62 + 0.38 * Math.cos(TAU * ((far / edge) * 0.55 - flowShift));

		return (
			Math.exp(-((across / wide) ** 2)) *
			(1 - far / long) ** 1.2 *
			knots *
			clamp01(far / edge - 0.4)
		);
	};
};
