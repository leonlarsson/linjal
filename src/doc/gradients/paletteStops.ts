import type { TLab } from "#/lib/color";
import { clamp, lerp, mod, thousandths, turnBetween } from "#/lib/math";
import { colorOfLch, type ILch, labOfLch, lchOf, strongestAt } from "#/lib/oklch";

import { MOST_COLORS, type TGradientColor } from "./gradientSchema";
import { easedBetween } from "./paletteTaste";

/** One color of a palette that's being made. */
export interface IStop extends ILch {
	at: number;
	/** As it was given, for one that stays just as it is. */
	color?: string;
}

/** Below this a color has no hue to speak of, and goes with any. */
const NEUTRAL = 0.025;
/** How far it is from one color to the next. */
export const GAP = 0.2;
/** A given one this near an end takes its place. */
export const AT_END = 0.1;
/** How strong the colors are on the way, as a share of the strongest there can be. */
const STRENGTH = [0.7, 0.82, 0.92, 0.95, 0.95, 0.9];

export const isNeutral = ({ chroma }: ILch) => chroma < NEUTRAL;

/** Given colors from the darkest to the lightest, each only once. */
export const givenStops = (colors: string[]) =>
	[...new Set(colors)]
		.map((color): IStop => ({ ...lchOf(color), color, at: 0 }))
		.sort((one, other) => one.light - other.light);

/** Stops as a gradient's colors, some of them kept in it. */
export const colorsOfStops = (stops: IStop[], kept: IStop[]): TGradientColor[] =>
	stops.map((stop, i) => ({
		id: `c${i + 1}`,
		color: stop.color ?? colorOfLch(stop),
		at: thousandths(stop.at),
		...(kept.includes(stop) && { isKept: true }),
	}));

/** What a row of evenly spaced values is some way along it. */
export const along = (row: number[], at: number) => {
	const place = clamp(at, 0, 1) * (row.length - 1);
	const from = Math.min(Math.floor(place), row.length - 2);

	return lerp(row[from], row[from + 1], place - from);
};

/** A color with so much of the strength its hue can have there. */
export const strengthened = (light: number, hue: number, share: number, most = 1): ILch => ({
	light,
	hue,
	chroma: Math.min(strongestAt(light, hue) * share, most),
});

/** How strong a hue is at the most: bright green and magenta are loud before they're as strong as can be. */
const loudestAt = (hue: number) =>
	0.26 -
	0.09 * easedBetween(100, 125, hue) * (1 - easedBetween(165, 200, hue)) -
	0.035 * easedBetween(290, 310, hue) * (1 - easedBetween(335, 350, hue));

/** Yellow is mud where it's dark: it goes to red or to green there. */
const clearHue = (hue: number, light: number) => {
	const own = mod(hue, 360);

	return own < 38 || own > 148
		? own
		: lerp(own, own < 98 ? 38 : 148, 1 - easedBetween(0.42, 0.72, light));
};

/** Has each hue go on from the one before, the short way round or, before one of them, the long way. */
export const unwindHues = (stops: IStop[], longAt?: number) => {
	for (let i = 1; i < stops.length; i++) {
		const turn = turnBetween(stops[i - 1].hue, stops[i].hue);
		stops[i].hue = stops[i - 1].hue + (i === longAt ? turn - Math.sign(turn || 1) * 360 : turn);
	}
};

/** Colors without a hue get that of the nearest that has one, so the way past them stays the same. */
export const lendHues = (stops: IStop[], unsaid = 0) => {
	const own = stops.map((stop) => (isNeutral(stop) ? null : stop.hue));

	for (const [i, stop] of stops.entries()) {
		const byNearness = stops.map((_, way) => own[i - way] ?? own[i + way] ?? null);
		stop.hue = byNearness.find((hue) => hue !== null) ?? unsaid;
	}
};

/** How far a turn of the hue takes one color from another, from 0 to 1: past half, a plain mix of them is gray. */
export const farnessOf = (one: ILch, other: ILch, turn = turnBetween(one.hue, other.hue)) =>
	Math.min(one.chroma, other.chroma) > 0.05 ? easedBetween(50, 110, Math.abs(turn)) : 0;

/** Moves stops apart until there's room between them, more where far hues need others between. */
export const spreadApart = (stops: IStop[], least: number, most: number) => {
	const gaps = stops
		.slice(1)
		.map((stop, i) => GAP * (1 + farnessOf(stops[i], stop, stop.hue - stops[i].hue)));
	const wanted = gaps.reduce((sum, gap) => sum + gap, 0);
	const fits = Math.min((most - least) / Math.max(wanted, 0.001), 1);
	const [first, last] = [stops[0], stops[stops.length - 1]];

	for (let round = 0; round < 12; round++) {
		for (const [i, gap] of gaps.entries()) {
			const lack = gap * fits - (stops[i + 1].at - stops[i].at);

			if (lack > 0) {
				stops[i].at -= lack / 2;
				stops[i + 1].at += lack / 2;
			}
		}

		const by = Math.max(least - first.at, 0) - Math.max(last.at - most, 0);

		for (const stop of stops) {
			stop.at = clamp(stop.at + by, least, most);
		}
	}
};

/** How strong a stop is, of what it could be. */
const shareOf = ({ light, chroma, hue }: IStop) => Math.min(chroma / strongestAt(light, hue), 1);

/** Beside a muted color it's muted a little too, or that would be a stripe. */
const mutedBy = (share: number, at: number, stop: IStop) =>
	stop.color === undefined || stop.at < 0.08 || stop.at > 0.95
		? share
		: lerp(share, shareOf(stop), 0.8 * (1 - easedBetween(0, 0.35, Math.abs(at - stop.at))));

export type TLightAt = (at: number, from: IStop, to: IStop, by: number) => number;

interface IFilling {
	/** How light it is between two stops. */
	lightAt: TLightAt;
	/** How far the hue swings aside between two given ones, in degrees. */
	swing?: number;
	/** Whether the way from one to the next is to be filled; all are, unless said. */
	isOpen?: (from: IStop, to: IStop) => boolean;
}

/** Fills the ways between stops with rich colors, as many as there's room for and as far hues need. */
export const filled = (
	stops: IStop[],
	{ lightAt, swing = 0, isOpen = () => true }: IFilling,
): IStop[] => {
	let room = MOST_COLORS - stops.length;
	const all: IStop[] = [];

	for (const [i, from] of stops.entries()) {
		all.push(from);
		const to = stops[i + 1];

		if (!to || !isOpen(from, to)) {
			continue;
		}

		const wide = to.at - from.at;
		const least = farnessOf(from, to, to.hue - from.hue) > 0.2 && wide > 0.22 ? 1 : 0;
		const count = Math.min(Math.max(Math.round(wide / GAP) - 1, least), room);
		room -= count;

		for (let k = 1; k <= count; k++) {
			const by = k / (count + 1);
			const at = lerp(from.at, to.at, by);
			const light = lightAt(at, from, to, by);
			const aside = from.color && to.color ? swing * Math.sin(by * Math.PI) : 0;
			const hue = clearHue(lerp(from.hue, to.hue, by) + aside, light);
			const share = mutedBy(mutedBy(along(STRENGTH, at), at, from), at, to);
			all.push({ at, ...strengthened(light, hue, share, loudestAt(hue)) });
		}
	}

	return all;
};

/** How many of its colors are looked at to tell one palette from another. */
const LOOKED_AT = 24;

/** Evenly spaced colors of a palette, or of those a gradient has. */
export const sampled = (stops: Pick<IStop, "light" | "chroma" | "hue" | "at">[]): TLab[] => {
	const labs = stops.map(labOfLch);
	let from = 0;

	return Array.from({ length: LOOKED_AT }, (_, i) => {
		const at = i / (LOOKED_AT - 1);

		while (from < stops.length - 2 && at > stops[from + 1].at) {
			from++;
		}

		const wide = Math.max(stops[from + 1].at - stops[from].at, 0.001);
		const by = clamp((at - stops[from].at) / wide, 0, 1);
		const [one, other] = [labs[from], labs[from + 1]];

		return [lerp(one[0], other[0], by), lerp(one[1], other[1], by), lerp(one[2], other[2], by)];
	});
};
