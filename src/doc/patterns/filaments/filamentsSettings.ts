import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import { dealsOf, filamentPartsIn, newFilamentPart, partNameOf } from "./filamentDeals";
import {
	FILAMENT_PARTS,
	MOST_FILAMENT_PARTS,
	type TFilamentPart,
	type TFilamentPartKind,
} from "./filamentsSchema";

const only =
	(...kinds: TFilamentPartKind[]) =>
	({ kind }: TFilamentPart) =>
		!kinds.includes(kind);

const colorOf = (path: string, name: string, hint: string): TOwnSetting<TFilamentPart> => ({
	type: "number",
	path,
	name,
	hint,
	min: 1,
	max: 12,
	step: 1,
	isUnderAll: true,
});

/** The settings of each part of a Filaments (`filaments.parts`). */
export const FILAMENT_PART_SETTINGS: TOwnSetting<TFilamentPart>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What its lines are laid out as.",
		options: dealsOf(),
		thrown: [],
	},
	percent("size", "Size", "How far it reaches, next to the picture's shorter side.", {
		min: 2,
		max: 400,
	}),
	percent("strength", "Light", "How bright it is, next to the rest.", { max: 300 }),
	{
		type: "number",
		path: "lines",
		name: "Lines",
		hint: "How many lines it's made of.",
		min: 1,
		max: 2000,
		step: 1,
	},
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way it goes: 0° is to the right, 90° down.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		isLeftOut: ({ kind }) => kind === "curtain",
	},
	{
		type: "number",
		path: "spread",
		name: "Spread",
		hint: "How far it opens, all the way round at 360°.",
		min: 1,
		max: 360,
		step: 1,
		suffix: "°",
		isLeftOut: ({ kind }) => kind === "slab" || kind === "knot" || kind === "magnet",
	},
	{
		type: "number",
		path: "bend",
		name: "Bend",
		hint: "How far its lines turn on their way.",
		min: -720,
		max: 720,
		step: 1,
		suffix: "°",
		isLeftOut: only("sweep", "slab", "curtain", "knot", "loops"),
	},
	{
		type: "number",
		path: "turns",
		name: "Waves",
		hint: "How many waves, folds or groups of loops it has. A magnet's field is blown out by it, and streaks are wound.",
		min: 0,
		max: 40,
		step: 0.1,
		isLeftOut: only("curtain", "strings", "knot", "signal", "magnet", "loops", "streaks"),
	},
	percent("hollow", "Hollow", "How much of its middle is empty.", {
		isLeftOut: ({ kind }) => kind === "curtain",
	}),
	percent("uneven", "Uneven", "How much its lines differ, and how torn its edges are.", {}),
	colorOf("colorNumber", "Color from", "Which of the pattern's colors its first lines have."),
	colorOf("endColorNumber", "Color to", "Which of the pattern's colors its last lines have."),
	percent("seenFrom", "Seen from", "Where across the picture it starts to show, cut off hard.", {
		isUnderAll: true,
	}),
	percent("seenTo", "Seen to", "Where across the picture it stops showing, cut off hard.", {
		isUnderAll: true,
	}),
	percent("x", "Across", "How far across the picture it is.", {
		min: -200,
		max: 300,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture it is.", {
		min: -200,
		max: 300,
		isUnderAll: true,
	}),
];

/** The parts of a Filaments, each where its middle is. */
export const placedFilamentPartsOf = (settings: TPatternSettings): IPlacedList => {
	const { filaments } = settings;
	const parts = filamentPartsIn(settings);

	return {
		id: "filamentParts",
		name: "Part",
		names: "Parts",
		items: parts.map(({ id, x, y, kind }) => ({
			id,
			x,
			y,
			name: partNameOf({ kind }),
			addedAs: kind,
		})),
		most: MOST_FILAMENT_PARTS,
		adds: dealsOf(),
		...placedEdits({
			items: parts,
			letter: "f",
			withThem: (next: TFilamentPart[]) => ({
				filaments: { ...filaments, dealsParts: false, parts: next },
			}),
			newOne: (id, what) =>
				newFilamentPart(id, FILAMENT_PARTS.find((one) => one === what) ?? "sweep"),
			isLike: (one, what) => one.kind === what,
		}),
	};
};

const noGhosts = ({ filaments }: TPatternSettings) =>
	filaments.ghostStrength === 0 ? "Turn up Ghosts first." : null;

const noWind = ({ filaments }: TPatternSettings) =>
	filaments.windStrength === 0 ? "Turn up Wind first." : null;

export const FILAMENTS_GROUPS: IOwnGroup[] = [
	{
		id: "filaments-light",
		title: "Light",
		keywords: "power bright burn glow bloom strong calm intensity exposure lines",
		settings: [
			percent(
				"filaments.power",
				"Power",
				"How much light there is, from a few dim threads to all of it burning.",
				{ max: 200, thrown: [85, 150], moods: { loud: 1, busy: 1 } },
			),
			percent(
				"filaments.burn",
				"Burn",
				"How much light adds up where lines cross, until it's white.",
				{ thrown: [30, 100], moods: { loud: 1 } },
			),
			percent("filaments.bloom", "Soft light", "How much light lies round every line.", {
				max: 200,
				thrown: [30, 130],
				moods: { light: 1 },
			}),
			percent("filaments.density", "Lines", "How many lines there are, next to usual.", {
				min: 10,
				max: 300,
				thrown: [60, 140],
				moods: { busy: 1 },
			}),
			percent("filaments.thickness", "Line width", "How wide the lines are, next to usual.", {
				min: 30,
				max: 800,
				thrown: [80, 160],
			}),
		],
	},
	{
		id: "filaments-wear",
		title: "Wear",
		keywords: "retro old worn faded ghost washed out tape glitch slip vhs double copy analog",
		settings: [
			percent(
				"filaments.wear",
				"Wear",
				"How much of every line is lost on the way. At 0% they're all clean.",
				{ thrown: [30, 90], moods: { wild: 1 } },
			),
			percent("filaments.wearLength", "Wear length", "How long the worn stretches are.", {
				min: 10,
				max: 800,
				thrown: [50, 250],
				whyOff: ({ filaments }) => (filaments.wear === 0 ? "Turn up Wear first." : null),
				ownerPath: "filaments.wear",
				label: "Length",
			}),
			percent("filaments.washed", "Washed out", "How far black is from really black.", {
				thrown: [10, 70],
			}),
			percent(
				"filaments.ghostStrength",
				"Ghosts",
				"How strong the faint copies of every line are.",
				{
					max: 150,
					thrown: [0, 100],
				},
			),
			{
				type: "number",
				path: "filaments.ghostCount",
				name: "Ghost copies",
				hint: "How many copies each line has, every one fainter than the last.",
				min: 1,
				max: 6,
				step: 1,
				whyOff: noGhosts,
				ownerPath: "filaments.ghostStrength",
				label: "Copies",
			},
			percent("filaments.ghostShift", "Ghost distance", "How far each copy lies from the last.", {
				max: 30,
				step: 0.1,
				whyOff: noGhosts,
				ownerPath: "filaments.ghostStrength",
				label: "Distance",
			}),
			{
				type: "number",
				path: "filaments.ghostAngle",
				name: "Ghost angle",
				hint: "Which way the copies lie.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				thrown: [-180, 180],
				whyOff: noGhosts,
				ownerPath: "filaments.ghostStrength",
				label: "Angle",
			},
			percent(
				"filaments.slip",
				"Tape slip",
				"How far bands of the picture have slipped sideways, as on worn tape.",
				{ thrown: [10, 50], thrownOften: 0.2, moods: { wild: 1 } },
			),
			{
				type: "number",
				path: "filaments.slipCount",
				name: "Slipped bands",
				hint: "How many bands the picture is cut into.",
				min: 2,
				max: 60,
				step: 1,
				thrown: [4, 24],
				whyOff: ({ filaments }) => (filaments.slip === 0 ? "Turn up Tape slip first." : null),
				ownerPath: "filaments.slip",
				label: "Bands",
			},
		],
	},
	{
		id: "filaments-space",
		title: "Wind and dust",
		keywords: "wind dust stars specks twist swirl background space",
		settings: [
			percent(
				"filaments.windStrength",
				"Wind",
				"Long faint lines that blow across behind it all.",
				{
					thrown: [15, 60],
					thrownOften: 0.35,
				},
			),
			percent("filaments.windRoughness", "Wind roughness", "How much the wind is thrown about.", {
				max: 300,
				thrown: [0, 200],
				whyOff: noWind,
				ownerPath: "filaments.windStrength",
				label: "Roughness",
			}),
			percent("filaments.dust", "Dust", "How many specks there are.", { thrown: [0, 80] }),
			{
				type: "number",
				path: "filaments.twist",
				name: "Twist",
				hint: "How far the whole picture is wound round its middle.",
				min: -3,
				max: 3,
				step: 0.05,
				thrown: [-1.6, 1.6],
				thrownOften: 0.2,
				moods: { wild: 1 },
			},
		],
	},
];
