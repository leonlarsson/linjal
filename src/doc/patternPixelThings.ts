import { lerp } from "#/lib/math";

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
export type TLandStyle = "lake" | "islands" | "desert" | "forest" | "city" | "alpine";

export const LAND_STYLES: { value: TLandStyle; label: string }[] = [
	{ value: "lake", label: "Lake" },
	{ value: "islands", label: "Islands" },
	{ value: "desert", label: "Desert" },
	{ value: "forest", label: "Forest" },
	{ value: "city", label: "City" },
	{ value: "alpine", label: "Alpine lake" },
];

export const landStyleOf = (variant: string): TLandStyle =>
	LAND_STYLES.find((one) => one.value === variant)?.value ?? "lake";

/** The styles with water in front. */
export const hasWater = (style: TLandStyle) =>
	["lake", "islands", "city", "alpine"].includes(style);

const thing = (rest: Partial<TPixelThing> & Pick<TPixelThing, "id" | "sort">): TPixelThing => ({
	x: 0.5,
	y: 0.5,
	size: 0.12,
	look: "auto",
	count: 1,
	people: 2,
	moss: 0.5,
	flowers: [{ id: "f1", amount: 0.4, color: null }],
	color: null,
	rockColor: null,
	treeColor: null,
	groundColor: null,
	growth: null,
	snowCover: null,
	roughness: null,
	isFlipped: false,
	...rest,
});

const kept = (value: number) => Math.round(value * 1000) / 1000;

/** The side of the picture the seed puts the light on: -1 the left, 1 the right. */
export const sideOfLight = (seed: number) => (chanceOf(seed + 101, 1) < 0.5 ? -1 : 1);

/** What the things in a land are dealt by. */
type TLandSettings = Pick<TSettings, "seed" | "variant" | "height" | "count" | "pixelLand">;

/**
 * What's in an alpine lake: a rugged range with cloud on it, wooded hills before it, a shore, an
 * island and a tall pine, and close by a boulder on a bank of sand and people out in a canoe.
 */
const alpineThings = ({ seed, height, count, pixelLand }: TLandSettings): TPixelThing[] => {
	const { horizon, growth } = pixelLand;
	const at = (n: number) => chanceOf(seed + 131, n);
	const side = at(1) < 0.65 ? -1 : 1;
	/** Across the picture, from the side its shore is on. */
	const across = (share: number) => kept(side < 0 ? share : 1 - share);
	const down = (share: number) => kept(horizon + (1 - horizon) * share);
	const high = 0.55 + height * 0.9;
	const put = (id: string, sort: TPixelThingSort, rest: Partial<TPixelThing>) =>
		thing({ id, sort, ...rest });
	// Not every one of these lakes has everything in it.
	const left = new Set(
		(
			[
				["i1", 0.85],
				["b1", 0.7],
				["g1", 0.85],
				["k1", 0.7],
				["k2", 0.8],
				["e1", 0.8],
			] as const
		)
			.filter(([, share], i) => at(30 + i) > share)
			.map(([id]) => id as string),
	);
	// As many hills as there are layers, each nearer and lower than the one behind it.
	const hills = Array.from({ length: count }, (_, i) => {
		const near = (i + 1) / count;
		const way = i % 2 === 0 ? 0.36 : 0.74;
		return put(`n${i + 1}`, "hills", {
			x: across(near === 1 && count > 1 ? 0.6 + at(9) * 0.1 : way + at(40 + i) * 0.16),
			y: kept(horizon - 0.03 * (1 - near)),
			size: kept(lerp(0.12 + at(50 + i) * 0.07, 0.055, near ** 2 * (count > 1 ? 1 : 0)) * high),
		});
	});
	const all = [
		put("r1", "range", { x: across(0.62), y: kept(horizon - 0.02), size: kept(0.37 * high) }),
		put("c1", "cloud", {
			look: "low",
			x: across(0.55 + at(2) * 0.2),
			y: kept(horizon - 0.34 * high),
			size: kept(0.7 + at(3) * 0.4),
		}),
		put("c2", "cloud", {
			look: "low",
			x: across(0.92),
			y: kept(horizon - 0.32 * high),
			size: kept(0.4 + at(4) * 0.3),
		}),
		...hills,
		put("w1", "shore", { x: across(0.24 + at(10) * 0.08), y: down(0.08), size: 0.33 }),
		put("i1", "island", {
			look: "wooded",
			x: across(0.62 + at(11) * 0.06),
			y: down(0.07),
			size: 0.13,
		}),
		...(growth > 0
			? [
					put("w2", "shore", { x: across(0.83), y: down(0.2), size: 0.1 }),
					put("t1", "tree", {
						look: "tall",
						x: across(0.9 + at(12) * 0.03),
						y: down(0.17),
						size: 0.5,
					}),
				]
			: []),
		put("e1", "reeds", { x: across(0.75), y: down(0.23), size: 0.035, count: 3 }),
		put("b1", "boat", {
			look: "canoe",
			x: across(0.13 + at(13) * 0.1),
			y: down(0.5 + at(14) * 0.1),
			size: 0.085,
			people: 2 + Math.floor(at(15) * 3),
			isFlipped: side > 0,
			color: "#cf3527",
		}),
		put("g1", "bank", { x: across(0.46 + at(16) * 0.1), y: down(0.76), size: 0.42 }),
		put("k1", "rock", {
			look: "sharp",
			x: across(0.55 + at(17) * 0.08),
			y: 0.96,
			size: 0.34,
			isFlipped: side > 0,
		}),
		put("k2", "rock", { look: "round", x: across(0.25), y: down(0.82), size: 0.06 }),
	];
	return all.filter(({ id }) => !left.has(id) && !(id === "k1" && left.has("g1")));
};

/** The things a seed puts in a land, in shares of the picture, whatever its shape. */
export const dealtThings = (settings: TLandSettings): TPixelThing[] => {
	const { seed, variant, height, pixelLand } = settings;
	const { horizon, hour, growth } = pixelLand;
	const style = landStyleOf(variant);
	const at = (n: number, k = 0) => chanceOf(seed + 101, n, k);
	if (style === "alpine") {
		return alpineThings(settings);
	}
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
export const thingsIn = (settings: TLandSettings): TPixelThing[] =>
	settings.pixelLand.dealsThings ? dealtThings(settings) : settings.pixelLand.things;

/** A picture's measure, in whatever its sides are in: its height, less in one that's tall and narrow. */
export const unitOf = (width: number, height: number) =>
	Math.min(height, Math.sqrt(width * height) * 0.8);

/** Whether the water is shallow round a thing. */
export const isShoalMaker = ({ sort, look }: Pick<TPixelThing, "sort" | "look">) =>
	sort === "shore" || sort === "bank" || (sort === "island" && look === "wooded");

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
	range: "Range",
	hills: "Hill",
	shore: "Shore",
	rock: "Rock",
	bank: "Bank",
	reeds: "Reeds",
	trunk: "Trunk",
	branch: "Branch",
	undergrowth: "Undergrowth",
};

/** The looks that have a name of their own, one of them and several. */
const LOOK_NAMES: Partial<Record<TPixelThing["look"], [string, string]>> = {
	pine: ["Pine", "Pines"],
	fir: ["Fir", "Firs"],
	tall: ["Tall pine", "Tall pines"],
	spruce: ["Spruce", "Spruces"],
	young: ["Young spruce", "Young spruces"],
	broad: ["Broadleaf", "Broadleaves"],
	palm: ["Palm", "Palms"],
	cactus: ["Cactus", "Cacti"],
	cabin: ["Cabin", "Cabins"],
	lighthouse: ["Lighthouse", "Lighthouses"],
	sail: ["Sailboat", "Sailboats"],
	rowing: ["Rowboat", "Rowboats"],
	canoe: ["Canoe", "Canoes"],
	headland: ["Headland", "Headlands"],
	massif: ["Massif", "Massifs"],
};

export const pixelThingNameOf = ({
	sort,
	look,
	count,
}: Pick<TPixelThing, "sort" | "look" | "count">) => {
	const isSeveral = count > 1 && (sort === "tree" || sort === "boat");
	const own = LOOK_NAMES[look];
	return own ? own[isSeveral ? 1 : 0] : `${SORT_NAMES[sort]}${isSeveral ? "s" : ""}`;
};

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
		["low", "Low"],
		["slope", "On a slope"],
	],
	birds: [],
	peak: [
		["rocky", "Rocky"],
		["round", "Round"],
		["mesa", "Mesa"],
	],
	island: [
		["flat", "Low"],
		["wooded", "Wooded"],
		["rocky", "Rocky"],
		["round", "Round"],
	],
	tree: [
		["pine", "Pine"],
		["fir", "Fir"],
		["tall", "Tall pine"],
		["spruce", "Old spruce"],
		["young", "Young spruce"],
		["broad", "Broadleaf"],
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
		["canoe", "Canoe"],
	],
	range: [
		["rocky", "Ridge"],
		["massif", "Massif"],
	],
	hills: [],
	shore: [
		["flat", "Low"],
		["headland", "Headland"],
	],
	rock: [
		["sharp", "Sharp"],
		["round", "Round"],
		["rocky", "Broken"],
	],
	bank: [
		["flat", "Sand"],
		["stony", "Stones"],
	],
	reeds: [],
	trunk: [],
	branch: [],
	undergrowth: [],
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
	range: 0.3,
	hills: 0.14,
	shore: 0.3,
	rock: 0.16,
	bank: 0.5,
	reeds: 0.05,
	trunk: 0.09,
	branch: 0.4,
	undergrowth: 0.12,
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
		: sort === "branch"
			? 0.12
			: ["trunk", "undergrowth"].includes(sort)
				? 0.95
				: ["peak", "range", "hills"].includes(sort)
					? horizon - (sort === "range" ? 0.02 : 0.005)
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
export const hasLife = (settings: TLandSettings) => {
	const { falls, hour, mist, starAmount } = settings.pixelLand;
	const style = landStyleOf(settings.variant);
	return (
		hasWater(style) ||
		(style === "forest" && mist > 0) ||
		falls.some(({ sort, amount }) => sort !== "none" && amount > 0) ||
		hourOf(hour).stars * starAmount > 0 ||
		thingsIn(settings).some((one) => ["cloud", "birds", "house"].includes(one.sort))
	);
};
