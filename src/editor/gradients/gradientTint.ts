import { colorAt } from "#/doc/gradients/gradientRamp";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { colorOfLab, labOf } from "#/lib/color";

/** How light each of the page's grounds is, as the app's own are, and how much of a color it takes. */
const GROUNDS = {
	"--bg": 0.19,
	"--divider": 0.155,
	"--surface-sunken": 0.21,
	"--panel-header": 0.245,
	"--surface": 0.255,
	"--surface-raised": 0.3,
};
const MOST_COLOR = 0.018;

/** The app's dark grounds with a little of a gradient's color in them, so the page goes with its picture. */
export const tintOf = (gradient: Pick<TGradient, "colors" | "blend">) => {
	let [sumA, sumB] = [0, 0];

	for (const at of [0.1, 0.25, 0.4, 0.55, 0.7]) {
		const [, a, b] = labOf(colorAt(gradient, at));
		sumA += a;
		sumB += b;
	}

	const strength = Math.hypot(sumA, sumB) / 5;
	const by = strength > 0 ? Math.min(MOST_COLOR / strength, 0.4) / 5 : 0;

	return Object.fromEntries(
		Object.entries(GROUNDS).map(([token, light]) => [
			token,
			colorOfLab([light, sumA * by, sumB * by]),
		]),
	);
};
