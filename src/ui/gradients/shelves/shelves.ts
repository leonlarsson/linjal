import type { TGradient } from "#/doc/gradients/gradientSchema";

import type { TIconName } from "../../kit";

/** What can be out over the bar, one at a time. */
export type TGradientShelf = "ready" | "shape" | "colors" | "look" | "effects";

/** Those beside the gradient's name, which opens the ready-made ones itself. */
export const GRADIENT_SHELVES: {
	id: Exclude<TGradientShelf, "ready">;
	name: string;
	icon: TIconName;
	hint: string;
}[] = [
	{ id: "shape", name: "Shape", icon: "shapes", hint: "What it's made as: silk, ink, crystal…" },
	{ id: "colors", name: "Colors", icon: "palette", hint: "Sets of colors, and how they blend" },
	{ id: "look", name: "Look", icon: "sliders", hint: "Light, softness, grain and how it moves" },
	{ id: "effects", name: "Effects", icon: "layers", hint: "Glass, mirrors, glow and dots over it" },
];

export const GRADIENT_SHELF_ID = "gradient-shelf";

export interface IGradientShelfProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
}
