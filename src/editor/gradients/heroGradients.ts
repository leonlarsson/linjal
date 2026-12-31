import { bentAlike } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";

import { HEROES } from "./heroes";
import { loopThrough } from "./loop";
import { READY_GRADIENTS } from "./readyGradients";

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
