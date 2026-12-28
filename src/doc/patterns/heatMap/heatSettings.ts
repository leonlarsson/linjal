import type { TPattern, TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { freeIdIn, noGlow, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

const noPaths = ({ heat }: TPatternSettings) =>
	heat.pathCount === 0 ? "There are no paths." : null;

/** Why what shapes every path does nothing: there are none, nor any connection. */
const noLines = (settings: TPatternSettings) =>
	settings.heat.connections.length > 0 ? null : noPaths(settings);

const noGround = ({ heat }: TPatternSettings) =>
	(heat.grounds[0]?.style ?? "none") === "none" ? "Choose a Ground first." : null;

const noCells = ({ heat }: TPatternSettings) =>
	["squares", "hexagons"].includes(heat.grounds[0]?.style)
		? null
		: "Only a ground of Squares or Hexagons has cells.";

const noSpecks = ({ heat }: TPatternSettings) =>
	(heat.specks[0]?.count ?? 0) === 0 ? "There are no specks." : null;

/** The styles of Heat map each of whose paths goes from one hotspot to another. */
const goesBetween = ({ variant }: TPatternSettings) =>
	variant === "orbits" ? "Orbits go round a hotspot, never from one to another." : null;

export const HEAT_GROUPS: IOwnGroup[] = [
	{
		id: "heat-paths",
		title: "Paths",
		keywords: "traces trails routes",
		settings: [
			{
				type: "number",
				path: "heat.pathCount",
				name: "Paths",
				hint: "How many paths there are.",
				min: 0,
				max: 400,
				step: 1,
				thrown: [50, 200],
				moods: { busy: 1 },
			},
			percent(
				"heat.bundling",
				"Bundling",
				"How much paths going the same way keep together: at 100% they run as one road.",
				{ thrown: [30, 95], moods: { wild: -1 }, whyOff: noPaths },
			),
			percent(
				"heat.linger",
				"Lingering",
				"How long paths mill about their hotspot before they set out.",
				{
					thrown: [0, 70],
					whyOff: (settings) =>
						["", "trails"].includes(settings.variant) ? noPaths(settings) : "Only Trails linger.",
				},
			),
			percent(
				"heat.strayShare",
				"Strays",
				"How many paths leave for open ground instead of another hotspot.",
				{
					thrown: [0, 45],
					moods: { wild: 1 },
					whyOff: (settings) => goesBetween(settings) ?? noPaths(settings),
				},
			),
			percent(
				"heat.swell",
				"Swell",
				"How much wider paths are where they're hottest: at 100% they're twice as wide.",
				{ max: 600, step: 5, thrown: [0, 220], whyOff: noLines },
			),
			percent(
				"heat.pulseStrength",
				"Pulses",
				"How strongly heat runs along the paths in pulses. The Flow motion sends them on their way.",
				{ thrown: [0, 70], whyOff: noPaths },
			),
			{
				type: "number",
				path: "heat.pulseCount",
				name: "Pulses per path",
				hint: "How many pulses each path has on it at once.",
				min: 1,
				max: 12,
				step: 1,
				thrown: [1, 4],
				whyOff: (settings) =>
					settings.heat.pulseStrength === 0 ? "Turn up Pulses first." : noPaths(settings),
			},
		],
	},
	{
		id: "heat",
		title: "Heat",
		keywords: "glow exposure contrast ramp",
		settings: [
			percent(
				"heat.reach",
				"Heat spread",
				"How far heat spreads from a path, as a share of the picture: small keeps every path its own, large melts them together.",
				{ min: 0.2, max: 30, step: 0.1, thrown: [1.5, 6] },
			),
			percent(
				"heat.exposure",
				"Exposure",
				"How hot it all is: at 100% the most travelled places just reach the last color.",
				{ max: 400, step: 5, thrown: [80, 150], moods: { loud: 1 } },
			),
			percent(
				"heat.contrast",
				"Contrast",
				"How much of the colors goes to the hottest places alone: low warms everything, high keeps the rest cool.",
				{ min: 20, max: 400, step: 5, thrown: [50, 120] },
			),
			percent("heat.glowStrength", "Glow", "How strongly the paths glow.", {
				max: 300,
				step: 5,
				thrown: [40, 200],
				moods: { loud: 1, light: -1 },
			}),
			{
				type: "number",
				path: "heat.glowReach",
				name: "Glow reach",
				hint: "How far the glow spreads.",
				min: 0,
				max: 120,
				step: 1,
				suffix: "px",
				thrown: [6, 30],
				isInPx: true,
				whyOff: ({ heat }) => noGlow(heat.glowStrength),
			},
		],
	},
	{
		id: "heat-ground",
		title: "Ground",
		keywords: "map bands hexagons squares cells",
		settings: [
			{
				type: "choice",
				path: "heat.grounds.*.style",
				name: "Ground",
				hint: "What lies under the paths: their heat in smooth bands, in squares or in hexagons.",
				options: [
					{ value: "none", label: "None" },
					{ value: "bands", label: "Bands" },
					{ value: "squares", label: "Squares" },
					{ value: "hexagons", label: "Hexes" },
				],
				thrown: ["bands", "bands", "bands", "squares", "hexagons", "none"],
			},
			percent("heat.grounds.*.strength", "Ground tint", "How strongly the ground is colored.", {
				thrown: [25, 85],
				whyOff: noGround,
				ownerPath: "heat.grounds.*.style",
				label: "Tint",
			}),
			{
				type: "number",
				path: "heat.grounds.*.steps",
				name: "Ground steps",
				ownerPath: "heat.grounds.*.style",
				label: "Steps",
				hint: "How many steps of heat the ground shows: few read as a map, many as one soft glow.",
				min: 2,
				max: 24,
				step: 1,
				thrown: [5, 24],
				whyOff: noGround,
			},
			{
				type: "number",
				path: "heat.grounds.*.cellSize",
				name: "Cell size",
				hint: "How far apart the ground's squares or hexagons are.",
				ownerPath: "heat.grounds.*.style",
				min: 4,
				max: 200,
				step: 1,
				suffix: "px",
				thrown: [16, 60],
				isInPx: true,
				whyOff: noCells,
			},
			percent(
				"heat.grounds.*.cellGap",
				"Cell gap",
				"The room between the ground's squares or hexagons, as a share of one.",
				{ max: 90, thrown: [0, 30], whyOff: noCells, ownerPath: "heat.grounds.*.style" },
			),
		],
	},
	{
		id: "heat-specks",
		title: "Specks",
		keywords: "dots particles dust twinkle",
		settings: [
			{
				type: "number",
				path: "heat.specks.*.count",
				name: "Specks",
				hint: "How many specks lie round the paths.",
				min: 0,
				max: 4000,
				step: 10,
				thrown: [0, 1600],
				moods: { busy: 1 },
			},
			{
				type: "number",
				path: "heat.specks.*.size",
				name: "Speck size",
				hint: "How large a speck is.",
				min: 0.5,
				max: 40,
				step: 0.5,
				suffix: "px",
				thrown: [2, 6],
				isInPx: true,
				whyOff: noSpecks,
			},
			percent("heat.specks.*.variation", "Speck variation", "How much specks differ in size.", {
				thrown: [20, 100],
				whyOff: noSpecks,
			}),
			percent(
				"heat.specks.*.spread",
				"Speck spread",
				"How far from the paths specks lie: most stay close, a few go all the way.",
				{ thrown: [5, 80], moods: { wild: 1 }, whyOff: noSpecks },
			),
			percent(
				"heat.specks.*.twinkle",
				"Twinkle",
				"How much specks shrink and grow in turn. The Flow motion sets them going.",
				{ thrown: [0, 80], whyOff: noSpecks },
			),
		],
	},
];

export type THotspot = TPattern["heat"]["points"][number];

export type TConnection = TPattern["heat"]["connections"][number];

/** The settings of each hotspot placed by hand (`heat.points`). */
export const HOTSPOT_SETTINGS: TOwnSetting<THotspot>[] = [
	percent("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent("y", "Down", "How far down the picture it is: 50% is the middle."),
	percent(
		"pull",
		"Pull",
		"How strongly it draws the paths: more of them end there, and those passing bend towards it.",
	),
];

const noPulses = ({ pulseStrength }: TConnection) =>
	pulseStrength === 0 ? "Turn up Pulses first." : null;

/** The most hotspots that can be placed, as many as a heat map has. */
export const MOST_HOTSPOTS = 24;

/**
 * Another placed hotspot: where it's put, or, put nowhere, in the middle and then round it, so
 * none lands on another.
 */
export const newHotspot = (points: THotspot[], at?: { x: number; y: number }): THotspot => {
	// Each turned on from the last by the golden angle, and a little further out.
	const turn = points.length * 2.4;
	const out = points.length === 0 ? 0 : 0.3 + 0.15 * (points.length / MOST_HOTSPOTS);
	const round = (share: number) => Math.round((0.5 + share * out) * 100) / 100;
	const { x, y } = at ?? { x: round(Math.cos(turn)), y: round(Math.sin(turn)) };

	return { id: freeIdIn(points, "p"), x: thousandths(x), y: thousandths(y), pull: 0.7 };
};

/** A heat map with one of its placed hotspots moved. */
export const withHotspotAt = (heat: TPattern["heat"], id: string, x: number, y: number) => ({
	...heat,
	points: heat.points.map((point) =>
		point.id === id ? { ...point, x: thousandths(x), y: thousandths(y) } : point,
	),
});

/** A heat map without one of its placed hotspots, and without the lines that went to it alone. */
export const withoutHotspot = (heat: TPattern["heat"], id: string): TPattern["heat"] => ({
	...heat,
	points: heat.points.filter((point) => point.id !== id),
	connections: heat.connections
		.map((one) => ({ ...one, pointIds: one.pointIds.filter((other) => other !== id) }))
		.filter((one) => one.pointIds.length > 1),
});

/** The settings of each line drawn between two of them (`heat.connections`), but for its ends. */
export const CONNECTION_SETTINGS: TOwnSetting<TConnection>[] = [
	{
		type: "choice",
		path: "route",
		name: "Route",
		hint: "How it gets there: straight, in one curve, in waves, or wandering like the paths.",
		options: [
			{ value: "straight", label: "Straight" },
			{ value: "curved", label: "Curved" },
			{ value: "wavy", label: "Wavy" },
			{ value: "wandering", label: "Wander" },
		],
		thrown: [],
	},
	percent("bend", "Bend", "How far it goes off the straight way. Below 0, to the other side.", {
		min: -100,
		whyOff: ({ route }) => (route === "straight" ? "A straight one has no bend." : null),
	}),
	{
		type: "number",
		path: "waveCount",
		name: "Waves",
		hint: "How many waves it has on its way.",
		min: 0.5,
		max: 20,
		step: 0.5,
		whyOff: ({ route }) => (route === "wavy" ? null : "Only a Wavy one has waves."),
	},
	{
		type: "number",
		path: "pathCount",
		name: "Strands",
		hint: "How many paths run along it.",
		min: 1,
		max: 100,
		step: 1,
	},
	percent("fan", "Fan", "How far apart its strands run midway: at 0% they're one line.", {}),
	percent(
		"pulseStrength",
		"Pulses",
		"How strongly heat runs along it in pulses. The Flow motion sends them on their way.",
	),
	{
		type: "number",
		path: "pulseCount",
		name: "Pulse count",
		hint: "How many pulses each strand has on it at once.",
		min: 1,
		max: 12,
		step: 1,
		whyOff: noPulses,
	},
	{
		type: "number",
		path: "pulseSpeed",
		name: "Pulse speed",
		hint: "How fast its pulses run as Flow plays. Below 0 they run back, and at 0 they hold still.",
		min: -8,
		max: 8,
		step: 1,
		whyOff: noPulses,
	},
	{
		type: "switch",
		path: "isInStep",
		name: "In step",
		hint: "Its strands pulse together, instead of each in its own time.",
		thrown: 0,
		whyOff: noPulses,
	},
	percent("sway", "Sway", "How far it swings from side to side as Flow plays."),
];
