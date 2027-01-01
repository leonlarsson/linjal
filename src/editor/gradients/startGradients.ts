import { APP_NAME } from "#/lib/app";

// Only names: the app's start page is loaded without the gradients themselves.

/** A gradient the app's start page may show, which has a picture made for that (`scripts/bake-gradients.mjs`). */
export interface IStartGradient {
	id: string;
	name: string;
}

/** Another is another entry, and its picture. */
export const START_GRADIENTS: IStartGradient[] = [
	{ id: "taxi-home", name: "Taxi home" },
	{ id: "cloudbreak", name: "Cloudbreak" },
	{ id: "monsoon-ridge", name: "Monsoon ridge" },
	{ id: "curtain-call", name: "Curtain call" },
	{ id: "evening-dress", name: "Evening dress" },
	{ id: "green-lights", name: "Green lights" },
	{ id: "cold-tap", name: "Cold tap" },
	{ id: "lilac-hills", name: "Lilac hills" },
	{ id: "incense", name: "Incense" },
	{ id: "violet-sky", name: "Violet sky" },
	{ id: "honey", name: "Honey" },
	{ id: "golden-sky", name: "Golden sky" },
	{ id: "lilac-drapes", name: "Lilac drapes" },
	{ id: "foundry", name: "Foundry" },
	{ id: "canyon-walls", name: "Canyon walls" },
	{ id: "kelp-forest", name: "Kelp forest" },
	{ id: "grape-soda", name: "Grape soda" },
	{ id: "hot-toffee", name: "Hot toffee" },
	{ id: "above-the-rain", name: "Above the rain" },
	{ id: "rice-terraces", name: "Rice terraces" },
	{ id: "opera-curtain", name: "Opera curtain" },
	{ id: "swirling-skirt", name: "Swirling skirt" },
];

/** The size of those pictures, which fill a tall place and a wide one. */
export const START_PICTURE = { width: 1280, height: 1400 };

const LAST_SHOWN_KEY = `${APP_NAME.toLowerCase()}:startGradients`;

/** The ids of those shown, also at the visits before, the latest last. */
let seen: string[] = [];

let ofThisVisit: IStartGradient | null = null;

const readSeen = (): string[] => {
	try {
		const kept: unknown = JSON.parse(window.localStorage.getItem(LAST_SHOWN_KEY) ?? "[]");

		return Array.isArray(kept) ? kept : [];
	} catch {
		return [];
	}
};

/** One that hasn't been seen yet, and after all of them the one seen longest ago. */
export const gradientToShow = (pool: IStartGradient[], shown: string[]) => {
	const others = pool.filter(({ id }) => !shown.includes(id));
	const oldest = shown.flatMap((id) => pool.find((one) => one.id === id) ?? [])[0];

	return others[Math.floor(Math.random() * others.length)] ?? oldest ?? pool[0];
};

export const nextGradient = () => gradientToShow(START_GRADIENTS, seen);

/** Has the page show this one from now on, also when it's come back to. */
export const showGradient = (one: IStartGradient) => {
	seen = [...seen.filter((id) => id !== one.id), one.id];
	ofThisVisit = one;

	try {
		window.localStorage.setItem(LAST_SHOWN_KEY, JSON.stringify(seen));
	} catch {}

	return one;
};

/** What the page shows this visit: another at the next, the same until another is asked for. */
export const gradientThisVisit = () => {
	if (!ofThisVisit) {
		seen = readSeen();

		return showGradient(nextGradient());
	}

	return ofThisVisit;
};
