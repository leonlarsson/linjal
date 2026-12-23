import { hourOf, isMoonUp } from "./patternPixelHours";
import { chanceOf } from "./patternPixelSprites";
import { PIXEL_THING_SORTS, type TPattern } from "./schema";

/**
 * The things in a Pixel land: what the seed deals until somebody takes hold of one, and what
 * they're like when they're put there by hand.
 */

type TSettings = Omit<TPattern, "box">;
export type TPixelThing = TSettings["pixelLand"]["things"][number];
export type TPixelThingSort = TPixelThing["sort"];
export type TLandStyle = "lake" | "islands" | "desert" | "forest" | "city";

export const LAND_STYLES: { value: TLandStyle; label: string }[] = [
	{ value: "lake", label: "Lake" },
	{ value: "islands", label: "Islands" },
	{ value: "desert", label: "Desert" },
	{ value: "forest", label: "Forest" },
	{ value: "city", label: "City" },
];

export const landStyleOf = (variant: string): TLandStyle =>
	LAND_STYLES.find((one) => one.value === variant)?.value ?? "lake";

/** The styles with water in front. */
export const hasWater = (style: TLandStyle) => ["lake", "islands", "city"].includes(style);

const thing = (rest: Partial<TPixelThing> & Pick<TPixelThing, "id" | "sort">): TPixelThing => ({
	x: 0.5,
	y: 0.5,
	size: 0.12,
	look: "auto",
	count: 1,
	isFlipped: false,
	...rest,
});

const kept = (value: number) => Math.round(value * 1000) / 1000;

/** The side of the picture the seed puts the light on: -1 the left, 1 the right. */
export const sideOfLight = (seed: number) => (chanceOf(seed + 101, 1) < 0.5 ? -1 : 1);

/** The things a seed puts in a land, in shares of the picture, whatever its shape. */
export const dealtThings = (
	settings: Pick<TSettings, "seed" | "variant" | "height" | "pixelLand">,
): TPixelThing[] => {
	const { seed, variant, height, pixelLand } = settings;
	const { horizon, hour, growth } = pixelLand;
	const style = landStyleOf(variant);
	const at = (n: number, k = 0) => chanceOf(seed + 101, n, k);
	const things: TPixelThing[] = [];
	const isMoon = isMoonUp(hour);
	// The light off the middle, to one side or the other.
	const side = sideOfLight(seed);
	const sunX = 0.5 + side * (0.08 + at(2) * 0.2);
	const isLow = !isMoon && (hour < 8 || hour > 17);
	things.push(
		thing({
			id: "s1",
			sort: isMoon ? "moon" : "sun",
			x: kept(sunX),
			y: kept(horizon * (isLow ? 0.62 + at(3) * 0.2 : 0.22 + at(3) * 0.22)),
			size: kept(isLow ? 0.2 + at(4) * 0.12 : 0.1 + at(4) * 0.07),
		}),
	);
	const clouds = 2 + Math.floor(at(5) * 4);
	for (let i = 0; i < clouds; i++) {
		// Each has a stretch of the sky to itself, the large ones higher up.
		const y = 0.18 + at(i, 11) * 0.5;
		things.push(
			thing({
				id: `c${i + 1}`,
				sort: "cloud",
				x: kept((i + 0.15 + at(i, 10) * 0.7) / clouds),
				y: kept(horizon * y),
				size: kept((0.38 - y * 0.3) * (0.6 + at(i, 12) * 0.8)),
			}),
		);
	}
	if (style === "lake") {
		// One mountain that it's about, across from the light, and a lower one beside it.
		const x = 0.5 - side * (0.1 + at(20) * 0.16);
		const high = horizon * (0.42 + height * 0.42);
		things.push(
			thing({ id: "m1", sort: "peak", x: kept(x), y: kept(horizon - 0.03), size: kept(high) }),
			thing({
				id: "m2",
				sort: "peak",
				x: kept(
					x - side * (0.24 + at(21) * 0.12) < 0.02 ? 0.05 : x - side * (0.24 + at(21) * 0.12),
				),
				y: kept(horizon - 0.035),
				size: kept(high * (0.55 + at(22) * 0.2)),
			}),
		);
	}
	if (style === "islands") {
		const many = 2 + Math.floor(at(30) * 2);
		for (let i = 0; i < many; i++) {
			const y = horizon + (i === 0 ? 0.13 + at(31) * 0.06 : 0.02 + at(i, 32) * 0.06);
			things.push(
				thing({
					id: `i${i + 1}`,
					sort: "island",
					x: kept(
						i === 0
							? 0.5 - side * (0.18 + at(33) * 0.1)
							: 0.5 + side * (0.14 + i * 0.16 + at(i, 34) * 0.1),
					),
					y: kept(y),
					size: kept(i === 0 ? 0.3 + at(35) * 0.12 : 0.1 + at(i, 36) * 0.08),
				}),
			);
		}
	}
	if (style === "desert") {
		const many = 2 + Math.floor(at(40) * 2);
		for (let i = 0; i < many; i++) {
			things.push(
				thing({
					id: `m${i + 1}`,
					sort: "peak",
					look: "mesa",
					x: kept(
						0.5 - side * (i === 0 ? 0.22 + at(41) * 0.1 : -0.12 - i * 0.14 * (0.6 + at(i, 42))),
					),
					y: kept(horizon - 0.005),
					size: kept((i === 0 ? 0.3 : 0.12 + at(i, 43) * 0.1) * (0.55 + height * 0.7)),
				}),
			);
		}
		if (growth > 0) {
			for (let i = 0; i < Math.ceil(growth * 5); i++) {
				const y = horizon + 0.06 + at(i, 44) ** 1.4 * 0.3;
				things.push(
					thing({
						id: `t${i + 1}`,
						sort: "tree",
						x: kept(0.06 + at(i, 45) * 0.88),
						y: kept(Math.min(y, 0.97)),
						size: kept(0.08 + (y - horizon) * 0.7),
					}),
				);
			}
		}
	}
	if (style === "forest" && at(50) < 0.75) {
		const y = horizon + (1 - horizon) * 0.42;
		things.push(
			thing({
				id: "h1",
				sort: "house",
				x: kept(0.5 - side * (0.12 + at(51) * 0.14)),
				y: kept(y),
				size: 0.085,
			}),
		);
	}
	if (hasWater(style) && at(62) < 0.7) {
		const y = horizon + (1 - horizon) * (0.18 + at(63) * 0.35);
		things.push(
			thing({
				id: "b1",
				sort: "boat",
				x: kept(0.5 - side * (at(64) * 0.24 - 0.02)),
				y: kept(y),
				size: kept(0.085 + (y - horizon) * 0.36),
				isFlipped: at(65) < 0.5,
			}),
		);
	}
	if (at(70) < 0.45 && !isMoon) {
		things.push(
			thing({
				id: "f1",
				sort: "birds",
				x: kept(0.5 - side * at(71) * 0.3),
				y: kept(horizon * (0.3 + at(72) * 0.35)),
				size: 0.16,
				count: 3 + Math.floor(at(73) * 5),
			}),
		);
	}
	return things;
};

/** The things in a land: somebody's own, or what the seed deals. */
export const thingsIn = (
	settings: Pick<TSettings, "seed" | "variant" | "height" | "pixelLand">,
): TPixelThing[] =>
	settings.pixelLand.dealsThings ? dealtThings(settings) : settings.pixelLand.things;

/** A picture's measure, in whatever its sides are in: its height, less in one that's tall and narrow. */
export const unitOf = (width: number, height: number) =>
	Math.min(height, Math.sqrt(width * height) * 0.8);

export const isInSky = (sort: TPixelThingSort) => ["sun", "moon", "cloud", "birds"].includes(sort);

const SORT_NAMES: Record<TPixelThingSort, string> = {
	sun: "Sun",
	moon: "Moon",
	cloud: "Cloud",
	birds: "Birds",
	peak: "Mountain",
	island: "Island",
	tree: "Tree",
	house: "House",
	boat: "Boat",
};

export const pixelThingNameOf = ({ sort, count }: Pick<TPixelThing, "sort" | "count">) =>
	sort === "tree" && count > 1
		? "Trees"
		: sort === "boat" && count > 1
			? "Boats"
			: SORT_NAMES[sort];

/** What can be put in a land, by name. */
export const PIXEL_THING_OPTIONS = PIXEL_THING_SORTS.map((value) => ({
	value,
	label: SORT_NAMES[value],
}));

const LOOKS: Record<TPixelThingSort, [TPixelThing["look"], string][]> = {
	sun: [
		["full", "Full"],
		["striped", "Striped"],
	],
	moon: [
		["full", "Full"],
		["crescent", "Crescent"],
	],
	cloud: [
		["puffy", "Puffy"],
		["flat", "Flat"],
	],
	birds: [],
	peak: [
		["rocky", "Rocky"],
		["round", "Round"],
		["mesa", "Mesa"],
	],
	island: [
		["flat", "Low"],
		["rocky", "Rocky"],
		["round", "Round"],
	],
	tree: [
		["pine", "Pine"],
		["leafy", "Leafy"],
		["palm", "Palm"],
		["cactus", "Cactus"],
		["bare", "Bare"],
	],
	house: [
		["cabin", "Cabin"],
		["lighthouse", "Lighthouse"],
	],
	boat: [
		["sail", "Sailboat"],
		["rowing", "Rowboat"],
	],
};

/** The looks a thing can have, the first the one it takes by itself. */
export const pixelLooksOf = (sort: TPixelThingSort) => [
	{ value: "auto", label: "Auto" },
	...LOOKS[sort].map(([value, label]) => ({ value, label })),
];

/** What one put there by hand starts as large as. */
const SIZES: Record<TPixelThingSort, number> = {
	sun: 0.22,
	moon: 0.16,
	cloud: 0.28,
	birds: 0.18,
	peak: 0.36,
	island: 0.24,
	tree: 0.2,
	house: 0.11,
	boat: 0.14,
};

/** One more thing in a land, where it's clicked or where there's room for it. */
export const newPixelThing = (
	settings: Pick<TSettings, "pixelLand">,
	things: TPixelThing[],
	id: string,
	what: string | undefined,
	at?: { x: number; y: number },
): TPixelThing => {
	const sort = PIXEL_THING_SORTS.find((one) => one === what) ?? "tree";
	const { horizon } = settings.pixelLand;
	const down = isInSky(sort)
		? horizon * 0.35
		: sort === "peak"
			? horizon
			: horizon + (1 - horizon) * 0.4;
	const roomAt = (x: number) =>
		Math.min(1, ...things.map((one) => Math.hypot(one.x - x, (one.y - down) * 0.7)));
	const places = Array.from({ length: 9 }, (_, i) => 0.1 + i * 0.1);
	const x = at?.x ?? places.reduce((best, one) => (roomAt(one) > roomAt(best) ? one : best));
	return thing({
		id,
		sort,
		x: kept(x),
		y: kept(at?.y ?? down),
		size: SIZES[sort],
		count: sort === "birds" ? 5 : 1,
	});
};

/** How far over its place a thing's other handle is, for its size of 1: its top, or its rim. */
const reachOf = (sort: TPixelThingSort) => (isInSky(sort) ? 0.5 : 1);

/** Where a thing's other handle is in a picture of a size, over where it stands. */
export const pixelTipOf = (
	{ sort, size }: TPixelThing,
	stand: number,
	{ width, height }: { width: number; height: number },
) => stand - (size * reachOf(sort) * unitOf(width, height)) / height;

/** The size that brings a thing's other handle to a height. */
export const sizeForTip = (
	{ sort }: TPixelThing,
	stand: number,
	{ width, height }: { width: number; height: number },
	tip: number,
) => {
	const size = ((stand - tip) * height) / unitOf(width, height) / reachOf(sort);
	return kept(Math.min(Math.max(size, 0.02), 1.5));
};

/** Whether there's anything in a land that moves by itself: water, mist, a cloud, stars. */
export const hasLife = (settings: Pick<TSettings, "seed" | "variant" | "height" | "pixelLand">) => {
	const { fall, fallAmount, hour, mist, starAmount } = settings.pixelLand;
	const style = landStyleOf(settings.variant);
	return (
		hasWater(style) ||
		(style === "forest" && mist > 0) ||
		(fall !== "none" && fallAmount > 0) ||
		hourOf(hour).stars * starAmount > 0 ||
		thingsIn(settings).some((one) => ["cloud", "birds", "house"].includes(one.sort))
	);
};
