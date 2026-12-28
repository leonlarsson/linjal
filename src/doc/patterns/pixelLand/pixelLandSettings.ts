import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { MOST_PIXEL_THINGS } from "#/doc/patterns/pixelLand/pixelLandSchema";
import { thousandths } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { IOwnColor, IOwnGroup, TOwnSetting } from "../settings/kinds";

import { thingsIn } from "./pixelDealt";
import { hourOf } from "./pixelHours";
import { standsOf } from "./pixelLand";
import { OWN_LAND_FROM } from "./pixelScreen";
import {
	hasWater,
	isShoalMaker,
	landStyleOf,
	newPixelThing,
	PIXEL_THING_OPTIONS,
	pixelLooksOf,
	pixelThingNameOf,
	pixelTipOf,
	sizeForTip,
	type TLandStyle,
	type TPixelThing,
	type TPixelThingSort,
} from "./pixelThings";

/* Pixel land. */

const leftOutWhen = (whyOff: (settings: TPatternSettings) => string | null) => ({
	isLeftOut: (settings: TPatternSettings) => whyOff(settings) !== null,
});

/** Whether a sort of thing is in a Pixel land, the seed's own or somebody's. */
const hasThing = (settings: TPatternSettings, ...sorts: TPixelThingSort[]) =>
	thingsIn(settings).some(({ sort }) => sorts.includes(sort));

const hasLook = (settings: TPatternSettings, ...looks: TPixelThing["look"][]) =>
	thingsIn(settings).some(({ look }) => looks.includes(look));

/** The styles that are more than sky and water or sand before anything is put in them. */
const hasLandOfItsOwn = ({ variant }: TPatternSettings) =>
	["lake", "forest", "city"].includes(landStyleOf(variant));

/** Whether there's something far off for mist to lie on, before anything is put in a land. */
const hasFarLand = ({ variant, colors }: TPatternSettings) =>
	!["alpine", "shore"].includes(landStyleOf(variant)) &&
	(landStyleOf(variant) !== "desert" || colors.length < OWN_LAND_FROM);

const NEVER_IN_MIST: TPixelThingSort[] = ["sun", "moon", "cloud", "birds", "boat", "branch"];

const growsOn = ({ sort, look }: TPixelThing) =>
	["range", "hills", "shore"].includes(sort) ||
	(sort === "island" && ["auto", "flat", "wooded"].includes(look)) ||
	(sort === "bank" && look !== "stony");

const snowLiesOn = ({ sort, look }: TPixelThing, style: TLandStyle) =>
	sort === "range" ||
	(sort === "peak" && !["round", "mesa"].includes(look)) ||
	// Not on palms.
	(sort === "island" && (look === "rocky" || (look !== "round" && style !== "islands"))) ||
	(sort === "house" && look !== "lighthouse") ||
	(sort === "tree" && ["pine", "leafy", "bare"].includes(look));

const usesRock = (settings: TPatternSettings) =>
	!["desert", "alpine", "shore"].includes(landStyleOf(settings.variant)) ||
	hasThing(settings, "peak", "range", "shore", "rock", "bank") ||
	hasLook(settings, "wooded", "rocky", "round");

const usesTrees = (settings: TPatternSettings) =>
	(settings.pixelLand.growth > 0 && hasLandOfItsOwn(settings)) ||
	hasThing(settings, "tree", "island", "hills", "range", "shore", "rock", "bank", "reeds") ||
	hasThing(settings, "trunk", "branch", "undergrowth");

const usesGround = (settings: TPatternSettings) =>
	landStyleOf(settings.variant) === "desert" ||
	(settings.pixelLand.growth === 0 && hasLandOfItsOwn(settings)) ||
	hasThing(settings, "house", "boat", "shore", "bank", "trunk", "branch", "undergrowth") ||
	hasLook(settings, "fir", "tall", "wooded", "spruce", "young", "broad");

/** Whether anything in a land is painted in a color of its own, which the air then colors. */
const hasLandColor = (settings: TPatternSettings) => {
	const { rockColor, treeColor, groundColor, waterColor, growth } = settings.pixelLand;
	const isWooded = ["lake", "forest"].includes(landStyleOf(settings.variant));
	const hasFarWoods = hasThing(settings, "range", "hills", "shore");

	return (
		(waterColor !== null && hasWater(landStyleOf(settings.variant))) ||
		(rockColor !== null && usesRock(settings)) ||
		(treeColor !== null && ((isWooded && growth > 0) || hasFarWoods)) ||
		// Soil far off is only in sight where nothing grows on it.
		(groundColor !== null &&
			(landStyleOf(settings.variant) === "desert" ||
				(growth < 0.13 && (isWooded || hasFarWoods)))) ||
		thingsIn(settings).some((one) => one.rockColor ?? one.treeColor ?? one.groundColor)
	);
};

/** A color for something a Pixel land is made of. */
const landColor = (
	name: string,
	hint: string,
	path: string,
	autoColor: string,
	isUsed: (settings: TPatternSettings) => boolean,
): IOwnColor => ({
	type: "color",
	path: `pixelLand.${path}`,
	name,
	hint: `${hint} Auto is one of the pattern's colors.`,
	autoColor,
	isLeftOut: (settings) => !isUsed(settings),
});

export const PIXEL_LAND_GROUPS: IOwnGroup[] = [
	{
		id: "pixelLand-light",
		title: "Light and weather",
		keywords: "time day night dawn dusk sunset sunrise moon rain snow fog stars",
		settings: [
			{
				type: "number",
				path: "pixelLand.hour",
				name: "Hour",
				hint: "The time of day, from midnight to midnight: 6 is dawn, 12 noon and 19 dusk. The whole picture takes its light.",
				min: 0,
				max: 24,
				step: 0.5,
				suffix: "h",
			},
			{
				...percent(
					"pixelLand.dayShift",
					"Day",
					"How much of a day has gone by since the Hour: at 100% it's back where it started.",
				),
				isForMotion: true,
			},
			{
				...percent("pixelLand.starAmount", "Stars", "How many stars come out."),
				...leftOutWhen(({ pixelLand }) =>
					pixelLand.cloudDecks.some(({ cover }) => cover === 1)
						? "Cloud covers the sky."
						: hourOf(pixelLand.hour).stars > 0
							? null
							: "No stars are out at this Hour.",
				),
			},
			percent(
				"pixelLand.cloudDecks.*.cover",
				"Cloud cover",
				"How much of the sky lies behind heavy cloud, over whatever else is up there.",
			),
			{
				...percent(
					"pixelLand.cloudDecks.*.layering",
					"Cloud layers",
					"How much that cloud lies in long layers with light between them: it's in heaps at 0%.",
				),
				ownerPath: "pixelLand.cloudDecks.*.cover",
				label: "Layers",
				isLeftOut: ({ pixelLand }) => !pixelLand.cloudDecks.some(({ cover }) => cover > 0),
			},
			{
				...percent("pixelLand.mist", "Mist", "How much of the far land lies in mist."),
				isLeftOut: (settings) =>
					!(hasFarLand(settings) || hasLandColor(settings)) &&
					thingsIn(settings).every(({ sort }) => NEVER_IN_MIST.includes(sort)),
			},
			landColor(
				"Haze color",
				"What the air makes of the land, more the farther off it is.",
				"hazeColor",
				"#a9b6c9",
				hasLandColor,
			),
			{
				type: "choice",
				path: "pixelLand.falls.*.sort",
				name: "Falling",
				hint: "What comes down over the picture.",
				options: [
					{ value: "none", label: "Nothing" },
					{ value: "rain", label: "Rain" },
					{ value: "snow", label: "Snow" },
				],
				thrown: [],
			},
			{
				...percent("pixelLand.falls.*.amount", "Falling amount", "How thickly it comes down."),
				ownerPath: "pixelLand.falls.*.sort",
				label: "Amount",
				...leftOutWhen(({ pixelLand }) =>
					pixelLand.falls.some(({ sort }) => sort !== "none") ? null : "Choose Rain or Snow first.",
				),
			},
			{
				...percent(
					"pixelLand.snowCover",
					"Snow cover",
					"How far down from the summits snow lies. From about 45% on it's on trees and roofs too.",
				),
				isLeftOut: (settings) =>
					!hasLandOfItsOwn(settings) &&
					!thingsIn(settings).some((one) => snowLiesOn(one, landStyleOf(settings.variant))),
			},
		],
	},
	{
		id: "pixelLand-land",
		title: "Land and water",
		keywords: "horizon forest trees plants waves lake sea dither pixels",
		settings: [
			percent(
				"pixelLand.horizon",
				"Horizon",
				"How far down the picture the sky meets the land or the water.",
				{ min: 20, max: 90 },
			),
			{
				...percent("pixelLand.growth", "Growth", "How much grows on the land: nothing at 0%."),
				isLeftOut: (settings) =>
					!(settings.pixelLand.dealsThings || hasLandOfItsOwn(settings)) &&
					!thingsIn(settings).some(growsOn),
			},
			{
				...percent(
					"pixelLand.waterStir",
					"Waves",
					"How restless the water is: at 0% it's nearly a mirror.",
				),
				...leftOutWhen(({ variant }) =>
					hasWater(landStyleOf(variant)) ? null : "There's no water in this Style.",
				),
			},
			{
				...percent(
					"pixelLand.clearness",
					"Clear water",
					"How far out from the land the bottom shows through the water.",
				),
				ownerPath: "pixelLand.waterColor",
				isLeftOut: (settings) =>
					settings.pixelLand.waterColor === null ||
					!hasWater(landStyleOf(settings.variant)) ||
					!thingsIn(settings).some(isShoalMaker),
			},
			landColor(
				"Rock color",
				"The mountains and stones, lighter in the light and darker in the shade.",
				"rockColor",
				"#8a8f9c",
				usesRock,
			),
			landColor(
				"Tree color",
				"Trees and grass, near by and far off.",
				"treeColor",
				"#5f7536",
				usesTrees,
			),
			landColor(
				"Ground color",
				"Sand and soil, trunks, and the bottom under clear water.",
				"groundColor",
				"#b9a88c",
				usesGround,
			),
			landColor(
				"Water color",
				"The water, deep farther out and clearer by the land.",
				"waterColor",
				"#1f8871",
				({ variant }) => hasWater(landStyleOf(variant)),
			),
			{
				type: "choice",
				path: "pixelLand.ditherGrid",
				name: "Dither",
				hint: "How two colors are mixed where the sky goes from one to the next. None keeps every color in a band of its own.",
				options: [
					{ value: "none", label: "None" },
					{ value: "checks", label: "Checks" },
					{ value: "fine", label: "Fine" },
					{ value: "smooth", label: "Smooth" },
					{ value: "lines", label: "Lines" },
				],
				thrown: [],
			},
		],
	},
];

const onlyOf = (sorts: TPixelThingSort[]) => ({
	isLeftOut: ({ sort }: TPixelThing) => !sorts.includes(sort),
});

/** A color for what one thing is made of, where it isn't the land's. */
const thingColor = (
	path: "rockColor" | "treeColor" | "groundColor",
	name: string,
	hint: string,
	autoColor: string,
	isUsed: (one: TPixelThing) => boolean,
): TOwnSetting<TPixelThing> => ({
	type: "color",
	path,
	name,
	hint: `${hint} Auto is the land's color.`,
	autoColor,
	isLeftOut: (one) => !isUsed(one),
});

/** The settings of a thing in a Pixel land; each sort leaves out what it doesn't go by. */
export const PIXEL_THING_SETTINGS: TOwnSetting<TPixelThing>[] = [
	percent<TPixelThing>(
		"size",
		"Size",
		"How wide it is in the sky and how tall on the land, as a share of the picture's height, or of less in one that's tall and narrow.",
		{ min: 2, max: 150 },
	),
	// The looks each sort has are its own.
	...PIXEL_THING_OPTIONS.map(({ value }) => value as TPixelThingSort)
		.filter((sort) => pixelLooksOf(sort).length > 2)
		.map((sort) => ({
			type: "choice" as const,
			path: "look",
			name: "Look",
			hint: "What it's like. Auto is what suits the land.",
			options: pixelLooksOf(sort),
			thrown: [],
			...onlyOf([sort]),
		})),
	{
		type: "number",
		path: "count",
		name: "Count",
		hint: "How many keep together.",
		min: 1,
		max: 24,
		step: 1,
		isLeftOut: ({ sort, look }: TPixelThing) =>
			!["birds", "tree", "boat", "rock", "reeds"].includes(sort) || look === "canoe",
	},
	{
		type: "number",
		path: "people",
		name: "People",
		hint: "How many are out in it.",
		min: 0,
		max: 4,
		step: 1,
		isLeftOut: ({ sort, look }: TPixelThing) => sort !== "boat" || look !== "canoe",
	},
	{
		type: "choice",
		path: "crewMood",
		name: "Mood",
		hint: "Whether they just sit and paddle, or turn to each other, wave and point.",
		ownerPath: "people",
		options: [
			{ value: "lively", label: "Lively" },
			{ value: "calm", label: "Calm" },
		],
		thrown: [],
		isLeftOut: ({ sort, look, people }: TPixelThing) =>
			sort !== "boat" || look !== "canoe" || people === 0,
	},
	percent<TPixelThing>("moss", "Moss", "How much moss grows on its bark.", {
		isLeftOut: ({ sort, look }: TPixelThing) =>
			sort !== "trunk" && !(sort === "tree" && look === "broad"),
	}),
	percent<TPixelThing>("flowers.*.amount", "Flowers", "How many flowers stand in it.", {
		isLeftOut: ({ sort }: TPixelThing) => sort !== "undergrowth",
	}),
	{
		type: "color",
		path: "flowers.*.color",
		name: "Flower color",
		label: "Color",
		ownerPath: "flowers.*.amount",
		hint: "The color of its flowers. Auto is the palest of the ground's.",
		autoColor: "#e9e2d2",
		isLeftOut: ({ sort, flowers }: TPixelThing) =>
			sort !== "undergrowth" || !flowers.some(({ amount }) => amount > 0),
	},
	thingColor(
		"treeColor",
		"Tree color",
		"What grows on it.",
		"#5f7536",
		({ sort, look }) =>
			["tree", "hills", "range", "shore", "reeds", "trunk", "branch", "undergrowth"].includes(
				sort,
			) ||
			(sort === "island" && !["rocky", "round"].includes(look)),
	),
	thingColor(
		"groundColor",
		"Bark color",
		"Its bark.",
		"#5a4634",
		({ sort, look }) =>
			["trunk", "branch"].includes(sort) ||
			(sort === "tree" && ["fir", "tall", "spruce", "young", "broad"].includes(look)),
	),
	thingColor("groundColor", "Ground color", "Its sand and soil.", "#b9a88c", ({ sort }) =>
		["bank", "shore"].includes(sort),
	),
	thingColor(
		"groundColor",
		"Color",
		"What it's painted in.",
		"#b9a88c",
		({ sort, look }) => sort === "house" || (sort === "boat" && look !== "canoe"),
	),
	thingColor(
		"rockColor",
		"Rock color",
		"Its rock and stones.",
		"#868d9f",
		({ sort, look }) =>
			["range", "rock", "peak", "shore"].includes(sort) ||
			(sort === "bank" && look === "stony") ||
			(sort === "island" && ["wooded", "rocky", "round"].includes(look)),
	),
	{
		type: "color",
		path: "color",
		name: "Color",
		hint: "A color of its own.",
		autoColor: "#cf3527",
		isLeftOut: ({ sort, look }: TPixelThing) => sort !== "boat" || look !== "canoe",
	},
	percent<TPixelThing>("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent<TPixelThing>(
		"y",
		"Down",
		"How far down the picture it is, or its foot if it stands. Where there's only sky it stands on the land under it.",
	),
	{
		type: "switch",
		path: "isFlipped",
		name: "Flipped",
		hint: "It faces the other way.",
		thrown: 0,
		isLeftOut: ({ sort, look }: TPixelThing) =>
			!["moon", "birds", "house", "boat", "rock", "trunk", "branch"].includes(sort) &&
			!["broad", "slope", "summit"].includes(look),
	},
];

/** What's in a Pixel land. Those the seed dealt are taken over, all of them, once one is changed. */
export const placedPixelThingsOf = (settings: TPatternSettings): IPlacedList => {
	const { pixelLand } = settings;
	const things = thingsIn(settings);
	const withThings = (next: TPixelThing[]) => ({
		pixelLand: { ...pixelLand, dealsThings: false, things: next },
	});
	const withOne = (id: string, change: Partial<TPixelThing>) =>
		withThings(things.map((one) => (one.id === id ? { ...one, ...change } : one)));
	// The land is laid out once for a picture's size, and only when somebody asks.
	let laidOut: { key: string; stands: Map<string, number> } | null = null;
	const standIn = (one: TPixelThing, { width, height }: ISize) => {
		const key = `${width} ${height}`;

		if (laidOut?.key !== key) {
			const box = { minX: 0, minY: 0, maxX: width, maxY: height };
			laidOut = { key, stands: standsOf({ ...settings, box }) };
		}

		return laidOut.stands.get(one.id) ?? one.y;
	};

	return {
		id: "things",
		name: "Thing",
		names: "Things",
		items: things.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: pixelThingNameOf(one),
			addedAs: one.sort,
			standIn: (size) => standIn(one, size),
			tipIn: (size) => pixelTipOf(one, standIn(one, size), size),
		})),
		most: MOST_PIXEL_THINGS,
		adds: PIXEL_THING_OPTIONS,
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(things, "p");
			const like = things.find((one) => one.id === pickedId && one.sort === what);
			const added =
				like && at
					? { ...like, id, x: thousandths(at.x), y: thousandths(at.y) }
					: newPixelThing(settings, things, id, what, at);

			return { patch: withThings([...things, added]), id: added.id };
		},
		withMoved: (id, x, y) => withOne(id, { x: thousandths(x), y: thousandths(y) }),
		without: (id) => withThings(things.filter((one) => one.id !== id)),
		withTip: (id, size, tip) => {
			const one = things.find((thing) => thing.id === id);

			return one ? withOne(id, { size: sizeForTip(one, standIn(one, size), size, tip) }) : {};
		},
		tipName: "Size",
	};
};
