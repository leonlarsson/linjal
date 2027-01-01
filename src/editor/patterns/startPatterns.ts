import { APP_NAME } from "#/lib/app";

import type { IPatternExample } from "../examples/patternExamples";

/** How many patterns the start page shows. */
export const SHOWN_AT_ONCE = 4;

/** The examples there at every visit, by their ids: none for now. */
export const ALWAYS_SHOWN: string[] = [];

/** Those the rest are drawn from. Another is another id, and `node scripts/bake-start-page.mjs patterns <id>`. */
export const POOL = [
	"tangram",
	"drapes",
	"midnight",
	"taffy",
	"ember",
	"kelp",
	"canyon",
	"cutaway",
	"groundswell",
	"highlands",
	"lockstep",
	"moonrise",
	"soundcheck",
	"agate",
	"planets",
	"downtown",
	"dune",
	"forest-shore",
	"mountain-lake",
	"night-crossing",
	"moorings",
	"adagio",
	"aria",
	"fathoms",
	"field-notes",
	"shortwave",
	"last-train",
	"long-distance",
	"night-shift",
	"off-the-air",
	"furnace",
	"meltwater",
	"lost-signal",
	"receding",
	"stemware",
	"glasshouse",
	"night-kite",
	"two-moons",
	"venetian",
	"hat-boxes",
	"paper-screen",
	"deep-water",
	"double-moon",
	"edge-of-day",
	"full-heart",
	"inner-weather",
	"perihelion",
	"slow-shutter",
	"glassblower",
	"ringed-planet",
	"bent-field",
	"lotus-root",
	"patchwork-maze",
	"green-board",
	"white-paper",
	"slow-light",
	"gold-vein",
	"field-exercise",
	"paper-lagoon",
	"no-reception",
	"solar-storm",
	"wire-planet",
	"engraved-planet",
];

/** The page's colors at one visit. */
export interface IStartColors {
	id: string;
	/** Under the patterns' half, and the words on it. */
	ground: string;
	ink: string;
	/** Under the gradients', and the words on it. */
	middle: string;
	middleInk: string;
	/** Under the editor's half and the rest of the page, and the words on it. */
	paper: string;
	paperInk: string;
}

/** Any of them goes with any patterns. Another is another entry. */
export const START_COLORS: IStartColors[] = [
	{
		id: "garden",
		...{ ground: "#10201c", ink: "#f2dcc0" },
		...{ middle: "#8fb39a", middleInk: "#10201c" },
		...{ paper: "#e8c7a0", paperInk: "#1b1430" },
	},
	{
		id: "city",
		...{ ground: "#2a1145", ink: "#ffd9cc" },
		...{ middle: "#c3a5ee", middleInk: "#2a1145" },
		...{ paper: "#ffc2ae", paperInk: "#2a1145" },
	},
	{
		id: "studio",
		...{ ground: "#20150d", ink: "#f3d9ac" },
		...{ middle: "#e0a458", middleInk: "#20150d" },
		...{ paper: "#d9cdb8", paperInk: "#20150d" },
	},
	{
		id: "orbit",
		...{ ground: "#141a2e", ink: "#ffdcae" },
		...{ middle: "#ffdcae", middleInk: "#141a2e" },
		...{ paper: "#f9ab55", paperInk: "#141a2e" },
	},
	{
		id: "current",
		...{ ground: "#0c2a35", ink: "#e6ddfa" },
		...{ middle: "#8fcfc9", middleInk: "#0c2a35" },
		...{ paper: "#cbbaf0", paperInk: "#22123f" },
	},
	{
		id: "signal",
		...{ ground: "#251a47", ink: "#ffd5c8" },
		...{ middle: "#ffd5c8", middleInk: "#251a47" },
		...{ paper: "#f5afc3", paperInk: "#251a47" },
	},
];

/** The ids of what a visit showed. */
interface ILastShown {
	colors?: string;
	examples?: string[];
}

/** In another order, as thrown. */
const shuffled = <T>(list: T[]): T[] => {
	const left = [...list];

	return list.map(() => left.splice(Math.floor(Math.random() * left.length), 1)[0]);
};

/**
 * The examples a visit shows: those always there, the first of them at the top right, and others from the pool.
 * No two are of one kind.
 * Those in `last` come after the rest, the longest ago first, for when there's nothing else.
 */
export const examplesToShow = (
	always: IPatternExample[],
	pool: IPatternExample[],
	last: string[] = [],
): IPatternExample[] => {
	const thrown = shuffled(pool);
	const chosen: IPatternExample[] = [];

	for (const one of [
		...always,
		...thrown.filter(({ id }) => !last.includes(id)),
		...last.flatMap((id) => pool.find((one) => one.id === id) ?? []),
	]) {
		if (
			chosen.length < SHOWN_AT_ONCE &&
			!chosen.some(({ settings }) => settings.kind === one.settings.kind)
		) {
			chosen.push(one);
		}
	}

	const kept = chosen.filter((one) => always.includes(one));
	const [first, ...others] = chosen.filter((one) => !always.includes(one));

	return first ? [first, ...kept, ...others] : kept;
};

const LAST_SHOWN_KEY = `${APP_NAME.toLowerCase()}:startShown`;

const readLast = (): ILastShown => {
	try {
		return JSON.parse(window.localStorage.getItem(LAST_SHOWN_KEY) ?? "{}") ?? {};
	} catch {
		return {};
	}
};

const writeLast = (colors: IStartColors, examples: IPatternExample[]) => {
	const shown: ILastShown = { colors: colors.id, examples: examples.map(({ id }) => id) };

	try {
		window.localStorage.setItem(LAST_SHOWN_KEY, JSON.stringify(shown));
	} catch {}
};

/** What's been shown since the page was opened, and at the visit before, the latest last. */
let seen: string[] = [];

let ofThisVisit: { examples: IPatternExample[]; colors: IStartColors } | null = null;

const named = (examples: IPatternExample[], ids: string[]) =>
	ids.flatMap((id) => examples.find((example) => example.id === id) ?? []);

/** Four that haven't been seen yet, while there are any. */
export const nextToShow = (examples: IPatternExample[]) =>
	examplesToShow(named(examples, ALWAYS_SHOWN), named(examples, POOL), seen);

/** Has the page show these from now on, also when it's come back to. */
export const showThese = (
	shown: IPatternExample[],
	colors = ofThisVisit?.colors ?? START_COLORS[0],
) => {
	const ids = shown.map(({ id }) => id);
	seen = [...seen.filter((id) => !ids.includes(id)), ...ids];
	ofThisVisit = { examples: shown, colors };
	writeLast(colors, shown);

	return ofThisVisit;
};

/** What the page shows this visit: something else at the next, the same until others are asked for. */
export const shownThisVisit = (examples: IPatternExample[]) => {
	if (!ofThisVisit) {
		const last = readLast();
		seen = Array.isArray(last.examples) ? last.examples : [];
		const [colors] = shuffled(START_COLORS.filter(({ id }) => id !== last.colors));

		return showThese(nextToShow(examples), colors);
	}

	return ofThisVisit;
};
