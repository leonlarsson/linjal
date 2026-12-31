import type { TMoment } from "#/doc/gradients/gradientLoop";
import { RAMP_LENGTH, rampOf } from "#/doc/gradients/gradientRamp";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { lerp } from "#/lib/math";

/** The colors from dark to light, as light: what's drawn with goes to new ones over a few frames. */
export const createColorRamp = (gl: WebGL2RenderingContext) => {
	const now = new Float32Array(RAMP_LENGTH * 4);
	let made = "";

	return {
		now,
		/** Puts them in the texture that's bound, `colorsBy` of the way from the ones there now. */
		set: ({ from, to, by }: TMoment, colorsBy: number) => {
			const nameOf = ({ colors, blend }: TGradient) =>
				colors.map(({ color, at }) => `${color}${at}`).join() + blend;
			const wanted = nameOf(from) + (to ? `${nameOf(to)}${by}` : "");

			if (wanted === made) {
				return;
			}

			const next = to && rampOf(to);
			const goal = rampOf(from).map((value, i) => (next ? lerp(value, next[i], by) : value));
			const farthest = goal.reduce((most, value, i) => Math.max(most, Math.abs(value - now[i])), 0);
			// A loop's own colors are on their way as it is, and the last little step isn't seen.
			const isThere = made === "" || to !== null || farthest < 0.002;

			for (let i = 0; i < goal.length; i++) {
				now[i] = isThere ? goal[i] : lerp(now[i], goal[i], colorsBy);
			}

			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, RAMP_LENGTH, 1, 0, gl.RGBA, gl.FLOAT, now);
			made = isThere || colorsBy === 1 ? wanted : "on its way";
		},
		/** Whether the last ones put there are still on their way to the ones asked for. */
		isBlending: () => made === "on its way",
		/** The card lost them: the next ones are there at once. */
		forget: () => {
			made = "";
		},
	};
};
