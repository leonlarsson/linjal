import type { ISize } from "#/doc/artboard";
import { patternKindOf, randomPattern, type TPatternKind } from "#/doc/patterns";
import { APP_NAME } from "#/lib/app";

import { PATTERN_EXAMPLES } from "./patternExamples";
import { type IPatternPicture, pictureAcross } from "./patternLink";

/**
 * The patterns the start page's tiles show, picked by eye from the generator's own examples. Their
 * pictures are ready-made (`ui/home/pictures/`, by `scripts/bake-start-page.mjs`) from the very
 * settings each opens with, so showing them costs a slow computer nothing.
 */

/** Another throw of an example: its settings and colors as they are and another seed, as Shuffle does. */
interface IThrow {
	seed: number;
	/** What stays when the picture is cut to a narrow tile, from the left in percent. */
	position: number;
}

interface IStartPiece {
	/** The example's id. */
	id: string;
	/** What stays when the picture is cut to a narrow tile, from the left in percent; its middle unless said. */
	position?: number;
	/** What's round it, for the ground under it and the name on it. */
	ground: string;
	ink: string;
	/** The throws of it to choose from: a dull one never shows, since each was looked at. */
	throws?: IThrow[];
}

/** The large tile's, one of them at each visit, of kinds the others don't show. They move once opened. */
export const LARGE_PIECES: IStartPiece[] = [
	{ id: "planets", position: 40, ground: "#05060f", ink: "#ffe9b0" },
	{ id: "spiral", ground: "#08040f", ink: "#ffc53d" },
	{ id: "vortex", ground: "#070404", ink: "#ff4a36" },
	{ id: "portal", ground: "#0a0314", ink: "#ffd27a" },
	{ id: "ribbons", ground: "#160a2b", ink: "#ff4f87" },
	{ id: "rotor", position: 86, ground: "#0d0d0c", ink: "#ffd60a" },
	{ id: "dial", position: 72, ground: "#0b0c0e", ink: "#c6f432" },
	{ id: "wildfire", position: 40, ground: "#0a0306", ink: "#ffb347" },
	{ id: "descent", ground: "#0d0a1c", ink: "#ff3d81" },
	{ id: "rush-hour", position: 15, ground: "#0a0620", ink: "#ffd98a" },
	{ id: "sun-and-moon", position: 62, ground: "#062338", ink: "#fff2b8" },
];

/** The other tiles', each in another throw at each visit. */
export const STILL_PIECES: IStartPiece[] = [
	{
		...{ id: "ember", ground: "#160603", ink: "#ffb347" },
		throws: [
			{ seed: 5, position: 74 },
			{ seed: 6, position: 28 },
			{ seed: 15, position: 12 },
			{ seed: 16, position: 34 },
			{ seed: 20, position: 34 },
			{ seed: 44, position: 76 },
		],
	},
	{
		...{ id: "highlands", ground: "#0a0e18", ink: "#dfeaff" },
		throws: [
			{ seed: 2, position: 38 },
			{ seed: 3, position: 24 },
			{ seed: 8, position: 34 },
			{ seed: 11, position: 30 },
			{ seed: 15, position: 36 },
			{ seed: 18, position: 34 },
		],
	},
	{
		...{ id: "dust", ground: "#0a0906", ink: "#ffe8bd" },
		throws: [
			{ seed: 4, position: 40 },
			{ seed: 6, position: 30 },
			{ seed: 7, position: 50 },
			{ seed: 13, position: 40 },
			{ seed: 14, position: 30 },
			{ seed: 18, position: 40 },
		],
	},
];

/** A piece as it is this visit. */
export interface IStartPattern {
	id: string;
	/** The kind of pattern it is, by its name. */
	kind: string;
	ground: string;
	ink: string;
	/** Which throw of it; null for the example as it is. */
	seed: number | null;
	position: number;
	/** What opens on the patterns page. */
	picture: () => IPatternPicture;
}

/** The patterns page's own usual size, which the pictures are of. */
const USUAL: ISize = { width: 1920, height: 1080 };

const exampleOf = (id: string) => {
	const example = PATTERN_EXAMPLES.find((one) => one.id === id);
	if (!example) {
		throw new Error(`No pattern example is called ${id}`);
	}
	return example;
};

export const startPatternOf = (
	{ id, ground, ink, position = 50 }: IStartPiece,
	thrown: IThrow | null = null,
): IStartPattern => {
	const { settings, motion } = exampleOf(id);
	return {
		...{ id, ground, ink, seed: thrown?.seed ?? null, position: thrown?.position ?? position },
		kind: patternKindOf(settings.kind).name,
		picture: () =>
			pictureAcross({ ...settings, ...(thrown && { seed: thrown.seed }) }, USUAL, motion),
	};
};

/** What the visit before showed: the large one's kind, and the seed of each of the others. */
const LAST_SHOWN_KEY = `${APP_NAME.toLowerCase()}:startPatterns`;

const readLastShown = (): Record<string, unknown> => {
	try {
		return Object(JSON.parse(window.sessionStorage.getItem(LAST_SHOWN_KEY) ?? "{}"));
	} catch {
		return {};
	}
};

const oneOf = <T>(all: T[]): T => all[Math.floor(Math.random() * all.length)];

interface IPatternsOfVisit {
	large: IStartPattern;
	/** By the example's id. */
	still: Record<string, IStartPattern>;
}

const choose = (): IPatternsOfVisit => {
	const last = readLastShown();
	const all = LARGE_PIECES.map((piece) => startPatternOf(piece));
	// A kind first, so one with many examples doesn't crowd out the rest.
	const kind = oneOf([...new Set(all.map((one) => one.kind))].filter((one) => one !== last.kind));
	const chosen: IPatternsOfVisit = {
		large: oneOf(all.filter((one) => one.kind === kind)),
		still: Object.fromEntries(
			STILL_PIECES.map((piece) => [
				piece.id,
				startPatternOf(
					piece,
					oneOf((piece.throws ?? []).filter((one) => one.seed !== last[piece.id])),
				),
			]),
		),
	};
	try {
		const seeds = Object.values(chosen.still).map(({ id, seed }) => [id, seed]);
		window.sessionStorage.setItem(
			LAST_SHOWN_KEY,
			JSON.stringify({ kind, ...Object.fromEntries(seeds) }),
		);
	} catch {
		// Then the next visit may show one of these again now and then.
	}
	return chosen;
};

let ofThisVisit: IPatternsOfVisit | null = null;

/** What the tiles show this visit: others at the next, the same for as long as the page is open. */
export const patternsOfVisit = (): IPatternsOfVisit => {
	ofThisVisit ??= choose();
	return ofThisVisit;
};

interface IShownKind {
	kind: TPatternKind;
	seed: number;
	/** The version of the generator it's thrown from, so what's added later doesn't change it. */
	asOf: number;
}

/** Kinds to press further down the page, each a throw picked by eye. */
export const SHOWN_KINDS: IShownKind[] = [
	{ kind: "contours", seed: 4, asOf: 8 },
	{ kind: "heatmap", seed: 4, asOf: 8 },
	{ kind: "cubes", seed: 6, asOf: 8 },
	{ kind: "arches", seed: 2, asOf: 8 },
	{ kind: "nuIndustrial", seed: 2, asOf: 8 },
	{ kind: "pixelLand", seed: 39, asOf: 11 },
	{ kind: "isometricCity", seed: 2, asOf: 10 },
	{ kind: "opArt", seed: 11, asOf: 9 },
	{ kind: "guilloche", seed: 20, asOf: 12 },
	{ kind: "botanical", seed: 14, asOf: 15 },
	{ kind: "weave", seed: 2, asOf: 9 },
	{ kind: "engraving", seed: 14, asOf: 13 },
];

export const pictureOfKind = ({ kind, seed, asOf }: IShownKind) =>
	pictureAcross(randomPattern(seed, kind, asOf), { width: 960, height: 600 });
