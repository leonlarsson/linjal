import { keptByKey } from "#/lib/maps";
import { clamp, degToRad, lerp, TAU } from "#/lib/math";

import { type ILit, tonedBy, unitOf } from "./patternEngravingLight";
import {
	cutTo,
	HAIR,
	type IHatch,
	type ILine,
	isCrowdedOut,
	newCut,
	rankOf,
	smooth,
	softNoise,
	spanWithin,
	startCut,
	type THides,
	type TOnCut,
	wholeAt,
	widthAt,
} from "./patternEngravingLines";
import { type TPatternOptions, throwOfId } from "./patternParts";

/**
 * An engraving's sea: swells that run over each other on a plane seen from a little above it, out
 * to the horizon. A place on it is named by where it would be on the page were the water flat
 * (`flat`, down the page), which says how far off it is; its height moves it straight up from there.
 * So lines level on flat water lie on the waves as they are, and what's behind a crest is found by
 * looking down the page from the nearest water to the farthest.
 */

export interface ISea {
	/** Its lines, an angle (radians) from level. Their depth is where they'd be on flat water. */
	cut: (hatch: IHatch, angle: number, onCut: TOnCut) => void;
	/** The tops of its waves, wherever they stand before what's behind them. */
	crests: ILine[];
	hides: THides;
	/** Where it begins at a place across the page. */
	topAt: (x: number) => number;
}

const seaCut = newCut();

/** Where the sea begins, down the page. */
export const horizonOf = ({ box, variant, engraving }: TPatternOptions) =>
	variant === "sea" ? lerp(box.minY, box.maxY, engraving.horizon) : box.maxY;

/** How long a swell is for its size, and how high for its length, by how high up it's seen from. */
const LENGTH = 3.1;
const HEIGHT = 0.15;

/** How many rows of small waves lie from one distance to 2.7 times it far out, and how high. */
const FAR_ROWS = 3.6;
const FAR_HEIGHT = 0.2;

/** The least ink there is on it, by day and by night, and the most by night but for a light's path. */
const LEAST = 0.2;
const LEAST_AT_NIGHT = 0.28;
const MOST_AT_NIGHT = 0.42;

/** Its lines are numbered this much finer than they're drawn, for where a wave spreads them out. */
const FINER = 4;

/**
 * The water's own course, whatever time it is: how each of its swells strays and gathers, how its
 * ripples lie and where they catch the light, at each corner of the grid it's measured by.
 */
const freshWaterOf = ({ box, engraving, seed, size, ...rest }: TPatternOptions) => {
	const unit = unitOf(box);
	const horizon = horizonOf({ box, engraving, seed, size, ...rest });
	const tall = Math.max(box.maxY - horizon, 1);
	const middle = (box.minX + box.maxX) / 2;
	const focal = unit * 1.15;
	const swells = engraving.folds
		.filter(({ depth }) => depth > 0)
		.map(({ id, angle, size: own, depth, wander }) => {
			const start = seed * 17 + throwOfId(id) * 101;
			const long = own * LENGTH;

			return {
				long,
				high: depth * long * HEIGHT,
				across: Math.sin(degToRad(angle)) / long,
				away: Math.cos(degToRad(angle)) / long,
				wander,
				// Shorter ones pass faster.
				laps: long > LENGTH * 0.4 ? 1 : 2,
				strays: softNoise(start + 1),
				groups: softNoise(start + 2),
				start: start * 0.37,
			};
		});
	const highest = swells.reduce((sum, { high }) => sum + high, 0);
	// Measured in columns across the page and in rows down the flat water, on past the page's
	// bottom as far as a crest there could rise into it.
	const [wide, deep] = [clamp(size * 0.9, 3, 40), clamp(size * 0.5, 2.5, 30)];
	const columns = Math.ceil((box.maxX - box.minX) / wide) + 1;
	const rows = Math.ceil(tall / Math.max(1 - highest * 0.8, 0.4) / deep) + 1;
	const count = columns * rows;
	const flatOf = (row: number) => (row + 0.5) * deep;
	// Where each swell strays and gathers changes slowly, so it's asked for at every few corners.
	const every = 4;
	const [slowWide, slowTall] = [
		Math.ceil((columns - 1) / every) + 2,
		Math.ceil((rows - 1) / every) + 2,
	];
	/** For each swell, and then the small ones far out, how far through it each place is and how high. */
	const waves: IWave[] = swells.map(
		({ long, high, across, away, wander, laps, strays, groups, start }) => {
			const slowAt = (ask: (x: number, z: number) => number) =>
				Float32Array.from({ length: slowWide * slowTall }, (_, k) => {
					const flat = flatOf(Math.floor(k / slowWide) * every);
					const x = (box.minX + (k % slowWide) * every * wide - middle) / flat;

					return ask(x / long, focal / flat / long);
				});
			const stray = slowAt((x, z) => strays(x * 0.42, z * 0.5) * wander * 0.95);
			const group = slowAt((x, z) => 0.6 + 0.62 * groups(x * 0.5 + 9, z * 0.75));
			const through = new Float64Array(count);
			const highs = new Float64Array(count);

			for (let row = 0; row < rows; row++) {
				const flat = flatOf(row);
				const z = focal / flat;
				// So far off that it's finer than a line, it's flat.
				const shown = smooth(((long * flat * flat) / focal / size - 0.7) / 2.4);

				if (shown === 0) {
					continue;
				}

				const j = Math.floor(row / every);
				const ty = row / every - j;

				for (let column = 0; column < columns; column++) {
					const i = Math.floor(column / every);
					const tx = column / every - i;
					const k = j * slowWide + i;
					const even = (of: Float32Array) => {
						const top = of[k] + (of[k + 1] - of[k]) * tx;
						const low = of[k + slowWide] + (of[k + slowWide + 1] - of[k + slowWide]) * tx;

						return top + (low - top) * ty;
					};
					const x = (box.minX + column * wide - middle) / flat;
					through[row * columns + column] = x * across + z * away + even(stray);
					highs[row * columns + column] = high * shown * Math.max(even(group), 0.05);
				}
			}

			return { through, highs, laps, start, leans: -0.42 };
		},
	);
	// Beyond where a swell can still be drawn as it is, small ones that keep step with the distance.
	const longest = swells.reduce((most, { long }) => Math.max(most, long), 0);
	const farStrays = softNoise(seed * 17 + 6);
	const farOut: IWave = {
		through: new Float64Array(count),
		highs: new Float64Array(count),
		laps: -1,
		start: 0,
		leans: 0.42,
	};

	for (let row = 0; row < rows && longest > 0; row++) {
		const flat = flatOf(row);
		const seen = (longest * flat * flat) / focal / size;
		const high =
			FAR_HEIGHT *
			smooth((flat / size - 1.5) / 4) *
			(1 - smooth((seen - 1) / 3)) *
			Math.min(highest * 2, 1);

		if (high <= 0) {
			continue;
		}

		const away = Math.log(flat / tall);

		for (let column = 0; column < columns; column++) {
			const k = row * columns + column;
			const x = (box.minX + column * wide - middle) / flat;
			farOut.through[k] = away * FAR_ROWS + farStrays(x * 0.32, away * 2.6) * 1.5;
			farOut.highs[k] = high * (0.55 + 0.6 * farStrays(x * 0.45 + 30, away * 5));
		}
	}

	waves.push(farOut);
	const [n1, n2, n3] = [3, 4, 5].map((k) => softNoise(seed * 17 + k));
	/** How much darker the ripples make a place, how much light they catch, how much a crest lets by. */
	const ripples = new Float64Array(count);
	const glints = new Float64Array(count);
	const clears = new Float64Array(count);

	for (let row = 0; row < rows; row++) {
		const flat = flatOf(row);
		const near = flat / tall;
		const beyond = Math.log(near + 0.24);

		for (let column = 0; column < columns; column++) {
			const k = row * columns + column;
			const across = box.minX + column * wide;
			// Ripples lie wide and low, and never finer than can be drawn however far off they are.
			const beside = (across - middle) / (flat + tall * 0.24);
			const rippled =
				n1(beside * 3.2 + 3, beyond * 19) * 0.6 + n2(beside * 7, beyond * 40 + 4) * 0.4;
			ripples[k] = rippled * 0.1 * (1 - near * 0.7);
			glints[k] = n2(beside * 5 + 20, beyond * 44) + n1(beside * 13, beyond * 70 + 9) * 0.45;
			clears[k] = 0.24 + 0.14 * n3(((across - middle) / flat) * 0.9, focal / flat + 8);
		}
	}

	return { waves, highest, wide, deep, columns, rows, ripples, glints, clears };
};

/** Waves of one sort, at each corner of the grid. */
interface IWave {
	/** How far through a wave the place is before any has passed, in waves, and how high it is there. */
	through: Float64Array;
	highs: Float64Array;
	/** How many pass while the picture flows round once, and where they start. */
	laps: number;
	start: number;
	/** How much steeper they are on one side. */
	leans: number;
}

/** What stands still of a sea is worked out once, for a few pictures at a time. */
const keptWater = keptByKey<ReturnType<typeof freshWaterOf>>(3);

export const seaOf = (options: TPatternOptions, lights: ILit[], isPale: boolean): ISea => {
	const { box, engraving, seed, size, flowShift } = options;
	const { bend } = engraving;
	const unit = unitOf(box);
	const horizon = horizonOf(options);
	const tall = Math.max(box.maxY - horizon, 1);
	const middle = (box.minX + box.maxX) / 2;
	const focal = unit * 1.15;
	const toned = tonedBy(engraving);
	const waterBy = JSON.stringify([box, horizon, engraving.folds, seed, size]);
	const water = keptWater(waterBy, () => freshWaterOf(options));
	const { waves, highest, wide, deep, columns, rows, ripples, glints, clears } = water;
	const count = columns * rows;
	const heights = new Float32Array(count);
	const flatOf = (row: number) => (row + 0.5) * deep;

	for (const { through, highs, laps, start, leans } of waves) {
		const passed = laps * flowShift;

		for (let k = 0; k < count; k++) {
			if (highs[k] === 0) {
				continue;
			}

			const turn = TAU * (through[k] + passed) + start;
			// Steeper on the side it runs to, narrow at the top and flat in the trough.
			const lean = turn + leans * Math.sin(turn);
			heights[k] += highs[k] * (Math.exp(1.5 * (Math.cos(lean) - 1)) - 0.3);
		}
	}

	/** Where each corner is on the page, and the highest that nearer water stands before it. */
	const places = new Float32Array(count);
	const fronts = new Float32Array(count);

	for (let row = rows - 1; row >= 0; row--) {
		const flat = flatOf(row);

		for (let column = 0; column < columns; column++) {
			const k = row * columns + column;
			places[k] = horizon + flat * (1 - heights[k]);
			// Not the water right by it, which it would else be hidden by.
			fronts[k] =
				row + 2 < rows
					? Math.min(fronts[k + columns], places[k + 2 * columns])
					: Number.POSITIVE_INFINITY;
		}
	}

	const widestAt = new Float32Array(rows);

	for (let k = 0; k < count; k++) {
		fronts[k] = Math.min(fronts[k], box.maxY + tall);

		if (k + columns < count) {
			const row = Math.floor(k / columns);
			widestAt[row] = Math.max(widestAt[row], (places[k + columns] - places[k]) / deep);
		}
	}

	const darks = new Float32Array(count);

	for (let row = 0; row < rows; row++) {
		const flat = flatOf(row);
		const [up, low] = [Math.max(row - 1, 0), Math.min(row + 1, rows - 1)];
		const near = flat / tall;
		const nearby = 0.16 * Math.exp(-near * 16);
		// How far a light's path reaches to each side here: it widens towards whoever looks.
		const reach = unit * (0.026 + (isPale ? 0.15 : 0.12) * near ** 1.2);

		for (let column = 0; column < columns; column++) {
			const k = row * columns + column;

			if (places[k] > fronts[k] + deep * 4) {
				continue;
			}

			const [left, right] = [Math.max(column - 1, 0), Math.min(column + 1, columns - 1)];
			const across = box.minX + column * wide;
			const x = (across - middle) / flat;
			// How it slopes on the water itself, to the right and away.
			const aside =
				((heights[row * columns + right] - heights[row * columns + left]) /
					((right - left) * wide || 1)) *
				flat;
			const away =
				-(
					((heights[low * columns + column] - heights[up * columns + column]) /
						((low - up) * deep)) *
						flat *
						flat +
					aside * x * flat
				) / focal;
			const raised = highest > 0 ? clamp(heights[k] / highest, -0.3, 1) : 0;
			const facing = clamp(away * 1.3, -0.22, 0.46);
			// The side towards whoever looks shows the deep; the other mirrors the sky, and what
			// stands highest lets the light through, in some places more than in others.
			let dark =
				0.38 +
				facing +
				ripples[k] +
				nearby -
				smooth((raised - 0.22) / 0.6) * clears[k] -
				raised * 0.06;
			let path = 0;

			for (const sun of lights) {
				dark -= clamp(((sun.x - across) / focal) * aside * 0.6, -0.12, 0.12) * sun.strength;
				// Drawn aside by every slope and broken by every ripple, the more so at its sides.
				const off = Math.abs((across - sun.x) / reach + aside * 1.6);
				const sent = 1.05 - off + glints[k] * (0.55 + 0.45 * off) - Math.max(facing, 0) * 0.9;
				path = Math.max(path, smooth(sent / 0.6) * Math.min(sun.strength, 1));
			}

			const ink = toned(clamp(dark, 0, 1));
			// Its lines run on all over it, hairs at the least, and stop nowhere but in the light.
			const kept = isPale
				? clamp(1.04 - ink, LEAST_AT_NIGHT, MOST_AT_NIGHT)
				: Math.max(ink, LEAST * (1 - clamp(engraving.brightness, 0, 1)));
			darks[k] = lerp(kept, isPale ? 0.96 : 0.1, path);
		}
	}

	/** The square of the grid a place is in, across the page and down the flat water, and where. */
	let corner = 0;
	let tx = 0;
	let ty = 0;
	const lookAt = (x: number, flat: number) => {
		const gx = clamp(x / wide, 0, columns - 1.001);
		const gy = clamp(flat / deep - 0.5, 0, rows - 1.001);
		const i = Math.floor(gx);
		const j = Math.floor(gy);
		tx = gx - i;
		ty = gy - j;
		corner = j * columns + i;
	};
	const evenedBy = (of: Float32Array) => {
		const top = of[corner] + (of[corner + 1] - of[corner]) * tx;
		const low = of[corner + columns] + (of[corner + columns + 1] - of[corner + columns]) * tx;

		return top + (low - top) * ty;
	};
	const slopeDown = (of: Float32Array) =>
		((of[corner + columns] - of[corner]) * (1 - tx) +
			(of[corner + columns + 1] - of[corner + 1]) * tx) /
		deep;
	const slopeAcross = (of: Float32Array) =>
		((of[corner + 1] - of[corner]) * (1 - ty) +
			(of[corner + columns + 1] - of[corner + columns]) * ty) /
		wide;
	const evenAt = (of: Float32Array, x: number, flat: number) => {
		lookAt(x - box.minX, flat);

		return evenedBy(of);
	};
	/** How much more room there is between lines anywhere at a distance than on flat water. */
	const spreads = new Float32Array(rows);

	for (let row = 0; row < rows; row++) {
		// Round it as far as a line is drawn up a wave.
		const off = 2 + Math.ceil(row * 0.06);

		for (let at = Math.max(row - off, 0); at < Math.min(row + off, rows - 1); at++) {
			spreads[row] = Math.max(spreads[row], widestAt[at]);
		}
	}

	const hides: THides = (x, y, flat) => y - evenAt(fronts, x, flat);
	const cut = (hatch: IHatch, angle: number, onCut: TOnCut) => {
		const [c, s] = [Math.cos(angle), Math.sin(angle)];
		const apart = hatch.spacing / FINER;
		const right = box.maxX - box.minX;
		const bottom = flatOf(rows - 1);
		// Named from the horizon's middle, whatever the box, so lines stay where they are.
		const levels = [0, right].flatMap((x) => [0, bottom].map((flat) => flat * c - x * s));
		const step = 9;

		for (
			let line = Math.ceil(Math.min(...levels) / apart - HAIR);
			line * apart <= Math.max(...levels) + HAIR;
			line++
		) {
			const level = line * apart;
			// Only where the water spreads it out enough for it to be drawn at all.
			const least = hatch.spacing / (apart * 2 ** (rankOf(line) + 1));
			startCut(seaCut, line);
			const end = () => {
				onCut(seaCut);
				startCut(seaCut, line);
			};
			const [from, last] = spanWithin([
				[-level * s, c, 0, right],
				[level * c, s, 0, bottom],
			]);

			for (let far = from; from <= last && far < last + step - HAIR; far += step) {
				const run = Math.min(far, last);
				const x = run * c - level * s;
				const plain = level * c + run * s;

				if (spreads[clamp(Math.round(plain / deep + HAIR), 0, rows - 1)] < least - HAIR) {
					end();
					continue;
				}

				lookAt(x, plain);

				if (evenedBy(darks) < hatch.startsAt - 0.15) {
					end();
					continue;
				}

				// Drawn up the waves a little beyond where it'd lie level.
				const flat = clamp(plain * (1 - (bend - 0.55) * 0.5 * evenedBy(heights)), deep / 2, bottom);
				lookAt(x, flat);
				const y = evenedBy(places);
				const falls = slopeDown(places);
				const slope = slopeAcross(places);
				const between = (Math.abs(falls) * apart) / Math.hypot(c, slope * c + falls * s);
				const isOut = falls <= 0 || isCrowdedOut(hatch.spacing, line, between);
				// What crosses the water's own lines is laid only where it's seen from high enough.
				const seen = Math.abs(s) < 0.2 ? 1 : smooth((falls - 0.35) / 0.5);
				const dark = isOut ? 0 : evenedBy(darks) * seen;
				const width = isOut ? 0 : widthAt(hatch, line, between, dark);
				cutTo(seaCut, x + box.minX, y, width, flat, run, isOut ? 1 : wholeAt(hatch, dark));
			}

			end();
		}
	};

	return {
		cut,
		crests: crestsOf({ places, fronts, columns, rows, wide, deep, minX: box.minX }),
		hides,
		topAt: (x) => Math.min(evenAt(places, x, deep), evenAt(fronts, x, deep)),
	};
};

interface IWater {
	places: Float32Array;
	fronts: Float32Array;
	columns: number;
	rows: number;
	wide: number;
	deep: number;
	minX: number;
}

/**
 * Where the water turns out of sight: in each column its highest places with something hidden
 * behind them, joined to those beside them. As wide as there's much behind it (0 to 1), so one
 * grows from nothing as a wave comes to stand before another.
 */
const crestsOf = ({ places, fronts, columns, rows, wide, deep, minX }: IWater): ILine[] => {
	type TChain = Required<ILine>;
	const done: TChain[] = [];
	let open: TChain[] = [];

	for (let column = 0; column < columns; column++) {
		const next: TChain[] = [];
		const left = new Set(open);

		for (let row = rows - 2; row > 0; row--) {
			const k = row * columns + column;
			const [before, here, behind] = [places[k + columns], places[k], places[k - columns]];

			if (here > before || here >= behind || here > fronts[k] + 0.5) {
				continue;
			}

			// How far on the next water in sight is.
			let hidden = 1;

			while (row - hidden > 0 && places[k - hidden * columns] > here) {
				hidden++;
			}

			const bent = before + behind - 2 * here;
			const off = bent > 0 ? (0.5 * (behind - before)) / bent : 0;
			const flat = (row + 0.5 + off) * deep;
			const y = here - (bent > 0 ? ((behind - before) * (behind - before)) / (8 * bent) : 0);
			const width = smooth(((hidden - 1) * deep) / (4 + flat * 0.08));
			let chain: TChain | null = null;
			let least = 2 + wide * 0.6;

			for (const one of left) {
				const away =
					Math.abs((one.ys.at(-1) ?? 0) - y) + Math.abs((one.depths.at(-1) ?? 0) - flat) * 0.12;

				if (away < least) {
					[least, chain] = [away, one];
				}
			}

			if (chain) {
				left.delete(chain);
			} else {
				chain = { xs: [], ys: [], widths: [], depths: [] };
			}

			chain.xs.push(minX + column * wide);
			chain.ys.push(y);
			chain.widths.push(width);
			chain.depths.push(flat);
			next.push(chain);
		}

		done.push(...left);
		open = next;
	}

	// Each drawn out to nothing where it begins and ends within the page.
	return [...done, ...open]
		.filter(({ xs }) => xs.length > 3)
		.map((chain) => {
			const last = chain.xs.length - 1;
			const isCut = [chain.xs[0] > minX + wide, chain.xs[last] < minX + (columns - 2) * wide];

			return {
				...chain,
				widths: chain.widths.map(
					(width, i) =>
						width * (isCut[0] ? smooth(i / 4) : 1) * (isCut[1] ? smooth((last - i) / 4) : 1),
				),
			};
		});
};
