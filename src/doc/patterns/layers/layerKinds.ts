import { seededRandom, type TVec } from "#/lib/math";

import { LAYER_MOODS, LAYER_VARIANTS, MARK_MOODS } from "../kinds/kindParts";
import type { IPatternKind } from "../kinds/kindTypes";
import type { TPattern } from "../patternSchema";
import { MOST_ARCHES } from "../shared/arches";
import { MOST_CELLS } from "../shared/cellSizes";
import { MOST_SCALES } from "../shared/scales";

/** The most bends along a layer, however short they're asked for. */
export const MOST_BENDS = 200;

/** The least a patch of a color wash reaches, as a share of the box's longer side. */
export const LEAST_WASH = 0.05;

/** Each patch of a color wash: how large it's thrown beside the others, and where its middle is. */
export const washPatchesOf = ({ count, seed }: TPattern) => {
	const random = seededRandom(seed);

	return Array.from({ length: Math.min(Math.max(Math.round(count), 1), 24) }, () => ({
		grown: 0.7 + random() * 0.6,
		center: [random(), random()] as TVec,
	}));
};

/** The smallest size that still changes a patch of a color wash: that of the one thrown largest. */
const finestWash = (options: TPattern) => {
	const { box } = options;
	const longer = Math.max(box.maxX - box.minX, box.maxY - box.minY);
	const largest = Math.max(...washPatchesOf(options).map(({ grown }) => grown));

	return (longer * LEAST_WASH) / (largest * 4);
};

export const wavesKind: IPatternKind = {
	id: "waves",
	simpleAmount: "count",
	name: "Waves",
	family: "layers",
	uses: ["count", "size", "height"],
	sizeHint: "How far apart a wave's bends are.",
	countName: "Layers",
	countRange: [1, 40],
	variants: LAYER_VARIANTS,
	ground: "covered",
	finestSize: ({ box }) => (box.maxX - box.minX) / MOST_BENDS,
	randomSizes: [40, 140],
	randomCounts: [3, 8],
	picture: { size: 18, count: 4 },
	moods: LAYER_MOODS,
};

export const peaksKind: IPatternKind = {
	id: "peaks",
	simpleAmount: "count",
	name: "Peaks",
	family: "layers",
	uses: ["count", "size", "height"],
	sizeHint: "How far apart the peaks are.",
	countName: "Layers",
	countRange: [1, 40],
	variants: LAYER_VARIANTS,
	ground: "covered",
	finestSize: ({ box }) => (box.maxX - box.minX) / MOST_BENDS,
	randomSizes: [40, 140],
	randomCounts: [3, 8],
	picture: { size: 18, count: 4 },
	moods: LAYER_MOODS,
};

export const stepsKind: IPatternKind = {
	id: "steps",
	simpleAmount: "count",
	name: "Steps",
	family: "layers",
	uses: ["count", "size", "height"],
	sizeHint: "How wide a step is.",
	countName: "Layers",
	countRange: [1, 40],
	variants: LAYER_VARIANTS,
	ground: "covered",
	finestSize: ({ box }) => (box.maxX - box.minX) / MOST_BENDS,
	randomSizes: [30, 100],
	randomCounts: [3, 8],
	picture: { size: 18, count: 4 },
	moods: LAYER_MOODS,
};

export const ringsKind: IPatternKind = {
	id: "rings",
	name: "Rings",
	family: "layers",
	uses: ["count", "stray", "center", "markShape"],
	countName: "Rings",
	countRange: [1, 40],
	markShapes: ["circle", "square", "diamond", "hexagon", "star"],
	ground: "covered",
	randomSizes: [24, 90],
	randomCounts: [4, 14],
	picture: { size: 18, count: 4 },
};

export const plaidKind: IPatternKind = {
	id: "plaid",
	name: "Plaid",
	family: "layers",
	uses: ["size", "stray"],
	sizeHint: "How wide the stripes are, around this.",
	strayHint: "How much a tartan's stripes differ in width.",
	variants: [
		{
			value: "gingham",
			label: "Gingham",
			leavesOut: { stray: "Gingham's stripes are all even. Tartan varies them." },
		},
		{ value: "tartan", label: "Tartan" },
	],
	ground: "covered",
	randomSizes: [16, 70],
	picture: { size: 12 },
};

export const scalesKind: IPatternKind = {
	id: "scales",
	name: "Scales",
	family: "layers",
	uses: ["count", "size"],
	sizeHint: "How wide a scale is, from its middle to its edge.",
	countName: "Rings",
	countRange: [1, 8],
	variants: [
		{ value: "rings", label: "Rings" },
		{ value: "flat", label: "Flat" },
	],
	ground: "covered",
	cellsPerSquare: MOST_CELLS / MOST_SCALES,
	randomSizes: [24, 80],
	randomCounts: [2, 5],
	picture: { size: 16, count: 3 },
};

export const archesKind: IPatternKind = {
	id: "arches",
	name: "Arches",
	family: "layers",
	uses: ["count", "size", "stray", "cellGap", "height"],
	heightName: "Stretch",
	heightHint:
		"How tall the arches are for their width: 50% is round, above that taller, below flatter.",
	sizeHint: "How large a cell of the grid is.",
	countName: "Bands",
	countRange: [1, 10],
	strayHint: "How many cells face any way instead of in step.",
	variants: [
		{ value: "corners", label: "Corners" },
		{ value: "rainbows", label: "Rainbows" },
		{ value: "rings", label: "Rings" },
	],
	ground: "covered",
	cellsPerSquare: MOST_CELLS / MOST_ARCHES,
	randomSizes: [50, 160],
	randomCounts: [2, 6],
	picture: { size: 26, count: 3 },
};

export const washKind: IPatternKind = {
	id: "wash",
	simpleAmount: "count",
	name: "Color wash",
	family: "layers",
	uses: ["count", "size"],
	countName: "Patches",
	countRange: [1, 16],
	finestSize: finestWash,
	randomSizes: [50, 120],
	randomCounts: [3, 8],
	picture: { size: 26, count: 4 },
	moods: MARK_MOODS,
};
