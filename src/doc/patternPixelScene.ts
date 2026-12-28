import { clamp, lerp } from "#/lib/math";

import type { TPatternOptions } from "./patternParts";
import type { IHour } from "./patternPixelHours";
import { hazeOf, type IPalette, type TLandPaint, TONES } from "./patternPixelPaints";
import { type IScreen, LAND, SKY, type TRamp } from "./patternPixelScreen";
import type { TInk } from "./patternPixelSprites";
import type { TLandStyle } from "./patternPixelThings";
import { shareFromRight } from "./patternPixelTime";

/** What every painter of a Pixel land works on: the scene, and how light and far off a place is. */

/** A layer of the land: where it begins at each column, and how it's painted. */
export interface ILayer {
	top: Int16Array;
	isWater?: boolean;
	paint: () => void;
}

/** A color on a ramp. */
export type TTone = [TRamp, number];

/** A tone of something painted in a color of its own, from 0 in deep shade to 5 in full light. */
export type TBrush = (x: number, y: number, paint: TLandPaint, tone: number) => void;

export interface IScene {
	screen: IScreen;
	columns: number;
	rows: number;
	/** The picture's measure: about its height, less in one that's tall and narrow. */
	unit: number;
	/** The row the land or the water begins at. */
	horizon: number;
	style: TLandStyle;
	hour: IHour;
	options: TPatternOptions;
	seed: number;
	/** The suns and moons, the one the land is lit by first. */
	lights: { x: number; y: number; r: number; restX: number }[];
	/** The column the land is lit from, at rest and now. */
	litFrom: { rest: number; now: number } | null;
	/** How far into its turn what moves by itself is, and the day. */
	flow: number;
	day: number;
	/** The sky as it was before any of them was painted on it. */
	bare: Float32Array;
	hasOwnLand: boolean;
	palette: IPalette;
	/** The ramps that are a thing's own color. */
	thingRamps: Set<TRamp>;
	/** Where what's in the water makes it shallow. */
	shoals: ((x: number, y: number) => number)[];
}

/** How far off a row is, from 0 for the farthest land to 1 at the picture's foot. */
export const depthOf = ({ horizon, rows, unit }: IScene, y: number) =>
	y <= horizon
		? 0.5 * clamp(1 - (horizon - y) / (unit * 0.24), 0, 1)
		: 0.5 + (0.5 * (y - horizon)) / Math.max(rows - horizon, 1);

/** The sky's tone at a row, before the light's glow. */
export const skyToneAt = ({ hour, horizon }: IScene, y: number) =>
	lerp(hour.top, hour.low, clamp(y / Math.max(horizon, 1), 0, 1) ** 1.25);

/** How much of the way from one of the sky's colors to the next is dithered. */
export const DITHER_REACH = 0.6;
/** How far the light of the sun or moon spreads through the sky. */
export const SKY_GLOW = 0.4;

/** Flat for most of the way from one color to the next, and dithered where the one turns into the other. */
export const steppedSky = ({ screen }: IScene, tone: number) => {
	const level = clamp(tone, 0, 1) * screen.steps[SKY];
	const under = Math.floor(level);

	return under + clamp((level - under - 0.5) / DITHER_REACH + 0.5, 0, 1);
};

/**
 * A tone as a step of a ramp: a whole one, since large areas are never dithered. Only while a day
 * goes by is there a short while between two, so land turns from one color to the next through
 * a dither and never all at once.
 */
export const settled = ({ day }: Pick<IScene, "day">, level: number) => {
	const soft = 0.4 * Math.min(Math.min(day, 1 - day) / 0.01, 1);

	if (soft === 0) {
		return Math.round(level);
	}

	const under = Math.floor(level);

	return under + clamp((level - under - 0.5) / soft + 0.5, 0, 1);
};

/** Land in the sky's or the land's own row of colors, where nothing has a color of its own. */
const plainInksAt = (scene: IScene, depth: number): Record<TInk, TTone> => {
	const { hour, screen, options, hasOwnLand } = scene;
	const [skySteps, landSteps] = screen.steps;
	// Whole colors, but for a row so short that it has nothing between light and dark.
	const by = landSteps > 2 ? 1 : 2;
	const settle = (tone: number, steps: number) =>
		settled(scene, clamp(tone, 0, 1) * steps * by) / by;
	const air = (1 - depth) ** 1.3 * options.pixelLand.mist * 0.55;
	const day = clamp((hour.bright - 0.42) / 0.58, 0, 1);
	const own = hasOwnLand
		? lerp(lerp(0.74, 0.9, day), lerp(-0.1, 0.3, day), depth ** 0.8)
		: lerp(lerp(hour.far, hour.near, depth), hour.low, air);
	const base = settle(own, landSteps);
	const lit = Math.min(Math.max(settle(own + hour.lit, landSteps), base + 1 / by), landSteps);
	const pale = lerp(0.6, 1, clamp((hour.bright - 0.42) / 0.12, 0, 1));
	const paleLevel = settle(lerp(pale, hour.low, air), skySteps);
	const dimLevel = settle(lerp(pale - 0.3, hour.low, air), skySteps);

	return {
		base: [LAND, base],
		lit: [LAND, lit],
		dark: [LAND, Math.max(base - 1 / by, 0)],
		snow: [SKY, paleLevel],
		snowDim: [SKY, clamp(dimLevel, 0, Math.max(paleLevel - 1 / by, 0))],
		pale: [SKY, paleLevel],
		paleDim: [SKY, clamp(dimLevel, 0, Math.max(paleLevel - 1 / by, 0))],
		lamp: hour.lamps > 0.3 ? [SKY, skySteps] : [LAND, 0],
	};
};

/**
 * What each ink is at a depth, farther off more like the sky behind, for land that's painted in a
 * color of its own or, where it has none, in the land's.
 */
export const inksAt = (scene: IScene, depth: number, paint: TLandPaint): Record<TInk, TTone> => {
	const inks = plainInksAt(scene, depth);
	const ramp = scene.palette.rampOf(paint, hazeOf(depth));

	return ramp === null ? inks : { ...inks, base: [ramp, 2], lit: [ramp, 4], dark: [ramp, 1] };
};

/** The tones of a paint at a depth, from 0 to 5, whether or not it has a color of its own. */
export const tonesAt = (scene: IScene, depth: number, paint: TLandPaint) => {
	const ramp = scene.palette.rampOf(paint, hazeOf(depth));
	const { base } = plainInksAt(scene, depth);
	const steps = scene.screen.steps[LAND];
	const toneOf = (tone: number): TTone =>
		ramp === null
			? [LAND, clamp(Math.round(base[1] + ((tone - 2.4) * Math.max(steps, 1)) / 4), 0, steps)]
			: [ramp, clamp(tone, 0, TONES - 1)];
	// Asked for every pixel, so the whole tones are made once.
	const whole = Array.from({ length: TONES }, (_, tone) => toneOf(tone));

	return (tone: number): TTone => whole[tone] ?? toneOf(tone);
};

/** What puts a pixel of a tone down: on the screen alone, or in the water under it as well. */
export type TPen = (x: number, y: number, tone: TTone) => void;

/** A brush for things at a depth that puts its pixels down with a pen. */
export const brushOf = (scene: IScene, depth: number, pen: TPen): TBrush => {
	const tones = new Map<TLandPaint, (tone: number) => TTone>();

	return (x, y, paint, tone) => {
		let of = tones.get(paint);

		if (!of) {
			of = tonesAt(scene, depth, paint);
			tones.set(paint, of);
		}

		pen(x, y, of(Math.round(tone)));
	};
};

/** A brush for things at a depth: their pixels, in tones of what they're made of. */
export const brushAt = (scene: IScene, depth: number): TBrush => {
	const { set } = scene.screen;

	return brushOf(scene, depth, (x, y, tone) => set(x, y, tone[0], tone[1]));
};

/**
 * Mist over a layer, for how thick it is at a place, or null where the land shows through it: first
 * the land a step paler and then, far off alone, the sky's own light, so no dark land is ever
 * dotted with the sky's lightest.
 */
export const mistOver = (scene: IScene, depth: number, inks: Record<TInk, TTone>) => {
	const { hour, screen, day } = scene;
	const [skySteps, landSteps] = screen.steps;
	const sky: TTone = [SKY, settled(scene, hour.low * skySteps)];
	const [of, base] = inks.base;
	const pale: TTone = [
		of,
		Math.min((day > 0 ? base : Math.floor(base)) + 1, of === LAND ? landSteps : TONES - 1),
	];

	return (x: number, y: number, veil: number): TTone | null => {
		if (veil <= 0) {
			return null;
		}

		const threshold = screen.threshold(x, y);

		if (depth < 0.35 && veil * 2 - 1 > threshold) {
			return sky;
		}

		return veil * (depth < 0.35 ? 2 : 1) > threshold ? pale : null;
	};
};

/** How much of what's at a column is lit from the right: 0 or 1, but for while a sun passes. */
export const fromRightAt = ({ litFrom, columns }: IScene, x: number) =>
	litFrom ? shareFromRight((litFrom.rest - x) / columns, (litFrom.now - x) / columns) : 0;

export const lightAt = (scene: IScene, x: number) => (fromRightAt(scene, x) > 0.5 ? 1 : -1);

/** The side it's lit from at rest, for what would turn round with it: a house. */
export const restLightAt = ({ litFrom }: IScene, x: number) =>
	litFrom && litFrom.rest > x ? 1 : -1;
