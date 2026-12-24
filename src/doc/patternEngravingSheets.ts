import { clamp, degToRad, lerp, TAU } from "#/lib/math";

import type { IForm } from "./patternEngravingForms";
import {
	AMBIENT,
	blockedBy,
	darkOf,
	givenBy,
	type ILit,
	tonedBy,
	unitOf,
} from "./patternEngravingLight";
import {
	type ICut,
	type IField,
	type IHatch,
	rankOf,
	slopesOf,
	softNoise,
	widthAt,
} from "./patternEngravingLines";
import { middleOf, type TPatternOptions, throwOfId } from "./patternParts";

/**
 * What an engraving's things lie on or hang in front of: cloth in folds, a sea, a sky. Cloth and sea
 * are a field of heights, which says both how dark each place is and how the lines run over it.
 */

export interface ISheet {
	field: IField;
	/** How high it stands at each corner, in px. */
	heights: Float32Array;
	darks: Float32Array;
}

const fieldOver = (
	{ minX, minY, maxX, maxY }: { minX: number; minY: number; maxX: number; maxY: number },
	step: number,
): IField => ({
	minX,
	minY,
	step,
	columns: Math.max(Math.ceil((maxX - minX) / step), 1) + 1,
	rows: Math.max(Math.ceil((maxY - minY) / step), 1) + 1,
});

/** How far apart the corners a sheet is measured at are, for lines a size apart. */
const stepFor = (size: number) => clamp(size * 0.9, 2, 40);

/** Shadows are soft, so they're only looked for at every so many corners. */
const SHADOW_STEPS = 4;

/**
 * What changes slowly over a field, asked for at every `by`th corner and evened out between:
 * a grid of numbers for each that `ask` gives of a place.
 */
const coarseOf = (field: IField, by: number, ask: (x: number, y: number) => number[]) => {
	const { minX, minY, step, columns, rows } = field;
	const wide = Math.ceil((columns - 1) / by) + 1;
	const tall = Math.ceil((rows - 1) / by) + 1;
	const asked = Array.from({ length: wide * tall }, (_, k) =>
		ask(minX + (k % wide) * by * step, minY + Math.floor(k / wide) * by * step),
	);
	return asked[0].map((_, one) => {
		const known = Float32Array.from(asked, (values) => values[one]);
		const all = new Float32Array(columns * rows);
		for (let row = 0; row < rows; row++) {
			const j = Math.min(Math.floor(row / by), Math.max(tall - 2, 0));
			const ty = row / by - j;
			const down = tall > 1 ? wide : 0;
			for (let column = 0; column < columns; column++) {
				const i = Math.min(Math.floor(column / by), Math.max(wide - 2, 0));
				const tx = column / by - i;
				const k = j * wide + i;
				const next = wide > 1 ? k + 1 : k;
				const top = known[k] + (known[next] - known[k]) * tx;
				const low = known[k + down] + (known[next + down] - known[k + down]) * tx;
				all[row * columns + column] = top + (low - top) * ty;
			}
		}
		return all;
	});
};

/** How a drift goes round and comes back after a whole turn: nothing at 0. */
const driftOf = (shift: number, start: number, pace = 1): [number, number] => {
	const angle = TAU * shift * pace + start;
	return [Math.cos(angle) - Math.cos(start), Math.sin(angle) - Math.sin(start)];
};

/** Cloth: rounded ridges with sharp valleys between, that wander, part and run together. */
export const clothOf = (options: TPatternOptions, forms: IForm[], lights: ILit[]): ISheet => {
	const { box, engraving, seed, size, flowShift } = options;
	const unit = unitOf(box);
	const field = fieldOver(box, stepFor(size));
	const { step, columns, rows } = field;
	const count = columns * rows;
	const heights = new Float32Array(count);
	const open = new Float32Array(count).fill(1);
	const [mx, my] = middleOf(box);
	for (const { id, angle, size: apart, depth, wander } of engraving.folds) {
		if (depth === 0) {
			continue;
		}
		const fold = apart * unit;
		const own = seed * 17 + throwOfId(id) * 101;
		const [n1, n2, n3, n4] = [1, 2, 3, 4].map((k) => softNoise(own + k));
		const [fc, fs] = [Math.cos(degToRad(angle)), Math.sin(degToRad(angle))];
		const [ax, ay] = driftOf(flowShift, own);
		const [bx, by] = driftOf(flowShift, own + 2, -1);
		const loose = wander / 0.6;
		const shut = Math.min(depth, 1);
		// Which way they wander changes slowly, so it's asked for at every few corners.
		const slow = coarseOf(field, 4, (x, y) => {
			const p = ((x - mx) * fc + (y - my) * fs) / fold;
			const q = ((y - my) * fc - (x - mx) * fs) / fold;
			const drift =
				(n1(p * 0.35 + ax * 0.12, q * 0.22 + ay * 0.12) * 1.5 +
					n2(p * 0.9 + 7 + bx * 0.1, q * 0.4 + by * 0.1) * 0.42) *
				loose;
			return [
				p + drift,
				0.62 + 0.38 * n3(p * 0.45 + bx * 0.1, q * 0.3 + 5 + by * 0.1),
				// Lesser folds between the large ones, here and there.
				p * 2.3 + drift * 1.4 + n4(p * 0.6 + ax * 0.1, q * 0.35) * 1.2 * loose,
				clamp(0.5 + n4(p * 0.5 + 3, q * 0.4 - 8) * 1.1, 0, 1) * 0.22,
				n1(p * 0.2 + 9, q * 0.2) * 0.5,
			];
		});
		const [mains, deeps, lessers, somes, lifts] = slow;
		const tall = fold * 0.55 * depth;
		for (let k = 0; k < count; k++) {
			const main = Math.cos(Math.PI * mains[k]);
			const ridge = Math.sqrt(main * main + 0.012);
			const less = Math.cos(Math.PI * lessers[k]);
			heights[k] += (ridge * deeps[k] + Math.sqrt(less * less + 0.03) * somes[k] + lifts[k]) * tall;
			open[k] *= 1 + (Math.min(0.35 + ridge * 0.9, 1) - 1) * shut;
		}
	}
	// It gives a little under what lies on it.
	for (const { shades, reach } of forms) {
		for (let row = 0; row < rows; row++) {
			const y = box.minY + row * step;
			const spare = (reach.maxY - reach.minY) * 0.8;
			if (y < reach.minY - spare || y > reach.maxY + spare) {
				continue;
			}
			for (let column = 0; column < columns; column++) {
				const x = box.minX + column * step;
				if (x < reach.minX - spare || x > reach.maxX + spare) {
					continue;
				}
				let most = 0;
				for (let i = 0; i < shades.length; i += 4) {
					const r = shades[i + 3];
					const far = ((x - shades[i]) ** 2 + (y - shades[i + 1]) ** 2) / (r * r);
					if (far < 6) {
						most = Math.max(most, r * 0.32 * Math.exp(-far * 0.75));
					}
				}
				heights[row * columns + column] -= most;
			}
		}
	}
	const { across, down } = slopesOf(field, heights);
	const { openAt, reachedBy } = blockedBy(forms, engraving.shadowStrength);
	// What the forms keep off it: how open it is under them, then how much of each light gets there.
	const kept =
		forms.length > 0
			? coarseOf(field, SHADOW_STEPS, (x, y) => [
					openAt(null, x, y, 0, 0, 0, 1),
					...lights.map((light) => reachedBy(light, null, x, y, 0)),
				])
			: null;
	const darks = new Float32Array(count);
	const toned = tonedBy(engraving);
	for (let row = 0; row < rows; row++) {
		const y = box.minY + row * step;
		for (let column = 0; column < columns; column++) {
			const k = row * columns + column;
			const [sx, sy] = [across[k], down[k]];
			const nz = 1 / Math.sqrt(sx * sx + sy * sy + 1);
			const x = box.minX + column * step;
			const left = open[k] * (kept ? kept[0][k] : 1);
			let bright = AMBIENT * left;
			for (let i = 0; i < lights.length; i++) {
				const seen = kept ? kept[i + 1][k] : 1;
				bright += givenBy(lights[i], unit, x, y, 0, -sx * nz, -sy * nz, nz, left, seen, 0);
			}
			darks[k] = toned(darkOf(bright));
		}
	}
	return { field, heights, darks };
};

/** Where the sea begins, down the page. */
export const horizonOf = ({ box, variant, engraving }: TPatternOptions) =>
	variant === "sea" ? lerp(box.minY, box.maxY, engraving.horizon) : box.maxY;

/** How dark the sky is, by how far off each light is and whether one of its rays passes there. */
export const skyOf = (options: TPatternOptions, lights: ILit[]) => {
	const { engraving, box, seed, flowShift } = options;
	const unit = unitOf(box);
	const toned = tonedBy(engraving);
	const beams = engraving.lights.map(({ id, rayStrength }, i) => {
		const own = seed * 1.7 + throwOfId(id) * 3.1;
		// Whole numbers of rays round the light, so they go round as one.
		const waves = [7, 12, 19, 31].map((count, k) => ({
			count,
			start: own * (k + 1) * 1.3 + TAU * flowShift * (k % 2 === 0 ? 1 : -1),
			high: [0.4, 0.3, 0.22, 0.16][k],
		}));
		return { ...lights[i], rayStrength, waves };
	});
	// Asked for all along a ray at a time, the first light's is the same all the way.
	let last = Number.NaN;
	let held = 0;
	return (x: number, y: number, ray: number) => {
		let left = 1;
		for (const { x: lx, y: ly, strength, rayStrength, waves } of beams) {
			const [dx, dy] = [x - lx, y - ly];
			const far = Math.sqrt(dx * dx + dy * dy) / unit;
			const isOwn = lx === beams[0].x && ly === beams[0].y;
			let beam = held;
			if (!isOwn || ray !== last) {
				const angle = isOwn ? ray : Math.atan2(dy, dx);
				beam = 0.5;
				for (const { count, start, high } of waves) {
					beam += high * Math.sin(angle * count + start);
				}
				if (isOwn) {
					[last, held] = [ray, beam];
				}
			}
			const lit = Math.exp(-far * 1.7) * 1.35 + 0.14;
			const beamed = lerp(
				1,
				clamp(beam * 1.5 - 0.1, 0.12, 1.5),
				rayStrength * clamp(far * 3, 0, 1),
			);
			left *= Math.exp(-1.15 * strength * lit * beamed);
		}
		return toned(clamp(left * 0.86, 0, 1));
	};
};

/** How far from its middle a light in the sky is left bare, as a share of the shorter side. */
export const DISK = 0.055;

/** Lines out from a light all round, more of them beginning the farther out it is. */
export const cutRays = (
	{ box }: TPatternOptions,
	light: Pick<ILit, "x" | "y">,
	bottom: number,
	darkAt: (x: number, y: number, ray: number) => number,
	hatch: IHatch,
): ICut[] => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	// As many whatever the light's place, so none come and go while it moves.
	const count = 2 ** Math.ceil(Math.log2((TAU * Math.hypot(width, height)) / hatch.spacing));
	const cuts: ICut[] = [];
	const step = 14;
	for (let line = 0; line < count; line++) {
		const angle = (TAU * line) / count;
		const [c, s] = [Math.cos(angle), Math.sin(angle)];
		const cut: ICut = { xs: [], ys: [], widths: [] };
		// Where it comes into the box and leaves it again.
		// Nearer than that its rank is crowded out.
		const open = (hatch.spacing * count) / (TAU * 2 ** (rankOf(line) + 1));
		let [from, to] = [Math.max(DISK * unit, open), Number.POSITIVE_INFINITY];
		for (const [start, way, low, high] of [
			[light.x, c, box.minX, box.maxX],
			[light.y, s, box.minY, bottom],
		]) {
			if (Math.abs(way) < 1e-9) {
				if (start < low || start > high) {
					to = -1;
				}
				continue;
			}
			const [a, b] = [(low - start) / way, (high - start) / way];
			from = Math.max(from, Math.min(a, b));
			to = Math.min(to, Math.max(a, b));
		}
		for (let far = from; far < to; far += step) {
			const [x, y] = [light.x + c * far, light.y + s * far];
			cut.xs.push(x);
			cut.ys.push(y);
			cut.widths.push(widthAt(hatch, line, (far * TAU) / count, darkAt(x, y, angle), far));
		}
		if (to > from) {
			const [x, y] = [light.x + c * to, light.y + s * to];
			cut.xs.push(x);
			cut.ys.push(y);
			cut.widths.push(widthAt(hatch, line, (to * TAU) / count, darkAt(x, y, angle), to));
		}
		if (cut.xs.length > 1) {
			cuts.push(cut);
		}
	}
	return cuts;
};

/** One of the waves of a sea, each before the last: its top edge across the page, and its field. */
export interface IRidge {
	field: IField;
	darks: Float32Array;
	/** The coordinate its lines are laid by, in px. */
	courses: Float32Array;
	crestAt: (x: number) => number;
}

/** How far apart, in px, a wave's top edge is worked out. */
const CREST_STEP = 4;

/** The most rows of waves there are. */
const MOST_ROWS = 24;

/** A sea: rows of waves with narrow crests, from the horizon to whoever looks. */
export const wavesOf = (options: TPatternOptions, lights: ILit[]): IRidge[] => {
	const { box, engraving, seed, size, flowShift } = options;
	const { folds, bend } = engraving;
	const unit = unitOf(box);
	const top = horizonOf(options);
	const tall = Math.max(box.maxY - top, 1);
	const mx = (box.minX + box.maxX) / 2;
	const toned = tonedBy(engraving);
	const step = stepFor(size);
	const swells = folds.map((fold) => {
		const own = seed * 17 + throwOfId(fold.id) * 101;
		return { ...fold, n1: softNoise(own + 1), n2: softNoise(own + 2) };
	});
	// The largest says how many rows there are; the rest run over them.
	const apart = Math.max(...folds.map((fold) => fold.size), 0.04);
	const [n3, n4, n5] = [3, 4, 5].map((k) => softNoise(seed * 17 + k));
	const count = clamp(Math.round(3.4 / apart ** 0.75), 3, MOST_ROWS);
	const rows = Array.from({ length: count }, (_, row) => {
		// Nearer ones are larger and farther apart.
		const near = ((row + 0.12) / count) ** 1.6;
		const far = lerp(0.14, 1, near) * unit;
		const level = top + near * tall;
		const high = Math.max(...swells.map((one) => one.depth * far * one.size * 0.36), 1);
		const crestAt = (x: number) => {
			let up = 0;
			for (const { size: long, depth, wander, angle, n1, n2 } of swells) {
				const p = (x - mx) / (far * long) + row * 7.31;
				const way = row % 2 === 0 ? 1 : -1;
				const drift = n1(p * 0.35, row * 3.7) * wander * 0.9;
				const turn = TAU * (p * 0.5 + drift + way * flowShift + (angle / 90) * row);
				// Steeper on the side it runs to.
				const at = 0.5 + 0.5 * Math.cos(turn + 0.45 * Math.sin(turn));
				const lesser = 0.5 + 0.5 * Math.cos(TAU * (p * 1.27 + drift * 2.1 - way * flowShift));
				const group = 0.72 + 0.5 * n2(p * 0.23, row * 5.1);
				up += depth * far * long * 0.36 * group * (at ** 2.6 * 0.95 + 0.16 * lesser * lesser);
			}
			return level - up;
		};
		return { near, far: far * apart, level, high, crestAt };
	});
	// Asked for everywhere along it, so worked out at every few px once.
	const wide = Math.ceil((box.maxX - box.minX) / CREST_STEP) + 5;
	return rows.map(({ near, far, level, high, crestAt: exactly }, row) => {
		const known = Float64Array.from({ length: wide }, (_, i) =>
			exactly(box.minX + (i - 2) * CREST_STEP),
		);
		const crestAt = (x: number) => {
			const at = clamp((x - box.minX) / CREST_STEP + 2, 0, wide - 1.001);
			const i = Math.floor(at);
			return known[i] + (known[i + 1] - known[i]) * (at - i);
		};
		const next = rows[row + 1];
		const bottom = next ? next.level : box.maxY;
		const field = fieldOver(
			{ ...box, minY: level - high * 1.6, maxY: Math.max(bottom, level) + step },
			step,
		);
		const { columns, rows: down } = field;
		const courses = new Float32Array(columns * down);
		const darks = new Float32Array(columns * down);
		const deep = (next ? next.level - level : tall * 0.3) + high;
		const ripples = coarseOf(field, 2, (x, y) => [
			n3((x / far) * 1.4 + row * 3, (y / far) * 3) * 0.05 +
				n4((x / far) * 3.3, (y / far) * 5 + row) * 0.035,
			// What the light breaks up on.
			n5((x / far) * 5 + row, (y / far) * 17),
		]);
		for (let column = 0; column < columns; column++) {
			const x = box.minX + column * step;
			const crest = crestAt(x);
			const slope = clamp((crestAt(x + 4) - crestAt(x - 4)) / 8, -1.2, 1.2);
			const raised = clamp((level - crest) / high, 0, 1);
			for (let line = 0; line < down; line++) {
				const k = line * columns + column;
				const y = field.minY + line * step;
				const t = clamp((y - crest) / deep, -0.2, 1.6);
				// Along the crest at the top, level by the foot.
				const flat = Math.exp(-Math.max(t, 0) * 1.9);
				const [ripple, broken] = [ripples[0][k] * far, ripples[1][k]];
				courses[k] = y - (crest - level) * flat * Math.min(bend * 1.8, 1) - ripple * bend * 2;
				let dark =
					0.34 +
					0.5 * Math.exp(-(((t - 0.2) / 0.28) ** 2)) * (0.45 + 0.75 * raised) -
					0.1 * near -
					ripples[0][k] * 2.4;
				// Foam along the tops.
				dark -= clamp(1 - t * 11, 0, 1) * clamp(raised - 0.45, 0, 1) * 1.7;
				for (const light of lights) {
					const aside = clamp((light.x - x) / unit, -1, 1);
					dark -= slope * aside * 0.55 * flat * light.strength;
					const broad = 0.05 + near * 0.2;
					const under = Math.exp(-((aside / broad) ** 2));
					// Its light on the water, broken by every ripple and shut out behind each wave.
					dark -= under * clamp(0.32 + broken * 1.1 + t * 0.35, 0, 0.75) * light.strength;
				}
				darks[k] = toned(clamp(dark, 0, 1));
			}
		}
		return { field, darks, courses, crestAt };
	});
};
