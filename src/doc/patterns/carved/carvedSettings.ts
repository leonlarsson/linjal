import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import { newPillar, PILLAR_NAMES, pillarsOf } from "./carvedPillars";
import { CARVED_PILLARS, MOST_PILLARS, type TCarvedPillar } from "./carvedSchema";

const isRound = ({ kind }: TCarvedPillar) =>
	kind === "round" || kind === "ring" ? "It's round." : null;

/** The settings of each thing that stands in a Carved (`carved.pillars`). */
export const CARVED_PILLAR_SETTINGS: TOwnSetting<TCarvedPillar>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What its top looks like.",
		options: CARVED_PILLARS.map((value) => ({ value, label: PILLAR_NAMES[value] })),
		thrown: [],
	},
	percent("size", "Size", "How wide it is, next to the picture's shorter side.", {
		min: 1,
		max: 300,
	}),
	percent("height", "Height", "How far its wall falls, next to how deep a step is.", { max: 800 }),
	{
		type: "number",
		path: "turn",
		name: "Angle",
		hint: "How far it's turned.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		whyOff: isRound,
	},
	{
		type: "number",
		path: "ringCount",
		name: "Rings",
		hint: "How many rings there are on its top, every other one in the next color.",
		min: 0,
		max: 8,
		step: 1,
	},
	{
		type: "number",
		path: "colorNumber",
		name: "Color",
		hint: "Which of the pattern's colors it has.",
		min: 1,
		max: 12,
		step: 1,
		isUnderAll: true,
	},
	{
		type: "switch",
		thrown: 0,
		path: "isInFront",
		name: "In front",
		hint: "Puts it before every step. Off, steps nearer than its foot hide it.",
		isUnderAll: true,
	},
	percent("x", "Across", "How far across the picture the middle of its top is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture the middle of its top is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
];

/** What stands in a Carved, each held by the middle of its top. */
export const placedPillarsOf = (settings: TPatternSettings): IPlacedList => {
	const { carved } = settings;
	const pillars = pillarsOf(settings);

	return {
		id: "carvedPillars",
		name: "Pillar",
		names: "Pillars",
		items: pillars.map(({ id, x, y, kind }) => ({
			id,
			x,
			y,
			name: `${PILLAR_NAMES[kind]} pillar`,
			addedAs: kind,
		})),
		most: MOST_PILLARS,
		adds: CARVED_PILLARS.map((value) => ({
			value,
			label: PILLAR_NAMES[value],
			itemName: `${PILLAR_NAMES[value]} pillar`,
		})),
		...placedEdits({
			items: pillars,
			letter: "c",
			withThem: (next: TCarvedPillar[]) => ({
				carved: { ...carved, dealsPillars: false, pillars: next },
			}),
			newOne: (id, what) => newPillar(id, CARVED_PILLARS.find((one) => one === what) ?? "round"),
			isLike: (one, what) => one.kind === what,
			// One that's just put in is seen, wherever that is.
			changesInCopy: () => ({ isInFront: true }),
		}),
	};
};

const noDepth = ({ carved }: TPatternSettings) =>
	carved.depth === 0 ? "Turn up Depth first." : null;

const noShadow = ({ carved }: TPatternSettings) =>
	noDepth({ carved } as TPatternSettings) ??
	(carved.shadowStrength === 0 ? "Turn up Shadow first." : null);

const noSheet = ({ carved }: TPatternSettings) =>
	carved.sheetMargin === 0 ? "Turn up Bare paper first." : null;

export const CARVED_GROUPS: IOwnGroup[] = [
	{
		id: "carved-land",
		title: "Land",
		keywords: "zoom large small wavy curvy bunched even spacing bands contour",
		settings: [
			percent("carved.scale", "Zoom", "How near the land is seen from.", {
				min: 20,
				max: 500,
				thrown: [75, 135],
			}),
			percent("carved.winding", "Winding", "How far its edges wander.", {
				max: 200,
				thrown: [15, 90],
				moods: { wild: 1 },
			}),
			percent(
				"carved.bunching",
				"Bunching",
				"How far the steps gather in bunches, with calm land between them.",
				{ thrown: [10, 95] },
			),
			{
				type: "number",
				path: "carved.bunchCount",
				name: "Bunches",
				hint: "How many bunches the steps gather in.",
				min: 1,
				max: 8,
				step: 1,
				thrown: [1, 4],
				whyOff: ({ carved, count }) =>
					carved.bunching === 0
						? "Turn up Bunching first."
						: count < 2
							? "It needs two steps."
							: null,
				ownerPath: "carved.bunching",
				label: "Bunches",
			},
			{
				type: "choice",
				path: "carved.coloring",
				name: "Coloring",
				hint: "How the steps take the colors. With more than two, the last is kept for pillars.",
				options: [
					{ value: "turns", label: "In turn" },
					{ value: "height", label: "By height" },
					{ value: "walls", label: "Only walls" },
				],
				thrown: ["turns"],
			},
		],
	},
	{
		id: "carved-walls",
		title: "Walls",
		keywords: "deep depth 3d tall fall direction perspective lean strata layers rock cut",
		settings: [
			percent("carved.depth", "Depth", "How far every wall falls.", {
				thrown: [6, 24],
				moods: { loud: 1 },
			}),
			percent("carved.depthGrowth", "Growing deeper", "How much deeper the top step is.", {
				min: -100,
				max: 200,
				thrown: [-40, 80],
				thrownOften: 0.3,
				whyOff: (settings) =>
					noDepth(settings) ?? (settings.count < 2 ? "It needs two steps." : null),
				ownerPath: "carved.depth",
				label: "Growth",
			}),
			{
				type: "number",
				path: "carved.fallAngle",
				name: "Fall angle",
				hint: "Which way the walls fall: 90° is down.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				whyOff: noDepth,
			},
			percent(
				"carved.spread",
				"Lean",
				"How far walls lean out from one place, as towers do from above. Below 0 they lean in.",
				{ min: -200, max: 200, whyOff: noDepth },
			),
			percent("carved.spreadX", "Lean from across", "How far across the picture that place is.", {
				min: -100,
				max: 200,
				whyOff: ({ carved }) => (carved.spread === 0 ? "Turn Lean up or down first." : null),
				ownerPath: "carved.spread",
				label: "From across",
			}),
			percent("carved.spreadY", "Lean from down", "How far down the picture that place is.", {
				min: -100,
				max: 200,
				whyOff: ({ carved }) => (carved.spread === 0 ? "Turn Lean up or down first." : null),
				ownerPath: "carved.spread",
				label: "From down",
			}),
			{
				type: "number",
				path: "carved.bandCount",
				name: "Layers",
				hint: "How many layers of the pattern's colors run through every wall, as in rock.",
				min: 0,
				max: 16,
				step: 1,
				whyOff: noDepth,
			},
		],
	},
	{
		id: "carved-light",
		title: "Light",
		keywords: "shadow shade dark bright rim edge contrast sun black",
		settings: [
			percent("carved.darkness", "Darkness", "How dark walls are at their foot.", {
				thrown: [50, 100],
				whyOff: noDepth,
				moods: { loud: 1 },
			}),
			{
				type: "color",
				path: "carved.shadeColor",
				name: "Dark color",
				hint: "What walls and shadows go dark into. Auto is a dark of the pattern's own colors.",
				autoColor: "#000000",
			},
			{
				type: "number",
				path: "carved.lightAngle",
				name: "Light angle",
				hint: "Where the light comes from: -90° is from above.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				thrown: [-170, -10],
				whyOff: ({ carved }) =>
					carved.contrast === 0 && carved.topShade === 0
						? "Turn up Contrast or Top shade first."
						: null,
			},
			percent("carved.contrast", "Contrast", "How much it matters which way a wall faces.", {
				thrown: [35, 95],
				whyOff: noDepth,
			}),
			percent("carved.topShade", "Top shade", "How much the tops darken away from the light.", {
				thrown: [15, 70],
			}),
			percent("carved.rimStrength", "Rim", "How bright the thin line along every edge is.", {
				thrown: [0, 90],
			}),
			percent("carved.rimWidth", "Rim width", "How wide that line is, next to usual.", {
				min: 20,
				max: 800,
				thrown: [60, 180],
				whyOff: ({ carved }) => (carved.rimStrength === 0 ? "Turn up Rim first." : null),
				ownerPath: "carved.rimStrength",
				label: "Width",
			}),
			percent("carved.shadowStrength", "Shadow", "How dark the shadow at the foot of a wall is.", {
				thrown: [25, 90],
				whyOff: noDepth,
			}),
			percent("carved.shadowLength", "Shadow length", "How far that shadow falls.", {
				thrown: [4, 16],
				whyOff: noShadow,
				ownerPath: "carved.shadowStrength",
				label: "Length",
			}),
		],
	},
	{
		id: "carved-print",
		title: "Print and paper",
		keywords: "retro old worn faded washed out rough torn grain texture flecks margin sheet edge",
		settings: [
			percent("carved.wear", "Wear", "How much of the ink has come off in flecks.", {
				thrown: [0, 30],
			}),
			percent("carved.wearSize", "Fleck size", "How large the flecks are, next to usual.", {
				min: 10,
				max: 600,
				thrown: [60, 200],
				whyOff: ({ carved }) => (carved.wear === 0 ? "Turn up Wear first." : null),
				ownerPath: "carved.wear",
				label: "Size",
			}),
			percent("carved.fade", "Faded", "How far every color has faded into the paper.", {
				thrown: [0, 25],
			}),
			percent("carved.roughness", "Rough edges", "How rough every edge is, as if torn.", {
				thrown: [0, 30],
				moods: { wild: 1 },
			}),
			percent(
				"carved.angularity",
				"Angular edges",
				"Cuts edges straight from corner to corner instead of in curves.",
				{ thrown: [10, 40], thrownOften: 0.12 },
			),
			percent("carved.paperStrength", "Paper grain", "How strongly the paper shows.", {
				thrown: [15, 50],
			}),
			{
				type: "number",
				path: "carved.paperSize",
				name: "Paper grain size",
				hint: "How large its specks are.",
				min: 0.25,
				max: 16,
				step: 0.05,
				isInPx: true,
				whyOff: ({ carved }) => (carved.paperStrength === 0 ? "Turn up Paper grain first." : null),
				ownerPath: "carved.paperStrength",
				label: "Size",
			},
			percent("carved.sheetMargin", "Bare paper", "How wide the paper left bare round it is.", {
				max: 45,
			}),
			percent("carved.tornEdge", "Torn edge", "How torn the print's edge is there.", {
				thrown: [10, 90],
				whyOff: noSheet,
				ownerPath: "carved.sheetMargin",
				label: "Torn",
			}),
			{
				type: "color",
				path: "carved.sheetColor",
				name: "Paper color",
				hint: "What's bare round it and shows where ink is gone. Auto is the lightest color.",
				autoColor: "#ffffff",
			},
		],
	},
];
