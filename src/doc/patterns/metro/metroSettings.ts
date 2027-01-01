import type { TPatternSettings } from "../patternSchema";
import { percent } from "../settings/items";
import type { IOwnGroup } from "../settings/kinds";

import { MOST_ACROSS, MOST_TOGETHER } from "./metroSchema";

const whyNoBundles = ({ metro }: TPatternSettings) =>
	metro.mostTogether === 1 ? "Lines are kept apart: turn up Side by side first." : null;

const whyNoStyled = ({ metro }: TPatternSettings) =>
	metro.styledShare === 0 ? "Turn up Lines drawn so first." : null;

const whyNoMarks = ({ metro }: TPatternSettings) =>
	metro.stationSize === 0 ? "Turn up Stop size first." : null;

const whyNoInterchanges = ({ metro }: TPatternSettings) =>
	metro.interchangeSize === 0 ? "Turn up Interchange size first." : null;

const whyNoNames = ({ metro }: TPatternSettings) =>
	metro.nameShare === 0 ? "Turn up Names first." : null;

const whyNoRivers = ({ metro }: TPatternSettings) =>
	metro.rivers.length === 0 ? "There's no river: add one under Rivers first." : null;

const whyNoZones = ({ metro }: TPatternSettings) =>
	metro.zoneCount === 0 ? "Turn up Zones first." : null;

/** Why no train runs on a Metro, or null when some do. */
export const whyNoTrains = ({ metro }: TPatternSettings) =>
	metro.drawn < 1
		? "Trains run once the whole map is drawn: turn Drawn all the way up."
		: metro.trainShare === 0
			? "Turn up Trains first."
			: null;

const whyNoRounds = (settings: TPatternSettings) =>
	whyNoTrains(settings) ??
	(Math.abs(settings.flowShift % 1) < 1e-6
		? "It shows once they run: pick Flow under Motion."
		: null);

export const METRO_GROUPS: IOwnGroup[] = [
	{
		id: "metro-lines",
		title: "Lines",
		keywords:
			"width thick thin parallel together bundle gap straight corners round end terminus loop circle ring hollow striped dashed crossing bridge",
		settings: [
			percent(
				"metro.lineWidth",
				"Line width",
				"How wide a line is, next to the way to the next stop. The more run side by side, the less room there is for each.",
				{
					min: 2,
					mostNow: ({ metro: { mostTogether, bundleGap } }) =>
						// Lines that never run side by side have no gap between them.
						(100 * MOST_ACROSS) / mostTogether / (mostTogether > 1 ? 1 + bundleGap : 1),
					thrown: [17, 28],
					moods: { loud: 1 },
				},
			),
			{
				type: "number",
				path: "metro.mostTogether",
				name: "Side by side",
				hint: "How many lines may run beside each other at the most.",
				min: 1,
				max: MOST_TOGETHER,
				step: 1,
				suffix: "",
				thrown: [3, 6],
			},
			percent(
				"metro.bundleGap",
				"Gap between",
				"How much room is left between lines side by side.",
				{
					min: 2,
					max: 200,
					thrown: [8, 30],
					whyOff: whyNoBundles,
				},
			),
			percent("metro.togetherness", "Togetherness", "How gladly lines share their way.", {
				thrown: [45, 90],
				whyOff: whyNoBundles,
			}),
			percent("metro.straightness", "Straightness", "How rarely a line turns.", {
				thrown: [45, 80],
				moods: { wild: -1 },
			}),
			percent("metro.cornerRounding", "Rounding", "How round lines turn.", { thrown: [35, 100] }),
			percent(
				"metro.endsInside",
				"End inside",
				"How many lines end in the picture, not past its edge.",
				{
					thrown: [15, 55],
				},
			),
			{
				type: "number",
				path: "metro.loopCount",
				name: "Ring lines",
				hint: "How many more lines run round and come back to where they began.",
				min: 0,
				max: 4,
				step: 1,
				suffix: "",
				thrown: [1, 1],
				thrownOften: 0.15,
			},
			percent("metro.styledShare", "Lines drawn so", "How many lines are drawn as picked below.", {
				thrown: [20, 50],
				thrownOften: 0.3,
			}),
			{
				type: "choice",
				path: "metro.lineStyle",
				name: "Drawn as",
				hint: "How those lines are drawn.",
				options: [
					{ value: "hollow", label: "Hollow" },
					{ value: "striped", label: "Striped" },
					{ value: "dashed", label: "Dashed" },
				],
				thrown: ["hollow", "striped", "dashed"],
				whyOff: whyNoStyled,
			},
			{
				type: "choice",
				path: "metro.crossings",
				name: "Crossings",
				hint: "What a line does where it crosses another.",
				options: [
					{ value: "over", label: "Lies over it" },
					{ value: "gap", label: "Leaves a gap" },
				],
				thrown: ["over"],
			},
		],
	},
	{
		id: "metro-stations",
		title: "Stations",
		keywords: "stops ticks dots rings bars interchange transfer capsule size marks",
		settings: [
			percent("metro.stationShare", "Stations", "How close together stops are along a line.", {
				thrown: [45, 85],
				moods: { busy: 1 },
			}),
			{
				type: "choice",
				path: "metro.stationMark",
				name: "Stop mark",
				hint: "What a stop is drawn as.",
				options: [
					{ value: "tick", label: "Tick" },
					{ value: "dot", label: "Dot" },
					{ value: "ring", label: "Ring" },
					{ value: "bar", label: "Bar" },
				],
				thrown: ["tick", "tick", "dot", "ring", "bar"],
				whyOff: whyNoMarks,
			},
			percent("metro.stationSize", "Stop size", "How large the mark of a stop is.", {
				max: 300,
				thrown: [85, 120],
			}),
			{
				type: "choice",
				path: "metro.interchangeMark",
				name: "Interchange mark",
				hint: "What a station where lines meet is drawn as.",
				options: [
					{ value: "capsule", label: "Capsule" },
					{ value: "joined", label: "Joined rings" },
					{ value: "ring", label: "Ring" },
				],
				thrown: ["capsule", "capsule", "joined", "ring"],
				whyOff: whyNoInterchanges,
			},
			percent("metro.interchangeSize", "Interchange size", "How large those stations are.", {
				max: 300,
				thrown: [90, 120],
			}),
		],
	},
	{
		id: "metro-names",
		title: "Names",
		keywords: "labels text lettering words type slanted station names",
		settings: [
			percent(
				"metro.nameShare",
				"Names",
				"How many stations have a name, as far as there's room.",
				{
					thrown: [30, 100],
					thrownOften: 0.2,
				},
			),
			percent("metro.nameSize", "Name size", "How large the names are.", {
				min: 30,
				max: 300,
				thrown: [90, 130],
				whyOff: whyNoNames,
			}),
			{
				type: "choice",
				path: "metro.nameTurn",
				name: "Names lie",
				hint: "How the names are turned.",
				options: [
					{ value: "level", label: "Level" },
					{ value: "slanted", label: "Slanted" },
				],
				thrown: ["level", "level", "slanted"],
				whyOff: whyNoNames,
			},
		],
	},
	{
		id: "metro-ground",
		title: "Rivers and zones",
		keywords: "water river background fare zones plates bands shade",
		settings: [
			percent(
				"metro.riverStrength",
				"River strength",
				"How strongly rivers show under the lines.",
				{
					thrown: [18, 34],
					whyOff: whyNoRivers,
				},
			),
			{
				type: "number",
				path: "metro.zoneCount",
				name: "Zones",
				hint: "How many zones lie round the middle of the map.",
				min: 0,
				max: 8,
				step: 1,
				suffix: "",
				thrown: [3, 5],
				thrownOften: 0.08,
			},
			{
				type: "choice",
				path: "metro.zoneShape",
				name: "Zone shape",
				hint: "Whether zones have a few long sides, or edges that step between the stops.",
				options: [
					{ value: "plates", label: "Plates" },
					{ value: "bands", label: "Bands" },
				],
				thrown: ["plates", "bands"],
				whyOff: whyNoZones,
			},
			{
				type: "number",
				path: "metro.zoneStops",
				name: "Zone width",
				hint: "How many stops wide a zone is.",
				min: 1,
				max: 8,
				step: 1,
				suffix: "",
				thrown: [2, 3],
				whyOff: whyNoZones,
			},
			percent(
				"metro.zoneVariety",
				"Unevenness",
				"How much further zones reach to one side than to another.",
				{
					thrown: [40, 90],
					whyOff: whyNoZones,
				},
			),
			percent("metro.zoneStrength", "Zone strength", "How strongly zones differ from each other.", {
				thrown: [4, 7],
				whyOff: whyNoZones,
			}),
		],
	},
	{
		id: "metro-trains",
		title: "Trains and light",
		keywords: "train carriages run move glow neon draw reveal",
		settings: [
			percent("metro.trainShare", "Trains", "How many lines have trains on them.", {
				thrown: [30, 80],
				thrownOften: 0.25,
				whyOff: ({ metro }) =>
					metro.drawn < 1
						? "Trains run once the whole map is drawn: turn Drawn all the way up."
						: null,
			}),
			{
				type: "number",
				path: "metro.trainLength",
				name: "Train length",
				hint: "How long a train is, in station spacings.",
				min: 0.5,
				max: 12,
				step: 0.5,
				suffix: "",
				thrown: [2, 5],
				whyOff: whyNoTrains,
			},
			{
				type: "number",
				path: "metro.trainRounds",
				name: "Rounds",
				hint: "How many times each train goes along its line as they run.",
				min: 1,
				max: 6,
				step: 1,
				suffix: "×",
				whyOff: whyNoRounds,
			},
			percent("metro.glow", "Glow", "How far lines shine out over the ground.", { thrown: [0, 0] }),
			percent(
				"metro.drawn",
				"Drawn",
				"How much of the map has been drawn, out from its interchanges.",
				{
					thrown: [100, 100],
				},
			),
		],
	},
	{
		id: "metro-odd",
		title: "Out of the ordinary",
		keywords:
			"bulge lens pinch melt warp wobble slip glitch shift unravel fan spread relief shadow depth",
		settings: [
			percent("metro.bulge", "Bulge", "Swells the middle of the map out, or draws it in.", {
				min: -100,
				thrown: [0, 0],
			}),
			percent("metro.melt", "Melt", "How far the map has run out of shape.", { thrown: [0, 0] }),
			percent("metro.slip", "Slip", "How far bands of the map have slid apart.", {
				thrown: [0, 0],
			}),
			percent("metro.unravel", "Unravel", "How far lines side by side fan out between stations.", {
				thrown: [0, 0],
				whyOff: whyNoBundles,
			}),
			percent(
				"metro.relief",
				"Height",
				"How high the lines stand over the ground, by their shadow.",
				{
					thrown: [0, 0],
				},
			),
		],
	},
];
