import { CityCloudsSchema, CityPlaceSchema } from "#/doc/patterns/city/citySchema";
import { lightnessOf } from "#/lib/color";

import type { TPatternOptions } from "../shared/parts";

import {
	cityHeightsOf,
	type ICityHeights,
	type ICitySize,
	type TCity,
	type TCityPlace,
} from "./cityPlan";

/**
 * What someone puts in an Isometric city, each where they want it: a center the city grows tall
 * round, a tower, a park or a lake. Here is what each is called, how another one starts, and
 * where the second handle of one is on the picture: at its top, or at the far end of its reach.
 */

export const CITY_PLACE_NAMES: Record<TCityPlace["kind"], string> = {
	center: "Center",
	tower: "Tower",
	park: "Park",
	lake: "Lake",
};

const share = (value: number) => Math.round(value * 1000) / 1000;

const TOPS: TCityPlace["top"][] = ["spire", "steps", "dome", "crown"];

/** Where one that's put nowhere may go, as shares across and down. */
const SPOTS = [0.2, 0.35, 0.5, 0.65, 0.8].flatMap((x) => [0.35, 0.55, 0.75].map((y) => ({ x, y })));

/** Another place: where it's put, or, put nowhere, as far from the others as there's room. */
export const newCityPlace = (
	{ places }: Pick<TCity, "places">,
	id: string,
	what: string | undefined,
	at?: { x: number; y: number },
): TCityPlace => {
	const kind = what === "tower" || what === "park" || what === "lake" ? what : "center";
	const isOldTown = what === "oldTown";
	const roomAt = ({ x, y }: { x: number; y: number }) =>
		Math.min(2, ...places.map((one) => Math.hypot((one.x - x) * 1.6, one.y - y)));
	const spot = at ?? SPOTS.reduce((best, one) => (roomAt(one) > roomAt(best) ? one : best));
	const towers = places.filter((one) => one.kind === "tower").length;

	return CityPlaceSchema.parse({
		id,
		kind,
		x: share(spot.x),
		y: share(spot.y),
		isPlaced: true,
		// Each tower is topped another way than the last.
		...(kind === "tower" && { height: 0.7, top: TOPS[towers % TOPS.length] }),
		...(kind === "center" && { height: 0.8, reach: 0.4 }),
		...(isOldTown && { style: "oldTown", height: -0.7, reach: 0.3 }),
		...(kind === "park" && { reach: 0.12 }),
		...(kind === "lake" && { reach: 0.16 }),
	});
};

/** How far over its place its second handle is, in px: below 0, under it. */
const riseOf = (place: TCityPlace, heights: ICityHeights, size: ICitySize, tilt: number) => {
	if (place.kind === "park" || place.kind === "lake") {
		// The far corner of the ground it reaches.
		return place.reach * Math.min(size.width, size.height) * Math.SQRT2 * tilt;
	}

	return place.kind === "tower"
		? heights.towerHeight(place) * heights.rise
		: Math.sign(place.height) * heights.usualHeight(Math.abs(place.height)) * heights.rise;
};

type TCitySettings = Pick<TPatternOptions, "city" | "height" | "size">;

/** Where the second handle of one is, as a share of the way down a picture. */
export const cityTipOf = (settings: TCitySettings, place: TCityPlace, size: ICitySize) =>
	place.y - riseOf(place, cityHeightsOf(settings, size), size, settings.city.tilt) / size.height;

/** One with its second handle brought to a height in the picture: how tall it is, or how far it reaches. */
export const withCityTip = (
	settings: TCitySettings,
	place: TCityPlace,
	size: ICitySize,
	tip: number,
): TCityPlace => {
	const { city } = settings;
	const isGreen = place.kind === "park" || place.kind === "lake";
	const madeWith = (value: number): TCityPlace =>
		isGreen ? { ...place, reach: value } : { ...place, height: value };
	const tipWith = (value: number) => {
		const next = madeWith(value);
		const places = city.places.map((one) => (one.id === place.id ? next : one));

		return cityTipOf({ ...settings, city: { ...city, places } }, next, size);
	};
	// The higher it's dragged the taller it is, which is all that has to be known of it.
	let [low, high] = isGreen ? [0.02, 2] : [place.kind === "tower" ? 0 : -1, 1];

	for (let step = 0; step < 22; step++) {
		const middle = (low + high) / 2;

		if (tipWith(middle) > tip) {
			low = middle;
		} else {
			high = middle;
		}
	}

	return { ...madeWith(Math.round(((low + high) / 2) * 100) / 100), isPlaced: true };
};

/**
 * What a random city looks like: colors mostly from its own sets, a plan of a few sorts (one
 * center by the water, two centers, a city round a park or a lake), and now and then a calm one
 * of a few blocks.
 */
export const cityLook = <T extends TPatternOptions | Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const within = (low: number, high: number) =>
		Math.round((low + random() * (high - low)) * 100) / 100;
	const pick = <TItem>(items: readonly TItem[]) => items[Math.floor(random() * items.length)];
	// Too few colors make its houses hard to tell apart.
	const isOwn = random() < 0.85 || thrown.colors.length < 4;
	const colors = isOwn && sets.length > 0 ? pick(sets).colors : thrown.colors;
	const isLight = lightnessOf(colors[0]) > 0.62;
	const plan = pick(["water", "water", "water", "two", "two", "round", "park"] as const);
	const isFlipped = random() < 0.5;
	const top = pick(TOPS);
	const places: Omit<TCityPlace, "id" | "isPlaced">[] = [];
	const put = (
		kind: TCityPlace["kind"],
		x: number,
		y: number,
		more: Partial<Pick<TCityPlace, "height" | "reach" | "top" | "style">>,
	) =>
		places.push({
			kind,
			x: share(isFlipped ? 1 - x : x),
			y,
			height: 0.8,
			reach: 0.45,
			top,
			style: "city",
			...more,
		});

	switch (plan) {
		case "water":
			put("center", within(0.56, 0.7), within(0.48, 0.62), {
				height: within(0.75, 0.95),
				reach: within(0.4, 0.6),
			});
			put("park", within(0.3, 0.42), within(0.64, 0.8), { reach: within(0.1, 0.18) });
			put("lake", within(0.1, 0.26), within(0.24, 0.42), { reach: within(0.14, 0.24) });
			put("tower", within(0.5, 0.6), within(0.55, 0.68), { height: within(0.6, 0.95) });
			break;
		case "two":
			put("center", within(0.2, 0.32), within(0.42, 0.55), {
				height: within(0.7, 0.9),
				reach: within(0.28, 0.4),
			});
			put("center", within(0.68, 0.8), within(0.58, 0.72), {
				height: within(0.75, 0.95),
				reach: within(0.32, 0.45),
			});
			put("lake", within(0.44, 0.54), within(0.48, 0.62), { reach: within(0.08, 0.15) });
			put("tower", within(0.68, 0.8), within(0.62, 0.74), { height: within(0.6, 0.9) });
			break;
		default:
			put("center", 0.5, 0.5, { height: within(0.6, 0.85), reach: within(0.75, 1) });
			put(plan === "round" ? "lake" : "park", within(0.42, 0.58), within(0.56, 0.68), {
				reach: within(0.2, 0.28),
			});
			put("tower", within(0.2, 0.32), within(0.48, 0.62), { height: within(0.6, 0.9) });
	}

	const isCalm = random() < 0.15;

	// An old quarter somewhere among the towers, in some of them.
	if (thrown.variant !== "oldTown" && random() < 0.35) {
		put("center", within(0.24, 0.42), within(0.76, 0.9), {
			height: -0.75,
			reach: within(0.22, 0.34),
			style: "oldTown",
		});
	}

	const hasClouds = random() < 0.3;

	return {
		...thrown,
		colors,
		colorShares: [],
		height: isCalm ? within(0.3, 0.55) : within(0.36, 0.68),
		stray: within(0.35, 0.85),
		hasLines: false,
		lineStyle: "solid",
		lineWidth: 1,
		city: {
			...thrown.city,
			fullness: isCalm ? within(0.38, 0.55) : within(0.72, 1),
			hour: pick(isLight ? [7, 8, 10, 15, 16.5, 17, 19.5] : [7, 9, 10, 16.5, 17, 19.5, 20, 22]),
			lights: thrown.city.lights.map((one) =>
				one.kind === "windows" ? { ...one, amount: within(0.12, 0.5) } : one,
			),
			clouds: hasClouds ? [CityCloudsSchema.parse({ id: "c1", amount: within(0.2, 0.45) })] : [],
			places: places.map((one, i) => ({ id: `p${i + 1}`, ...one, isPlaced: false })),
		},
	};
};
