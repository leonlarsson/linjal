import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import { dealsOf, fluxPartsIn, newFluxPart, partNameOf } from "./fluxDeals";
import { FLUX_PARTS, MOST_FLUX_PARTS, type TFluxPart, type TFluxPartKind } from "./fluxSchema";

const only =
	(...kinds: TFluxPartKind[]) =>
	({ kind }: TFluxPart) =>
		!kinds.includes(kind);

const colorOf = (path: string, name: string, hint: string): TOwnSetting<TFluxPart> => ({
	type: "number",
	path,
	name,
	hint,
	min: 1,
	max: 12,
	step: 1,
	isUnderAll: true,
});

/** The settings of each part of a Flux (`flux.parts`). */
export const FLUX_PART_SETTINGS: TOwnSetting<TFluxPart>[] = [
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
	percent(
		"x",
		"Across",
		"How far across the picture it is. Parts on one spot are dragged together.",
		{
			min: -200,
			max: 300,
			isUnderAll: true,
		},
	),
	percent("y", "Down", "How far down the picture it is.", {
		min: -200,
		max: 300,
		isUnderAll: true,
	}),
];

/** The parts of a Flux, each where its middle is. */
export const placedFluxPartsOf = (settings: TPatternSettings): IPlacedList => {
	const { flux } = settings;
	const parts = fluxPartsIn(settings);

	return {
		id: "fluxParts",
		name: "Part",
		names: "Parts",
		items: parts.map(({ id, x, y, kind }) => ({
			id,
			x,
			y,
			name: partNameOf({ kind }),
			addedAs: kind,
		})),
		most: MOST_FLUX_PARTS,
		adds: dealsOf(),
		...placedEdits({
			items: parts,
			letter: "f",
			withThem: (next: TFluxPart[]) => ({
				flux: { ...flux, dealsParts: false, parts: next },
			}),
			newOne: (id, what) => newFluxPart(id, FLUX_PARTS.find((one) => one === what) ?? "sweep"),
			isLike: (one, what) => one.kind === what,
		}),
		// A globe and the rings round it lie on one spot, where only one can be taken hold of.
		withMoved: (id, x, y) => {
			const held = parts.find((one) => one.id === id);
			const to = { x: thousandths(x), y: thousandths(y) };
			const goes = (one: TFluxPart) => one.x === held?.x && one.y === held.y;
			const next = parts.map((one) => (goes(one) ? { ...one, ...to } : one));

			return { flux: { ...flux, dealsParts: false, parts: next } };
		},
	};
};

const noGhosts = ({ flux }: TPatternSettings) =>
	flux.ghostStrength === 0 ? "Turn up Ghosts first." : null;

const noWind = ({ flux }: TPatternSettings) =>
	flux.windStrength === 0 ? "Turn up Wind first." : null;

export const FLUX_GROUPS: IOwnGroup[] = [
	{
		id: "flux-light",
		title: "Light",
		keywords: "power bright burn glow bloom strong calm intensity exposure lines",
		settings: [
			percent(
				"flux.power",
				"Power",
				"How much light there is, from a few dim threads to all of it burning.",
				{ max: 200, thrown: [85, 150], moods: { loud: 1, busy: 1 } },
			),
			percent("flux.burn", "Burn", "How much light adds up where lines cross, until it's white.", {
				thrown: [30, 100],
				moods: { loud: 1 },
			}),
			percent("flux.bloom", "Soft light", "How much light lies round every line.", {
				max: 200,
				thrown: [30, 130],
				moods: { light: 1 },
			}),
			percent("flux.thickness", "Line width", "How wide the lines are, next to usual.", {
				min: 30,
				max: 800,
				thrown: [80, 160],
			}),
		],
	},
	{
		id: "flux-wear",
		title: "Wear",
		keywords: "retro old worn faded ghost washed out tape glitch slip vhs double copy analog",
		settings: [
			percent(
				"flux.wear",
				"Wear",
				"How much of every line is lost on the way. At 0% they're all clean.",
				{ thrown: [30, 90], moods: { wild: 1 } },
			),
			percent("flux.wearLength", "Wear length", "How long the worn stretches are.", {
				min: 10,
				max: 800,
				thrown: [50, 250],
				whyOff: ({ flux }) => (flux.wear === 0 ? "Turn up Wear first." : null),
				ownerPath: "flux.wear",
				label: "Length",
			}),
			percent("flux.washed", "Washed out", "How far black is from really black.", {
				thrown: [10, 70],
			}),
			percent("flux.ghostStrength", "Ghosts", "How strong the faint copies of every line are.", {
				max: 150,
				thrown: [0, 100],
			}),
			{
				type: "number",
				path: "flux.ghostCount",
				name: "Ghost copies",
				hint: "How many copies each line has, every one fainter than the last.",
				min: 1,
				max: 6,
				step: 1,
				whyOff: noGhosts,
				ownerPath: "flux.ghostStrength",
				label: "Copies",
			},
			percent("flux.ghostShift", "Ghost distance", "How far each copy lies from the last.", {
				max: 30,
				step: 0.1,
				whyOff: noGhosts,
				ownerPath: "flux.ghostStrength",
				label: "Distance",
			}),
			{
				type: "number",
				path: "flux.ghostAngle",
				name: "Ghost angle",
				hint: "Which way the copies lie.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				thrown: [-180, 180],
				whyOff: noGhosts,
				ownerPath: "flux.ghostStrength",
				label: "Angle",
			},
			percent(
				"flux.slip",
				"Tape slip",
				"How far bands of the picture have slipped sideways, as on worn tape.",
				{ thrown: [10, 50], thrownOften: 0.2, moods: { wild: 1 } },
			),
			{
				type: "number",
				path: "flux.slipCount",
				name: "Slipped bands",
				hint: "How many bands the picture is cut into.",
				min: 2,
				max: 60,
				step: 1,
				thrown: [4, 24],
				whyOff: ({ flux }) => (flux.slip === 0 ? "Turn up Tape slip first." : null),
				ownerPath: "flux.slip",
				label: "Bands",
			},
		],
	},
	{
		id: "flux-space",
		title: "Wind and dust",
		keywords: "wind dust stars specks twist swirl background space",
		settings: [
			percent("flux.windStrength", "Wind", "Long faint lines that blow across behind it all.", {
				thrown: [15, 60],
				thrownOften: 0.35,
			}),
			percent("flux.windRoughness", "Wind roughness", "How much the wind is thrown about.", {
				max: 300,
				thrown: [0, 200],
				whyOff: noWind,
				ownerPath: "flux.windStrength",
				label: "Roughness",
			}),
			percent("flux.dust", "Dust", "How many specks there are.", { thrown: [0, 80] }),
			{
				type: "number",
				path: "flux.twist",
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
