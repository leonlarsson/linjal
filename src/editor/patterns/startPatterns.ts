import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { APP_NAME } from "#/lib/app";

/** What the start page shows at one visit: four kinds of pattern, and the page's colors from them. */
export interface IStartSet {
	id: string;
	/** Each with the picture its own page opens with. */
	kinds: [TPatternKind, TPatternKind, TPatternKind, TPatternKind];
	/** Under the patterns' half, and the words on it. */
	ground: string;
	ink: string;
	/** Under the editor's half and the rest of the page, and the words on it. */
	paper: string;
	paperInk: string;
}

/** Four that look well together, and each apart from the other three. Another set is another entry. */
export const START_SETS: IStartSet[] = [
	{
		id: "garden",
		kinds: ["botanical", "ridgelines", "marbling", "rays"],
		...{ ground: "#10201c", ink: "#f2dcc0", paper: "#e8c7a0", paperInk: "#1b1430" },
	},
	{
		id: "city",
		kinds: ["isometricCity", "folded", "coral", "lightBars"],
		...{ ground: "#2a1145", ink: "#ffd9cc", paper: "#ffc2ae", paperInk: "#2a1145" },
	},
	{
		id: "atlas",
		kinds: ["wireframe", "glassLights", "engraving", "map"],
		...{ ground: "#20150d", ink: "#f3d9ac", paper: "#cfd8bd", paperInk: "#20150d" },
	},
	{
		id: "orbit",
		kinds: ["blackHole", "triangles", "guilloche", "rings"],
		...{ ground: "#141a2e", ink: "#ffdcae", paper: "#f9ab55", paperInk: "#141a2e" },
	},
	{
		id: "current",
		kinds: ["flow", "splinters", "shards", "turing"],
		...{ ground: "#0c2a35", ink: "#e6ddfa", paper: "#cbbaf0", paperInk: "#22123f" },
	},
	{
		id: "signal",
		kinds: ["opArt", "ascii", "flux", "peaks"],
		...{ ground: "#251a47", ink: "#ffd5c8", paper: "#f5afc3", paperInk: "#251a47" },
	},
];

/** The set the visit before showed, by its id. */
const LAST_SHOWN_KEY = `${APP_NAME.toLowerCase()}:startSet`;

const choose = () => {
	let last: string | null = null;

	try {
		last = window.localStorage.getItem(LAST_SHOWN_KEY);
	} catch {}

	const others = START_SETS.filter(({ id }) => id !== last);
	// Someone new gets the first, which was picked for that.
	const chosen = last ? others[Math.floor(Math.random() * others.length)] : START_SETS[0];

	try {
		window.localStorage.setItem(LAST_SHOWN_KEY, chosen.id);
	} catch {}

	return chosen;
};

let ofThisVisit: IStartSet | null = null;

/** What the page shows this visit: another at the next, the same for as long as the page is open. */
export const setOfVisit = (): IStartSet => {
	ofThisVisit ??= choose();

	return ofThisVisit;
};
