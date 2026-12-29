import { type TGradientStop, type TPaint } from "#/doc/schema/paint";

import { hasStops } from "./gradients";

/** One colour that stands for a paint: for a swatch, a dot, a glow. */
export const mainColorOf = (paint: TPaint): string => {
	if (hasStops(paint)) {
		return paint.stops[0]?.color ?? "#000000";
	}

	return paint.kind === "marbled" ? paint.colors[0] : paint.color;
};

/** A paint as a CSS background, for swatches in the panels. */
export const paintToCss = (paint: TPaint | null): string => {
	if (!paint) {
		return "transparent";
	}

	const stops = (list: TGradientStop[]) =>
		[...list]
			.sort((a, b) => a.offset - b.offset)
			.map((stop) => `${stop.color} ${Math.round(stop.offset * 100)}%`)
			.join(", ");

	switch (paint.kind) {
		case "solid":
			return paint.color;
		case "linear":
			return `linear-gradient(${paint.gradientAngle + 90}deg, ${stops(paint.stops)})`;
		case "radial":
			return `radial-gradient(circle at ${paint.gradientCenter[0] * 100}% ${paint.gradientCenter[1] * 100}%, ${stops(paint.stops)})`;
		case "conic":
			// CSS turns from straight up; this one from pointing right.
			return `conic-gradient(from ${paint.gradientAngle + 90}deg at ${paint.gradientCenter[0] * 100}% ${paint.gradientCenter[1] * 100}%, ${stops(paint.stops)})`;
		case "edge":
			return `radial-gradient(closest-side, ${stops(paint.stops.map((stop) => ({ ...stop, offset: 1 - stop.offset })))})`;
		case "dots":
			return `radial-gradient(circle, ${paint.color} 38%, ${paint.backgroundColor ?? "transparent"} 42%) 0 0 / 6px 6px`;
		case "hatch":
			return `repeating-linear-gradient(${paint.hatchAngle + 90}deg, ${paint.color} 0 1px, ${paint.backgroundColor ?? "transparent"} 1px 4px)`;
		case "marbled":
			return `linear-gradient(120deg, ${[paint.waterColor, ...paint.colors].join(", ")})`;
		case "grain":
			return `radial-gradient(circle at 30% 40%, ${paint.color} 0 1px, transparent 1.5px) 0 0 / 5px 5px, radial-gradient(circle at 70% 75%, ${paint.color} 0 0.8px, transparent 1.2px) 0 0 / 7px 7px, ${paint.backgroundColor ?? "transparent"}`;
	}
};
