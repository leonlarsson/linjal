import { clamp, type IBounds, lerp, type TVec } from "#/lib/math";

import { smoothly } from "./patternCityLight";
import { ownRandom } from "./patternCityPlan";

/**
 * The clouds over an Isometric city, and the shadows they leave on it. They go across in a few
 * rows. In one turn of the flow each comes to the next one's place, and has turned into it on
 * the way, a small one growing and another going, so it's all as it was without any cloud having
 * to hurry across.
 */

export interface ICloud {
	/** Its whole outline, and the part of it in shade along its underside. */
	outline: TVec[];
	shade: TVec[];
}

/** The rows they go in, each so far down the picture. */
const ROWS = [0.1, 0.4, 0.68, 0.97];
/** How far apart they are in a row, as a share of the picture's shorter side. */
const APART = 0.86;
/** The heaps one is made of, and in how many steps across its outline is drawn. */
const HEAPS = 5;
const STEPS = 44;

interface ICloudLook {
	size: number;
	y: number;
	heaps: { x: number; tall: number; wide: number }[];
}

const lookOf = (seed: number, row: number, place: number, amount: number): ICloudLook => {
	const random = ownRandom(seed, place, row, 41);
	const [isIn, large, y] = [random(), random(), random()];

	return {
		// Those there grow with how many there are, so none is suddenly in the picture.
		size: clamp((amount * 1.1 - isIn) * 6, 0, 1) * lerp(0.11, 0.2, large),
		y: (y - 0.5) * 0.16,
		heaps: Array.from({ length: HEAPS }, (_, k) => {
			const at = (k / (HEAPS - 1)) * 2 - 1;
			const [x, tall, wide] = [random(), random(), random()];

			return {
				x: at * 0.72 + (x - 0.5) * 0.16,
				// Higher in the middle, low at both ends.
				tall: (1 - at * at * 0.62) * (0.62 + tall * 0.5),
				wide: 0.3 + wide * 0.16,
			};
		}),
	};
};

const between = (one: ICloudLook, next: ICloudLook, share: number): ICloudLook => ({
	size: lerp(one.size, next.size, share),
	y: lerp(one.y, next.y, share),
	heaps: one.heaps.map((heap, k) => ({
		x: lerp(heap.x, next.heaps[k].x, share),
		tall: lerp(heap.tall, next.heaps[k].tall, share),
		wide: lerp(heap.wide, next.heaps[k].wide, share),
	})),
});

/** The clouds over a picture at a moment of the flow. */
export const cloudsOver = (
	box: IBounds,
	{ seed, amount, size: large, flow }: { seed: number; amount: number; size: number; flow: number },
): ICloud[] => {
	if (amount <= 0) {
		return [];
	}

	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const shorter = Math.min(width, height);
	// Large ones have more room between them, so they don't lie on each other.
	const step = APART * shorter * Math.max(large, 0.6);
	const gone = ((flow % 1) + 1) % 1;
	const clouds: ICloud[] = [];
	ROWS.forEach((row, r) => {
		const start = box.minX + (ownRandom(seed, r, 0, 42)() - 1) * step;

		for (let place = -1; start + (place - 0.5) * step < box.maxX; place++) {
			const { size, y, heaps } = between(
				lookOf(seed, r, place, amount),
				lookOf(seed, r, place + 1, amount),
				// It turns into the next one on the middle of its way, so a small one isn't small for long.
				smoothly(0.3, 0.7, gone),
			);
			const wide = size * large * shorter;

			if (wide < shorter * 0.012) {
				continue;
			}

			const middle: TVec = [start + (place + gone) * step, box.minY + (row + y) * height];
			const tall = wide * 0.5;
			/** How high its top is at a place across it, from -1 to 1, with every heap so much smaller. */
			const topAt = (x: number, by: number) =>
				Math.max(
					0,
					...heaps.map((heap) => {
						const off = (x - heap.x) / (heap.wide * by);

						return Math.abs(off) < 1 ? heap.tall * by * Math.sqrt(1 - off * off) : 0;
					}),
				);
			const from = Math.min(...heaps.map((heap) => heap.x - heap.wide));
			const to = Math.max(...heaps.map((heap) => heap.x + heap.wide));
			// Its underside is flat but for rounded ends.
			const underAt = (x: number) => {
				const end = Math.min(x - from, to - x) / 0.22;

				return end >= 1 ? 0.24 : 0.24 * Math.sqrt(Math.max(1 - (1 - end) ** 2, 0));
			};
			const xs = Array.from({ length: STEPS + 1 }, (_, k) => lerp(from, to, k / STEPS));
			const at = (x: number, up: number): TVec => [middle[0] + x * wide, middle[1] - up * tall];
			// Back along its underside, from the right.
			const back = xs.slice(1, -1).reverse();
			clouds.push({
				outline: [...xs.map((x) => at(x, topAt(x, 1))), ...back.map((x) => at(x, -underAt(x)))],
				shade: [
					...xs.map((x) => at(x, Math.min(topAt(x - 0.1, 0.62) - 0.12, topAt(x, 1)))),
					...back.map((x) => at(x, -underAt(x))),
				],
			});
		}
	});

	return clouds;
};
