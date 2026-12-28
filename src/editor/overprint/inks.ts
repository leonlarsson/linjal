import { newId } from "#/doc/ids";
import { type TPatternSettings } from "#/doc/patterns/patternSchema";
import { isDarkPaper, type TOverprint, type TOverprintInk } from "#/doc/print/overprint";
import { lightnessOf } from "#/lib/color";
import { colorWordOf } from "#/lib/colorWords";
import { capitalized } from "#/lib/words";

import { CALM, FULL, PLATE_PATTERNS, platePatternOf } from "./platePatterns";
import { PAPERS } from "./sheets";

/** A paper and inks that go together on it, the lightest first, as they're printed. */
export interface IInkSet {
	id: string;
	name: string;
	paperColor: string;
	inkColors: string[];
}

export const INK_SETS: IInkSet[] = [
	{
		id: "sorbet",
		name: "Sorbet",
		paperColor: "#fbfaf6",
		inkColors: ["#ffd23f", "#ff6b9d", "#3f8fe0", "#2b2f77"],
	},
	{
		id: "primary",
		name: "Primary",
		paperColor: "#f6ecd6",
		inkColors: ["#ffc928", "#f4503a", "#3563cf", "#23252b"],
	},
	{
		id: "lagoon",
		name: "Lagoon",
		paperColor: "#fbfaf6",
		inkColors: ["#8fe3c4", "#ff8264", "#3a4fa8", "#1f3357"],
	},
	{
		id: "orchard",
		name: "Orchard",
		paperColor: "#f6ecd6",
		inkColors: ["#ffb3cd", "#ff8a3a", "#2c9e6c", "#24486b"],
	},
	{
		id: "edition",
		name: "Edition",
		paperColor: "#f3eee3",
		inkColors: ["#f3cf9e", "#ff4b3a", "#33343a", "#2f4a63"],
	},
	{
		id: "dusk",
		name: "Dusk",
		paperColor: "#f7dcd2",
		inkColors: ["#ffb98a", "#55c4c0", "#7a5fe0", "#2f2a5c"],
	},
	{
		id: "clay",
		name: "Clay",
		paperColor: "#f4e9dd",
		inkColors: ["#eab38a", "#c8553d", "#5d6f5b", "#3b2a25"],
	},
	{
		id: "harbor",
		name: "Harbor",
		paperColor: "#e9e4d8",
		inkColors: ["#e8b44a", "#d9593d", "#1f5a73", "#1d2a33"],
	},
	{
		id: "midnight",
		name: "Midnight",
		paperColor: "#14173a",
		inkColors: ["#ff5a4f", "#1fa6a0", "#3d57d6", "#e0a83c"],
	},
	{
		id: "chalkboard",
		name: "Chalk",
		paperColor: "#16211e",
		inkColors: ["#e8604c", "#2f9e78", "#d9a441", "#3f6fb0"],
	},
];

export const inkSetOf = (id: string) => INK_SETS.find((one) => one.id === id) ?? INK_SETS[0];

/** A new ink: a pattern in a color, where the plate belongs unless it's slid. */
export const newInk = (
	pattern: TPatternSettings,
	color: string,
	{ id = newId(), ...rest }: Partial<TOverprintInk> = {},
): TOverprintInk => ({
	id,
	pattern,
	color,
	strength: 1,
	prints: "auto",
	x: 0,
	y: 0,
	turn: 0,
	scale: 1,
	clipsToMargin: null,
	...rest,
});

/** One of the patterns put forward, as an ink: it's drawn in black for what prints. */
export const inkOf = (id: string, color: string, rest: Partial<TOverprintInk> = {}) => {
	const { settings } = platePatternOf(id);

	return newInk(settings, color, {
		prints: settings.colors[0] === FULL[0] && settings.kind !== "botanical" ? "dark" : "auto",
		...rest,
	});
};

/** The color for one more ink: the next of the set that's in use, or else of any that isn't on yet. */
export const nextInkColor = ({ paper, inks }: TOverprint) => {
	const taken = new Set(inks.map(({ color }) => color));
	const isDark = isDarkPaper(paper.color);
	const fitting = INK_SETS.filter(({ paperColor }) => isDarkPaper(paperColor) === isDark);
	const inUse = [...fitting].sort(
		(one, other) =>
			other.inkColors.filter((color) => taken.has(color)).length -
			one.inkColors.filter((color) => taken.has(color)).length,
	);

	return (
		inUse.flatMap(({ inkColors }) => inkColors).find((color) => !taken.has(color)) ?? "#33343a"
	);
};

/** What's put on a print by Add ink: something quiet that isn't on it yet. */
export const inkToAdd = (print: TOverprint): TOverprintInk => {
	const kinds = new Set(print.inks.map(({ pattern }) => JSON.stringify(pattern)));
	const next =
		PLATE_PATTERNS.find(
			({ part, settings }) => CALM.has(part) && !kinds.has(JSON.stringify(settings)),
		) ?? PLATE_PATTERNS[0];

	return inkOf(next.id, nextInkColor(print), next.isLoose ? { scale: 0.6, x: 0.1, y: 0.06 } : {});
};

/** The set a print's inks are all of, one with its paper first, or none. */
export const inkSetIn = ({ paper, inks }: TOverprint) => {
	const sets = INK_SETS.filter(({ inkColors }) =>
		inks.every(({ color }) => inkColors.includes(color)),
	);

	return sets.find(({ paperColor }) => paperColor === paper.color) ?? sets.at(0);
};

export const listed = (words: string[]) =>
	words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

/** Darker than this an ink is black to the eye, whatever its hue. */
const BLACK_INK = 0.3;

const inkWordOf = (color: string) =>
	lightnessOf(color) < BLACK_INK ? "black" : colorWordOf(color);

/** What each ink is called: its color, and which of them where two are of a color. */
export const namesOfInks = ({ inks }: Pick<TOverprint, "inks">) => {
	const words = inks.map(({ color }) => capitalized(inkWordOf(color)));

	return words.map((word, at) => {
		const alike = words.filter((other) => other === word).length;

		return alike < 2
			? word
			: `${word} ${words.slice(0, at + 1).filter((other) => other === word).length}`;
	});
};

/** What a print is made with: "Yellow, pink and blue on white paper". */
export const inksSaidOf = ({ inks, paper }: Pick<TOverprint, "inks" | "paper">) =>
	capitalized(
		[
			listed([...new Set(inks.map(({ color }) => inkWordOf(color)))]),
			inks.length > 0 ? "on" : "",
			`${(PAPERS.find(({ color }) => color === paper.color)?.name ?? colorWordOf(paper.color)).toLowerCase()} paper`,
		]
			.filter(Boolean)
			.join(" "),
	);

/**
 * A print in a set's paper and inks.
 * From one set to another each ink takes the color in the place its own has.
 * So what's drawn in the dark one still is.
 */
export const inColorsOf = (print: TOverprint, { paperColor, inkColors }: IInkSet): TOverprint => {
	const from = inkSetIn(print)?.inkColors;

	return {
		...print,
		paper: { ...print.paper, color: paperColor },
		inks: print.inks.map((ink, at) => ({
			...ink,
			color: inkColors[(from?.indexOf(ink.color) ?? at) % inkColors.length],
		})),
	};
};
