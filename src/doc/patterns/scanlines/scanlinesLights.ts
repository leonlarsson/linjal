import { parseColor, toHex } from "#/lib/color";

import { type TPattern } from "../patternSchema";

import { type TScanlinesPicture } from "./scanlinePictures";

const lightsOver = (one: string, other: string) => {
	const [a, b] = [parseColor(one), parseColor(other)];
	const both = (x: number, y: number) => Math.min(x + y, 255);

	return toHex({ r: both(a.r, b.r), g: both(a.g, b.g), b: both(a.b, b.b), a: 1 });
};

const lumaOf = (color: string) => {
	const { r, g, b } = parseColor(color);

	return r * 0.3 + g * 0.59 + b * 0.11;
};

/** Colors any kind takes as a screen does. */
export const lightsFrom = ([ground, ...rest]: string[]): string[] => {
	const outOf = (color: string) => Math.abs(lumaOf(color) - lumaOf(ground));
	const byLight = [...rest].sort((one, other) => outOf(other) - outOf(one));
	const [first, last] = [byLight[0], byLight.length > 2 ? byLight.at(-1) : undefined];

	return [
		ground,
		...byLight.slice(0, 1),
		...(last ? [last] : []),
		...rest.filter((color) => color !== first && color !== last),
	];
};

/** What a picture's light looks like, for the panel to show. */
export const lightColorOf = (
	{ color, inks }: Pick<TScanlinesPicture, "color" | "inks">,
	{ colors, scanlines }: Pick<TPattern, "colors" | "scanlines">,
) => {
	const own = colors.slice(1);
	const isOver = scanlines.strokeLayout === "over";
	const lit = inks.flatMap((ink) => own[ink - 1] ?? []);
	const lights = lit.length > 0 ? (isOver ? lit.slice(-1) : lit) : isOver ? own.slice(0, 1) : own;

	return color ?? (lights.length > 0 ? lights.reduce(lightsOver) : colors[0]);
};
