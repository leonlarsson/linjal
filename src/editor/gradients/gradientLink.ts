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

/** The gradient a link holds, or null when it can't be read. */
export const gradientFromLink = (link: string): TGradient | null => {
	const held = heldOfLink(link);

	if (!isRecord(held) || !("colors" in held)) {
		return null;
	}

	const gradient = GradientSchema.safeParse(held).data ?? mendedGradient(held);

	return gradient && { ...gradient, place: Math.min(gradient.place, gradient.others.length) };
};
