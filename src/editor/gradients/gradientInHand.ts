import type { TGradient } from "#/doc/gradients/gradientSchema";
import { APP_NAME } from "#/lib/app";

import { changedIn } from "../patterns/pictureHistory";
import { playInHand } from "../patterns/playInHand";

import { placeName } from "./effectPlaces";
import { gradientFromLink, gradientToLink } from "./gradientLink";
import { lampsOf } from "./lamps";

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

const withoutLists = ({ colors, moreShapes, spots, bends, ribbons, effects, ...rest }: TGradient) =>
	rest;

/** The lists of a gradient whose items hands change one at a time. */
const listsOf = (gradient: TGradient): Record<string, { id: string }[]> => ({
	colors: gradient.colors,
	moreShapes: gradient.moreShapes,
	spots: gradient.spots,
	bends: gradient.bends,
	ribbons: gradient.ribbons,
	lamps: lampsOf(gradient),
	places: gradient.effects.flatMap((effect) =>
		effect.places.map((place) => ({ ...place, id: placeName(effect, place) })),
	),
	effects: gradient.effects.map(({ lamps: _lamps, places: _places, ...effect }) => effect),
});

/**
 * What differs between two gradients, by name.
 * Each item of a list has one, and coming and going have names of their own.
 * So moving one, removing it and moving the next are each a step to undo.
 */
export const changedBetweenGradients = (from: TGradient, to: TGradient) => {
	const [before, after] = [listsOf(from), listsOf(to)];
	const items = Object.keys(before).flatMap((list) => {
		const ids = new Set([...before[list], ...after[list]].map(({ id }) => id));

		return [...ids].flatMap((id) => {
			const [was, is] = [before[list], after[list]].map((all) => all.find((one) => one.id === id));
			const name = `${list}.${id}`;

			if (is && !was) {
				// A ribbon comes with the first letter typed, and the rest of the word is the same step.
				return "text" in is && is.text ? [`${name} comes`, `${name}.text`] : `${name} comes`;
			}

			if (!was || !is) {
				return `${name} goes`;
			}

			if (JSON.stringify(was) === JSON.stringify(is)) {
				return [];
			}

			// Keeping a color changes nothing of it, so what's done to it before or after is another step.
			if ("isKept" in was !== "isKept" in is) {
				return changedIn(name, was, is);
			}

			// Writing one and then setting it is done in fields next to each other, and still two steps.
			return list === "ribbons" || list === "moreShapes" ? changedIn(name, was, is) : name;
		});
	});

	return items.length > 0
		? [...items, ...changedIn("gradient", withoutLists(from), withoutLists(to))]
		: changedIn("gradient", from, to);
};

/** Whether all that differs is how it moves, which there's only to see as it plays. */
export const isOnlyMotion = (from: TGradient, to: TGradient) =>
	changedBetweenGradients(from, to).every((name) =>
		["gradient.loopSeconds", "gradient.speed", "gradient.stay", "gradient.sway"].includes(name),
	);
