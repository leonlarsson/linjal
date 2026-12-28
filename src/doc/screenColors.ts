import { parseColor } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

import {
	type ICellStroke,
	type IStrokeLook,
	isDarkGround,
	layersOfStep,
	lightOfStep,
	sizeOfStep,
} from "./screenStrokes";

/**
 * How bright each stroke of a cell has to be for the cell to have a color, seen from so far away
 * that its strokes run together. Red, green and blue strokes that are all as bright as each other
 * don't make gray: they're of different strengths, each has some of the others' colors in it, and
 * their halo lies over them all. So what a cell comes to is worked out from its strokes as they're
 * drawn, whatever their colors and widths, and the strokes that come to a color are looked for.
 */

type TRgb = [number, number, number];

export interface IScreenCell {
	strokes: ICellStroke[];
	look: IStrokeLook;
	ground: string;
	/** How a stroke is drawn: in how many layers, how pale its middle gets and how dark its ends. */
	count: number;
	heat: number;
	fade: number;
	/** How much of a stroke's color its halo has at its brightest. */
	halo: number;
}

export const rgbOf = (color: string): TRgb => {
	const { r, g, b } = parseColor(color);

	return [r / 255, g / 255, b / 255];
};

/**
 * The halo's color over a cell whose strokes are this bright: added to what's under it on a dark
 * glass, and on a light one what's left of it.
 */
export const haloOver = (
	strokes: { rgb: TRgb; strength: number }[],
	lights: number[],
	share: number,
	isDark: boolean,
): TRgb => {
	const left: TRgb = [1, 1, 1];

	for (let i = 0; i < strokes.length; i++) {
		const { rgb, strength } = strokes[i];
		const amount = clamp(share * (isDark ? 1 : 0.6) * lights[i] * strength, 0, 1);

		for (let k = 0; k < 3; k++) {
			left[k] *= 1 - amount * (isDark ? rgb[k] : 1 - rgb[k]);
		}
	}

	return isDark ? [1 - left[0], 1 - left[1], 1 - left[2]] : left;
};

/** How large a stroke is that's as wide as it says and round at both ends. */
const pillArea = (width: number, length: number) => {
	const round = Math.min(width, length);

	return width * length - (1 - Math.PI / 4) * round * round;
};

/** How much of a stroke another covers, side by side in cells that go on to both sides. */
const shareCovered = (one: ICellStroke, other: ICellStroke) => {
	let covered = 0;

	for (const aside of [-1, 0, 1]) {
		const from = Math.max(one.x - one.width / 2, other.x + aside - other.width / 2);
		const to = Math.min(one.x + one.width / 2, other.x + aside + other.width / 2);
		covered += Math.max(to - from, 0);
	}

	return Math.min(covered / one.width, 1);
};

/** What a cell comes to, from how bright its strokes are, each from 0 to 1. */
const cellColorOf = ({ strokes, look, ground, count, heat, fade, halo }: IScreenCell) => {
	const isDark = isDarkGround(ground);
	const under = rgbOf(ground);
	const colors = strokes.map(({ color, strength }) => ({ rgb: rgbOf(color), strength }));
	// What each stroke adds to the glass in each step of its brightness; nothing, unlit.
	const added = strokes.map((stroke) => [
		[0, 0, 0],
		...Array.from({ length: look.steps }, (_, step) => {
			const { width, length } = sizeOfStep(look, stroke, step);
			const sum: TRgb = [0, 0, 0];
			let below = under;
			const layers = layersOfStep(stroke, {
				ground,
				laid: "over",
				isLight: !isDark,
				light: lightOfStep(step, look.steps),
				count,
				heat,
				fade,
			});

			for (const layer of layers) {
				const own = rgbOf(layer.color);
				const [wide, high] = [
					Math.min(width * layer.width, look.cell),
					Math.min(length * layer.length, 1),
				];
				const area = pillArea(wide, high) / look.cell;

				for (let k = 0; k < 3; k++) {
					sum[k] += area * (own[k] - below[k]);
				}

				below = own;
			}

			return sum;
		}),
	]);
	const covers = strokes.map((one, i) =>
		strokes.map((other, j) => (j > i ? shareCovered(one, other) : 0)),
	);
	const isApart = covers.every((all) => all.every((share) => share < 0.001));
	const shown = strokes.map(() => 0);

	return (lights: number[]): TRgb => {
		const seen: TRgb = [under[0], under[1], under[2]];

		for (let i = 0; i < strokes.length; i++) {
			// A step's strokes are what the middle of what's sorted into it comes to.
			const place = clamp(lights[i] * look.steps + 0.5, 0, look.steps);
			const at = Math.min(Math.floor(place), look.steps - 1);
			const share = place - at;
			shown[i] = lerp(
				at === 0 ? 0 : lightOfStep(at - 1, look.steps),
				lightOfStep(at, look.steps),
				share,
			);
			let bare = 1;

			if (!isApart) {
				for (let j = i + 1; j < strokes.length; j++) {
					bare *= 1 - covers[i][j] * (lights[j] > 0 ? lerp(look.thinnest, 1, lights[j]) : 0);
				}
			}

			const [low, high] = [added[i][at], added[i][at + 1]];

			for (let k = 0; k < 3; k++) {
				seen[k] += (low[k] + (high[k] - low[k]) * share) * bare;
			}
		}

		if (halo > 0) {
			const over = haloOver(colors, shown, halo, isDark);

			for (let k = 0; k < 3; k++) {
				seen[k] = isDark ? 1 - (1 - seen[k]) * (1 - over[k]) : seen[k] * over[k];
			}
		}

		return seen;
	};
};

/** How many places along each of red, green and blue strokes are looked for; between, they're blended. */
const PLACES = 11;
/** How far from a color its strokes may come out, for it to be one they can make. */
const NEAR = 0.006;

const farApart = (a: TRgb, b: TRgb) =>
	Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

/** For each color of the picture, red, green and blue from 0 to 1, how bright each stroke is. */
export interface IScreenColors {
	/** How light its white is. */
	white: number;
	lightsOf: (r: number, g: number, b: number) => number[];
}

const colorsFor = (cell: IScreenCell): IScreenColors | null => {
	const { strokes, ground } = cell;
	const isDark = isDarkGround(ground);
	const under = rgbOf(ground);
	const colorOf = cellColorOf(cell);
	// The middle of the last step is as bright as a stroke gets.
	const step = 1 / cell.look.steps;
	const most = strokes.map(({ strength }) => Math.min(strength, 1 - step / 2));
	/** The strokes that come nearest to a color, looked for from some others, one after the other. */
	const strokesFor = (wanted: TRgb, from: number[], rounds: number) => {
		const lights = from.map((light, i) => Math.min(light, most[i]));

		for (let round = 0; round < rounds; round++) {
			let moved = 0;
			// Ever smaller steps: where a strong halo is all but full, a little more light seems to take a
			// great deal, and it would go to and fro.
			const furthest = 0.2 / (1 + round * 0.3);

			for (let i = 0; i < lights.length; i++) {
				const now = lights[i];
				const [low, high] = [Math.max(now - step, 0), Math.min(now + step, 1 - step / 2)];
				lights[i] = low;
				const less = colorOf(lights);
				lights[i] = high;
				const more = colorOf(lights);
				lights[i] = now;
				const is = colorOf(lights);
				let [along, length] = [0, 1e-9];

				for (let k = 0; k < 3; k++) {
					const way = (more[k] - less[k]) / (high - low);
					along += way * (wanted[k] - is[k]);
					length += way * way;
				}

				lights[i] = clamp(now + clamp(along / length, -furthest, furthest), 0, most[i]);
				moved = Math.max(moved, Math.abs(lights[i] - now));
			}

			if (moved < 0.001) {
				break;
			}
		}

		return lights;
	};
	/**
	 * What a color of the picture should come to, where white comes to `white`: from the glass up on
	 * a dark one. On a light one each of red, green and blue takes the other two away.
	 */
	const wantedOf = ([r, g, b]: TRgb, white: number): TRgb =>
		isDark
			? [
					under[0] + (white - under[0]) * r,
					under[1] + (white - under[1]) * g,
					under[2] + (white - under[2]) * b,
				]
			: [
					under[0] * (1 - ((1 - white) / 2) * (g + b)),
					under[1] * (1 - ((1 - white) / 2) * (r + b)),
					under[2] * (1 - ((1 - white) / 2) * (r + g)),
				];
	// From dim up: past where a strong halo is as bright as can be, brighter strokes change nothing.
	const dim = strokes.map(() => 0.1);
	// As white as they can be without a tinge.
	let [good, bad] = isDark ? [0, 1] : [1, 0];

	for (let round = 0; round < 9; round++) {
		const white = (good + bad) / 2;
		const wanted = wantedOf([1, 1, 1], white);

		if (farApart(colorOf(strokesFor(wanted, dim, 40)), wanted) < NEAR) {
			good = white;
		} else {
			bad = white;
		}
	}

	// The very lightest takes strokes far brighter than what's just under it.
	const white = isDark ? good * 0.985 : 1 - (1 - good) * 0.985;
	// Strokes that can't make red, green and blue between them can't show a picture's colors.
	const makes = [0, 1, 2].every((k) => {
		const pure: TRgb = [0, 0, 0];
		pure[k] = 1;
		const made = colorOf(strokesFor(wantedOf(pure, white), dim, 40));
		const others = Math.max(...made.filter((_, i) => i !== k));

		return made[k] - others > 0.05 * Math.abs(white - (isDark ? 0 : 1));
	});

	if (!makes) {
		return null;
	}

	const last = PLACES - 1;
	const table = new Float32Array(PLACES ** 3 * strokes.length);
	const count = strokes.length;

	for (let r = 0; r < PLACES; r++) {
		for (let g = 0; g < PLACES; g++) {
			let from = dim;

			for (let b = 0; b < PLACES; b++) {
				from = strokesFor(wantedOf([r / last, g / last, b / last], white), from, 24);
				table.set(from, ((r * PLACES + g) * PLACES + b) * count);
			}
		}
	}

	const lights = strokes.map(() => 0);

	return {
		white: isDark ? white : 1,
		lightsOf: (r, g, b) => {
			const [x, y, z] = [clamp(r, 0, 1) * last, clamp(g, 0, 1) * last, clamp(b, 0, 1) * last];
			const i = Math.min(Math.floor(x), last - 1);
			const j = Math.min(Math.floor(y), last - 1);
			const k = Math.min(Math.floor(z), last - 1);
			lights.fill(0);

			for (let corner = 0; corner < 8; corner++) {
				const a = corner >> 2;
				const c = (corner >> 1) & 1;
				const d = corner & 1;
				const share = (a ? x - i : 1 - x + i) * (c ? y - j : 1 - y + j) * (d ? z - k : 1 - z + k);

				if (share > 0) {
					const at = (((i + a) * PLACES + j + c) * PLACES + k + d) * count;

					for (let one = 0; one < count; one++) {
						lights[one] += table[at + one] * share;
					}
				}
			}

			return lights;
		},
	};
};

/** The cells last asked for: a picture that moves asks for the same one in every frame. */
const MOST_KEPT = 6;
const kept = new Map<string, IScreenColors | null>();

/** The strokes for each color, or null where a cell's strokes can't make every color between them. */
export const screenColorsOf = (cell: IScreenCell): IScreenColors | null => {
	const { toneOf: _, ...look } = cell.look;
	const key = JSON.stringify({ ...cell, look });
	const known = kept.get(key);

	if (known !== undefined) {
		return known;
	}

	const made = colorsFor(cell);
	kept.set(key, made);

	for (const old of kept.keys()) {
		if (kept.size <= MOST_KEPT) {
			break;
		}

		kept.delete(old);
	}

	return made;
};
