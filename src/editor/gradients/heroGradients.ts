import { bentAlike } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";

import { loopThrough } from "./loop";
import { READY_GRADIENTS } from "./readyGradients";

/** The ready-made ones the start page may open on, each with the ones it goes on to when it's played. */
const HEROES: Record<string, string> = {
	"curtain-call": "opera-curtain evening-dress swirling-skirt",
	"cold-tap": "tin-foil champagne-foil cold-plasma",
	"green-lights": "violet-sky golden-sky red-sky",
	"grape-soda": "lilac-hills rice-terraces custard",
	incense: "last-match amber electric-eel",
	"tin-foil": "champagne-foil foundry honey",
	dahlia: "succulent pom-pom gentian",
	"hot-wire": "neon-sign blue-flame glowworm",
	"evening-dress": "swirling-skirt forest-scarf candlelight",
	"koi-pond": "violet-syrup rose-quartz green-marble",
	"spiral-stairs": "lilac-drapes rice-terraces baltic",
	"jump-leads": "blue-flame neon-sign fiber-optic",
	maypole: "laundry-day windsock kite-tail",
	"bath-time": "cream-soda pop green-tea",
};

/** Each has a large picture of its own. */
export const HERO_GRADIENTS = Object.keys(HEROES);

/** Those as large as four of the others on the start page, each with a picture that's sharp at that size. */
export const WALL_GRADIENTS = [
	"curtain-call",
	"green-lights",
	"tin-foil",
	"koi-pond",
	"spiral-stairs",
	"maypole",
	"evening-dress",
	"neon-sign",
	"champagne-foil",
	"succulent",
	"lilac-drapes",
	"foundry",
	"incense",
	"canyon-walls",
	"violet-sky",
	"rose-quartz",
	"club-night",
	"kelp-forest",
	"grape-soda",
	"honey",
	"hot-toffee",
	"sugar-paper",
	"cold-plasma",
	"glass-bells",
	"bath-time",
	"night-wind",
];

export const anyHero = (not?: string) => {
	const others = HERO_GRADIENTS.filter((id) => id !== not);

	return others[Math.floor(Math.random() * others.length)];
};

export const heroOf = (id: string) =>
	READY_GRADIENTS.find((ready) => ready.id === id) ?? READY_GRADIENTS[0];

/**
 * The hero a page opened on and the few after it, as one loop: what Play goes through.
 * What was done to that one is done to all of them, so it stays.
 */
export const loopOfHeroes = (first: TGradient, id: string) => {
	const next = HEROES[id]?.split(" ") ?? [];

	return bentAlike(loopThrough([first, ...next.map((one) => heroOf(one).gradient)]));
};
