import { READY_GRADIENTS } from "./readyGradients";

/** The ready-made ones the start page may open on, each with a large picture of its own. */
export const HERO_GRADIENTS = [
	"opera-curtain",
	"koi-pond",
	"dahlia",
	"feather-boa",
	"green-lights",
	"bath-time",
	"nautilus",
	"jester",
	"incense",
	"hot-wire",
	"quicksilver",
];

export const anyHero = (not?: string) => {
	const others = HERO_GRADIENTS.filter((id) => id !== not);

	return others[Math.floor(Math.random() * others.length)];
};

export const heroOf = (id: string) =>
	READY_GRADIENTS.find((ready) => ready.id === id) ?? READY_GRADIENTS[0];
