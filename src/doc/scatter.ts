import type { IBounds, TVec } from "#/lib/math";

/** Numbers from 0 to 1 that are the same every time for the same seed, so a scatter can be shown before it's made. */
export const seededRandom = (seed: number) => {
	let state = (Math.floor(seed) >>> 0) + 0x6d2b79f5;

	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

/**
 * Spots strewn along a line: anywhere along its length, and up to `spread` to either side of
 * it, thicker near the line than far from it.
 */
export const scatterAlong = (
	total: number,
	at: (along: number) => { spot: TVec; angle: number },
	count: number,
	spread: number,
	seed: number,
): TVec[] => {
	const random = seededRandom(seed);
	const spots: TVec[] = [];

	for (let i = 0; i < count; i++) {
		const here = at(random() * total);
		// Two throws averaged: most land near the line.
		const aside = (random() + random() - 1) * spread;
		spots.push([
			here.spot[0] - Math.sin(here.angle) * aside,
			here.spot[1] + Math.cos(here.angle) * aside,
		]);
	}

	return spots;
};

/** Spots strewn inside an area: thrown into its box, kept where `isInside` says so. */
export const scatterInside = (
	box: IBounds,
	isInside: (spot: TVec) => boolean,
	count: number,
	seed: number,
): TVec[] => {
	const random = seededRandom(seed);
	const spots: TVec[] = [];

	// A thin or hollow area takes many throws: give up rather than hang.
	for (let tries = 0; spots.length < count && tries < count * 60; tries++) {
		const spot: TVec = [
			box.minX + random() * (box.maxX - box.minX),
			box.minY + random() * (box.maxY - box.minY),
		];

		if (isInside(spot)) {
			spots.push(spot);
		}
	}

	return spots;
};

/** Which of `sizeCount` sizes each spot gets, the same every time for the same seed. */
export const sizesOfSpots = (count: number, sizeCount: number, seed: number) => {
	const random = seededRandom(seed + 7919);

	return Array.from({ length: count }, () =>
		Math.min(Math.floor(random() * sizeCount), sizeCount - 1),
	);
};
