import { clamp, mod, TAU } from "#/lib/math";

import type { TPixelThing } from "./patternPixelThings";

/**
 * How a Pixel land moves. Two settings do it, each back where it was at every whole turn:
 * `flowShift` has the water glint, the clouds drift and the stars twinkle, and
 * `pixelLand.dayShift` takes the hour round through a day and a night. While both are at 0 all
 * here gives what the still picture has.
 */

/** How far into its turn a setting is, from 0 to just under 1. */
export const turnOf = (shift: number) => {
	const turn = mod(shift, 1);

	return turn > 1 - 1e-7 || turn < 1e-7 ? 0 : turn;
};

/** The steps a turn is drawn in, so frames between two of them are alike and made once. */
export const LAND_STEPS = 192;

/** The steps a turn's water moves in: fewer, a few a second. */
const WATER_STEPS = 64;

/**
 * Something thrown that changes into others and back, `rounds` times a turn, from 0 to 1 or a
 * little over: it goes round a circle through two throws, so it's never still or all alike.
 */
export const stirred = (flow: number, rounds: number, at: (again: number) => number) => {
	if (flow === 0) {
		return at(0);
	}

	const angle = (TAU * rounds * Math.floor(flow * WATER_STEPS)) / WATER_STEPS;

	return 0.5 + (at(0) - 0.5) * Math.cos(angle) + (at(7919) - 0.5) * Math.sin(angle);
};

/**
 * Something thrown over a plane that drifts along it, `way` pixels a turn. Two of it a turn apart
 * go over into each other on the way, so it's back where it was without ever turning round.
 */
export const drifting = (flow: number, way: number, at: (shift: number) => number) => {
	if (flow === 0) {
		return at(0);
	}

	const [now, next] = [at(Math.round(flow * way)), at(Math.round((flow - 1) * way))];

	return 0.5 + ((now - 0.5) * (1 - flow) + (next - 0.5) * flow) / Math.hypot(1 - flow, flow);
};

/** Back and forth `rounds` times a turn, from -1 to 1 round where it is at rest, by its own luck. */
export const swaying = (flow: number, rounds: number, luck = 0) =>
	flow === 0
		? 0
		: (Math.sin(TAU * (flow * rounds + luck)) - Math.sin(TAU * luck)) /
			(1 + Math.abs(Math.sin(TAU * luck)));

/** Whether something is in a short spell of its own, `share` of each of its rounds; never at rest. */
export const spellOf = (flow: number, rounds: number, luck: number, share: number) => {
	const at = mod(flow * rounds + share + luck * (1 - share), 1);

	return flow > 0 && at < share ? at / share : null;
};

/* The day. */

/** When each comes up and goes down, in hours: a sun sets as the moon rises. */
const UP_FROM = { sun: 5.5, moon: 20.2 };
const UP_FOR = { sun: 15, moon: 9.6 };
type TLightSort = keyof typeof UP_FROM;

/** Behind the land for certain once it's this far below the horizon, of the way to its lowest. */
const OUT_OF_SIGHT = 0.15;

/** How high it stands at an hour, from -1 at its lowest to 1 at its highest, and how far across. */
const heightAt = (sort: TLightSort, hour: number) => {
	const since = mod(hour - UP_FROM[sort], 24);
	const up = UP_FOR[sort];
	const turn = since < up ? (0.5 * since) / up : 0.5 + (0.5 * (since - up)) / (24 - up);

	return { up: Math.sin(TAU * turn), across: -Math.cos(TAU * turn) };
};

interface ISky {
	/** The picture's measures, in pixels, and the horizon's row. */
	rows: number;
	horizon: number;
	unit: number;
	/** The hour at rest, and how much of a day has gone by since. */
	hour: number;
	day: number;
}

const isLight = (one: TPixelThing): one is TPixelThing & { sort: TLightSort } =>
	one.sort === "sun" || one.sort === "moon";

/** How far across the sky goes from side to side, as a share of the picture. */
const ACROSS = 0.36;

/**
 * The things once some of a day has gone by: a sun goes round from where it was put, over the
 * sky, down behind the land and back there a day later. Where there's a sun and no moon, a moon
 * comes up when it's down, and the other way round.
 */
export const thingsAtDay = (things: TPixelThing[], sky: ISky): TPixelThing[] => {
	const { rows, horizon, unit, hour, day } = sky;
	const lights = things.filter(isLight);

	if (day === 0 || lights.length === 0) {
		return things;
	}

	const [first] = lights;
	// It sets on the side it's on, late in the day, so it comes back over the picture.
	const wayOf = ({ sort, x }: (typeof lights)[number]) =>
		heightAt(sort, hour).across * (x - 0.5) < 0 ? -1 : 1;
	const moved = things.map((one) => {
		if (!isLight(one)) {
			return one;
		}

		const [rest, now] = [heightAt(one.sort, hour), heightAt(one.sort, hour + day * 24)];
		const r = (one.size * unit) / 2;
		const y = one.y * rows;
		const by = now.up - rest.up;
		// Near the picture's top at its highest, and right out of sight soon after it's down.
		const climb = Math.max(y - Math.max(r * 1.5, horizon * 0.2), 0) / Math.max(1 - rest.up, 0.25);
		const fall = Math.max(horizon + r * 2.2 - y, 0) / Math.max(rest.up + OUT_OF_SIGHT, 0.15);

		return {
			...one,
			x: one.x + (now.across - rest.across) * ACROSS * wayOf(one),
			y: (y - by * (by > 0 ? climb : fall)) / rows,
		};
	});
	const missing = (["sun", "moon"] as const).filter((sort) =>
		lights.every((one) => one.sort !== sort),
	);

	return [
		...moved,
		...missing.map((sort): TPixelThing => {
			const [rest, now] = [heightAt(sort, hour), heightAt(sort, hour + day * 24)];
			const size = first.size * (sort === "moon" ? 0.72 : 1.2);
			// Out of sight while the day hasn't begun, since it isn't in the picture then.
			const up = now.up - Math.max(rest.up + OUT_OF_SIGHT, 0);
			const r = (size * unit) / 2;
			const low = horizon + Math.min(-up / OUT_OF_SIGHT, 1) * r * 2.2;

			return {
				...first,
				id: `day-${sort}`,
				sort,
				look: "auto",
				size,
				x: 0.5 + now.across * ACROSS * wayOf(first),
				y: (up > 0 ? horizon - up * (horizon * 0.74) : low) / rows,
			};
		}),
	];
};

/**
 * How much of something is lit from the right, from 0 to 1: the light goes over it a row or a
 * pixel at a time as the sun passes, and at rest it's lit from one side alone. `rest` and `now`
 * are where the light is of it, as shares of the picture, below 0 to the left.
 */
export const shareFromRight = (rest: number, now: number) => {
	const HALF = 0.06;
	// As if it stood clear of it at rest, however near it is.
	const clear = rest > 0 ? Math.max(HALF - rest, 0) : Math.min(-HALF - rest, 0);

	return clamp(
		(now + clear * Math.max(1 - Math.abs(now - rest) / 0.2, 0)) / (HALF * 2) + 0.5,
		0,
		1,
	);
};

/** A chimney's smoke or a cloud: how much of it there is along its way, coming and going softly. */
export const comesAndGoes = (along: number, soft: number) =>
	clamp(Math.min(along, 1 - along) / soft, 0, 1);

/** Where the light the land is lit by comes from, between the sun and the moon as one goes down. */
export const lightColumn = (lights: { x: number; y: number }[], reach: number) => {
	if (lights.length === 0) {
		return null;
	}

	const highest = Math.min(...lights.map((one) => one.y));
	const weights = lights.map((one) => clamp(1 - (one.y - highest) / reach, 0, 1));
	const sum = weights.reduce((all, one) => all + one, 0);

	return lights.reduce((x, one, i) => x + (one.x * weights[i]) / sum, 0);
};
