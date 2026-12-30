import type { TGradient } from "#/doc/gradients/gradientSchema";
import { APP_NAME } from "#/lib/app";

import { changedIn } from "../patterns/pictureHistory";
import { playInHand } from "../patterns/playInHand";

import { gradientFromLink, gradientToLink } from "./gradientLink";

const KEY = `${APP_NAME.toLowerCase()}:gradient`;

export const {
	page: gradientPage,
	opening: openingGradient,
	keep: keepGradient,
	linkInHand: gradientLinkInHand,
	startAnew: startGradientAnew,
} = playInHand<TGradient>({
	name: "gradientPage",
	key: KEY,
	stepsKey: `${KEY}Steps`,
	toLink: gradientToLink,
	fromLink: gradientFromLink,
});

/** What differs between two gradients, by name. */
export const changedBetweenGradients = (from: TGradient, to: TGradient) =>
	changedIn("gradient", from, to);
