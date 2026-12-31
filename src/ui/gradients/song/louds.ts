import { colorAt } from "#/doc/gradients/gradientRamp";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { clamp } from "#/lib/math";

/** How wide a bar is with the room beside it, in px, and how much of that is the bar. */
const BAR = 3;
const BAR_SHARE = 0.67;
/** How many colors the bars have, from quiet to loud. */
const COLORS = 16;

/** How loud low and middle sounds are together. */
export const loudOf = (low: number, mid: number) => clamp(low * 0.55 + mid * 0.45, 0, 1);

/** How many bars there's room for. */
export const barsIn = ({ clientWidth }: HTMLCanvasElement) => Math.floor(clientWidth / BAR);

/** A gradient's colors from quiet to loud, which take too long to mix for each bar. */
export const loudColors = (gradient: TGradient) =>
	Array.from({ length: COLORS }, (_, i) => colorAt(gradient, 0.35 + (i / (COLORS - 1)) * 0.6));

/** Draws how loud a sound is from bar to bar, each in the color that loud. */
export const drawLouds = (
	canvas: HTMLCanvasElement,
	colors: string[],
	loudAt: (bar: number, count: number) => number,
) => {
	const { clientWidth: wide, clientHeight: high } = canvas;
	const context = canvas.getContext("2d");
	const by = window.devicePixelRatio || 1;
	const count = barsIn(canvas);

	if (!context || count < 1) {
		return;
	}

	const [width, height] = [wide, high].map((side) => Math.round(side * by));

	// It's cleared by being given a size, which takes longer than wiping it.
	if (canvas.width !== width || canvas.height !== height) {
		canvas.width = width;
		canvas.height = height;
	}

	context.setTransform(by, 0, 0, by, 0, 0);
	context.clearRect(0, 0, wide, high);

	for (let i = 0; i < count; i++) {
		const loud = loudAt(i, count);
		const tall = Math.max(loud * high, 2);
		context.fillStyle = colors[Math.round(loud * (COLORS - 1))];
		context.fillRect(i * BAR, (high - tall) / 2, BAR * BAR_SHARE, tall);
	}
};
