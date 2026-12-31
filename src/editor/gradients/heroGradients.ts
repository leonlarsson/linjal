import type { TGradient } from "#/doc/gradients/gradientSchema";

import { loopThrough } from "./loop";
import { READY_GRADIENTS } from "./readyGradients";

/** The ready-made ones the start page may open on, each with a large picture of its own. */
export const HERO_GRADIENTS = [
	"curtain-call",
	"koi-pond",
	"dahlia",
	"model-village",
	"feather-boa",
	"maypole",
	"green-lights",
	"bath-time",
	"spiral-stairs",
	"brain-coral",
	"jester",
	"jump-leads",
	"incense",
	"hot-wire",
	"tin-foil",
];

export const anyHero = (not?: string) => {
	const others = HERO_GRADIENTS.filter((id) => id !== not);

	return others[Math.floor(Math.random() * others.length)];
};

export const heroOf = (id: string) =>
	READY_GRADIENTS.find((ready) => ready.id === id) ?? READY_GRADIENTS[0];

/** The hero a page opened on and the next few, as one loop: what Play goes through. */
export const loopOfHeroes = (first: TGradient, id: string) => {
	const at = HERO_GRADIENTS.indexOf(id);
	const next = [1, 2, 3].map((far) => HERO_GRADIENTS[(at + far) % HERO_GRADIENTS.length]);

	return loopThrough([first, ...next.map((one) => heroOf(one).gradient)]);
};
