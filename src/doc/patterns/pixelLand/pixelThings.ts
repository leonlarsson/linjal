import { type TPattern } from "#/doc/patterns/patternSchema";
import { PIXEL_THING_SORTS } from "#/doc/patterns/pixelLand/pixelLandSchema";

/**
 * The things in a Pixel land: what the seed deals until somebody takes hold of one, and what
 * they're like when they're put there by hand.
 */

type TSettings = Omit<TPattern, "box">;
export type TPixelThing = TSettings["pixelLand"]["things"][number];
export type TPixelThingSort = TPixelThing["sort"];
export type TLandStyle = "lake" | "islands" | "desert" | "forest" | "city" | "alpine" | "shore";

export const LAND_STYLES: { value: TLandStyle; label: string }[] = [
	{ value: "lake", label: "Lake" },
	{ value: "islands", label: "Islands" },
	{ value: "desert", label: "Desert" },
	{ value: "forest", label: "Forest" },
	{ value: "city", label: "City" },
	{ value: "alpine", label: "Alpine lake" },
	{ value: "shore", label: "Forest shore" },
];

export const landStyleOf = (variant: string): TLandStyle =>
	LAND_STYLES.find((one) => one.value === variant)?.value ?? "lake";

/** The styles with water in front. */
export const hasWater = (style: TLandStyle) =>
	["lake", "islands", "city", "alpine", "shore"].includes(style);

/** The styles where everything is a thing put there, the mountains too, and nothing's only scenery. */
export const isAllThings = (style: TLandStyle) => style === "alpine" || style === "shore";

/** A thing with what it's not told as it is by itself. */
export const newThing = (
	rest: Partial<TPixelThing> & Pick<TPixelThing, "id" | "sort">,
): TPixelThing => ({
	x: 0.5,
	y: 0.5,
	size: 0.12,
	look: "auto",
	count: 1,
	people: 2,
	crewMood: "lively",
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

/** A place or a size, to a tenth of a percent. */
export const sharesOf = (value: number) => Math.round(value * 1000) / 1000;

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
	summit: ["Summit", "Summits"],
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
		["crest", "On the tops"],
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
		["even", "Ridge"],
		["summit", "Summit"],
		["rocky", "Crags"],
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

	return newThing({
		id,
		sort,
		x: sharesOf(x),
		y: sharesOf(at?.y ?? down),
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

	return sharesOf(Math.min(Math.max(size, 0.02), 1.5));
};
