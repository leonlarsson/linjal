import { firstPlacesOf } from "#/doc/gradients/gradientEffects";
import { GradientSchema, type TGradient } from "#/doc/gradients/gradientSchema";
import { isRecord } from "#/lib/isRecord";

import { heldOfLink, heldToLink } from "../patterns/heldLink";

import { mendedGradient } from "./mendedGradient";

/**
 * Which version of gradients a link was made for, written into every link as `v`.
 * Raised when the same settings would draw something else.
 */
export const GRADIENT_LINK_VERSION = 1;

const unsaid = JSON.stringify;

/** What a link needn't say, as it's read the same without. */
const DEFAULTS = Object.fromEntries(
	Object.entries(
		GradientSchema.parse({
			colors: [
				{ id: "a", color: "#000000", at: 0 },
				{ id: "b", color: "#ffffff", at: 1 },
			],
		}),
	).map(([key, value]) => [key, unsaid(value)]),
);

/** A gradient as the end of a link, what follows the `#`. */
export const gradientToLink = (gradient: TGradient) =>
	heldToLink({
		v: GRADIENT_LINK_VERSION,
		...Object.fromEntries(
			Object.entries(gradient).filter(
				([key, value]) => key === "colors" || unsaid(value) !== DEFAULTS[key],
			),
		),
	});

/** The same with each effect that's somewhere at the places it starts at, where a link doesn't say. */
const withPlaces = <T extends Pick<TGradient, "effects">>(look: T): T => ({
	...look,
	effects: look.effects.map((effect) =>
		effect.places.length > 0 ? effect : { ...effect, places: firstPlacesOf(effect.kind) },
	),
});

/** The gradient a link holds, or null when it can't be read. */
export const gradientFromLink = (link: string): TGradient | null => {
	const held = heldOfLink(link);

	if (!isRecord(held) || !("colors" in held)) {
		return null;
	}

	const gradient = GradientSchema.safeParse(held).data ?? mendedGradient(held);

	return (
		gradient && {
			...withPlaces(gradient),
			others: gradient.others.map(withPlaces),
			place: Math.min(gradient.place, gradient.others.length),
		}
	);
};
