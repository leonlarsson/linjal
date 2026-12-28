import { MOST_LIGHT_ROWS } from "#/doc/patterns/lightBars/lightBarSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";
import type { ISize } from "#/lib/size";
import { FULL_HD } from "#/lib/size";

import { freeIdIn, type IPlacedList, insideMargin, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import {
	LIGHT_ROW_ADDS,
	LIGHT_SHAPE_NAMES,
	LIGHT_SHAPE_OPTIONS,
	lightRowsIn,
	newLightRow,
	type TLightRow,
	turnedInPicture,
} from "./lightLook";

/** The settings of each row of Light bars (`lightBars.rows`). */
export const LIGHT_ROW_SETTINGS: TOwnSetting<TLightRow>[] = [
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "What each copy in it is shaped as.",
		options: LIGHT_SHAPE_OPTIONS,
		thrown: [],
	},
	{
		type: "choice",
		path: "layout",
		name: "Layout",
		hint: "How its copies are laid out.",
		options: LIGHT_ROW_ADDS,
		thrown: [],
	},
	percent("length", "Length", "How long each copy is, next to the picture's shorter side.", {
		min: 2,
		max: 400,
	}),
	percent("width", "Width", "How wide each copy is, next to the picture's shorter side.", {
		min: 1,
		max: 400,
	}),
	percent("spread", "Spread", "How far it goes. Round a middle, 200% is all the way.", {
		max: 800,
	}),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way it's turned.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
	},
	percent("strength", "Strength", "How strong its light is, next to the others.", { max: 200 }),
	percent("colorShift", "Color start", "How far along the colors it begins.", {
		min: -400,
		max: 400,
	}),
	{
		type: "number",
		path: "countScale",
		name: "Copies",
		hint: "How many copies it has, next to the pattern's.",
		min: 0.1,
		max: 4,
		step: 0.1,
		suffix: "×",
		isUnderAll: true,
	},
	percent("inset", "From the middle", "How far from the middle its copies begin.", {
		max: 200,
		isUnderAll: true,
		whyOff: ({ layout }: TLightRow) =>
			["fan", "bloom", "spiral"].includes(layout)
				? null
				: "Only Fan, Bloom and Spiral go round a middle.",
	}),
	{
		type: "number",
		path: "pace",
		name: "Flow speed",
		hint: "How many times its colors go round while Flow goes once, below 0 the other way.",
		min: -8,
		max: 8,
		step: 1,
		suffix: "",
		isUnderAll: true,
	},
	percent("x", "Across", "How far across the picture it is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture it is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
];

/** The rows of Light bars in a picture of a size, which says how the seed lays out several. */
export const lightRowsAt = (settings: TPatternSettings, picture = FULL_HD) => {
	const { width, height } = insideMargin(settings, picture);

	return lightRowsIn({ ...settings, box: { minX: 0, minY: 0, maxX: width, maxY: height } });
};

/** The rows of Light bars. What the seed dealt is taken over, all of it, once one is changed. */
export const placedLightRowsOf = (settings: TPatternSettings, picture: ISize): IPlacedList => {
	const { lightBars } = settings;
	const rows = lightRowsAt(settings, picture);
	// The pattern's angle turns all the rows round the middle, so they're seen elsewhere than they're kept.
	const size = insideMargin(settings, picture);
	const keptAt = (x: number, y: number) => {
		const [across, down] = settings.angle ? turnedInPicture([x, y], -settings.angle, size) : [x, y];

		return { x: thousandths(across), y: thousandths(down) };
	};
	const withThem = (next: TLightRow[]) => ({
		lightBars: { ...lightBars, dealsRows: false, rows: next },
	});

	return {
		id: "lightRows",
		name: "Row",
		names: "Rows",
		items: rows.map(({ id, x, y, layout, shape }) => {
			const [across, down] = settings.angle
				? turnedInPicture([x, y], settings.angle, size)
				: [x, y];

			return { id, x: across, y: down, name: LIGHT_SHAPE_NAMES[shape], addedAs: layout };
		}),
		most: MOST_LIGHT_ROWS,
		adds: LIGHT_ROW_ADDS,
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(rows, "r");
			const like = rows.find((one) => one.id === pickedId && one.layout === what);
			const layout = what as TLightRow["layout"];
			const added = like ? { ...like, id } : newLightRow(id, layout, rows[0]?.shape ?? "bar");
			const placed = at ? { ...added, ...keptAt(at.x, at.y) } : added;

			return { patch: withThem([...rows, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(rows.map((one) => (one.id === id ? { ...one, ...keptAt(x, y) } : one))),
		without: (id) => withThem(rows.filter((one) => one.id !== id)),
	};
};

/** Why the seed's own rows can't be changed here: they're the user's own now. */
const noCuts = ({ lightBars }: TPatternSettings) =>
	lightBars.cutShare === 0 ? "Turn Cuts up first." : null;

const lightRowsOf = (settings: TPatternSettings) => lightRowsIn(settings);

/** Whether every row is so many shapes inside each other or strewn, with no first and last side. */
const isWithoutSides = (settings: TPatternSettings) =>
	lightRowsOf(settings).every(
		({ layout, spread }) =>
			layout === "nested" ||
			layout === "spiral" ||
			(layout === "bloom" && Math.abs(spread * settings.lightBars.spread - 2) < 0.01),
	);

export const LIGHT_BAR_GROUPS: IOwnGroup[] = [
	{
		id: "light-rows",
		title: "Shape",
		keywords: "bar petal circle ring arch rows copies size",
		settings: [
			{
				type: "choice",
				path: "lightBars.shape",
				name: "Shape",
				hint: "What each copy is shaped as. With Any, Shuffle picks another.",
				options: [{ value: "any", label: "Any" }, ...LIGHT_SHAPE_OPTIONS],
				thrown: ["any"],
				laysOut: true,
			},
			{
				type: "number",
				path: "lightBars.rowCount",
				name: "Rows",
				hint: "How many rows of light there are.",
				min: 1,
				max: 4,
				step: 1,
				suffix: "",
				laysOut: true,
			},
			percent("lightBars.length", "Length", "How long each copy is, next to what suits its row.", {
				min: 10,
				max: 300,
				thrown: [80, 125],
			}),
			percent(
				"lightBars.width",
				"Width",
				"How wide each copy is: the wider, the more of them overlap.",
				{ min: 5, max: 600, thrown: [60, 190] },
			),
			percent("lightBars.spread", "Spread", "How far apart the copies are drawn.", {
				max: 300,
				thrown: [80, 120],
				thrownOften: 0.6,
				whyOff: (settings) => (settings.count <= 1 ? "Needs two copies or more." : null),
			}),
		],
	},
	{
		id: "light-light",
		title: "Light",
		keywords: "glow bright spectrum gradient fade blend add multiply edge rim ink",
		settings: [
			percent(
				"lightBars.brightness",
				"Brightness",
				"How strong the light is. Past 100% it burns towards white where copies meet.",
				{ max: 300, thrown: [85, 125] },
			),
			percent(
				"lightBars.colorSpan",
				"Color span",
				"How long the row of colors is, next to a copy: over 100% each copy shows only some of them.",
				{ min: 15, max: 400 },
			),
			percent(
				"lightBars.slide",
				"Slide",
				"How far along the colors have moved from a row's first copy to its last.",
				{
					min: -400,
					max: 400,
					whyOff: (settings) => (settings.count <= 1 ? "Needs two copies or more." : null),
				},
			),
			percent("lightBars.darkShare", "Dark", "How much of the way through the colors is dark.", {
				max: 90,
				thrown: [25, 55],
			}),
			percent(
				"lightBars.sideFade",
				"Fade at the sides",
				"How far a row fades towards its first and last copy.",
				{
					thrown: [50, 100],
					whyOff: (settings) =>
						isWithoutSides(settings) ? "These rows have no first and last to fade at." : null,
				},
			),
			percent(
				"lightBars.endFade",
				"Fade at the ends",
				"How far each copy fades towards its two ends.",
				{ thrown: [0, 60] },
			),
			percent(
				"lightBars.edgeStrength",
				"Bright edges",
				"How bright the thin line round each copy is. Line width says how thick.",
				{ thrown: [25, 90] },
			),
			{
				type: "choice",
				path: "lightBars.mixing",
				name: "Colors mix",
				hint: "As light, which adds up to white, or as ink, which adds up to black.",
				options: [
					{ value: "auto", label: "Auto", hint: "Light on a dark ground, ink on a pale one." },
					{ value: "light", label: "Light" },
					{ value: "ink", label: "Ink" },
				],
				thrown: ["auto"],
			},
		],
	},
	{
		id: "light-warp",
		title: "Warp",
		keywords: "twist turn wave climb stagger taper cuts blinds slices distort",
		settings: [
			{
				type: "number",
				path: "lightBars.twist",
				name: "Twist",
				hint: "How far the last copy is turned round its own middle from the first.",
				min: -720,
				max: 720,
				step: 1,
				suffix: "°",
			},
			percent(
				"lightBars.climb",
				"Climb",
				"How far the last copy stands along its own length from the first.",
				{ min: -200, max: 200 },
			),
			percent(
				"lightBars.waveDepth",
				"Wave",
				"How much shorter copies are in the troughs of a wave along the row.",
				{},
			),
			{
				type: "number",
				path: "lightBars.waveCount",
				name: "Wave count",
				hint: "How many troughs there are.",
				min: 0.5,
				max: 12,
				step: 0.5,
				suffix: "",
				ownerPath: "lightBars.waveDepth",
				whyOff: ({ lightBars }) => (lightBars.waveDepth === 0 ? "Turn Wave up first." : null),
			},
			percent(
				"lightBars.stagger",
				"Stagger",
				"How far every other copy stands out from the rest.",
				{ min: -100 },
			),
			percent(
				"lightBars.taper",
				"Taper",
				"How much smaller the first copy is than the last, or below 0% the last than the first.",
				{ min: -100 },
			),
			percent(
				"lightBars.cutShare",
				"Cuts",
				"How much of every copy is cut away in bands across it, like blinds.",
				{ max: 90 },
			),
			{
				type: "number",
				path: "lightBars.cutCount",
				name: "Cut count",
				hint: "How many bands are cut out.",
				min: 1,
				max: 16,
				step: 1,
				suffix: "",
				ownerPath: "lightBars.cutShare",
				whyOff: noCuts,
			},
			{
				type: "number",
				path: "lightBars.cutStep",
				name: "Cut step",
				hint: "How many bands on the cuts have moved from a row's first copy to its last.",
				min: -4,
				max: 4,
				step: 0.1,
				suffix: "",
				ownerPath: "lightBars.cutShare",
				whyOff: (settings) =>
					noCuts(settings) ?? (settings.count <= 1 ? "Needs two copies or more." : null),
			},
		],
	},
	{
		id: "light-grain",
		title: "Grain",
		keywords: "noise film texture speckle",
		settings: [
			percent("lightBars.grainStrength", "Grain", "How strong the specks over all of it are.", {
				thrown: [0, 10],
			}),
			{
				type: "number",
				path: "lightBars.grainSize",
				name: "Speck size",
				hint: "How large a speck is.",
				min: 0.5,
				max: 8,
				step: 0.1,
				suffix: "px",
				isInPx: true,
				ownerPath: "lightBars.grainStrength",
				whyOff: ({ lightBars }) => (lightBars.grainStrength === 0 ? "Turn Grain up first." : null),
			},
		],
	},
];
