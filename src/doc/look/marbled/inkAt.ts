import type { TMarbledPaint } from "#/doc/schema/marbled";
import { clamp, lerp, TAU } from "#/lib/math";

import { BLUNT, FELT, INK_NUMBERS, INK_STEP, packInk, sheetOf, type TInkSheet } from "./packInk";

/**
 * The color of a marbled sheet at one place, worked out just as the graphics card does it.
 * It's for where there's none: a look over the whole picture, a check, an old browser.
 */

/** How thick the edge of a hollow ink is, in units. */
export const HOLLOW_LINE = 0.005;

/** A place on its way back, and how it moves as the one looked at goes right and down. */
interface IPlace {
	x: number;
	y: number;
	xx: number;
	yx: number;
	xy: number;
	yy: number;
}

const undoStep = (at: IPlace, n: Float32Array, i: number) => {
	const kind = n[i];
	const [a, b, c, d, e, f] = [n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5], n[i + 6]];
	/** Moves it by a map whose own changes are known. */
	const move = (x: number, y: number, m: [number, number, number, number]) => {
		const [xx, yx, xy, yy] = [at.xx, at.yx, at.xy, at.yy];
		at.x = x;
		at.y = y;
		at.xx = m[0] * xx + m[1] * yx;
		at.yx = m[2] * xx + m[3] * yx;
		at.xy = m[0] * xy + m[1] * yy;
		at.yy = m[2] * xy + m[3] * yy;
	};
	/** Moves it along a way, by as much as how far across it lies says. */
	const slide = (by: number, slope: number) =>
		move(at.x + a * by, at.y + b * by, [
			1 - a * b * slope,
			a * a * slope,
			-b * b * slope,
			1 + a * b * slope,
		]);
	const across = a * at.y - b * at.x;

	if (kind === INK_STEP.ripple) {
		const turn = TAU * (across / d + e);
		slide(c * Math.sin(turn), ((c * TAU) / d) * Math.cos(turn));

		return;
	}

	if (kind === INK_STEP.comb) {
		const teeth = (across - d) / c;
		const h = (teeth - Math.floor(teeth) - 0.5) * 2;
		const isLoose = f < 0.02;
		const most = isLoose ? 1 : Math.cosh(f) - 1;
		const share = isLoose ? h * h : (Math.cosh(f * h) - 1) / most;
		const slope = isLoose ? 4 * h : (2 * f * Math.sinh(f * h)) / most;
		slide(e * (share - 0.5), (e * slope) / c);

		return;
	}

	const [px, py] = [at.x - a, at.y - b];

	if (kind === INK_STEP.swirl) {
		const far = Math.hypot(px, py);

		if (far >= c) {
			return;
		}

		const left = 1 - far / c;
		const angle = d * left * left;
		const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
		const [qx, qy] = [px * cos - py * sin, px * sin + py * cos];
		const change = far > 1e-6 ? (-2 * d * left) / (c * far) : 0;
		move(a + qx, b + qy, [
			cos - qy * change * px,
			-sin - qy * change * py,
			sin + qx * change * px,
			cos + qx * change * py,
		]);

		return;
	}

	// A push: a stream along with it, and back again to either side, so no ink is made or lost.
	const blunt = c * BLUNT;
	const far = Math.sqrt(px * px + py * py + blunt * blunt);

	if (far > c * FELT) {
		return;
	}

	const [ahead, aside] = [d * px + e * py, d * py - e * px];
	const g = f * Math.exp((blunt - far) / c);
	const k = -g / (c * far);
	const forward = g + k * aside * aside;
	const side = -k * ahead * aside;
	/** How those change with a step ahead and a step aside. */
	const [ga, gb] = [k * ahead, k * aside];
	const fade = -(1 / c + 1 / far) / far;
	const [ka, kb] = [k * fade * ahead, k * fade * aside];
	const fa = ga + ka * aside * aside;
	const fb = gb + kb * aside * aside + 2 * k * aside;
	const sa = -(ka * ahead * aside + k * aside);
	const sb = -(kb * ahead * aside + k * ahead);
	/** Turned from the push's own way to the sheet's. */
	const turned = (u: number, v: number): [number, number] => [d * u - e * v, e * u + d * v];
	const [xa, ya] = turned(fa, sa);
	const [xb, yb] = turned(fb, sb);
	const [mx, my] = turned(forward, side);
	move(at.x + mx, at.y + my, [
		1 + xa * d - xb * e,
		xa * e + xb * d,
		ya * d - yb * e,
		1 + ya * e + yb * d,
	]);
};

/** Whole numbers mixed up, the same in every browser and on every graphics card. */
const mixedUp = (x: number, y: number, seed: number) => {
	let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647)) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);

	return ((h ^ (h >>> 16)) >>> 8) / 16777216;
};

const patchAt = (x: number, y: number, seed: number) => {
	const [i, j] = [Math.floor(x), Math.floor(y)];
	const ease = (t: number) => t * t * (3 - 2 * t);
	const [u, v] = [ease(x - i), ease(y - j)];

	return lerp(
		lerp(mixedUp(i, j, seed), mixedUp(i + 1, j, seed), u),
		lerp(mixedUp(i, j + 1, seed), mixedUp(i + 1, j + 1, seed), u),
		v,
	);
};

/** From 0 to 1, patches in patches: how little ink the paper took there. */
const unevenAt = (x: number, y: number, seed: number) => {
	let [sum, share] = [0, 0.5];
	let [px, py] = [x, y];

	for (let k = 0; k < 5; k++) {
		sum += patchAt(px, py, seed + k) * share;
		[px, py] = [px * 0.8 * 2.1 - py * 0.6 * 2.1 + 3.7, px * 0.6 * 2.1 + py * 0.8 * 2.1 + 1.3];
		share /= 2;
	}

	return sum / 0.96875;
};

type TColor = [r: number, g: number, b: number, a: number];

const inkOnSheet = (
	n: Float32Array,
	count: number,
	sheet: TInkSheet,
	[startX, startY]: [number, number],
	pixel: number,
): TColor => {
	const [halfX, halfY] = sheet.half;
	let x = startX;

	if (sheet.slices[1] > 0) {
		const strip = Math.floor(clamp((startY / halfY + 1) / 2, 0, 0.99999) * sheet.slices[1]);
		x += (mixedUp(strip, 7, sheet.seed) - 0.5) * 2 * sheet.slices[0];

		// What slides in from outside is the sheet again.
		if (Math.abs(x) > halfX) {
			x = Math.sign(x) * (2 * halfX - Math.abs(x));
		}
	}

	const turnsX = sheet.folds[0] > 0 && x > 0 ? -1 : 1;
	const turnsY = sheet.folds[1] > 0 && startY > 0 ? -1 : 1;
	const at: IPlace = { x: x * turnsX, y: startY * turnsY, xx: turnsX, yx: 0, xy: 0, yy: turnsY };
	const wide = pixel + sheet.bleed;
	let [r, g, b, a, left] = [0, 0, 0, 0, 1];
	let [rim, lit, stretch] = [1, 0, 1];
	let hollow = -1;

	const lay = (red: number, green: number, blue: number, alpha: number, share: number) => {
		r += red * alpha * share;
		g += green * alpha * share;
		b += blue * alpha * share;
		a += alpha * share;
	};
	/** Counts an edge so far off, the ink lying away from it by this way. */
	const passEdge = (off: number, awayX: number, awayY: number) => {
		rim *= 1 - Math.exp(-off / sheet.rim[1]);
		lit -= (awayX * sheet.light[0] + awayY * sheet.light[1]) * Math.exp(-off / sheet.relief[1]);
	};

	for (let step = 0; step < count && left > 0.004; step++) {
		const i = step * INK_NUMBERS;
		const kind = n[i];

		if (kind === INK_STEP.passOver) {
			if (Math.hypot(at.x - n[i + 1], at.y - n[i + 2]) > n[i + 3]) {
				step += n[i + 4];
			}

			continue;
		}

		if (kind === INK_STEP.band) {
			const [nx, ny] = [-Math.sin(n[i + 1]), Math.cos(n[i + 1])];
			const across = nx * at.x + ny * at.y - n[i + 2];
			const side = across < 0 ? -1 : 1;
			const [gx, gy] = [side * (nx * at.xx + ny * at.yx), side * (nx * at.xy + ny * at.yy)];
			const steep = Math.max(Math.hypot(gx, gy), 1e-7);
			const deep = Math.abs(across) - n[i + 3];
			const off = Math.abs(deep) / steep;
			const sign = deep <= 0 ? -1 : 1;
			passEdge(off, (sign * gx) / steep, (sign * gy) / steep);

			if (deep <= 0) {
				stretch = Math.sqrt((at.xx ** 2 + at.yx ** 2 + at.xy ** 2 + at.yy ** 2) / 2);
			}

			const shows = deep <= 0 ? 1 : off < wide ? (1 - off / wide) ** (sheet.bleed > 0 ? 2 : 1) : 0;
			lay(n[i + 4], n[i + 5], n[i + 6], n[i + 7], left * shows);
			left *= 1 - shows;
			continue;
		}

		if (kind !== INK_STEP.drop) {
			undoStep(at, n, i);
			continue;
		}

		const [px, py] = [at.x - n[i + 1], at.y - n[i + 2]];
		const radius = Math.abs(n[i + 3]);
		const far = Math.max(Math.hypot(px, py), 1e-7);
		const [ux, uy] = [px / far, py / far];
		// How fast the way to the drop's middle grows, as the place looked at moves right and down.
		const [gx, gy] = [ux * at.xx + uy * at.yx, ux * at.xy + uy * at.yy];
		const steep = Math.max(Math.hypot(gx, gy), 1e-7);
		const off = Math.abs(far - radius) / steep;
		const isIn = far <= radius;
		const sign = isIn ? -1 : 1;
		passEdge(off, (sign * gx) / steep, (sign * gy) / steep);

		if (isIn) {
			stretch = Math.sqrt((at.xx ** 2 + at.yx ** 2 + at.xy ** 2 + at.yy ** 2) / 2);
			hollow = n[i + 3] < 0 ? off : -1;
			const shows = hollow < 0 ? 1 : clamp((HOLLOW_LINE - hollow) / pixel + 0.5, 0, 1);
			lay(n[i + 4], n[i + 5], n[i + 6], n[i + 7], left * shows);
			left *= 1 - shows;
			break;
		}

		if (off < wide) {
			const cover = (1 - off / wide) ** (sheet.bleed > 0 ? 2 : 1);
			const shows = n[i + 3] < 0 ? cover * clamp(1 - sheet.bleed * 40, 0, 1) : cover;
			lay(n[i + 4], n[i + 5], n[i + 6], n[i + 7], left * shows);
			left *= 1 - shows;
		}

		const share = (radius * radius) / (far * far);
		const kept = Math.max(Math.sqrt(1 - share), 1e-4);
		const change = share / kept / far;
		const alongX = ux * at.xx + uy * at.yx;
		const alongY = ux * at.xy + uy * at.yy;
		at.x = n[i + 1] + px * kept;
		at.y = n[i + 2] + py * kept;
		at.xx = at.xx * kept + px * change * alongX;
		at.yx = at.yx * kept + py * change * alongX;
		at.xy = at.xy * kept + px * change * alongY;
		at.yy = at.yy * kept + py * change * alongY;
	}

	const water = sheet.water;
	lay(water[0], water[1], water[2], water[3], left);
	const ink = 1 - left;
	const mix = (to: number[], share: number) => {
		r = lerp(r, to[0] * a, share);
		g = lerp(g, to[1] * a, share);
		b = lerp(b, to[2] * a, share);
	};

	mix(water, sheet.thinning * ink * (1 - 1 / Math.max(stretch, 1) ** 0.7) * 0.9);
	const pooled = sheet.rim[0] * (1 - rim) * 0.62;
	[r, g, b] = [r * (1 - pooled), g * (1 - pooled), b * (1 - pooled)];

	if (sheet.uneven[0] > 0) {
		const patch = unevenAt(
			startX / sheet.uneven[1] + 40,
			startY / sheet.uneven[1] + 40,
			sheet.seed,
		);
		mix(water, sheet.uneven[0] * ink * clamp((patch - 0.38) * 2.6, 0, 1) * 0.85);
	}

	const light = clamp(lit, -1, 1) * sheet.relief[0];

	if (light > 0) {
		const shine = 0.34 * light + 0.5 * light ** 6;
		[r, g, b] = [r + (a - r) * shine, g + (a - g) * shine, b + (a - b) * shine];
	} else {
		const dark = 1 + light * 0.5;
		[r, g, b] = [r * dark, g * dark, b * dark];
	}

	return a > 0 ? [r / a, g / a, b / a, a] : [0, 0, 0, 0];
};

/** What gives a sheet's color at any place on the page, as red, green, blue and how solid, 0 to 1. */
export const inkReader = (paint: TMarbledPaint, pixel = 0) => {
	const { numbers, count } = packInk(paint);
	const sheet = sheetOf(paint);
	const { place, unit } = paint;

	return (x: number, y: number) =>
		inkOnSheet(
			numbers,
			count,
			sheet,
			[(x - place[0]) / unit, (y - place[1]) / unit],
			Math.max(pixel / unit, 1e-5),
		);
};
