import type { TPattern } from "./schema";

/** The colors made for a Pixel land, the hour each looks best at, and what a random one is like. */

interface IPixelColors {
	name: string;
	/** The sky's five and then the land's own, or a few that are both's. */
	colors: string[];
	hours: number[];
	/** How much snow goes with them. */
	snowCover?: number;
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
				? ["alpine", "alpine", "alpine", "lake", "forest", "islands"]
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
	if (look.variant !== "alpine") {
		return look;
	}
	// Its mountains lie far off over a wide water, as often as not under cloud.
	return {
		...look,
		size: pick([3, 3, 4, 4, 5]),
		pixelLand: {
			...look.pixelLand,
			horizon: share(0.38, 0.5),
			cloudDecks: [
				{ id: "d1", cover: pick([0, 0.45, 1, 1]), layering: random() < 0.4 ? share(0.4, 0.9) : 0 },
			],
			clearness: share(0.35, 0.75),
			growth: share(0.6, 0.95),
			ditherGrid: "fine",
		},
	};
};
