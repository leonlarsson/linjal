import type { TGradient } from "./gradientSchema";

/**
 * How much of the loop goes by until most of a trail is gone, by how long it's set; 0 for none.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const trailLength = (amount: number) => Math.max(amount, 0) ** 2 * 0.2;

/** The same of a gradient. */
export const trailOf = ({ effects }: Pick<TGradient, "effects">) =>
	trailLength(effects.find(({ kind }) => kind === "trails")?.amount ?? 0);

/**
 * How long before now each look at a trail is, as a share of the loop: most of them are near.
 * All of them together weigh what's past as a trail does that was drawn picture by picture.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const lookedBack = (look: number, length: number) =>
	-Math.log(1 - ((0.5 + look * 0.618034) % 1) * 0.995) * length;
