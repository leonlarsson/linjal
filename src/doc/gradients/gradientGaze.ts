import type { TGradient } from "./gradientSchema";

/** Where a gradient with depth is looked at from: 0 is straight on, and 1 as far right or up as one goes. */
export type TGaze = [x: number, y: number];

/** Where it's looked at from as it plays: round to each side in turn, and straight on where the loop begins. */
export const gazeAt = (time: number): TGaze => [
	0.8 * Math.sin(time * Math.PI * 2),
	0.4 * Math.sin(time * Math.PI * 4),
];

export const hasDepth = ({ effects }: Pick<TGradient, "effects">) =>
	effects.some(({ kind, amount }) => kind === "depth" && amount !== 0);

/** Whether it's lit by lamps. */
export const isLit = ({ effects }: Pick<TGradient, "effects">) =>
	effects.some(({ kind, amount, lamps }) => kind === "lamps" && (amount > 0 || lamps.length > 0));

/** Whether any gradient of a loop has depth. */
export const looksDeep = (gradient: TGradient) => [gradient, ...gradient.others].some(hasDepth);

/** How large the map of what's near is, whatever the picture's size. */
export const nearSizeOf = (width: number, height: number): [wide: number, high: number] => {
	const by = 320 / Math.max(width, height);

	return [Math.max(Math.round(width * by), 2), Math.max(Math.round(height * by), 2)];
};

/**
 * Where a tilted phone is looked at from, by how far it's tilted from how it was held, in degrees.
 * The two are those a phone gives: `gamma` across it and `beta` along it, and which way up its screen is.
 * It names nothing outside itself: a web page a gradient is saved as holds this function as it is.
 */
export const gazeOfTilt = (gamma: number, beta: number, screenAngle: number): TGaze => {
	const within = (value: number) => Math.min(Math.max(value / 25, -1), 1);
	const [x, y] = [within(-gamma), within(beta)];
	const quarters = Math.round(screenAngle / 90) % 4;

	return quarters === 1 ? [-y, x] : quarters === 2 ? [-x, -y] : quarters === 3 ? [y, -x] : [x, y];
};
