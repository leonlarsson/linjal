import { clamp, type IBounds, TAU } from "#/lib/math";

import type { IForm, TDarkAt } from "./patternEngravingForms";
import { HAIR, SURELY } from "./patternEngravingLines";
import { movesOf } from "./patternEngravingLook";
import type { TPatternOptions } from "./patternParts";

/**
 * How dark each place in an engraving is: what each light gives it, what stands in that light's
 * way, what the page throws back up, and how closed in it is by what's beside it.
 */

export interface ILit {
	x: number;
	y: number;
	z: number;
	strength: number;
}

/** The least way round for a light near the picture's middle, in shares of half the picture. */
const LEAST_ROUND = 0.35;

export const litBy = ({ box, engraving, flowShift, variant }: TPatternOptions): ILit[] => {
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const unit = Math.min(width, height);
	const gone = movesOf(variant) === "light" ? TAU * flowShift : 0;
	const [c, s] = [Math.cos(gone), Math.sin(gone)];

	return engraving.lights.map(({ x, y, height: high, strength }) => {
		// Round the picture's middle, as wide as the picture is, so shadows swing all the way round:
		// or round a place beside it, for one so near the middle that it would hardly move.
		const [ax, ay] = [x * 2 - 1, y * 2 - 1];
		const far = Math.hypot(ax, ay);
		const on = Math.max(far, LEAST_ROUND);
		const [ux, uy] = far > 0 ? [(ax / far) * on, (ay / far) * on] : [0, -on];

		return {
			x: box.minX + width * x + ((ux * c - uy * s - ux) * width) / 2,
			y: box.minY + height * y + ((ux * s + uy * c - uy) * height) / 2,
			z: high * unit,
			strength,
		};
	});
};

/** A shade from 0 to 1 with the pattern's contrast and brightness on it. */
export const tonedBy = ({ contrast, brightness }: TPatternOptions["engraving"]) => {
	return (dark: number) => clamp(0.5 + (dark - 0.5) * contrast - brightness * 0.5, 0, 1);
};

/** How many balls that follow each other are looked at as one first. */
const RUN = 8;
/** What's kept of such a run: a ball round all their middles, and the largest radius in it. */
const PER_RUN = 5;

/** The balls a form throws its shadow by, and the runs of them. */
interface IBallRuns {
	balls: Float64Array;
	runs: Float64Array;
	/** Which ball counted most where it was last asked: most often it does so again right beside. */
	first: { shut: number; stood: number };
}

const ballRunsOf = (balls: Float64Array): IBallRuns => {
	const count = Math.ceil(balls.length / 4 / RUN);
	const runs = new Float64Array(count * PER_RUN);

	for (let run = 0; run < count; run++) {
		const [from, to] = [run * RUN * 4, Math.min((run + 1) * RUN * 4, balls.length)];
		const middle = [0, 0, 0];

		for (let i = from; i < to; i += 4) {
			for (let k = 0; k < 3; k++) {
				middle[k] += (balls[i + k] * 4) / (to - from);
			}
		}

		let [wide, largest] = [0, 0];

		for (let i = from; i < to; i += 4) {
			const [x, y, z] = middle.map((at, k) => balls[i + k] - at);
			wide = Math.max(wide, Math.sqrt(x * x + y * y + z * z));
			largest = Math.max(largest, balls[i + 3]);
		}

		runs.set([...middle, wide * (1 + SURELY) + HAIR, largest], run * PER_RUN);
	}

	return { balls, runs, first: { shut: 0, stood: 0 } };
};

/**
 * How shut in a ball leaves a place that faces a way, or 0 where it's no more than `most`, which
 * another does already.
 */
const shutBy = (
	balls: Float64Array,
	i: number,
	x: number,
	y: number,
	z: number,
	nx: number,
	ny: number,
	nz: number,
	most: number,
) => {
	const dx = balls[i] - x;
	const dy = balls[i + 1] - y;
	const dz = balls[i + 2] - z;
	const facing = dx * nx + dy * ny + dz * nz;

	if (facing <= 0) {
		return 0;
	}

	const r = balls[i + 3];
	// Where two things touch, a place may lie a hair inside the other: as shut in as on it.
	const far = Math.max(dx * dx + dy * dy + dz * dz, r * r);

	// However straight before the place it is, it shuts it in no more than that.
	if (r * r < most * far * (1 - SURELY)) {
		return 0;
	}

	return (facing * r * r) / (far * Math.sqrt(far));
};

/** How far a ball stands in the way of a light `far` off, which lies the way `ux`, `uy`, `uz`. */
const stoodBy = (
	balls: Float64Array,
	i: number,
	x: number,
	y: number,
	z: number,
	ux: number,
	uy: number,
	uz: number,
	far: number,
	isOwn: boolean,
) => {
	const dx = balls[i] - x;
	const dy = balls[i + 1] - y;
	const dz = balls[i + 2] - z;
	const r = balls[i + 3];
	const ahead = dx * ux + dy * uy + dz * uz;
	const past = isOwn ? ahead - r * 0.2 : ahead;

	if (past <= 0 || ahead > far + r) {
		return 0;
	}

	const aside = dx * dx + dy * dy + dz * dz - ahead * ahead;
	const soft = r * 0.12 + ahead * 0.09;

	if (aside >= (r + soft) * (r + soft)) {
		return 0;
	}

	const t = clamp((r + soft - Math.sqrt(Math.max(aside, 0))) / (2 * soft), 0, 1);
	// It comes into the light's way little by little.
	const stands = Math.min(past / (r * 0.3), 1);

	return t * t * (3 - 2 * t) * stands;
};

/** How much of the sky over a place the forms leave open, and how much of each light reaches it. */
export const blockedBy = (forms: IForm[], shadowStrength: number) => {
	const shades = forms.map((form) => ballRunsOf(form.shades));
	const openAt = (
		own: IForm | null,
		x: number,
		y: number,
		z: number,
		nx: number,
		ny: number,
		nz: number,
	) => {
		let open = 1;

		for (let at = 0; at < forms.length; at++) {
			const form = forms[at];
			const { minX, maxX, minY, maxY } = form.reach;
			const near = (maxX - minX + maxY - minY) / 2 + HAIR;

			if (x < minX - near || x > maxX + near || y < minY - near || y > maxY + near) {
				continue;
			}

			const { balls, runs, first } = shades[at];
			let most = balls.length > 0 ? shutBy(balls, first.shut, x, y, z, nx, ny, nz, 0) : 0;
			// So many times its own radius off, a ball shuts it in less than that one does.
			let least = 1 / Math.sqrt(most * (1 - SURELY));

			for (let run = 0; run < runs.length; run += PER_RUN) {
				const dx = runs[run] - x;
				const dy = runs[run + 1] - y;
				const dz = runs[run + 2] - z;
				// And if the largest of these is, as near as they come, so are they all.
				const off = runs[run + 3] + runs[run + 4] * least;

				if (dx * dx + dy * dy + dz * dz > off * off) {
					continue;
				}

				const from = (run / PER_RUN) * RUN * 4;
				const to = Math.min(from + RUN * 4, balls.length);

				for (let i = from; i < to; i += 4) {
					const shut = shutBy(balls, i, x, y, z, nx, ny, nz, most);

					if (shut > most) {
						most = shut;
						first.shut = i;
						least = 1 / Math.sqrt(most * (1 - SURELY));
					}
				}
			}

			open *= 1 - Math.min(most, 1) * (form === own ? 0.75 : 1);
		}

		return open;
	};
	const reachedBy = (light: ILit, own: IForm | null, x: number, y: number, z: number) => {
		const lx = light.x - x;
		const ly = light.y - y;
		const lz = light.z - z;
		const far = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
		const ux = lx / far;
		const uy = ly / far;
		const uz = lz / far;
		let seen = 1;

		for (let at = 0; at < forms.length; at++) {
			const { balls, runs, first } = shades[at];
			const isOwn = forms[at] === own;
			let most =
				balls.length > 0 ? stoodBy(balls, first.stood, x, y, z, ux, uy, uz, far, isOwn) : 0;

			// Wholly in its way is as much as anything can be.
			for (let run = 0; run < runs.length && most < 1; run += PER_RUN) {
				const dx = runs[run] - x;
				const dy = runs[run + 1] - y;
				const dz = runs[run + 2] - z;
				const wide = runs[run + 3];
				const largest = runs[run + 4];
				const ahead = dx * ux + dy * uy + dz * uz;
				const aside = dx * dx + dy * dy + dz * dz - ahead * ahead;
				// How far from the way to the light the farthest of them could be and still reach it.
				const reach = wide + largest * 1.12 + (ahead + wide) * 0.09 + HAIR;

				if (ahead + wide < 0 || aside > reach * reach * (1 + SURELY) + HAIR) {
					continue;
				}

				const from = (run / PER_RUN) * RUN * 4;
				const to = Math.min(from + RUN * 4, balls.length);

				for (let i = from; i < to; i += 4) {
					const stood = stoodBy(balls, i, x, y, z, ux, uy, uz, far, isOwn);

					if (stood > most) {
						most = stood;
						first.stood = i;
					}
				}
			}

			seen *= 1 - most * shadowStrength;
		}

		return seen;
	};

	return { openAt, reachedBy };
};

/** How bright one light makes a place that faces a way, `seen` of it getting there. */
export const givenBy = (
	light: ILit,
	unit: number,
	x: number,
	y: number,
	z: number,
	nx: number,
	ny: number,
	nz: number,
	open: number,
	seen: number,
	gloss: number,
) => {
	const lx = light.x - x;
	const ly = light.y - y;
	const lz = light.z - z;
	const far = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
	const ux = lx / far;
	const uy = ly / far;
	const uz = lz / far;
	const facing = ux * nx + uy * ny + uz * nz;
	// What's thrown back at the side away from the light, which keeps it round.
	let bright = 0.16 * Math.max(-(ux * nx + uy * ny) * 0.8 - nz * 0.25 + 0.1, 0) * open;

	if (facing > 0) {
		const away = (far / unit) * 0.75;
		bright += (facing * seen * 1.75) / (1 + away * away);

		if (gloss > 0) {
			// Where it sends the light straight at whoever looks, the paper is left bare.
			const half = Math.sqrt(ux * ux + uy * uy + (uz + 1) * (uz + 1));
			bright += seen * Math.max((ux * nx + uy * ny + (uz + 1) * nz) / half, 0) ** 40 * gloss;
		}
	}

	return bright * light.strength;
};

/** What there is of light everywhere, wherever it's open. */
export const AMBIENT = 0.1;

/** Light as ink: what twice the light takes off gets less the lighter it is already. */
export const darkOf = (bright: number) => Math.exp(-1.55 * bright);

/** How dark a form is at a place on it. */
export const darkOn = (
	form: IForm,
	forms: IForm[],
	lights: ILit[],
	{ engraving }: TPatternOptions,
	unit: number,
	darkness: number,
): TDarkAt => {
	const { openAt, reachedBy } = blockedBy(forms, engraving.shadowStrength);
	const toned = tonedBy(engraving);

	return (x, y, z, nx, ny, nz, shut = 0, opens = null, at = 0) => {
		const known = opens?.[at] ?? -1;
		const open = known < 0 ? openAt(form, x, y, z, nx, ny, nz) : known;

		if (opens) {
			opens[at] = open;
		}

		let bright = AMBIENT * open;

		for (const light of lights) {
			const isLit = (light.x - x) * nx + (light.y - y) * ny + (light.z - z) * nz > 0;
			const seen = isLit ? reachedBy(light, form, x, y, z) : 0;
			bright += givenBy(light, unit, x, y, z, nx, ny, nz, open, seen, form.isMatte ? 0 : 2.5);
		}

		const dark = darkOf(bright * (1 - shut * 0.55));

		return toned(darkness >= 0 ? dark + (1 - dark) * darkness * 0.7 : dark * (1 + darkness * 0.85));
	};
};

export const unitOf = (box: IBounds) => Math.min(box.maxX - box.minX, box.maxY - box.minY);
