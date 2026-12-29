import { mixColors } from "#/lib/color";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { noiseField } from "../shared/noise";
import { simplifiedLoop } from "../shared/outlines";
import type { IRect, TPen } from "../shared/pen";

import type { TFlux } from "./fluxSchema";

/** One line of light, before the screen it's seen on has worn it. */
export interface IRay {
	spots: TVec[];
	color: string;
	/** How bright it is, from 0 to 1. */
	level: number;
	/** How wide, in finest lines. */
	width?: number;
	/** How much it's worn, next to the rest. */
	wear?: number;
	/** How much of its light is left at its end. */
	fade?: number;
	/** Whether it comes up from nothing at its start and goes down to it at its end. */
	isSoft?: boolean;
	/** The part of the picture it's seen in. */
	window: IRect;
}

interface ILightOptions {
	look: TFlux;
	/** The finest line, in px. */
	thin: number;
	seed: number;
	short: number;
	/** What light is made of: black on a dark ground, white on a light one, where it's ink instead. */
	nothing: string;
	time: number;
	/** The picture's corner: places are counted from there until they're drawn, so it's alike anywhere. */
	corner: TVec;
}

const MOST_SHEETS = 18;
const LEVELS = 8;
/** Widths go up by this much, so lines alike are one shape. */
const WIDTH_STEP = 1.3;

/** A line in even steps, the first of them cut short by `phase`. */
const resampled = (spots: TVec[], step: number, phase: number) => {
	const even: TVec[] = [spots[0]];
	let left = step * phase;

	for (let i = 1; i < spots.length; i++) {
		const [[ax, ay], [bx, by]] = [spots[i - 1], spots[i]];
		const long = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2);

		while (left < long) {
			even.push([lerp(ax, bx, left / long), lerp(ay, by, left / long)]);
			left += step;
		}

		left -= long;

		// A corner stays where it is.
		// Along a straight nothing is lost without it.
		if (long < step * 4) {
			even.push(spots[i]);
		}
	}

	even.push(spots[spots.length - 1]);

	return even;
};

/** Whether a place is seen in a window, or so near that a wide line there would be. */
const isSeen = ([x, y]: TVec, { x: left, y: top, width, height }: IRect, near: number) =>
	x > left - near && x < left + width + near && y > top - near && y < top + height + near;

interface IPut {
	/** How bright it is, from 0 to 1. */
	step: number;
	name: string;
	draw: () => void;
}

/**
 * Draws lines as light on an old screen.
 * They lie in sheets, and where sheets cross their light adds up and burns towards white.
 */
export const makeLight = (
	{ look, thin, seed, short, nothing, time, corner }: ILightOptions,
	pen: TPen,
) => {
	const sheetCount = 1 + Math.round(look.burn * (MOST_SHEETS - 1));
	const sheets = Array.from({ length: sheetCount }, (): IPut[] => []);
	const worn = noiseField(seed + 41, short * 0.045 * look.wearLength, 0.9, time);
	const slow = noiseField(seed + 43, short * 0.3 * look.wearLength, 0.7);
	const way = (look.ghostAngle / 360) * TAU;
	const ghostBy: TVec = [
		Math.cos(way) * look.ghostShift * short,
		Math.sin(way) * look.ghostShift * short,
	];
	let count = 0;

	const put = (sheet: number, { spots, color, window }: IRay, level: number, width: number) => {
		const step = Math.round(clamp(level, 0, 1) * LEVELS) / LEVELS;

		if (step > 0 && spots.length > 1) {
			const wide = WIDTH_STEP ** Math.round(Math.log(width) / Math.log(WIDTH_STEP));
			const shade = mixColors(nothing, color, step);
			const layer = mod(sheet, sheetCount);
			// Each strength of light is a shape, and they come and go as it moves.
			const name = `Light ${shade} ${wide.toFixed(1)} wide, layer ${layer + 1}`;
			sheets[layer].push({
				step,
				name,
				draw: () => {
					pen.through({ ...window, x: window.x + corner[0], y: window.y + corner[1] });
					// A wide line hides more of a corner than a fine one, but up close its bends still show.
					const off = clamp(wide * 0.05, short * 0.0003, short * 0.0008);
					const fewer = simplifiedLoop(spots, off);
					const there = fewer.map(([x, y]): TVec => [x + corner[0], y + corner[1]]);
					pen.line(there, { color: shade, width: wide, name });
				},
			});
		}
	};

	const ray = (one: IRay) => {
		const { spots, level, width = 1, wear: own = 1, fade = 1, isSoft = false } = one;
		const sheet = count;
		count++;
		const random = seededRandom(seed * 911 + count * 37);
		const isWorn = look.wear * own;
		const strength = level * lerp(1, 0.55 + random() * 0.9, isWorn);
		const wide = thin * width * look.thickness;

		if (spots.length < 2 || strength <= 0) {
			return;
		}

		if (look.bloom > 0) {
			put(sheet + 5, one, strength * look.bloom * 0.16, wide * 5);
		}

		for (let i = 1; i <= look.ghostCount && look.ghostStrength > 0; i++) {
			const moved = spots.map(([x, y]): TVec => [x + ghostBy[0] * i, y + ghostBy[1] * i]);
			const left = (1 - (i - 1) / look.ghostCount) * 0.4;
			put(
				sheet + 3 + i,
				{ ...one, spots: moved },
				strength * look.ghostStrength * left,
				wide * 1.6,
			);
		}

		if (isWorn <= 0 && fade === 1 && !isSoft) {
			put(sheet, one, strength, wide);

			return;
		}

		// It comes and goes along the way, in runs that are each one brightness.
		let run: TVec[] = [];
		let last = -1;
		const off = random() * short;
		const near = short * 0.03 + wide * 5;
		const endRun = () => put(sheet, { ...one, spots: run }, last, wide * lerp(0.8, 1.25, last));

		const all = resampled(spots, short * lerp(0.008, 0.022, random()), random());

		for (const [i, spot] of all.entries()) {
			// What's outside isn't worn: most of a part seen through a gap is.
			if (!isSeen(spot, one.window, near)) {
				if (last > 0) {
					run.push(spot);
					endRun();
				}

				[run, last] = [[spot], 0];
				continue;
			}

			// Half of it is the line's own.
			// Otherwise lines side by side would break off together, as blocks.
			const here =
				worn(spot[0] * 0.6 + off, spot[1] + off) * 0.55 +
				worn(spot[0], spot[1]) * 0.15 +
				slow(spot[0], spot[1]) * 0.3;
			const left = clamp((here - 0.5) * 3.4 + 0.52, 0, 1);
			const share = i / all.length;
			const seen =
				lerp(1, fade, share) * (isSoft ? Math.min(Math.sin(Math.PI * share) * 1.6, 1) : 1);
			const lit = strength * lerp(1, left * 1.35, isWorn) * seen;
			const at = Math.round(clamp(lit, 0, 1) * LEVELS) / LEVELS;

			if (at !== last && run.length > 0) {
				run.push(spot);
				endRun();
				run = [];
			}

			run.push(spot);
			last = at;
		}

		endRun();
	};

	return {
		ray,
		draw: () => {
			for (const sheet of sheets) {
				pen.lift();

				// The dim under the bright, and always in one order, so each is found again as it moves.
				const inOrder = [...sheet].sort(
					(one, other) =>
						one.step - other.step || (one.name < other.name ? -1 : one.name > other.name ? 1 : 0),
				);

				for (const { draw } of inOrder) {
					draw();
				}
			}
		},
	};
};
