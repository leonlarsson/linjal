import { type TSetting } from "#/doc/pixels/block/recipe";
import { type TValues } from "#/doc/pixels/block/settings";

export const sizeOf = (width: number, height: number): readonly TSetting[] => [
	{ id: "width", name: "Width", kind: "number", starts: width, least: 60, most: 1000, step: 10 },
	{ id: "height", name: "Height", kind: "number", starts: height, least: 20, most: 400, step: 5 },
];

export const share = (
	id: string,
	name: string,
	starts: number | readonly [number, number],
): TSetting => ({
	id,
	name,
	kind: "number",
	starts,
	least: 0,
	most: 1,
	step: 0.05,
});

/** The shape it was drawn as, in place of the settings that shape it otherwise. */
export const drawnIn = (...replaces: string[]): TSetting => ({
	id: "area",
	name: "Drawn shape",
	kind: "area",
	starts: null,
	replaces: ["width", "height", ...replaces],
});

export const numbersOf = (values: TValues) => (id: string) => Number(values[id]);
