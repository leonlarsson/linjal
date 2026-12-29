import { OverprintSchema, type TOverprint, type TOverprintInk } from "#/doc/print/overprint";

import { inkOf, inkSetOf, listed } from "./inks";
import { nameOfPattern } from "./platePatterns";

/** What a print is called: the patterns on it, each as the page calls it. */
export const nameOfOverprint = ({ inks }: Pick<TOverprint, "inks">) => {
	const names = [...new Set(inks.map(({ pattern }) => nameOfPattern(pattern)))];
	const [first = "Blank paper", ...rest] = names;

	return listed([first, ...rest.map((name) => name.toLowerCase())]);
};

type TPlaced = Partial<Pick<TOverprintInk, "x" | "y" | "turn" | "scale" | "strength">> & {
	/** Another throw of the pattern than the one it's put forward in. */
	seed?: number;
};

interface IOffered {
	id: string;
	name: string;
	set: string;
	inks: [pattern: string, color: number, placed?: TPlaced][];
}

const OFFERED: IOffered[] = [
	{
		id: "poppy",
		name: "Poppy",
		set: "primary",
		inks: [
			["disc", 0, { scale: 0.75, x: -0.1, y: -0.15 }],
			["disc", 1, { scale: 0.55, x: 0.14, y: 0.08 }],
			["flower", 2, { seed: 23 }],
		],
	},
	{
		id: "summit",
		name: "Summit",
		set: "harbor",
		inks: [
			["peaks", 0],
			["disc", 1, { scale: 0.42, x: 0.12, y: -0.19 }],
			["range", 3],
		],
	},
	{
		id: "noon",
		name: "Noon",
		set: "sorbet",
		inks: [
			["rays", 1],
			["target", 0, { scale: 1.17 }],
		],
	},
	{
		id: "signal",
		name: "Signal",
		set: "midnight",
		inks: [
			["disc", 0, { scale: 0.7, x: -0.08, y: -0.1 }],
			["swell", 2],
			["disc", 1, { scale: 0.7, x: 0.1, y: 0.07 }],
		],
	},
	{
		id: "lookout",
		name: "Lookout",
		set: "sorbet",
		inks: [
			["target", 0, { scale: 1.17 }],
			["quarters", 2],
		],
	},
	{
		id: "dozen",
		name: "Dozen",
		set: "orchard",
		inks: [
			["dots", 1],
			["disc", 0, { scale: 0.88 }],
		],
	},
	{
		id: "echo",
		name: "Echo",
		set: "primary",
		inks: [
			["disc", 0, { scale: 0.62, x: -0.13, y: -0.11 }],
			["disc", 1, { scale: 0.62, x: 0.13, y: -0.03 }],
			["disc", 2, { scale: 0.62, x: -0.03, y: 0.16 }],
		],
	},
	{
		id: "drift",
		name: "Drift",
		set: "sorbet",
		inks: [
			["swell", 0],
			["disc", 1, { scale: 0.5, x: -0.12, y: 0 }],
		],
	},
	{
		id: "witness",
		name: "Witness",
		set: "edition",
		inks: [
			["disc", 1, { scale: 0.72, x: -0.02, y: -0.06 }],
			["fingerprint", 3],
		],
	},
	{
		id: "lagoon",
		name: "Lagoon",
		set: "lagoon",
		inks: [
			["waves", 0],
			["disc", 1, { scale: 0.46, x: 0.15, y: -0.2 }],
			["coral", 2],
		],
	},
	{
		id: "mainboard",
		name: "Mainboard",
		set: "orchard",
		inks: [
			["disc", 0, { scale: 0.86 }],
			["disc", 1, { scale: 0.42, x: 0.2, y: 0.24 }],
			["circuit", 3],
		],
	},
	{
		id: "maelstrom",
		name: "Maelstrom",
		set: "sorbet",
		inks: [
			["disc", 1, { scale: 0.6, x: 0.1, y: -0.12 }],
			["eddy", 3],
		],
	},
	{
		id: "orbit",
		name: "Orbit",
		set: "midnight",
		inks: [
			["globe", 1, { x: -0.07, y: -0.05 }],
			["globe", 0, { x: 0.07, y: 0.05 }],
			["disc", 3, { scale: 0.3, x: 0.12, y: -0.12 }],
		],
	},
	{
		id: "last-light",
		name: "Last Light",
		set: "dusk",
		inks: [
			["disc", 1, { scale: 0.72, y: -0.02 }],
			["event-horizon", 3],
		],
	},
	{
		id: "paper-moon",
		name: "Paper Moon",
		set: "primary",
		inks: [
			["disc", 0, { scale: 0.66, x: 0.1, y: -0.08 }],
			["folding-screen", 1],
		],
	},
	{
		id: "night-landing",
		name: "Night Landing",
		set: "primary",
		inks: [
			["disc", 0, { scale: 0.62, x: -0.12, y: -0.06 }],
			["wire-globe", 1, { x: -0.04 }],
		],
	},
	{
		id: "slow-water",
		name: "Slow Water",
		set: "lagoon",
		inks: [
			["eddies", 0],
			["disc", 1, { scale: 0.5, x: 0.12, y: -0.16 }],
		],
	},
];

const printOf = ({ set, inks }: IOffered): TOverprint => {
	const { paperColor, inkColors } = inkSetOf(set);

	return OverprintSchema.parse({
		paper: { color: paperColor },
		inks: inks.map(([id, color, { seed, ...placed } = {}], at) => {
			const ink = inkOf(id, inkColors[color], { id: `ink-${at + 1}`, ...placed });

			return { ...ink, pattern: { ...ink.pattern, seed: seed ?? ink.pattern.seed } };
		}),
	});
};

export const OFFERED_PRINTS = OFFERED.map((one) => ({
	id: one.id,
	name: one.name,
	print: printOf(one),
}));

/** The print a newcomer sees. */
export const firstOverprint = (): TOverprint => OFFERED_PRINTS[0].print;
