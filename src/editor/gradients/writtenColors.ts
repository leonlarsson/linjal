import { rampStops } from "#/doc/gradients/gradientRamp";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { thousandths } from "#/lib/math";

import { colorsInOrder } from "./gradientStops";

type TColored = Pick<TGradient, "colors" | "blend">;

const percent = (at: number) => `${thousandths(at * 100)}%`;

/** How many colors say what CSS has no words for: a blend that's led round the wheel its own way. */
const RICH_STOPS = 17;

/** The gradient's colors as a gradient CSS draws, blended the way they are here. */
export const cssGradientOf = ({ colors, blend }: TColored) => {
	const stops = [...colors].sort((one, other) => one.at - other.at);

	if (blend === "rich") {
		const written = rampStops({ colors, blend }, RICH_STOPS);

		return `linear-gradient(in oklab 90deg, ${written.join(", ")})`;
	}

	if (blend === "crisp") {
		const written = stops.map(({ color, at }, i) => {
			const from = i === 0 ? 0 : (stops[i - 1].at + at) / 2;
			const to = i === stops.length - 1 ? 1 : (at + stops[i + 1].at) / 2;

			return `${color} ${percent(from)} ${percent(to)}`;
		});

		return `linear-gradient(90deg, ${written.join(", ")})`;
	}

	const space = blend === "light" ? "srgb-linear" : "oklab";

	return `linear-gradient(in ${space} 90deg, ${stops
		.map(({ color, at }) => `${color} ${percent(at)}`)
		.join(", ")})`;
};

interface IWriting {
	id: string;
	name: string;
	write: (gradient: TColored) => string;
}

/** The ways a gradient's colors can be copied. */
export const COLOR_WRITINGS: IWriting[] = [
	{ id: "hex", name: "Hex list", write: (gradient) => colorsInOrder(gradient).join(", ") },
	{
		id: "variables",
		name: "CSS variables",
		write: (gradient) =>
			colorsInOrder(gradient)
				.map((color, i) => `--color-${i + 1}: ${color};`)
				.join("\n"),
	},
	{ id: "gradient", name: "CSS gradient", write: cssGradientOf },
];
