import type { TGradient, TGradientShape } from "./gradientSchema";

type TRange = readonly [number, number];

interface IGradientShape {
	id: TGradientShape;
	name: string;
	/** What it looks like, in a few words. */
	line: string;
	/** What it's thrown with: each from the least to the most that still looks good. */
	throws: Partial<
		Record<"size" | "turn" | "softness" | "folds" | "detail" | "light" | "grain", TRange>
	>;
	/** Which colors do it good: `deep` ones begin near black, `pale` ones never get dark. */
	suits: ("deep" | "full" | "pale")[];
	/** How it's said of a setting where it does something of its own here. */
	names?: Partial<Record<"folds" | "detail" | "light" | "softness", string>>;
	/** What it's first made with, where that isn't what every gradient is. */
	starts?: Partial<TGradient>;
}

export const GRADIENT_SHAPE_LIST: IGradientShape[] = [
	{
		id: "silk",
		name: "Silk",
		line: "Cloth in long folds",
		throws: {
			size: [0.7, 1.5],
			turn: [-50, 50],
			softness: [0.2, 0.75],
			folds: [0.3, 0.9],
			detail: [0.1, 0.7],
			light: [0.5, 0.9],
		},
		suits: ["deep", "full"],
		names: { light: "Sheen", detail: "Fine folds" },
	},
	{
		id: "mercury",
		name: "Mercury",
		line: "Poured, polished metal",
		throws: {
			size: [0.7, 1.4],
			turn: [-60, 60],
			softness: [0.05, 0.5],
			folds: [0.2, 0.7],
			detail: [0, 0.6],
			light: [0.4, 0.9],
			grain: [0, 0.15],
		},
		suits: ["deep"],
		names: { folds: "Flow", detail: "Dents", light: "Shine" },
	},
	{
		id: "ink",
		name: "Ink",
		line: "Paint stirred into paint",
		throws: {
			size: [0.7, 1.5],
			turn: [-180, 180],
			softness: [0.2, 0.9],
			folds: [0.25, 0.8],
			detail: [0.1, 0.7],
			light: [0.2, 0.8],
		},
		suits: ["deep", "full", "pale"],
		names: { folds: "Stirring", light: "Wet shine" },
	},
	{
		id: "ember",
		name: "Ember",
		line: "A glowing edge in the dark",
		throws: {
			size: [0.6, 1.3],
			turn: [-180, 180],
			softness: [0.15, 0.8],
			folds: [0.3, 0.9],
			detail: [0.1, 0.7],
			light: [0.4, 0.9],
		},
		suits: ["deep"],
		names: { folds: "Curl", light: "Glow" },
	},
	{
		id: "haze",
		name: "Haze",
		line: "Hills in a mist",
		throws: {
			size: [0.7, 1.4],
			turn: [-35, 35],
			softness: [0.2, 0.9],
			folds: [0.2, 0.9],
			detail: [0, 0.6],
			light: [0.3, 0.8],
		},
		suits: ["full", "deep"],
		names: { folds: "Height" },
	},
	{
		id: "orbit",
		name: "Orbit",
		line: "A planet with the sun behind it",
		throws: {
			size: [0.7, 1.5],
			turn: [-180, 180],
			softness: [0.15, 0.75],
			folds: [0, 0.6],
			detail: [0, 0.6],
			light: [0.5, 1],
		},
		suits: ["deep"],
		names: { folds: "Bend", detail: "Stars", softness: "Air", light: "Rim" },
	},
	{
		id: "veil",
		name: "Veil",
		line: "Thin skins of glass",
		throws: {
			size: [0.7, 1.4],
			turn: [-180, 180],
			softness: [0.2, 0.8],
			folds: [0.1, 0.8],
			detail: [0.2, 0.9],
			light: [0.6, 1],
			grain: [0, 0.12],
		},
		suits: ["pale", "full"],
		names: { folds: "Bend", detail: "Edges" },
		starts: { film: 0.35, grain: 0.08 },
	},
	{
		id: "fade",
		name: "Fade",
		line: "One slow blend",
		throws: {
			size: [0.7, 1.5],
			turn: [-180, 180],
			softness: [0.4, 1],
			folds: [0.2, 1],
			detail: [0, 0.6],
			light: [0.1, 0.8],
			grain: [0.1, 0.4],
		},
		suits: ["full", "pale", "deep"],
		names: { folds: "Curve", detail: "Streaks", light: "Sun" },
	},
	{
		id: "bloom",
		name: "Bloom",
		line: "Each color a light of its own",
		throws: {
			size: [0.7, 1.4],
			turn: [-180, 180],
			softness: [0.3, 0.9],
			folds: [0.2, 1],
			detail: [0.1, 0.8],
			light: [0.1, 0.7],
			grain: [0.05, 0.3],
		},
		suits: ["full", "pale"],
		names: { folds: "Drift", light: "Depth" },
	},
	{
		id: "shore",
		name: "Shore",
		line: "A far view out of focus",
		throws: {
			size: [0.7, 1.3],
			turn: [-6, 6],
			softness: [0.1, 0.8],
			folds: [0.1, 0.8],
			detail: [0.1, 0.8],
			light: [0.3, 0.9],
		},
		suits: ["full"],
		names: { folds: "Clouds", detail: "Streaks", light: "Sun" },
	},
	{
		id: "pleats",
		name: "Pleats",
		line: "Ribs, each lit along one edge",
		throws: {
			size: [0.7, 1.5],
			turn: [-180, 180],
			softness: [0, 0.8],
			folds: [0.1, 0.9],
			detail: [0.1, 0.7],
			light: [0.3, 0.9],
		},
		suits: ["deep", "full"],
		names: { folds: "Bend", detail: "How many" },
	},
	{
		id: "strands",
		name: "Strands",
		line: "Light drawn out into threads",
		throws: {
			size: [0.7, 1.5],
			turn: [-180, 180],
			softness: [0.1, 0.8],
			folds: [0.3, 1],
			detail: [0.2, 1],
			light: [0.4, 0.9],
		},
		suits: ["deep"],
		names: { folds: "Bend", detail: "Fine threads" },
	},
	{
		id: "dunes",
		name: "Dunes",
		line: "Sheets laid one over another",
		throws: {
			size: [0.7, 1.4],
			turn: [-40, 40],
			softness: [0, 0.8],
			folds: [0.2, 0.9],
			detail: [0, 0.6],
			light: [0.3, 0.9],
		},
		suits: ["full", "pale"],
		names: { folds: "Height", light: "Shadow" },
	},
	{
		id: "beams",
		name: "Beams",
		line: "Planes of light that cross",
		throws: {
			size: [0.7, 1.4],
			turn: [-180, 180],
			softness: [0.05, 0.7],
			folds: [0, 0.8],
			detail: [0.2, 0.9],
			light: [0.4, 0.9],
		},
		suits: ["deep"],
		names: { folds: "Bend", detail: "How many", light: "Edges" },
	},
	{
		id: "aurora",
		name: "Aurora",
		line: "Curtains of light in the night",
		throws: {
			size: [0.7, 1.4],
			turn: [-25, 25],
			softness: [0.1, 0.8],
			folds: [0.3, 0.9],
			detail: [0.1, 0.9],
			light: [0.3, 0.8],
		},
		suits: ["deep"],
		names: { folds: "Bend", detail: "Curtains" },
	},
];

export const gradientShapeOf = (id: TGradientShape) =>
	GRADIENT_SHAPE_LIST.find((shape) => shape.id === id) ?? GRADIENT_SHAPE_LIST[0];
