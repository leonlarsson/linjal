import { clamp, clamp01, lerp, seededRandom } from "#/lib/math";

import type { TPattern } from "../patternSchema";

import type { THole } from "./blackHoleSchema";
import { diskLightOf, jetLightOf } from "./diskLight";
import { drawnHoles } from "./holes";
import { lensingOf } from "./lensing";
import { skyOf } from "./sky";
import { type IGrid, keptTrace, unitOf } from "./trace";

/** What's to be seen at every place of a grid. */
export interface ISeen {
	/** How light it is, from 0 to 1. */
	tones: Float64Array;
	/** Which of the colors it has, from 0 to 1, where that isn't by how light it is. */
	tints: Float32Array;
}

/** How far behind the holes the sky is, next to how large each is. */
const SKY_DEPTH = 11;

/** Where a hole is while the view leans about, and there at 0. */
const leant = (hole: THole, { fieldShift, fieldShiftReach }: TPattern, index: number): THole => {
	const drift = fieldShift - Math.round(fieldShift);

	if (drift === 0) {
		return hole;
	}

	const angle = Math.PI * 2 * drift * (index % 2 === 0 ? 1 : -1);

	return {
		...hole,
		tilt: hole.tilt + Math.sin(angle) * fieldShiftReach * 60,
		turn: hole.turn + (Math.cos(angle) - 1) * fieldShiftReach * 24,
	};
};

/** All the light there is at every place of a grid: disks, jets, rings, and the sky bent round them. */
export const lightIn = (options: TPattern, grid: IGrid): ISeen => {
	const { seed, blackHole: own } = options;
	const { box, columns, rows } = grid;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.min(width, height);
	const all = columns * rows;
	const lensing = lensingOf(own.bend);
	const light = new Float64Array(all);
	const tints = new Float32Array(all);
	const holes = drawnHoles(options).map((hole, i) => leant(hole, options, i));
	const traces = holes.map((hole) => keptTrace(hole, own.bend, lensing, grid));
	const cell = width / columns;

	if (own.sky !== "none" && own.skyStrength > 0) {
		const sky = skyOf(options, cell / short);
		// The sky goes about a little as the view leans, and is back where it was at 1.
		const drift = (options.fieldShift - Math.round(options.fieldShift)) * Math.PI * 2;
		const [aside, down] = [
			Math.sin(drift) * options.fieldShiftReach * 0.25,
			(Math.cos(drift) - 1) * options.fieldShiftReach * 0.12,
		];

		for (let i = 0; i < all; i++) {
			let x = (((i % columns) + 0.5) * cell) / short - width / short / 2 + aside;
			let y = ((Math.floor(i / columns) + 0.5) / rows - 0.5) * (height / short) + down;
			let isCaught = false;

			for (const [k, { offs }] of traces.entries()) {
				const off = offs[i];

				if (off < lensing.edge) {
					isCaught = true;
					break;
				}

				const { x: hx, y: hy } = holes[k];
				const dx = (((i % columns) + 0.5) / columns - hx) * (width / short);
				const dy = ((Math.floor(i / columns) + 0.5) / rows - hy) * (height / short);
				const push = (Math.min(lensing.turnOf(off), 6) * SKY_DEPTH) / off;
				x -= dx * push;
				y -= dy * push;
			}

			light[i] = isCaught ? 0 : sky(x, y) * own.skyStrength;
			tints[i] = 0.5;
		}
	}

	// Whose dark each place is in, counted from 1: only its own disk goes before it.
	const darks = new Uint8Array(all);

	for (const [k, { offs }] of traces.entries()) {
		for (let i = 0; i < all; i++) {
			if (offs[i] < lensing.edge) {
				darks[i] = k + 1;
			}
		}
	}

	for (const [k, trace] of traces.entries()) {
		const hole = holes[k];
		const disk = diskLightOf(options, k);
		const unit = unitOf(hole, short, lensing);
		const passed = new Float32Array(all).fill(1);
		const lit = new Float32Array(all);
		const jet = jetLightOf(options, { length: hole.jetLength * 2, edge: lensing.edge });
		const upright = Math.abs(Math.sin((hole.tilt * Math.PI) / 180));
		// Never thinner than a speck, or it would come and go along its way.
		const thin = Math.max(lensing.edge * 0.018, (cell / unit) * 0.62);
		const inFront = new Uint8Array(all);

		for (let i = 0; i < trace.cells.length; i++) {
			const at = trace.cells[i];

			if (darks[at] > 0 && darks[at] !== k + 1) {
				continue;
			}

			const shift = trace.shifts[i];
			const share = trace.shares[i];
			const here =
				disk(share, trace.arounds[i]) * Math.exp(shift * own.lopsided * 3.4) * hole.light;
			const given = here * passed[at] * (trace.orders[i] === 0 ? 1 : 0.8);
			const tint =
				own.coloring === "side" ? clamp01(0.5 + shift * 1.15) : clamp01(1 - share * 1.05);
			const sum = lit[at] + given;
			tints[at] = sum > 0 ? lerp(tints[at], tint, lit[at] > 0 ? given / sum : 1) : tints[at];
			lit[at] = sum;
			passed[at] *= Math.exp(-(here * 1.6 + 0.35) * own.thickness);

			// The near half of the disk lies before the dark, and before the ring round it.
			if (trace.orders[i] === 0 && trace.offs[at] < lensing.edge * 1.1) {
				inFront[at] = 1;
			}
		}

		for (let i = 0; i < all; i++) {
			if (darks[i] > 0 && darks[i] !== k + 1) {
				continue;
			}

			const off = trace.offs[i];
			const isCaught = off < lensing.edge;
			let more = 0;

			if (own.ringStrength > 0) {
				const by = (off - lensing.edge * 1.012) / thin;

				if (by < 3 && by > -3) {
					more += Math.exp(-by * by) * own.ringStrength * (inFront[i] ? 0.25 : 1);
				}
			}

			if (own.haze > 0 && !isCaught) {
				more += own.haze * Math.max((lensing.edge / off) ** 1.7 - 0.06, 0);
			}

			if (hole.jetStrength > 0 && !isCaught) {
				more += jet(trace.xs[i], trace.ys[i] / Math.max(upright, 0.12)) * hole.jetStrength * 1.5;
			}

			if (more > 0 && lit[i] === 0) {
				tints[i] = own.coloring === "side" ? 0.75 : 0.95;
			}

			light[i] = (isCaught ? 0 : light[i] * passed[i]) + lit[i] + more * passed[i];
		}
	}

	const random = seededRandom(seed * 4391 + 11);

	for (let i = 0; i < all; i++) {
		const tone = 1 - Math.exp(-light[i] * own.brightness);
		const strewn = own.noise > 0 ? (random() - 0.5) * own.noise * Math.min(tone * 5, 1) : 0;
		light[i] = clamp((tone - 0.5) * own.contrast + 0.5 * Math.min(own.contrast, 1) + strewn, 0, 1);
	}

	return { tones: light, tints };
};
