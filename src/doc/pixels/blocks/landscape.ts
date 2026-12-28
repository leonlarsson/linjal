import type { IBlockGroup, IBlockRecipe, TSetting } from "../recipe";
import { alps, peaksOf } from "../scenery/alps";
import { areaOfText } from "../scenery/area";
import { cloudBank, mist } from "../scenery/clouds";
import { crag, cragArea } from "../scenery/crag";
import { hillArea, meadow, roomOverWood, standOfFirs, wood } from "../scenery/hills";
import { road, roadArea } from "../scenery/road";
import { colorOfText, type TValues } from "../settings";

/** Large pieces of a landscape, to stand behind each other: each as wide as it's asked to be. */

const sizeOf = (width: number, height: number): readonly TSetting[] => [
	{ id: "width", name: "Width", kind: "number", starts: width, least: 60, most: 1000, step: 10 },
	{ id: "height", name: "Height", kind: "number", starts: height, least: 20, most: 400, step: 5 },
];
const share = (id: string, name: string, starts: number | readonly [number, number]): TSetting => ({
	id,
	name,
	kind: "number",
	starts,
	least: 0,
	most: 1,
	step: 0.05,
});

/** The shape it was drawn as, in place of the settings that shape it otherwise. */
const drawnIn = (...replaces: string[]): TSetting => ({
	id: "area",
	name: "Drawn shape",
	kind: "area",
	starts: null,
	replaces: ["width", "height", ...replaces],
});

const numbersOf = (values: TValues) => (id: string) => Number(values[id]);

const ALPS: IBlockRecipe = {
	id: "alps",
	name: "Mountains",
	tags: "mountains snow range peaks backdrop horizon landscape scenery",
	about:
		"A range of snowy mountains across the picture, with sunny sides, shadows and haze at its foot.",
	settings: [
		drawnIn("peaks"),
		...sizeOf(480, 170),
		{ id: "peaks", name: "Peaks", kind: "number", starts: [3, 5], least: 1, most: 9, step: 1 },
		share("snowline", "Snow from", 0.42),
		share("haze", "Haze", 0.4),
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const area = areaOfText(values.area);

		return alps({
			area,
			width: area?.width ?? number("width"),
			height: area?.height ?? number("height"),
			seed: seed % 9973,
			scale,
			peaks: peaksOf(Math.round(number("peaks")), seed),
			haze: number("haze"),
			snowline: number("snowline"),
		});
	},
};

const WOOD: IBlockRecipe = {
	id: "wooded-hill",
	name: "Wooded hill",
	tags: "forest firs spruce trees backdrop landscape scenery",
	about: "A hill covered in firs, with a broad tree here and there, each tree its own.",
	settings: [
		drawnIn("top", "hump"),
		...sizeOf(480, 110),
		{ id: "trees", name: "Tree height", kind: "number", starts: 17, least: 5, most: 160, step: 1 },
		{ id: "needles", name: "Needles", kind: "color", starts: "pine" },
		{ id: "leaves", name: "Leaves", kind: "color", starts: "leaf" },
		share("broad", "Broad trees", 0.12),
		share("top", "Top at", 0.5),
		share("hump", "Hump", 0.5),
		share("haze", "Haze", 0),
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.needles));
		const area = areaOfText(values.area);
		const room = roomOverWood(number("trees"));

		return wood({
			area:
				area ??
				hillArea({
					width: number("width"),
					height: Math.max(number("height") - room, 4),
					seed: seed % 9973,
					top: number("top"),
					hump: number("hump"),
				}),
			overhang: area ? Math.round(number("trees") * 0.4) : 0,
			seed: seed % 9973,
			scale,
			of,
			trees: number("trees"),
			shade: 3.1 + tone,
			haze: number("haze"),
			broad: number("broad"),
			broadOf: colorOfText(String(values.leaves)).of,
		});
	},
};

const FIRS: IBlockRecipe = {
	id: "stand-of-firs",
	name: "Stand of firs",
	tags: "spruce pine trees wood foreground landscape scenery",
	about: "A group of firs close by, bough over bough, to frame a picture with.",
	settings: [
		{ id: "count", name: "Trees", kind: "number", starts: [3, 6], least: 1, most: 30, step: 1 },
		{ id: "tall", name: "Tree height", kind: "number", starts: 80, least: 16, most: 260, step: 2 },
		{ id: "width", name: "Width", kind: "number", starts: 80, least: 1, most: 600, step: 5 },
		{ id: "needles", name: "Needles", kind: "color", starts: "pine" },
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.needles));

		return standOfFirs({
			width: number("width"),
			tall: number("tall"),
			count: Math.round(number("count")),
			seed: seed % 9973,
			scale,
			of,
			shade: 2.9 + tone,
		});
	},
};

const CRAG: IBlockRecipe = {
	id: "crag",
	name: "Cliff",
	tags: "cliff rock ledge castle hill landscape scenery",
	about:
		"A cliff with grassy ledges and trees on it. Put it before a castle's foot, and the walls grow out of it.",
	settings: [
		drawnIn("top", "slant"),
		...sizeOf(340, 110),
		{ id: "stone", name: "Rock", kind: "color", starts: "stone" },
		{ id: "grass", name: "Grass", kind: "color", starts: "leaf" },
		share("trees", "Trees", 0.6),
		share("top", "Top width", 0.8),
		{ id: "slant", name: "Slant", kind: "number", starts: 0, least: 0, most: 60, step: 1 },
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.stone));

		return crag({
			area:
				areaOfText(values.area) ??
				cragArea({
					width: number("width"),
					height: number("height"),
					seed: seed % 9973,
					top: number("top"),
					slant: number("slant"),
				}),
			seed: seed % 9973,
			scale,
			of,
			shade: 4.4 + tone,
			grass: colorOfText(String(values.grass)).of,
			trees: number("trees"),
		});
	},
};

const MEADOW: IBlockRecipe = {
	id: "alpine-meadow",
	name: "Meadow",
	tags: "field grass hill path flowers backdrop landscape scenery",
	about:
		"A field that runs to the front, with light over the grass, flowers and a path winding away.",
	settings: [
		drawnIn("top", "hump"),
		...sizeOf(480, 90),
		{ id: "grass", name: "Grass", kind: "color", starts: "leaf" },
		{ id: "hasPath", name: "Path", kind: "switch", starts: true },
		share("pathFrom", "Path from", 0.42),
		share("pathTo", "Path to", 0.62),
		share("flowers", "Flowers", 0.4),
		share("top", "Top at", 0.5),
		share("hump", "Hump", 0.2),
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.grass));

		return meadow({
			area:
				areaOfText(values.area) ??
				hillArea({
					width: number("width"),
					height: number("height"),
					seed: seed % 9973,
					top: number("top"),
					hump: number("hump"),
				}),
			seed: seed % 9973,
			scale,
			of,
			shade: 4.7 + tone,
			hasPath: values.hasPath === true,
			pathFrom: number("pathFrom"),
			pathTo: number("pathTo"),
			flowers: number("flowers"),
		});
	},
};

const ROAD: IBlockRecipe = {
	id: "dirt-road",
	name: "Road",
	tags: "path track way dirt gravel ground landscape scenery",
	about: "A dirt road with ruts, pebbles and grass at its sides, to wind through a landscape.",
	settings: [
		drawnIn(),
		...sizeOf(300, 30),
		{ id: "dirt", name: "Road", kind: "color", starts: "sand" },
		{ id: "grass", name: "Grass", kind: "color", starts: "leaf" },
		share("verge", "Grass at its sides", 0.6),
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const { of, tone } = colorOfText(String(values.dirt));
		const grass = colorOfText(String(values.grass));

		return road({
			area: areaOfText(values.area) ?? roadArea(number("width"), number("height"), seed % 9973),
			seed: seed % 9973,
			scale,
			of,
			shade: 4.2 + tone,
			grass: { of: grass.of, shade: 4 + grass.tone },
			verge: number("verge"),
		});
	},
};

const CLOUDS: IBlockRecipe = {
	id: "cloud-bank",
	name: "Clouds",
	tags: "clouds cumulus sky weather backdrop landscape scenery",
	about: "A pile of clouds with a flat foot, bright towards the sun and violet below.",
	settings: [
		drawnIn(),
		...sizeOf(130, 56),
		{ id: "shade", name: "Lightness", kind: "number", starts: 5.7, least: 3, most: 7, step: 0.1 },
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);
		const area = areaOfText(values.area);

		return cloudBank({
			area,
			width: area?.width ?? number("width"),
			height: area?.height ?? number("height"),
			seed: seed % 9973,
			scale,
			shade: number("shade"),
		});
	},
};

const MIST: IBlockRecipe = {
	id: "mist",
	name: "Mist",
	tags: "fog haze valley morning weather backdrop landscape scenery",
	about: "Mist to lay between hills: what's behind it shows through its dots.",
	settings: [
		...sizeOf(300, 40),
		share("thick", "Thickness", 0.8),
		{ id: "shade", name: "Lightness", kind: "number", starts: 6, least: 0, most: 7, step: 0.1 },
	],
	parts: [],
	scenery: (values, { seed, scale }) => {
		const number = numbersOf(values);

		return mist({
			width: number("width"),
			height: number("height"),
			seed: seed % 9973,
			scale,
			thick: number("thick"),
			shade: number("shade"),
		});
	},
};

export const LANDSCAPE: IBlockGroup = {
	id: "landscape",
	name: "Landscapes",
	blocks: [ALPS, CRAG, WOOD, FIRS, MEADOW, ROAD, CLOUDS, MIST],
};
