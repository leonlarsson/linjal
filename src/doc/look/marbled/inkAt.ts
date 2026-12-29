import type { TMarbledPaint } from "#/doc/schema/marbled";
import { clamp, lerp, TAU } from "#/lib/math";

import {
	BLUNT,
	FELT,
	INK_NUMBERS,
	INK_STEP,
	LEFT_AT_END,
	packInk,
	sheetOf,
	type TInkSheet,
} from "./packInk";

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

/** Moves a place by a map whose own changes are known. */
const move = (at: IPlace, x: number, y: number, a: number, b: number, c: number, d: number) => {
	const { xx, yx, xy, yy } = at;
	at.x = x;
	at.y = y;
	at.xx = a * xx + b * yx;
	at.yx = c * xx + d * yx;
	at.xy = a * xy + b * yy;
	at.yy = c * xy + d * yy;
};

/** Moves a place along a way, by as much as how far across it lies says. */
const slide = (at: IPlace, a: number, b: number, by: number, slope: number) =>
	move(
		at,
		at.x + a * by,
		at.y + b * by,
		1 - a * b * slope,
		a * a * slope,
		-b * b * slope,
		1 + a * b * slope,
	);

const undoComb = (at: IPlace, n: Float32Array, i: number) => {
	const a = n[i + 1];
	const b = n[i + 2];
	const spacing = n[i + 3];
	const pull = n[i + 5];
	const grip = n[i + 6];
	const teeth = (a * at.y - b * at.x - n[i + 4]) / spacing;
	const h = (teeth - Math.floor(teeth) - 0.5) * 2;

	if (grip < 0.02) {
		slide(at, a, b, pull * (h * h - 0.5), (pull * 4 * h) / spacing);

		return;
	}

	const most = Math.cosh(grip) - 1;
	const share = (Math.cosh(grip * h) - 1) / most;
	const slope = (2 * grip * Math.sinh(grip * h)) / most;
	slide(at, a, b, pull * (share - 0.5), (pull * slope) / spacing);
};

const undoSwirl = (at: IPlace, n: Float32Array, i: number) => {
	const a = n[i + 1];
	const b = n[i + 2];
	const reach = n[i + 3];
	const turn = n[i + 4];
	const px = at.x - a;
	const py = at.y - b;
	const far = Math.sqrt(px * px + py * py);

	if (far >= reach) {
		return;
	}

	const left = 1 - far / reach;
	const angle = turn * left * left;
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	const qx = px * cos - py * sin;
	const qy = px * sin + py * cos;
	const change = far > 1e-6 ? (-2 * turn * left) / (reach * far) : 0;
	move(
		at,
		a + qx,
		b + qy,
		cos - qy * change * px,
		-sin - qy * change * py,
		sin + qx * change * px,
		cos + qx * change * py,
	);
};

/** A push: a stream along with it, and back again to either side, so no ink is made or lost. */
const undoPush = (at: IPlace, n: Float32Array, i: number) => {
	const c = n[i + 3];
	const px = at.x - n[i + 1];
	const py = at.y - n[i + 2];
	const blunt = c * BLUNT;
	const far = Math.sqrt(px * px + py * py + blunt * blunt);

	if (far > c * FELT) {
		return;
	}

	const d = n[i + 4];
	const e = n[i + 5];
	const ahead = d * px + e * py;
	const aside = d * py - e * px;
	const pushed = n[i + 6] * Math.exp((blunt - far) / c);
	const end = n[i + 6] * LEFT_AT_END;
	// Both it and how it changes are nothing where it ends, so no seam shows.
	const g = pushed - end * (1 + FELT - far / c);
	const k = (end - pushed) / (c * far);
	const forward = g + k * aside * aside;
	const side = -k * ahead * aside;
	// How those change with a step ahead and a step aside.
	const fade = (pushed / (c * c) - k) / (far * far);
	const ka = fade * ahead;
	const kb = fade * aside;
	const fa = k * ahead + ka * aside * aside;
	const fb = k * aside + kb * aside * aside + 2 * k * aside;
	const sa = -(ka * ahead * aside + k * aside);
	const sb = -(kb * ahead * aside + k * ahead);
	// Turned from the push's own way to the sheet's.
	const xa = d * fa - e * sa;
	const ya = e * fa + d * sa;
	const xb = d * fb - e * sb;
	const yb = e * fb + d * sb;
	move(
		at,
		at.x + d * forward - e * side,
		at.y + e * forward + d * side,
		1 + xa * d - xb * e,
		xa * e + xb * d,
		ya * d - yb * e,
		1 + ya * e + yb * d,
	);
};

/** Asked for every place and every step, so nothing here makes an array or a function. */
const undoStep = (at: IPlace, n: Float32Array, i: number) => {
	const kind = n[i];

	if (kind === INK_STEP.comb) {
		undoComb(at, n, i);
	} else if (kind === INK_STEP.swirl) {
		undoSwirl(at, n, i);
	} else if (kind === INK_STEP.push) {
		undoPush(at, n, i);
	} else {
		const a = n[i + 1];
		const b = n[i + 2];
		const height = n[i + 3];
		const long = n[i + 4];
		const turn = TAU * ((a * at.y - b * at.x) / long + n[i + 5]);
		slide(at, a, b, height * Math.sin(turn), ((height * TAU) / long) * Math.cos(turn));
	}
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
		if (sheet.rim[0] > 0) {
			rim *= 1 - Math.exp(-off / sheet.rim[1]);
		}

		if (sheet.relief[0] > 0) {
			lit -= (awayX * sheet.light[0] + awayY * sheet.light[1]) * Math.exp(-off / sheet.relief[1]);
		}
	};

	for (let step = 0; step < count && left > 0.004; step++) {
		const i = step * INK_NUMBERS;
		const kind = n[i];

		if (kind === INK_STEP.passOver) {
			const overX = at.x - n[i + 1];
			const overY = at.y - n[i + 2];

			if (overX * overX + overY * overY > n[i + 3] * n[i + 3]) {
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

		const px = at.x - n[i + 1];
		const py = at.y - n[i + 2];
		const radius = Math.abs(n[i + 3]);
		const far = Math.max(Math.sqrt(px * px + py * py), 1e-7);
		const ux = px / far;
		const uy = py / far;
		// How fast the way to the drop's middle grows, as the place looked at moves right and down.
		const gx = ux * at.xx + uy * at.yx;
		const gy = ux * at.xy + uy * at.yy;
		const steep = Math.max(Math.sqrt(gx * gx + gy * gy), 1e-7);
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
		at.x = n[i + 1] + px * kept;
		at.y = n[i + 2] + py * kept;
		at.xx = at.xx * kept + px * change * gx;
		at.yx = at.yx * kept + py * change * gx;
		at.xy = at.xy * kept + px * change * gy;
		at.yy = at.yy * kept + py * change * gy;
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
