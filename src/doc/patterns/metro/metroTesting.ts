import { metroDrawn } from "./metro";
import { type IMetroOptions, MetroSchema, type TMetro } from "./metroSchema";

/** What the tests of a Metro draw and how they read it. */

export const metroOptions = (
	metro: Partial<TMetro> = {},
	more: Partial<IMetroOptions> = {},
): IMetroOptions => ({
	box: { minX: 0, minY: 0, maxX: 1920, maxY: 1080 },
	colors: ["#ffffff", "#c8102e", "#0057b8", "#00843d", "#ffb81c", "#6d2077", "#00a3ad", "#e87722"],
	size: 60,
	count: 7,
	angle: 0,
	seed: 3,
	flowShift: 0,
	variant: "interchange",
	metro: MetroSchema.parse(metro),
	...more,
});

/** Everything drawn, without the ids that are new each time. */
export const metroLooks = (options: IMetroOptions) =>
	metroDrawn(options).shapes.map(({ name, points, dots }) => ({
		name,
		character: dots.character,
		at: points.map(({ x, y }): [number, number] => [x, y]),
	}));
