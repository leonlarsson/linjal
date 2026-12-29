import { clamp, lerp } from "#/lib/math";

/**
 * How light goes past a black hole.
 * Lengths are in how large the hole itself is, and `off` is how far off its middle a ray would pass.
 */

const ANGLES = 420;
/** Far enough round to see the disk, its underside, and the disk once more. */
const FURTHEST_ANGLE = Math.PI * 3.05;
const ANGLE_STEP = FURTHEST_ANGLE / (ANGLES - 1);
const INSIDE = 90;
const OUTSIDE = 330;
/** Rays are followed closer together the nearer they are to the last one that gets away. */
const NEAREST = 0.004;
const FARTHEST = 70;
const OUTSIDE_STEP = Math.log(1 + FARTHEST / NEAREST) / (OUTSIDE - 1);

export interface ILensing {
	/** How far off a ray passes that's only just caught. */
	edge: number;
	/** How far from the middle a ray is, once it's that far round: 0 where it's gone. */
	farAt: (off: number, angle: number) => number;
	/** How far a ray is turned in all, in radians. */
	turnOf: (off: number) => number;
}

/** The furthest off a ray can pass and still be caught. */
const edgeFor = (bend: number) =>
	bend > 2 / 3 ? bend * 1.5 * Math.sqrt(3) : 1 / Math.sqrt(1 - bend);

const made = (bend: number): ILensing => {
	const edge = edgeFor(bend);
	const rays = INSIDE + OUTSIDE;
	// The first is all but at the middle, however large the dark is.
	const insideStep = Math.log(1 + (edge - 0.02) / NEAREST) / (INSIDE - 1);
	// How near it is, as one over how far.
	const near = new Float32Array(rays * ANGLES);
	const turns = new Float64Array(rays);
	const pull = (u: number) => 1.5 * bend * u * u - u;
	const offOf = (ray: number) =>
		ray < INSIDE
			? edge - (Math.exp((INSIDE - 1 - ray) * insideStep) - 1) * NEAREST - 1e-5
			: edge + (Math.exp((ray - INSIDE) * OUTSIDE_STEP) - 1) * NEAREST + 1e-5;

	for (let ray = 0; ray < rays; ray++) {
		const off = offOf(ray);

		let [u, v] = [0, 1 / off];
		turns[ray] = FURTHEST_ANGLE - Math.PI;

		for (let i = 1; i < ANGLES; i++) {
			const h = ANGLE_STEP;
			const k1 = pull(u);
			const k2 = pull(u + (h / 2) * v);
			const k3 = pull(u + (h / 2) * v + ((h * h) / 4) * k1);
			const k4 = pull(u + h * v + ((h * h) / 2) * k2);
			const before = u;
			u += h * v + ((h * h) / 6) * (k1 + k2 + k3);
			v += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);

			if (u <= 0) {
				turns[ray] = (i - 1 + before / (before - u)) * h - Math.PI;
				break;
			}

			if (u >= 1) {
				break;
			}

			near[ray * ANGLES + i] = u;
		}
	}

	/** Which rays one lies between, and how far on it is from the first to the second. */
	const rayOf = (off: number) => {
		const by = Math.abs(off - edge);
		const steps = Math.log(1 + by / NEAREST);

		return off < edge
			? clamp(INSIDE - 1 - steps / insideStep, 0, INSIDE - 1)
			: clamp(INSIDE + steps / OUTSIDE_STEP, INSIDE, rays - 1);
	};

	return {
		edge,
		farAt: (off, angle) => {
			const ray = rayOf(off);
			const [i, j] = [Math.floor(ray), angle / ANGLE_STEP];
			const k = Math.floor(j);

			if (k < 0 || k >= ANGLES - 1) {
				return 0;
			}

			const other = Math.min(i + 1, off < edge ? INSIDE - 1 : rays - 1);
			const [a, b] = [i * ANGLES + k, other * ANGLES + k];
			const [one, two, three, four] = [near[a], near[a + 1], near[b], near[b + 1]];

			if (one <= 0 || two <= 0 || three <= 0 || four <= 0) {
				return 0;
			}

			return 1 / lerp(lerp(one, two, j - k), lerp(three, four, j - k), ray - i);
		},
		turnOf: (off) => {
			if (off > FARTHEST) {
				return (2 * bend) / off;
			}

			const ray = rayOf(off);
			const i = Math.floor(ray);

			return lerp(turns[i], turns[Math.min(i + 1, rays - 1)], ray - i);
		},
	};
};

let last: { bend: number; lensing: ILensing } | null = null;

/** How light goes past one that bends it that much; kept, since it takes as long as a picture does. */
export const lensingOf = (bend: number) => {
	if (last?.bend !== bend) {
		last = { bend, lensing: made(bend) };
	}

	return last.lensing;
};
