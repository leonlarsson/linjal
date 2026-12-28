import { warmFrom } from "./drawn";
import { clamp, ditherAt } from "./field";
import { SHADES } from "./ramps";
import type { TPixelLight } from "./schema";

/** What lights a picture. Lights of a kind this version doesn't know light nothing. */
export interface ILighting {
	lights: readonly (Pick<TPixelLight, "kind" | "x" | "y" | "reach" | "strength" | "isHidden"> & {
		/** The block that brings it and has its light on itself already, worked out in the round. */
		of?: object;
	})[];
	/** How light it is all round, 0 at night and 1 at noon. */
	daylight: number;
}

/** Below this much daylight it gets darker faster, by this many shades more at none. */
const EVENING = 0.6;
const NIGHT = 1.9;
/** How many shades a lamp has to add before all of what it lights takes its warmth. */
const ALL_WARM = 3.4;

/** By day a lamp's warmth is too faint to see: this share of it at noon, less the darker it is, is left out, or it would show as stray dots. */
const FAINT = 0.34;

/** Pixels are asked about in runs, so the lamps that reach one are found once for a square of so many. */
const NEAR = 16;

/** Gives the lamps that may reach a pixel: of a village's hundred it's seldom more than a few. */
const lampsNear = <TLamp extends { x: number; y: number; reach: number }>(
	lamps: readonly TLamp[],
) => {
	const squares = new Map<number, readonly TLamp[]>();
	let last = Number.NaN;
	let found: readonly TLamp[] = [];

	return (x: number, y: number) => {
		const [column, row] = [Math.floor(x / NEAR), Math.floor(y / NEAR)];
		const square = row * 4096 + column;

		if (square !== last) {
			last = square;
			let near = squares.get(square);

			if (!near) {
				const [left, top] = [column * NEAR, row * NEAR];
				near = lamps.filter((lamp) => {
					const dx = lamp.x - clamp(lamp.x, left, left + NEAR);
					const dy = lamp.y - clamp(lamp.y, top, top + NEAR);

					return dx * dx + dy * dy < lamp.reach * lamp.reach;
				});
				squares.set(square, near);
			}

			found = near;
		}

		return found;
	};
};

/** How much of a lamp's light is seen, the more the darker it is. */
export const darknessOf = (daylight: number) => 1.08 - daylight;

/**
 * What lights a picture of so many colors, as a function that gives the place each pixel gets: its shade
 * and what each light adds by which way it faces, and in the warm colors where a lamp's light is on it.
 */
export const lightingOf = ({ lights, daylight }: ILighting, colorCount: number) => {
	const shining = lights.filter(({ isHidden }) => !isHidden);
	const suns = shining.filter(({ kind }) => kind === "sun");
	const lampsAt = lampsNear(shining.filter(({ kind }) => kind === "lamp"));
	const warm = warmFrom(colorCount);
	// A shade or so darker into the evening, and three at night, which is what lamps stand out from.
	const allRound = daylight * 1.5 - 1.25 - Math.max(1 - daylight / EVENING, 0) * NIGHT;
	const dark = darknessOf(daylight);
	const faint = daylight * FAINT;

	return (
		x: number,
		y: number,
		of: number,
		shade: number,
		nx: number,
		ny: number,
		/** A block that's built, and how much of its own lamps' light is on it here. */
		built?: object,
		own = 0,
	) => {
		let value = shade + allRound;

		for (const sun of suns) {
			const dx = sun.x - x;
			const dy = sun.y - y;
			value +=
				((nx * dx + ny * dy) / (Math.sqrt(dx * dx + dy * dy) + 14)) *
				(1.1 + daylight * 1.2) *
				sun.strength;
		}

		let warmth = own * dark;
		value += warmth;

		for (const lamp of lampsAt(x, y)) {
			const dx = lamp.x - x;
			const dy = lamp.y - y;
			const far = Math.sqrt(dx * dx + dy * dy * 1.21);

			if (far < lamp.reach && (!lamp.of || lamp.of !== built)) {
				const near = 1 - far / lamp.reach;
				const given = near * dark * (3.6 + ((nx * dx + ny * dy) / (far + 4)) * 2.2) * lamp.strength;
				value += given + (ditherAt(x, y) - 0.5) * 0.7 * (1 - daylight);
				warmth += Math.max(given, 0);
			}
		}

		const place = of * SHADES + clamp(Math.round(value), 0, SHADES - 1);

		return warmth > 0 && warmth / ALL_WARM - faint > ditherAt(x + 1, y + 2) ? warm + place : place;
	};
};

/** The place a pixel gets, by where it is, what it's of, its shade and which way it faces. */
export type TLight = ReturnType<typeof lightingOf>;
