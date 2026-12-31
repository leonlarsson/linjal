import type { TLab } from "#/lib/color";
import { clamp, lerp, turnBetween } from "#/lib/math";

import type { IGradientPalette } from "./gradientColors";
import { MOST_COLORS, type TGradientColor } from "./gradientSchema";
import {
	AT_END,
	along,
	colorsOfStops,
	filled,
	givenStops,
	type IStop,
	isNeutral,
	lendHues,
	sampled,
	spreadApart,
	strengthened,
	type TLightAt,
	unwindHues,
} from "./paletteStops";
import { distanceBetween, mudIn, tasteOf, wordsOfPalette } from "./paletteTaste";

/** How light a palette is from its beginning to its end, as those made by hand are. */
const LIGHTNESS = {
	deep: [0.11, 0.27, 0.48, 0.68, 0.82, 0.96],
	full: [0.28, 0.5, 0.67, 0.8, 0.9, 0.97],
};

/** How a palette goes through the given colors. */
interface IPlan {
	range: keyof typeof LIGHTNESS;
	/** Whether the first given one is where it begins, or the last where it ends, however light that is. */
	end?: "darkest" | "lightest";
	/** How far round the wheel the darkest is from the first of them, and the lightest from the last. */
	shade: number;
	light: number;
	/** How far the hue swings aside between two of them. */
	swing: number;
	/** Between which two it goes the long way round. */
	longAt?: number;
	/** Over 1 they lie farther to the dark, and what's lighter has more room. */
	lean: number;
	order: number[];
	/** The hue in the middle, where none of them has one. */
	hue?: number;
}

/** Where a row of rising values has one, from 0 to 1. */
const placeIn = (row: number[], value: number) => {
	const next = row.findIndex((one) => one > value);

	if (next < 1) {
		return next < 0 ? 1 : 0;
	}

	return (next - 1 + (value - row[next - 1]) / (row[next] - row[next - 1])) / (row.length - 1);
};

/** The given colors where they belong in a palette. */
const placedBy = (given: IStop[], { range, end, order, longAt, lean, hue }: IPlan) => {
	const stops = order.map((which) => ({ ...given[which] }));
	lendHues(stops, hue);
	unwindHues(stops, longAt);

	for (const stop of stops) {
		const at = placeIn(LIGHTNESS[range], stop.light) ** lean;
		// A strong one isn't the last, or there'd be no light on it.
		const kept = stop.chroma > 0.08 ? Math.min(at, 0.82) : at;
		stop.at = kept < AT_END ? 0 : kept > 0.92 ? 1 : kept;
	}

	if (end === "darkest") {
		stops[0].at = 0;
	} else if (end === "lightest") {
		stops[stops.length - 1].at = 1;
	}

	// What's before the first and after the last keeps some room too, where there's anything.
	spreadApart(stops, stops[0].at === 0 ? 0 : 0.17, stops[stops.length - 1].at === 1 ? 1 : 0.84);

	return stops;
};

const lightOfPlan = ({ range, end }: IPlan): TLightAt => {
	if (end === "darkest") {
		return (_, from, to, by) => lerp(from.light, to.light, 1 - (1 - by) ** 1.4);
	}

	if (end === "lightest") {
		return (_, from, to, by) => lerp(from.light, to.light, by);
	}

	return (at, from, to, by) =>
		lerp(
			lerp(from.light, to.light, by),
			clamp(along(LIGHTNESS[range], at), from.light, Math.max(from.light, to.light)),
			0.5,
		);
};

/** The palette a plan makes, from its darkest to its lightest. */
const madeBy = (given: IStop[], plan: IPlan) => {
	const stops = placedBy(given, plan);
	const [first, last] = [stops[0], stops[stops.length - 1]];
	const row = LIGHTNESS[plan.range];

	if (first.at > 0 && stops.length < MOST_COLORS) {
		const light = Math.min(row[0], first.light * 0.6);
		const share = plan.range === "deep" ? 0.5 : 0.75;
		stops.unshift({ at: 0, ...strengthened(light, first.hue + plan.shade, share) });
	}

	if (last.at < 1 && stops.length < MOST_COLORS) {
		const light = Math.max(row[row.length - 1], last.light + 0.01);
		stops.push({ at: 1, ...strengthened(light, last.hue + plan.light, 0.95, 0.05) });
	}

	return filled(stops, { lightAt: lightOfPlan(plan), swing: plan.swing });
};

/** The given ones from dark to light, and those about as light as each other the other way round too. */
const ordersOf = (given: IStop[]) => {
	const order = given.map((_, i) => i);
	const swapped = order
		.slice(1)
		.filter((i) => given[i].light - given[i - 1].light < 0.13)
		.map((i) => order.map((which) => (which === i ? i - 1 : which === i - 1 ? i : which)));

	return [order, ...swapped];
};

const HUES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
/** The ways on to the darkest and the lightest: with several given there's less room for other hues. */
const TURNS = {
	one: [-180, -150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150],
	several: [-120, -80, -40, 0, 40, 80, 120, 180],
};

/** The ways through the given colors, before anything is said of what's darker and lighter than they are. */
const middlesFor = (given: IStop[]): IPlan[] => {
	const [first, last] = [given[0], given[given.length - 1]];
	const hued = given.filter((one) => !isNeutral(one)).length;
	const isSeveral = given.length > 1;
	// With more of them there's hardly room for others between, whichever way it goes there.
	const hasTurns = hued > 1 && given.length < 4;
	const ends: Pick<IPlan, "range" | "end">[] = [{ range: "deep" }, { range: "full" }];

	if (first.light > 0.42 && first.light < 0.8) {
		ends.push({ range: "full", end: "darkest" });
	}

	if (last.light > 0.6 && last.light < 0.92 && last.chroma > 0.08) {
		ends.push({ range: "deep", end: "lightest" });
	}

	// Between two of nearly one hue the long way is a rainbow no one asked for.
	const longs = [
		undefined,
		...given
			.map((_, i) => i)
			.slice(1)
			.filter((i) => hasTurns && Math.abs(turnBetween(given[i - 1].hue, given[i].hue)) > 40),
	];

	return ordersOf(given).flatMap((order) =>
		(hued === 0 ? HUES : [undefined]).flatMap((hue) =>
			longs.flatMap((longAt) =>
				(hasTurns ? [0, 45, -45] : [0]).flatMap((swing) =>
					(isSeveral ? [1, 0.7, 1.5] : [1]).flatMap((lean) =>
						ends.map((end) => ({ ...end, order, hue, longAt, swing, lean, shade: 0, light: 0 })),
					),
				),
			),
		),
	);
};

interface IMade {
	plan: IPlan;
	stops: IStop[];
	labs: TLab[];
	taste: number;
	/** How unlike it is to those picked already. */
	apart: number;
}

const tried = (given: IStop[], plan: IPlan): IMade => {
	const stops = madeBy(given, plan);
	const labs = sampled(stops);
	// Someone who gives olive wants the gold and the ochre that go with it.
	const ownMud = 0.8 * Math.max(...given.map(mudIn));

	return { plan, stops, labs, taste: tasteOf(labs, ownMud), apart: 1 };
};

/** The best of them first, and of those that came out the same only one. */
const bestIn = (all: IMade[], most: number) =>
	all
		.sort((one, other) => other.taste - one.taste)
		.filter(
			({ labs }, i, { [i - 1]: before }) => !before || distanceBetween(labs, before.labs) > 0.002,
		)
		.slice(0, most);

/** The best of those that go on past the given colors, and of those that begin or end with one. */
const bestOf = (all: IMade[], most: number) => {
	const isEnded = ({ plan }: IMade) => plan.end !== undefined;

	return [
		...bestIn(
			all.filter((one) => !isEnded(one)),
			Math.round(most * PAST),
		),
		...bestIn(all.filter(isEnded), Math.round(most * (1 - PAST))),
	];
};

/** How many of the ways through the given colors are gone on from, and of all palettes chosen from. */
const MOST_MIDDLES = 24;
const MOST_TRIED = 400;
/** How many of both go on past the given colors: there must be some, as the first one does. */
const PAST = 0.75;

const allRound = (given: IStop[]) => {
	const { shades, lights } = {
		shades: given[0].light < 0.13 ? [0] : TURNS[given.length > 1 ? "several" : "one"],
		lights:
			(given.at(-1)?.light ?? 0) > 0.94 && (given.at(-1)?.chroma ?? 0) < 0.08
				? [0]
				: TURNS[given.length > 1 ? "several" : "one"],
	};

	const middles = middlesFor(given).map((plan) => tried(given, plan));
	const whole = bestOf(middles, MOST_MIDDLES).flatMap(({ plan }) =>
		(plan.end === "darkest" ? [0] : shades).flatMap((shade) =>
			(plan.end === "lightest" ? [0] : lights).map((light) =>
				tried(given, { ...plan, shade, light }),
			),
		),
	);

	return bestOf(whole, MOST_TRIED);
};

const MOST_PALETTES = 18;
/** Fewer than this and the next best are taken too, however alike. */
const ENOUGH = 12;
/** Those that begin or end with a given color leave out the shade or the light: a few are plenty. */
const MOST_ENDED = { darkest: 4, lightest: 2 };

/** The best, each unlike the others. */
const pickedFrom = (all: IMade[]) => {
	const picked: IMade[] = [];
	const best = Math.max(...all.map(({ taste }) => taste));

	while (picked.length < MOST_PALETTES) {
		const isEnough = picked.length >= ENOUGH;
		const mayBe = ({ apart, taste, plan: { end } }: IMade) =>
			apart > (isEnough ? 0.035 : 0.015) &&
			(!isEnough || taste > best - 0.4) &&
			(!end ||
				(picked.length > 0 &&
					picked.filter(({ plan }) => plan.end === end).length < MOST_ENDED[end]));
		let next: IMade | null = null;
		let worth = Number.NEGATIVE_INFINITY;

		for (const one of all) {
			const own = one.taste + 1.6 * Math.min(one.apart, 0.14);

			if (own > worth && mayBe(one)) {
				worth = own;
				next = one;
			}
		}

		if (!next) {
			break;
		}

		picked.push(next);

		for (const one of all) {
			one.apart = Math.min(one.apart, distanceBetween(one.labs, next.labs));
		}
	}

	return picked;
};

export interface IOwnPalette extends Pick<IGradientPalette, "id" | "name" | "range"> {
	colors: TGradientColor[];
}

const madeRound = (colors: string[]): IOwnPalette[] => {
	const given = givenStops(colors);

	return given.length === 0
		? []
		: pickedFrom(allRound(given)).map(({ stops, labs, plan }, i) => ({
				id: `own${i + 1}`,
				name: wordsOfPalette(labs),
				range: stops[0].light > 0.6 ? "pale" : plan.range,
				colors: colorsOfStops(
					stops,
					stops.filter(({ color }) => color !== undefined),
				),
			}));
};

/** The last ones made: several places ask for the same, and a gradient's kept colors seldom change. */
const lastMade = { of: "", palettes: [] as IOwnPalette[] };

/** Palettes that hold the given colors just as they are, the best first and each unlike the others. */
export const palettesRound = (colors: string[]) => {
	const of = [...new Set(colors)].sort().join();

	if (of !== lastMade.of) {
		lastMade.palettes = madeRound(colors);
		lastMade.of = of;
	}

	return lastMade.palettes;
};
