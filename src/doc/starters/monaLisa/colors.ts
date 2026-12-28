import { rgbOf } from "#/lib/color";
import { lerp3 } from "#/lib/vector3";

export const WIDTH = 1080;

export const HEIGHT = 1620;

export const LOOP = 6;

export const ICE = "#e8fbff";

export const WIRE = "#7fdcff";

export const NIGHT = "#040816";

type TRgb = [number, number, number];

/** A seeded random number from 0 to 1, so the portrait is the same every time it's made. */
export const randomFrom = (seed: number) => {
	let state = seed;

	return () => {
		state = (state * 16807) % 2147483647;

		return state / 2147483647;
	};
};

export const hexOf = ([r, g, b]: TRgb) =>
	`#${[r, g, b]
		.map((value) =>
			Math.round(Math.min(Math.max(value, 0), 255))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;

const GLASS = ["#040a1f", "#0a1c45", "#113c75", "#1d66aa", "#3d97d4", "#84cbee", "#d6f5ff"].map(
	rgbOf,
);

export const glassOf = (brightness: number): TRgb => {
	const at = Math.min(Math.max(brightness, 0), 1) * (GLASS.length - 1);
	const below = Math.min(Math.floor(at), GLASS.length - 2);

	return lerp3(GLASS[below], GLASS[below + 1], at - below);
};
