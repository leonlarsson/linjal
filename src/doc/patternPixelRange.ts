import { clamp, lerp } from "#/lib/math";

import { type IScene, inksAt, lightAt, mistOver, tonesAt } from "./patternPixelScene";
import { SKY } from "./patternPixelScreen";
import { bumpsField, bumpsOf, chanceOf, waveOf } from "./patternPixelSprites";

/** Long mountains: a rugged range right across the picture, and the wooded hills before it. */

const ridged = (n: number) => 1 - Math.abs(2 * n - 1);

export interface ILong {
	/** The column it's highest at, the row of its foot, and how high it is there, in pixels. */
	x: number;
	foot: number;
	tall: number;
	seed: number;
	depth: number;
	/** From smooth to torn. */
	roughness: number;
	/** Which way round it is: -1 for turned about. */
	turn?: number;
}

/** The first row of a range at each column: long shoulders, broken into teeth. */
const rangeTops = (columns: number, { x, foot, tall, seed, roughness }: ILong) =>
	Int16Array.from({ length: columns }, (_, at) => {
		const u = (at - x) / tall;
		const whole = 0.8 + 0.13 * Math.exp(-((u / 1.6) ** 2));
		const shoulder = (waveOf(seed + 1, u * 0.75 + 20) - 0.5) * 0.24;
		const teeth =
			(ridged(waveOf(seed + 2, u * 2.1 + 40)) - 0.5) * 0.12 +
			(ridged(waveOf(seed + 3, u * 5.3 + 80)) - 0.5) * 0.085 +
			(ridged(waveOf(seed + 4, u * 13 + 160)) - 0.5) * 0.06;

		return Math.round(
			foot - tall * clamp(whole + shoulder + teeth * (0.4 + roughness * 1.2), 0.15, 1.2),
		);
	});

/** One great mountain: a broken summit, and long shoulders that run down to nothing at either side. */
const massifTops = (columns: number, { x, foot, tall, seed, roughness }: ILong) =>
	Int16Array.from({ length: columns }, (_, at) => {
		const u = (at - x) / tall;
		// Broad at its top, with summits side by side along it.
		const away = Math.hypot(u / (u < 0 ? 1.75 : 1.9), 0.13) - 0.05;
		const slope = clamp(1 - away, 0, 1);
		const shoulder = (waveOf(seed + 1, u * 1.9 + 20) - 0.5) * 0.3 * Math.min(slope * 3, 1);
		// Bare rock is broken, and the woods lower down lie smooth on it.
		const teeth =
			(ridged(waveOf(seed + 2, u * 3.3 + 40)) - 0.5) * 0.2 +
			(ridged(waveOf(seed + 3, u * 8.3 + 80)) - 0.5) * 0.1 +
			(ridged(waveOf(seed + 4, u * 19 + 160)) - 0.5) * 0.05;
		const rise = slope ** 0.92 * (0.97 + shoulder) + teeth * slope ** 2 * (0.4 + roughness * 0.9);

		return slope <= 0 ? foot + 1 : Math.round(foot - tall * clamp(rise, 0, 1.2));
	});

/** A long wall of rock that keeps its height: broad summits side by side, and low saddles between. */
const ridgeTops = (columns: number, { x, foot, tall, seed, roughness }: ILong) =>
	Int16Array.from({ length: columns }, (_, at) => {
		const u = (at - x) / tall;
		const whole = 0.84 + 0.05 * Math.exp(-((u / 1.3) ** 2));
		const long = (waveOf(seed + 1, u * 0.5 + 20) - 0.5) * 0.1;
		const summits = (ridged(waveOf(seed + 2, u * 1.35 + 40)) - 0.5) * 0.22;
		const teeth =
			(ridged(waveOf(seed + 3, u * 4.1 + 80)) - 0.5) * 0.07 +
			(ridged(waveOf(seed + 4, u * 11 + 160)) - 0.5) * 0.045;

		return Math.round(
			foot - tall * clamp(whole + long + summits + teeth * (0.4 + roughness), 0.2, 1.15),
		);
	});

/** A steep summit and the lower ones on its long shoulders: where each is, how high, and how steep. */
const HORNS = [
	{ at: 0, high: 1, left: 1.02, right: 0.8 },
	{ at: 0.66, high: 0.6, left: 0.8, right: 0.62 },
	{ at: -0.62, high: 0.5, left: 0.66, right: 0.8 },
	{ at: 1.3, high: 0.4, left: 0.6, right: 0.42 },
	{ at: -1.25, high: 0.3, left: 0.36, right: 0.6 },
];

/** Which of its summits a column belongs to, and how high the mountain is there. */
const hornAt = (u: number, seed: number) =>
	HORNS.map((one, i) => {
		const at = one.at === 0 ? 0 : one.at + (chanceOf(seed + 6, i) - 0.5) * 0.24;
		const most = one.at === 0 ? 1 : one.high * (0.85 + chanceOf(seed + 7, i) * 0.3);

		return { at, most, rise: most - Math.abs(u - at) ** 0.86 * (u < at ? one.left : one.right) };
	}).reduce((best, one) => (one.rise > best.rise ? one : best));

const summitTops = (columns: number, { x, foot, tall, seed, roughness, turn = 1 }: ILong) =>
	Int16Array.from({ length: columns }, (_, at) => {
		const u = ((at - x) / tall) * turn;
		const { rise } = hornAt(u, seed);
		const teeth =
			(ridged(waveOf(seed + 2, u * 3.3 + 40)) - 0.6) * 0.1 +
			(ridged(waveOf(seed + 3, u * 8.3 + 80)) - 0.6) * 0.07 +
			(ridged(waveOf(seed + 4, u * 19 + 160)) - 0.6) * 0.04;
		const own = rise + teeth * (0.5 + roughness * 0.8) * clamp(rise * 4, 0, 1);

		return rise <= 0 ? foot + 1 : Math.round(foot - tall * clamp(own, 0, 1.05));
	});

export type TRangeForm = "crags" | "massif" | "ridge" | "summit";

const TOPS: Record<TRangeForm, (columns: number, range: ILong) => Int16Array> = {
	crags: rangeTops,
	massif: massifTops,
	ridge: ridgeTops,
	summit: summitTops,
};

/** What a place on a mountain is once its rock's tones are used up: snow in the light, or in shade. */
const SNOW = 7;

/** Lone pixels given to what's round them, so rock is planes and not noise. */
const cleaned = (map: Uint8Array, wide: number, rows: number) => {
	for (let y = 1; y < rows - 1; y++) {
		for (let x = 1; x < wide - 1; x++) {
			const at = y * wide + x;
			const own = map[at];
			const [l, r, u, d] = [map[at - 1], map[at + 1], map[at - wide], map[at + wide]];
			const isAtEdge = own === 0 || l === 0 || r === 0 || u === 0 || d === 0;
			const alike = +(l === own) + +(r === own) + +(u === own) + +(d === own);

			if (!isAtEdge && alike < 2) {
				map[at] = l === r ? l : u;
			}
		}
	}
};

/** A rugged range: buttresses and gullies lit from one side, snow left in the gullies. */
export const paintRange = (scene: IScene, range: ILong, form: TRangeForm) => {
	const isMassif = form === "massif";
	const isSummit = form === "summit";
	/** The two that snow lies on in its own light and shade, with the wood in points up their ribs. */
	const isFine = form === "ridge" || isSummit;
	const { screen, columns, rows, options } = scene;
	const { x: middle, foot, tall, seed, depth, roughness, turn = 1 } = range;
	const { snowCover, growth } = options.pixelLand;
	const tops = TOPS[form](columns, range);
	const first = Math.max(
		tops.reduce((least, top) => Math.min(least, top), foot),
		0,
	);
	// Down to the water, whatever stands in front of it.
	const high = Math.max(Math.min(scene.horizon, rows - 1) - first + 1, 0);
	// How far each place stands out: ribs of rock that run down and fan out, smaller on larger.
	const wide = columns + 2;
	const rock = new Float32Array(wide * (high + 1));
	const [leans, ribs, folds, cracks, chips] = [20, 21, 22, 23, 24].map((i) => bumpsField(seed + i));
	const fans = Float64Array.from(
		{ length: wide },
		(_, i) => (waveOf(seed + 19, ((i - 1) / tall) * 1.4) - 0.5) * (isFine ? 0.8 : 1.5),
	);
	const horns = Array.from({ length: isSummit ? wide : 0 }, (_, i) => {
		const u = ((i - 1 - middle) / tall) * turn;

		return { ...hornAt(u, seed), u };
	});
	/** How far below its own summit a place is. */
	const underHorn = (i: number, row: number) =>
		Math.max(horns[i].most - (foot - first - row) / tall, 0);

	for (let row = 0; row <= high; row++) {
		for (let i = 0; i < wide; i++) {
			const u = (i - 1) / tall;
			const v = (first + row - tops[clamp(i - 1, 0, columns - 1)]) / tall;
			// They spread as they come down, one way from one summit and the other from the next.
			const fan = fans[i] * v;
			// On a summit they all come down from its top.
			const from = isSummit
				? horns[i].at + ((horns[i].u - horns[i].at) / (0.34 + underHorn(i, row))) * 0.72
				: u + fan;
			const lean = from + (leans(u * 2.2, v * 2.6) - 0.5) * (isFine ? 0.24 : 0.4);
			rock[row * wide + i] =
				ridged(ribs(lean * 3.1, v * 2.1)) +
				ridged(folds(lean * 7.3 + 9, v * 4.6)) * 0.55 +
				ridged(cracks(lean * 15 + 9, v * 11)) * (0.14 + roughness * 0.2) +
				ridged(chips(lean * 29 + 9, v * 23)) * (0.03 + roughness * 0.1);
		}
	}

	const map = new Uint8Array(columns * high);
	/** From a height on, first in the hollows and at last on all but the steepest ribs. */
	const snowLine = lerp(1.02, 0.1, snowCover);
	const snowOn = (up: number, out: number, patch: number) =>
		snowCover > 0 &&
		Math.min((up - snowLine) * 1.5, 0.42) + (1 - out) * 0.75 + (patch - 0.5) * 0.5 > 0.1;
	/** Its light side, its shaded one, and the blue of its deepest folds. */
	const snowTone = (tilt: number) => (tilt > -0.1 ? SNOW : tilt > -0.75 ? SNOW + 1 : SNOW + 2);
	const slant = tall * 0.021;
	const [broads, streaks, lines] = [30, 34, 40].map((i) => bumpsField(seed + i));

	for (let x = 0; x < columns; x++) {
		const light = lightAt(scene, x);
		const patch = waveOf(seed + 33, (x / tall) * 2.1);

		for (let row = Math.max(tops[x] - first, 0); row < high && tops[x] <= foot; row++) {
			const at = row * wide + x + 1;
			const t = (first + row - tops[x]) / tall;
			const across = (rock[at + 1] - rock[at - 1]) * -light;
			const down = rock[at] - rock[Math.min(row + 1, high) * wide + x + 1];
			// Broad sides of the mountain lie in the light or out of it, as cloud goes over.
			const broad = broads((x / tall) * 1.3, t * 1.2) - 0.5;
			// A summit has two faces, with a crooked edge between them from its top down.
			let face = 0;

			if (isSummit) {
				const { at: top, u } = horns[x + 1];
				const under = underHorn(x + 1, row);
				const edge = top + (waveOf(seed + 35, under * 7) - 0.4) * 0.3 * Math.min(under * 2, 1);
				face = clamp((u - edge) * 9, -1, 1) * light * turn * clamp(1.3 - under, 0.35, 1);
			}

			let tone = 2.7 + across * slant * 12 + down * slant * 7 + broad * 1.5 + face * 0.95;
			// Beds of rock run across it, dipping a little.
			const bed = waveOf(seed + 31, t * 21 + (x / tall) * 2.2);
			tone += bed < 0.2 ? -0.7 : 0;
			tone = clamp(Math.round(tone), 1, 4);
			// It lies in the narrow gullies, a streak to each.
			const streak = ridged(streaks((x / tall) * 7 + t * 2.2, t * 1.6));
			const gully = streak > 0.99 - snowCover * 0.14 || (snowCover > 0.7 && rock[at] < 0.9);
			const isSnow =
				snowCover > 0 &&
				(!isMassif || (foot - first - row) / tall > 0.5) &&
				t > 0.06 &&
				t < 0.35 + snowCover * 0.9 &&
				patch > 0.92 - snowCover * 0.75;

			if (isFine) {
				map[row * columns + x] = snowOn((foot - first - row) / tall, rock[at], patch)
					? snowTone(across * slant * 12 + broad * 1.4 + face * 0.8)
					: tone + 1;
				continue;
			}

			map[row * columns + x] = gully && isSnow ? SNOW : tone + 1;
		}
	}

	cleaned(map, columns, high);
	const of = tonesAt(scene, depth, "rock");
	const green = tonesAt(scene, depth, "tree");
	const steps = screen.steps[SKY];
	// The air has colors of its own for land that has. The rest pales in drifts, up from its foot.
	const hazy =
		scene.palette.rampOf("rock", 0) === null
			? mistOver(scene, depth, inksAt(scene, depth, "rock"))
			: null;

	for (let row = 0; row < high; row++) {
		const y = first + row;
		const low = clamp(1 - (foot - y) / (tall * 0.75), 0, 1);
		const veil = Math.round(low ** 1.3 * options.pixelLand.mist * (1 - depth) * 12) / 8;

		for (let x = 0; x < columns; x++) {
			const own = map[row * columns + x];

			if (own === 0) {
				continue;
			}

			const drift = hazy?.(x, y, veil);

			if (drift) {
				screen.set(x, y, ...drift);
				continue;
			}

			// Wood climbs up out of the valley, along the ribs.
			const climb = (foot - y) / tall;
			const line =
				0.16 +
				growth * 0.3 +
				(lines((x / tall) * 3.4, climb * 3) - 0.5) * 0.5 +
				(isFine
					? (chanceOf(seed + 41, x) - 0.5) * 0.07 + (rock[row * wide + x + 1] - 1) * 0.12
					: 0);

			if (own < SNOW && climb < line && rock[row * wide + x + 1] > 0.55) {
				// Its folds show through the woods on one great mountain.
				screen.set(x, y, ...green(form !== "crags" ? own - 1 : own > 3 ? 2 : 1));
				continue;
			}

			if (own >= SNOW) {
				const isDim = chanceOf(seed, x >> 2, y >> 1) < 0.3;
				const shade = isFine ? own - SNOW : isDim ? 1 : 0;
				screen.set(x, y, SKY, Math.max(steps - shade, 0));
				continue;
			}

			screen.set(x, y, ...of(own - 1));
		}
	}
};

/** How far a hill reaches to either side, for how high it is. */
const HILL_REACH = 4.4;

export const hillTops = (columns: number, { x, foot, tall, seed, roughness }: ILong) =>
	Int16Array.from({ length: columns }, (_, at) => {
		const u = (at - x) / (tall * HILL_REACH);
		const rise = Math.max(1 - Math.abs(u) ** 1.7, 0) ** 1.25;
		const bump = (waveOf(seed + 1, u * 5 + 30) - 0.5) * 0.24 * roughness * (rise > 0 ? 1 : 0);

		return Math.round(foot - tall * clamp(rise * (1 + bump), 0, 1.2));
	});

/**
 * A hill covered in trees: row upon row of small spires, each lit on one side, in patches of sun
 * and of shade. Far off the rows are so close that it's no more than a nap on it.
 */
export const paintHill = (scene: IScene, hill: ILong, tree: number) => {
	const { screen, columns, options, unit } = scene;
	const { foot, tall, seed, depth } = hill;
	const { growth } = options.pixelLand;
	const tops = hillTops(columns, hill);
	const green = tonesAt(scene, depth, "tree");
	const bare = tonesAt(scene, depth, "ground");
	const first = tops.reduce((least, top) => Math.min(least, top), foot);
	const step = Math.max(tree * 0.42, 1.5);
	const sunAt = (x: number, y: number) =>
		bumpsOf(seed + 9, (x / unit) * 5.5, (y / unit) * 15) * 0.7 +
		bumpsOf(seed + 10, (x / unit) * 14, (y / unit) * 30) * 0.3;

	for (let x = 0; x < columns; x++) {
		for (let y = tops[x]; y <= Math.max(foot, scene.horizon); y++) {
			if (y >= 0 && tops[x] < foot) {
				screen.set(x, y, ...(growth > 0.12 ? green(1) : bare(sunAt(x, y) > 0.55 ? 3 : 2)));
			}
		}
	}

	if (growth <= 0.12) {
		return;
	}

	const each = Math.max(tree * 0.5, 2);

	for (let row = 0, y = first; y <= Math.max(foot, scene.horizon) + step; y += step, row++) {
		for (let i = -1; i * each < columns; i++) {
			const x = Math.round((i + 0.5 * (row % 2) + (chanceOf(seed, i, row) - 0.5) * 0.7) * each);
			const base = Math.round(y + (chanceOf(seed, i, row + 700) - 0.5) * step);

			if (x < 0 || x >= columns || base < tops[x] || base > scene.horizon || tops[x] >= foot) {
				continue;
			}

			const h = Math.max(Math.round(tree * (0.7 + chanceOf(seed, i, row + 900) * 0.6)), 2);
			const sun = sunAt(x, base);
			// Only what's near has the sun full on it; far off it's all one dark wood.
			const isInFront = chanceOf(seed, i, row + 1100) < 0.55;
			const lit = !isInFront ? 1 : (sun > 0.6 ? 3 : sun > 0.47 ? 2 : 1) + (depth > 0.47 ? 1 : 0);
			const light = lightAt(scene, x);

			for (let up = 0; up < h; up++) {
				const half = Math.floor(((h - up) / h) * tree * 0.24 + 0.4);

				for (let dx = -half; dx <= half; dx++) {
					const isLit = dx * light > 0 || (dx === 0 && up > h * 0.35);
					screen.set(x + dx, base - up, ...green(isLit ? lit : up < h * 0.25 || lit < 2 ? 0 : 1));
				}
			}
		}
	}

	// Haze gathers at its foot, before what's nearer.
	const veil = options.pixelLand.mist * (1 - depth) * tall * 0.3;

	for (let y = Math.round(foot - veil); y <= foot; y++) {
		for (let x = 0; x < columns; x++) {
			if (y >= tops[x] && (y - foot + veil) / veil > screen.threshold(x, y) * 1.6) {
				screen.set(x, y, ...green(2));
			}
		}
	}
};
