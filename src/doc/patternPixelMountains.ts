import { clamp } from "#/lib/math";

import { bumpsOf, chanceOf, type TInk, waveOf } from "./patternPixelSprites";

/**
 * The mountains of a Pixel land, each worked out as a small map of what every pixel of it is: its
 * side in the light and its side in shade, the folds that run down both, its snow.
 */

export type TMountainLook = "rocky" | "round" | "mesa";

export interface IMountain {
	/** Its summit's column and row, and the row its foot is at. */
	x: number;
	peak: number;
	foot: number;
	/** How far it reaches to either side at its foot. */
	left: number;
	right: number;
	seed: number;
	look: TMountainLook;
	roughness: number;
	snow: number;
}

/** The slopes an outline takes, across for each row down: whole steps, so its edge runs clean. */
const CLEAN_SLOPES = [1 / 3, 1 / 2, 1, 2, 3, 4];

/** The first row of a mountain at each column it reaches, from its left end. */
export const outlineOf = (mountain: IMountain) => {
	const { x, peak, foot, left, right, seed, look, roughness } = mountain;
	const tall = Math.max(foot - peak, 1);
	const from = Math.floor(x - left);
	const wide = Math.max(Math.ceil(x + right) - from + 1, 1);
	const tops = new Int16Array(wide).fill(foot);

	if (look === "round") {
		for (let i = 0; i < wide; i++) {
			const u = (from + i - x) / (from + i < x ? left : right);
			const bend = (waveOf(seed, i / Math.max(tall * 0.8, 4)) - 0.5) * roughness * 0.3;
			tops[i] = Math.round(foot - tall * clamp(Math.max(1 - u * u, 0) ** 1.4 * (1 + bend), 0, 1.2));
		}

		return { from, wide, tops };
	}

	if (look === "mesa") {
		// A flat top, cliffs, and a skirt of fallen rock.
		for (let i = 0; i < wide; i++) {
			const reach = from + i < x ? left : right;
			const u = Math.abs(from + i - x) / reach;
			const notch = Math.floor(waveOf(seed, (from + i) / Math.max(reach * 0.16, 2)) * 3) / 3;
			const edge = 0.56 + notch * 0.1 * roughness;
			const top = u < edge * 0.72 ? 1 : u < edge ? 0.92 - (notch > 0.4 ? 0.1 : 0) : 0;
			const skirt = clamp((1 - u) / (1 - edge), 0, 1) ** 1.3 * 0.42;
			tops[i] = Math.round(foot - tall * Math.max(top, skirt));
		}

		return { from, wide, tops };
	}

	for (const side of [-1, 1]) {
		const reach = side < 0 ? left : right;
		const even = reach / tall;
		let [cx, cy] = [x, peak];
		tops[clamp(Math.round(x) - from, 0, wide - 1)] = peak;

		for (let n = 0; n < 400 && cy < foot && Math.abs(cx - x) < reach + 2; n++) {
			// Steeper near the summit; now and then a shoulder, or a lower peak of its own.
			const t = (cy - peak) / tall;
			const wild = 2 ** ((chanceOf(seed, n, side + 5) - 0.5) * 3 * roughness);
			// The summit itself keeps to plain slopes, or it would be a spike or a shelf.
			const slant = even * (0.62 + t * 0.75) * wild;
			const wanted = t < 0.3 ? clamp(slant, 0.5, 2) : slant;
			const slope = CLEAN_SLOPES.reduce((best, one) =>
				Math.abs(Math.log(one / wanted)) < Math.abs(Math.log(best / wanted)) ? one : best,
			);
			const rises = t > 0.2 && chanceOf(seed, n, side + 9) < 0.16 * roughness + 0.04;
			const down = Math.max(Math.round(tall * (0.05 + chanceOf(seed, n, side + 13) * 0.12)), 1);
			const steps = rises ? Math.ceil(down * 0.5) : down;

			for (let i = 0; i < steps; i++) {
				const next = cx + side * slope;
				const row = cy + (rises ? -1 : 1);

				for (let c = Math.round(cx); c !== Math.round(next) + side; c += side) {
					const place = c - from;

					if (place >= 0 && place < wide) {
						tops[place] = Math.min(slope < 1 ? cy : row, foot);
					}
				}

				cx = next;
				cy = row;
			}
		}
	}

	return { from, wide, tops };
};

const BASE = 1;
const LIT = 2;
const DARK = 3;
const SNOW = 4;
const SNOW_DIM = 5;
/** The ink of each class in a mountain's map; 0 is none of it. */
export const CLASS_INKS: TInk[] = ["base", "base", "lit", "dark", "snow", "snowDim"];

/** Lone pixels in a map of classes, given to what's round them: clusters and no noise. */
const withoutSpecks = (map: Uint8Array, wide: number, tall: number) => {
	for (let turn = 0; turn < 2; turn++) {
		for (let y = 0; y < tall; y++) {
			for (let x = 0; x < wide; x++) {
				const at = y * wide + x;
				const own = map[at];

				if (own === 0) {
					continue;
				}

				const [l, r] = [x > 0 ? map[at - 1] : 0, x < wide - 1 ? map[at + 1] : 0];
				const [u, d] = [y > 0 ? map[at - wide] : 0, y < tall - 1 ? map[at + wide] : 0];
				const alike = [l, r, u, d].filter((one) => one === own).length;

				if (alike < 2) {
					map[at] =
						l && l === r ? l : u && u === d ? u : alike === 0 ? l || r || u || d || own : own;
				}
			}
		}
	}
};

/** A mountain's map, its rows from its highest place down; `light` is the side it's lit from. */
export const mountainMap = (mountain: IMountain, light: number) => {
	const { x, peak, foot, seed, look, snow, roughness, left } = mountain;
	const { from, wide, tops } = outlineOf(mountain);
	const tall = Math.max(foot - peak, 1);
	const first = tops.reduce((least, top) => Math.min(least, top), foot);
	const rows = foot - first + 1;
	const map = new Uint8Array(wide * rows);
	let spine = x;

	for (let row = 0; row < rows; row++) {
		const y = first + row;
		const t = (y - peak) / tall;

		// The ridge comes down to the viewer in long bends, away from the light on the whole.
		if (y > peak) {
			const bend = Math.floor((y - peak) / Math.max(tall * 0.11, 2));
			const drift = (chanceOf(seed, bend, 31) - 0.5) * 2.4 - light * 0.35;
			spine += drift * (look === "round" ? 0.6 : 1);
		}

		for (let i = 0; i < wide; i++) {
			if (y < tops[i]) {
				continue;
			}

			const at = row * wide + i;
			const cx = from + i;

			if (look === "mesa") {
				const layer = Math.floor((t * 7 + (waveOf(seed, cx / 9) - 0.5) * 0.4) * 1.2);
				const isBand = ((layer % 3) + 3) % 3 === 1;
				const isCliff = y - tops[i] < tall * 0.55 && tops[i] < foot - tall * 0.45;
				const isCrack = isCliff && chanceOf(seed, Math.floor(cx / 2), 3) < 0.2;
				const isFacing = (cx - x) * light > -left * 0.12;
				map[at] = isCrack ? DARK : isFacing ? (isBand ? BASE : LIT) : isBand ? DARK : BASE;

				if (y === tops[i]) {
					map[at] = LIT;
				}

				continue;
			}

			const reach = Math.max((cx < spine ? spine - from : from + wide - spine) * 0.5 + tall * t, 2);
			const s = (cx - spine) / reach;
			const isLit = s * light > 0;
			// Folds fan out from the summit and run down with the slope.
			const fold = bumpsOf(seed + 7, s * 5.5 + (isLit ? 40 : 0), t * 2.6 + Math.abs(s) * 1.4);
			const cut = look === "round" ? 0.8 : 0.66 - roughness * 0.1;
			map[at] = isLit ? (fold > cut ? BASE : LIT) : fold > cut + 0.04 ? BASE : DARK;

			if (snow > 0 && look === "rocky") {
				const edge = snow * (0.75 + (waveOf(seed + 3, s * 7 + 20) - 0.5) * 0.9);

				if (t < edge || (t < edge * 1.5 && fold < 0.3)) {
					map[at] = isLit ? (fold > cut + 0.06 ? SNOW_DIM : SNOW) : fold > cut ? SNOW : SNOW_DIM;
				}
			}
		}
	}

	withoutSpecks(map, wide, rows);

	return { from, wide, tops, first, rows, map };
};
