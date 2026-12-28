import { keptByKey } from "#/lib/maps";
import { clamp, degToRad, type IBounds, lerp, TAU } from "#/lib/math";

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
	cutTo,
	HAIR,
	type IField,
	type IHatch,
	newCut,
	rankOf,
	slopesOf,
	softNoise,
	spanWithin,
	startCut,
	type TOnCut,
	wholeAt,
	widthAt,
} from "./patternEngravingLines";
import { movesOf } from "./patternEngravingLook";
import { middleOf, type TPatternOptions, throwOfId } from "./patternParts";

/**
 * What an engraving's things lie on or hang in front of: cloth in folds, a sea, a sky. Cloth and sea
 * are a field of heights, which says both how dark each place is and how the lines run over it.
 */

export interface ISheet {
	field: IField;
	darks: Float32Array;
	laid: ReturnType<typeof freshGroundOf>["laid"];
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

/** The first and the last of a row of corners a step apart that lie between two places. */
const cornersIn = (
	start: number,
	step: number,
	count: number,
	from: number,
	to: number,
): [number, number] => [
	Math.max(Math.ceil((from - start) / step), 0),
	Math.min(Math.floor((to - start) / step), count - 1),
];

/** How far a ball presses cloth down round it, in squares of its own radius. */
const DENT_REACH = 6;

/**
 * How deep the balls something throws its shadow by press the cloth, at each corner of a field
 * within a box: as deep as the one that presses it most there. Asked ball by ball, each only about
 * the corners it reaches, and for balls of one size only about the nearest.
 */
const dentIn = (
	{ minX, minY, step, columns, rows }: IField,
	balls: Float64Array,
	within: IBounds,
): Float64Array => {
	const deepest = new Float64Array(columns * rows);
	const nearest = new Float64Array(columns * rows).fill(DENT_REACH);
	const [firstRow, lastRow] = cornersIn(minY, step, rows, within.minY, within.maxY);
	const [firstColumn, lastColumn] = cornersIn(minX, step, columns, within.minX, within.maxX);

	for (let i = 0; i < balls.length; i += 4) {
		const [x, y, , r] = balls.subarray(i, i + 4);
		const far = r * Math.sqrt(DENT_REACH);
		const [top, bottom] = cornersIn(minY, step, rows, y - far, y + far);
		const [left, right] = cornersIn(minX, step, columns, x - far, x + far);

		for (let row = Math.max(top, firstRow); row <= Math.min(bottom, lastRow); row++) {
			const dy = minY + row * step - y;

			for (
				let column = Math.max(left, firstColumn);
				column <= Math.min(right, lastColumn);
				column++
			) {
				const dx = minX + column * step - x;
				const away = (dx * dx + dy * dy) / (r * r);

				if (away < nearest[row * columns + column]) {
					nearest[row * columns + column] = away;
				}
			}
		}

		if (i + 4 < balls.length && balls[i + 7] === r) {
			continue;
		}

		for (let k = 0; k < nearest.length; k++) {
			if (nearest[k] < DENT_REACH) {
				deepest[k] = Math.max(deepest[k], r * 0.32 * Math.exp(-nearest[k] * 0.75));
				nearest[k] = DENT_REACH;
			}
		}
	}

	return deepest;
};

interface IFolds {
	/** How high the cloth stands at each corner with nothing on it, and how open it is there. */
	heights: Float32Array;
	open: Float32Array;
}

const freshFoldsOf = (
	{ box, engraving, seed }: TPatternOptions,
	field: IField,
	flowShift: number,
): IFolds => {
	const unit = unitOf(box);
	const count = field.columns * field.rows;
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

	return { heights, open };
};

/** What stands still of cloth is worked out once, for a few pictures at a time. */
const MOST_CLOTHS = 3;
const keptFolds = keptByKey<IFolds>(MOST_CLOTHS);
const keptGrounds = keptByKey<ReturnType<typeof freshGroundOf>>(MOST_CLOTHS);

/** The most hatches whose lines are remembered as they were laid over one cloth. */
const MOST_LAID = 6;

/**
 * How far the first line on cloth is from its edge, in line spacings. The hair keeps numbers off
 * the very middle between two that a field can hold, where a last digit says which it becomes.
 */
const LAID_AT = 0.5 + HAIR;

/** Cloth as it lies under what's on it, whatever the light. */
const freshGroundOf = (
	{ engraving }: TPatternOptions,
	field: IField,
	folds: IFolds,
	forms: IForm[],
	openAt: ReturnType<typeof blockedBy>["openAt"],
) => {
	const { step, columns, rows } = field;
	const heights = Float32Array.from(folds.heights);

	// It gives a little under what lies on it.
	for (const { shades, reach } of forms) {
		const spare = (reach.maxY - reach.minY) * 0.8;
		const dent = dentIn(field, shades, {
			minX: reach.minX - spare,
			minY: reach.minY - spare,
			maxX: reach.maxX + spare,
			maxY: reach.maxY + spare,
		});

		for (let k = 0; k < heights.length; k++) {
			heights[k] -= dent[k];
		}
	}

	const freshLaid = (angle: number, spacing: number) => {
		const [c, s] = [Math.cos(angle), Math.sin(angle)];
		const us = new Float32Array(heights.length);
		const alongs = new Float32Array(heights.length);

		for (let row = 0; row < rows; row++) {
			for (let column = 0; column < columns; column++) {
				const k = row * columns + column;
				const x = column * step;
				const y = row * step;
				us[k] = (y * c - x * s + heights[k] * engraving.bend) / spacing + LAID_AT;
				alongs[k] = x * c + y * s;
			}
		}

		return { us, slopes: slopesOf(field, us), alongs };
	};
	const keptLaid = keptByKey<ReturnType<typeof freshLaid>>(MOST_LAID);

	return {
		slopes: slopesOf(field, heights),
		/** How open each place is under what lies on it. */
		under:
			forms.length > 0
				? coarseOf(field, SHADOW_STEPS, (x, y) => [openAt(null, x, y, 0, 0, 0, 1)])[0]
				: null,
		/** The lines of a hatch, an angle from level (radians), as numbers across and along them. */
		laid: (angle: number, spacing: number) =>
			keptLaid(`${angle} ${spacing}`, () => freshLaid(angle, spacing)),
	};
};

/**
 * Cloth: rounded ridges with sharp valleys between, that wander, part and run together. `thingsBy`
 * says what lies on it: while that's the same, so are its forms.
 */
export const clothOf = (
	options: TPatternOptions,
	forms: IForm[],
	lights: ILit[],
	thingsBy: string,
): ISheet => {
	const { box, engraving, seed, size, variant } = options;
	const flowShift = movesOf(variant) === "cloth" ? options.flowShift : 0;
	const unit = unitOf(box);
	const field = fieldOver(box, stepFor(size));
	const { step, columns, rows } = field;
	const count = columns * rows;
	const foldsBy = JSON.stringify([box, engraving.folds, seed, field, flowShift]);
	const folds = keptFolds(foldsBy, () => freshFoldsOf(options, field, flowShift));
	const { open } = folds;
	const { openAt, reachedBy } = blockedBy(forms, engraving.shadowStrength);
	const { slopes, under, laid } = keptGrounds(`${foldsBy} ${engraving.bend} ${thingsBy}`, () =>
		freshGroundOf(options, field, folds, forms, openAt),
	);
	const { across, down } = slopes;
	// How much of each light gets past the forms to it.
	const kept =
		under && lights.length > 0
			? coarseOf(field, SHADOW_STEPS, (x, y) =>
					lights.map((light) => reachedBy(light, null, x, y, 0)),
				)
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
			const left = open[k] * (under ? under[k] : 1);
			let bright = AMBIENT * left;

			for (let i = 0; i < lights.length; i++) {
				const seen = kept ? kept[i][k] : 1;
				bright += givenBy(lights[i], unit, x, y, 0, -sx * nz, -sy * nz, nz, left, seen, 0);
			}

			darks[k] = toned(darkOf(bright));
		}
	}

	return { field, darks, laid };
};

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

const rayCut = newCut();

/** Lines out from a light all round, more of them beginning the farther out it is. */
export const cutRays = (
	{ box }: TPatternOptions,
	light: Pick<ILit, "x" | "y">,
	bottom: number,
	darkAt: (x: number, y: number, ray: number) => number,
	hatch: IHatch,
	onCut: TOnCut,
) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	// As many whatever the light's place, so none come and go while it moves.
	const count = 2 ** Math.ceil(Math.log2((TAU * Math.hypot(width, height)) / hatch.spacing));
	const step = 14;

	for (let line = 0; line < count; line++) {
		const angle = (TAU * line) / count;
		const [c, s] = [Math.cos(angle), Math.sin(angle)];
		startCut(rayCut, line);
		const add = (far: number) => {
			const x = light.x + c * far;
			const y = light.y + s * far;
			const dark = darkAt(x, y, angle);
			const width = widthAt(hatch, line, (far * TAU) / count, dark);
			cutTo(rayCut, x, y, width, 0, far, wholeAt(hatch, dark));
		};
		// Nearer than that its rank is crowded out.
		const open = (hatch.spacing * count) / (TAU * 2 ** (rankOf(line) + 1));
		const [into, to] = spanWithin([
			[light.x, c, box.minX, box.maxX],
			[light.y, s, box.minY, bottom],
		]);
		const from = Math.max(DISK * unit, open, into);

		for (let far = from; far < to - HAIR; far += step) {
			add(far);
		}

		if (to > from) {
			add(to);
		}

		onCut(rayCut);
	}
};
