import { clamp, degToRad, lerp, TAU } from "#/lib/math";

import { type ILit, tonedBy, unitOf } from "./patternEngravingLight";
import {
	type ICut,
	type IHatch,
	isCrowdedOut,
	rankOf,
	smooth,
	softNoise,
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
	crests: ICut[];
	hides: THides;
	/** Where it begins at a place across the page. */
	topAt: (x: number) => number;
}

/** Where the sea begins, down the page. */
export const horizonOf = ({ box, variant, engraving }: TPatternOptions) =>
	variant === "sea" ? lerp(box.minY, box.maxY, engraving.horizon) : box.maxY;

/** How long a swell is for its size, and how high for its length, by how high up it's seen from. */
const LENGTH = 3.1;
const HEIGHT = 0.15;

/** How many rows of small waves lie from one distance to 2.7 times it far out, and how high. */
const FAR_ROWS = 3.6;
const FAR_HEIGHT = 0.2;

/** Its lines are numbered this much finer than they're drawn, for where a wave spreads them out. */
const FINER = 4;

export const seaOf = (
	options: TPatternOptions,
	lights: ILit[],
	inked: (dark: number) => number,
): ISea => {
	const { box, engraving, seed, size, flowShift } = options;
	const { folds, bend } = engraving;
	const unit = unitOf(box);
	const horizon = horizonOf(options);
	const tall = Math.max(box.maxY - horizon, 1);
	const middle = (box.minX + box.maxX) / 2;
	const focal = unit * 1.15;
	const toned = tonedBy(engraving);
	const swells = folds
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
	const heights = new Float32Array(count);
	const flatOf = (row: number) => (row + 0.5) * deep;
	// Where each swell strays and gathers changes slowly, so it's asked for at every few corners.
	const every = 4;
	const [slowWide, slowTall] = [
		Math.ceil((columns - 1) / every) + 2,
		Math.ceil((rows - 1) / every) + 2,
	];
	for (const { long, high, across, away, wander, laps, strays, groups, start } of swells) {
		const slowAt = (ask: (x: number, z: number) => number) =>
			Float32Array.from({ length: slowWide * slowTall }, (_, k) => {
				const flat = flatOf(Math.floor(k / slowWide) * every);
				const x = (box.minX + (k % slowWide) * every * wide - middle) / flat;
				return ask(x / long, focal / flat / long);
			});
		const stray = slowAt((x, z) => strays(x * 0.42, z * 0.5) * wander * 0.95);
		const group = slowAt((x, z) => 0.6 + 0.62 * groups(x * 0.5 + 9, z * 0.75));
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
				const turn = TAU * (x * across + z * away + even(stray) + laps * flowShift) + start;
				// Steeper on the side it runs to, narrow at the top and flat in the trough.
				const lean = turn - 0.42 * Math.sin(turn);
				heights[row * columns + column] +=
					high * shown * Math.max(even(group), 0.05) * (Math.exp(1.5 * (Math.cos(lean) - 1)) - 0.3);
			}
		}
	}
	// Beyond where a swell can still be drawn as it is, small ones that keep step with the distance.
	const longest = swells.reduce((most, { long }) => Math.max(most, long), 0);
	const farStrays = softNoise(seed * 17 + 6);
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
			const x = (box.minX + column * wide - middle) / flat;
			const turn = TAU * (away * FAR_ROWS + farStrays(x * 0.32, away * 2.6) * 1.5 - flowShift);
			const lean = turn + 0.42 * Math.sin(turn);
			heights[row * columns + column] +=
				high *
				(0.55 + 0.6 * farStrays(x * 0.45 + 30, away * 5)) *
				(Math.exp(1.5 * (Math.cos(lean) - 1)) - 0.3);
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
	const [n1, n2, n3] = [3, 4, 5].map((k) => softNoise(seed * 17 + k));
	const suns = lights.map(({ x, y, strength }) => {
		const [sx, sy] = [(x - middle) / focal, Math.max(horizon - y, tall * 0.02) / focal];
		const long = Math.hypot(sx, sy, 1);
		return { x: sx / long, y: sy / long, z: 1 / long, strength };
	});
	const darks = new Float32Array(count);
	for (let row = 0; row < rows; row++) {
		const flat = flatOf(row);
		const z = focal / flat;
		const [up, low] = [Math.max(row - 1, 0), Math.min(row + 1, rows - 1)];
		for (let column = 0; column < columns; column++) {
			const k = row * columns + column;
			if (places[k] > fronts[k] + deep * 4) {
				continue;
			}
			const [left, right] = [Math.max(column - 1, 0), Math.min(column + 1, columns - 1)];
			const x = (box.minX + column * wide - middle) / flat;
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
			// Ripples lie wide and low, and never finer than can be drawn however far off they are.
			const near = flat / tall;
			const beside = (box.minX + column * wide - middle) / (flat + tall * 0.24);
			const beyond = Math.log(near + 0.24);
			const rippled =
				n1(beside * 4.4 + 3, beyond * 19) * 0.6 + n2(beside * 10, beyond * 43 + 4) * 0.5;
			const raised = highest > 0 ? heights[k] / highest : 0;
			// The side towards whoever looks shows the deep; the other mirrors the sky.
			let dark =
				0.38 +
				clamp(away * 1.35, -0.26, 0.6) +
				rippled * 0.1 -
				clamp(raised, -0.2, 1) * 0.1 +
				0.2 * Math.exp(-near * 16);
			const back = Math.hypot(x, 1, z);
			let sparkle = 0;
			for (const sun of suns) {
				// Which way the water has to face to send the light on to whoever looks.
				const [hx, hy, hz] = [sun.x - x / back, sun.y + 1 / back, sun.z - z / back];
				const offX = (aside + hx / hy) / 0.24;
				const offZ = (away + hz / hy) / 0.4;
				const sent = Math.exp(-(offX * offX + offZ * offZ));
				// Broken by every ripple, the more so the farther to the side.
				sparkle = Math.max(
					sparkle,
					smooth((sent * 1.7 - 0.75 + rippled * 0.75) / 0.45) * smooth(sent * 5) * sun.strength,
				);
				dark -= clamp(-(aside * sun.x) * 0.9, -0.15, 0.25) * sun.strength;
			}
			// Lines run all through it but where it sparkles or breaks.
			dark = Math.max(dark, 0.2) - sparkle;
			// Some of the higher tops break into foam, which runs down their faces in ragged streaks.
			const breaks = (raised - 0.42) * 2.4 + n3(x * 1.3, z * 0.9 + 8) * 0.5;
			const ragged = n2(beside * 9 + 9, beyond * 24) * 0.5 + n1(beside * 21, beyond * 52) * 0.35;
			dark -= smooth((breaks + ragged * 0.8) / 0.3) * 0.75 * smooth(near * 4 - 0.3);
			darks[k] = inked(toned(clamp(dark, 0, 1)));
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
			let line = Math.ceil(Math.min(...levels) / apart);
			line * apart <= Math.max(...levels);
			line++
		) {
			const level = line * apart;
			// Only where the water spreads it out enough for it to be drawn at all.
			const least = hatch.spacing / (apart * 2 ** (rankOf(line) + 1));
			let xs: number[] = [];
			let ys: number[] = [];
			let widths: number[] = [];
			let depths: number[] = [];
			let alongs: number[] = [];
			let wholes: number[] = [];
			const end = () => {
				if (xs.length > 1) {
					onCut({ line, xs, ys, widths, depths, alongs, wholes });
				}
				[xs, ys, widths] = [[], [], []];
				[depths, alongs, wholes] = [[], [], []];
			};
			const [from, to] =
				Math.abs(s) < 1e-6
					? [0, right / c]
					: [
							Math.max((0 + level * s) / c, Math.min(-level * c, bottom - level * c) / s),
							Math.min((right + level * s) / c, Math.max(-level * c, bottom - level * c) / s),
						];
			const last = Math.max(from, to);
			for (let far = Math.min(from, to); far < last + step; far += step) {
				const run = Math.min(far, last);
				const x = run * c - level * s;
				const plain = level * c + run * s;
				if (spreads[clamp(Math.round(plain / deep), 0, rows - 1)] < least) {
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
				xs.push(x + box.minX);
				ys.push(y);
				depths.push(flat);
				alongs.push(run);
				widths.push(isOut ? 0 : widthAt(hatch, line, between, dark));
				wholes.push(isOut ? 1 : wholeAt(hatch, dark));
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
const crestsOf = ({ places, fronts, columns, rows, wide, deep, minX }: IWater): ICut[] => {
	type TChain = Required<Pick<ICut, "xs" | "ys" | "widths" | "depths">>;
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
			const y = here - (bent > 0 ? (behind - before) ** 2 / (8 * bent) : 0);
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
