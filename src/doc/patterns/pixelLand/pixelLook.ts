import { type TPattern } from "#/doc/patterns/patternSchema";

import { isMoonUp } from "./pixelHours";

/** The colors made for a Pixel land, the hour each looks best at, and what a random one is like. */

interface IPixelColors {
	name: string;
	/** The sky's five and then the land's own, or a few that are both's. */
	colors: string[];
	hours: number[];
	/** How much snow goes with them, and how much mist. */
	snowCover?: number;
	mist?: number;
	/** What the land is made of, where that isn't all one row of colors. */
	landColors?: Partial<TLandColors>;
}

export type TLandColors = Pick<
	TPattern["pixelLand"],
	"rockColor" | "treeColor" | "waterColor" | "groundColor" | "hazeColor"
>;

/** All of them on Auto: the land is in one row of colors. */
export const NO_LAND_COLORS: TLandColors = {
	rockColor: null,
	treeColor: null,
	waterColor: null,
	groundColor: null,
	hazeColor: null,
};

const PIXEL_COLORS: IPixelColors[] = [
	{
		name: "Last Light",
		colors: [
			...["#23164f", "#5c2a80", "#cf4a6c", "#f8976a", "#fff0c4"],
			...["#150c2c", "#33195a", "#5a2c74", "#8e4179"],
		],
		hours: [18.5, 19, 19.5],
	},
	{
		name: "Moon Water",
		colors: [
			...["#0a1030", "#1a2a5e", "#2f5490", "#7fb0d8", "#f4f8ff"],
			...["#050817", "#101c3d", "#1f3460", "#3b5c8c"],
		],
		hours: [0, 1, 20],
	},
	{
		name: "Clear Day",
		colors: [
			...["#2f6fc0", "#4f9ade", "#8cc8ee", "#cfeaf2", "#fffdf0"],
			...["#17344a", "#2a5c5a", "#4d8f5e", "#9cc46a"],
		],
		hours: [10, 12, 14],
	},
	{
		name: "First Light",
		colors: [
			...["#3a3f78", "#8a6aa8", "#e79aa8", "#fbcfa8", "#fff6e0"],
			...["#23264e", "#454a7e", "#7470a4", "#b093b4"],
		],
		hours: [6, 6.5, 7],
	},
	{
		name: "Canyon",
		colors: [
			...["#3b1f4a", "#8c3b5e", "#e0705a", "#f9b26b", "#fff0cf"],
			...["#2a1230", "#5e2338", "#a8432f", "#d9773f"],
		],
		hours: [7, 17.5, 18.5],
	},
	{
		name: "Winter",
		colors: [
			...["#3c5a8c", "#7fa6cf", "#b9d3e8", "#e6f0f7", "#ffffff"],
			...["#1d2f4f", "#35537d", "#6583aa", "#9db6d1"],
		],
		hours: [7.5, 10, 16.5],
		snowCover: 0.85,
	},
	{
		name: "Bubblegum",
		colors: [
			...["#6a4bd8", "#b46cf0", "#ff8fd0", "#ffc7d9", "#fffbe6"],
			...["#3a1f7a", "#5a33b0", "#8a55dc", "#c08af5"],
		],
		hours: [7, 17, 18],
	},
	{
		name: "Coral Bay",
		colors: [
			...["#08304a", "#0f6d86", "#3fb8b0", "#f6e7a1", "#fffbe0"],
			...["#06202f", "#0c4350", "#137060", "#46a36b"],
		],
		hours: [6.5, 17.5, 19],
	},
	{
		name: "Harvest",
		colors: [
			...["#4a4e8f", "#9b7fb0", "#f0a58f", "#fbd59a", "#fff5dc"],
			...["#3a1d2c", "#7a2f2e", "#c25a2b", "#eca03c"],
		],
		hours: [7, 16.5, 18],
	},
	{
		name: "Mountain Lake",
		colors: [
			...["#67748f", "#94a0b6", "#bdc6d6", "#dfe4ec", "#fbfcfe"],
			...["#1c2a24", "#3a5032", "#6a8040", "#b5a988"],
		],
		hours: [11, 13, 15],
		landColors: {
			rockColor: "#868d9f",
			treeColor: "#5f7536",
			waterColor: "#1f8871",
			groundColor: "#b9a88c",
		},
	},
	{
		name: "Alpine Summer",
		colors: [
			...["#2b69b8", "#4c96da", "#8ac6ec", "#cde8f0", "#fffdf0"],
			...["#1c3a2e", "#35603a", "#5b8f48", "#a9b878"],
		],
		hours: [10, 12, 14],
		landColors: {
			rockColor: "#9a8f8c",
			treeColor: "#4f7f3a",
			waterColor: "#2a86a8",
			groundColor: "#cdb487",
		},
	},
	{
		name: "Alpenglow",
		colors: [
			...["#3b3f74", "#7a6aa6", "#d98aa0", "#f6b99a", "#fff0d6"],
			...["#1c2036", "#35385c", "#5c5a80", "#9a86a0"],
		],
		hours: [17.5, 18],
		landColors: {
			rockColor: "#c98f8a",
			treeColor: "#48685c",
			waterColor: "#6c7db0",
			groundColor: "#c2a49a",
		},
	},
	{
		name: "Larch Gold",
		colors: [
			...["#2a5fa6", "#5a97d0", "#9fcbe8", "#dcebee", "#fffaf0"],
			...["#33261c", "#6e4a22", "#b07a2a", "#e0b04a"],
		],
		hours: [11, 14, 15.5],
		landColors: {
			rockColor: "#8f909e",
			treeColor: "#c4882c",
			waterColor: "#20708f",
			groundColor: "#c3a880",
		},
	},
	{
		name: "Morning Mist",
		colors: [
			...["#7d90a3", "#a3b4c1", "#c6d2d8", "#e3e9e8", "#fbfbf4"],
			...["#26353a", "#456059", "#6f8d7c", "#a9b9a4"],
		],
		hours: [8.5, 10],
		mist: 0.8,
		landColors: {
			rockColor: "#8c9ba8",
			treeColor: "#4c6b5c",
			waterColor: "#6f98a0",
			groundColor: "#b3aa98",
		},
	},
	{
		name: "Blue Hour",
		colors: [
			...["#101b3f", "#22396e", "#46689f", "#8aa8cf", "#f0f5ff"],
			...["#0a1226", "#182a49", "#2c466e", "#50709a"],
		],
		hours: [20.8, 22, 0],
		landColors: {
			rockColor: "#b3bfe6",
			treeColor: "#6ba2a6",
			waterColor: "#6a9ad8",
			groundColor: "#c3cbe6",
		},
	},
	{
		name: "Storm Light",
		colors: [
			...["#2e3644", "#4c5868", "#7b8894", "#c2c9c4", "#f6efd6"],
			...["#1b2420", "#36452f", "#5c6c3e", "#a39a72"],
		],
		hours: [13, 15],
		landColors: {
			rockColor: "#66717e",
			treeColor: "#5a7038",
			waterColor: "#437078",
			groundColor: "#a69c7c",
		},
	},
	{
		name: "Rose Dawn",
		colors: [
			...["#5f6a9c", "#a68cb4", "#eeb0b0", "#fbd6c0", "#fffaf0"],
			...["#2a2c48", "#4c4f74", "#7d7698", "#b9a2b4"],
		],
		hours: [6.5, 7],
		landColors: {
			rockColor: "#a497b6",
			treeColor: "#587868",
			waterColor: "#96a4cc",
			groundColor: "#cdb8b0",
		},
	},
	{
		name: "Midsummer",
		colors: [
			...["#456a90", "#86a4ae", "#e2c48e", "#fbe5ac", "#fffbe6"],
			...["#1d2a26", "#3c4f2c", "#71813a", "#c0b06a"],
		],
		hours: [17, 17.5],
		landColors: {
			rockColor: "#9a8f94",
			treeColor: "#688a38",
			waterColor: "#3f8690",
			groundColor: "#cdb080",
		},
	},
	{
		name: "Snowmelt",
		colors: [
			...["#3c5a8c", "#7fa6cf", "#b9d3e8", "#e6f0f7", "#ffffff"],
			...["#1d2f4f", "#35537d", "#6583aa", "#9db6d1"],
		],
		hours: [10, 12, 15],
		snowCover: 0.8,
		landColors: {
			rockColor: "#7c8aa2",
			treeColor: "#46685f",
			waterColor: "#36708f",
			groundColor: "#c9d3dc",
		},
	},
	{ name: "Pea Green", colors: ["#12301f", "#2f6b3a", "#8bb84a", "#e2f0a0"], hours: [7, 18.5] },
];

export const PIXEL_COLOR_SETS = PIXEL_COLORS.map(({ name, colors, landColors }) => ({
	name,
	colors,
	landColors,
}));

/** The most colors a Pixel land takes: five for the sky, and four for the land. */
export const MOST_PIXEL_COLORS = 9;

type TThrown = Omit<TPattern, "box">;

/** A random Pixel land: a land, colors made for it, and an hour that suits those. */
export const pixelLandLook = <T extends TThrown>(thrown: T, random: () => number): T => {
	const pick = <TItem>(items: readonly TItem[]) => items[Math.floor(random() * items.length)];
	const share = (low: number, high: number) =>
		Math.round((low + random() * (high - low)) * 100) / 100;
	// With only a few colors there's nothing to tell far from near by.
	const isOwn = random() < 0.85 || thrown.colors.length < 5;
	const set = pick(PIXEL_COLORS);
	const hour = isOwn ? pick(set.hours) : pick([0, 6.5, 12, 18.5, 19, 19]);
	const isWinter = isOwn && set.snowCover !== undefined;
	const isWet = random() < 0.06;
	const isColored = isOwn && set.landColors !== undefined;
	const isSnowy = random() < (isWinter ? 0.4 : 0.06);
	const look = {
		...thrown,
		colors: isOwn ? set.colors : thrown.colors,
		// Snow lies in the mountains, not on a beach or in a desert.
		variant: pick(
			isColored
				? ["alpine", "alpine", "alpine", "shore", "shore"]
				: isWinter || isSnowy
					? ["lake", "lake", "forest", "city"]
					: ["lake", "lake", "lake", "islands", "islands", "desert", "forest", "forest", "city"],
		),
		// In large pixels what falls hides what it falls on.
		size: pick(isSnowy || isWet ? [3, 4, 4, 5] : [3, 4, 4, 5, 5, 6, 8, 10]),
		count: pick([2, 3, 3, 4]),
		height: share(0.3, 0.75),
		stray: share(0.3, 0.75),
		pixelLand: {
			...thrown.pixelLand,
			hour,
			...NO_LAND_COLORS,
			...(isOwn && set.landColors),
			horizon: share(0.55, 0.68),
			mist: share(0.15, 0.55),
			snowCover: isWinter ? (set.snowCover ?? 1) : isSnowy ? 0.85 : share(0.15, 0.4),
			falls: [
				{
					id: "f1",
					sort: isSnowy ? "snow" : isWet ? "rain" : "none",
					amount: share(0.15, 0.35),
				} as const,
			],
			starAmount: share(0.35, 0.75),
			growth: share(0.35, 0.8),
			waterStir: share(0.2, 0.6),
			ditherGrid: pick(["fine", "fine", "fine", "fine", "smooth", "checks", "lines"] as const),
		},
	};

	if (look.variant !== "alpine" && look.variant !== "shore") {
		return look;
	}

	// Mountains far off over a wide water, as often as not under cloud, and mirrored in it when it's still.
	const isShore = look.variant === "shore";

	return {
		...look,
		size: pick([3, 4, 4, 4, 5]),
		count: pick([2, 2, 3]),
		pixelLand: {
			...look.pixelLand,
			horizon: isShore ? share(0.46, 0.56) : share(0.42, 0.52),
			mist: set.mist ?? share(0.3, 0.6),
			snowCover: isWinter ? (set.snowCover ?? 1) : share(0.15, 0.5),
			falls: [{ id: "f1", sort: "none", amount: 0.25 }],
			cloudDecks: [
				{
					id: "d1",
					cover: pick(isMoonUp(hour) ? [0] : [0, 0.4, 0.55, 1, 1]),
					layering: random() < 0.6 ? share(0.4, 0.9) : 0,
				},
			],
			clearness: share(0.25, 0.65),
			growth: share(0.65, 0.95),
			waterStir: pick([0.05, 0.08, 0.1, 0.12, 0.4]),
			ditherGrid: "fine",
		},
	};
};
