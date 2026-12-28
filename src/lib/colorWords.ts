import { lightnessOf, parseColor, rgbToHsv } from "./color";
import { storedColorOf } from "./cssColor";

/** Where each hue's name ends, in degrees round the circle; past the last it's red again. */
const HUES: [number, string][] = [
	[14, "red"],
	[44, "orange"],
	[68, "yellow"],
	[160, "green"],
	[195, "teal"],
	[245, "blue"],
	[290, "purple"],
	[342, "pink"],
	[361, "red"],
];

/** Below this much color it's a gray, a black or a white. */
const LEAST_SATURATION = 0.14;

/** The plain word someone would search a color by, written as CSS takes it: "teal", "brown", "black". */
export const colorWordOf = (color: string): string => {
	const stored = storedColorOf(color);
	const { h, s, v } = rgbToHsv(parseColor(stored));
	const light = lightnessOf(stored);

	if (light < 0.24) {
		return "black";
	}

	if (s < LEAST_SATURATION) {
		return light > 0.9 ? "white" : "gray";
	}

	const hue = HUES.find(([end]) => h < end)?.[1] ?? "red";

	if ((hue === "orange" || hue === "yellow") && s < 0.35 && v > 0.8) {
		return "cream";
	}

	if ((hue === "red" || hue === "orange") && light < 0.55) {
		return "brown";
	}

	return hue;
};

/** Every word its colors are searched by, each once. */
export const colorWordsOf = (colors: string[]): string[] => [...new Set(colors.map(colorWordOf))];

/** "dark" or "light" for a picture that's plainly either, going by the colors that cover most of it. */
export const toneWordOf = (colors: string[]): string | null => {
	const light =
		colors.reduce((sum, color) => sum + lightnessOf(storedColorOf(color)), 0) /
		Math.max(colors.length, 1);

	return light < 0.35 ? "dark" : light > 0.8 ? "light" : null;
};
