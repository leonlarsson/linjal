import type { TGradient } from "#/doc/gradients/gradientSchema";

import type { TIconName } from "../../kit";

/** What can be out over the bar, one at a time. */
export type TGradientShelf = "ready" | "shape" | "colors" | "look" | "effects" | "pattern";

/** Those beside the gradient's name, which opens the ready-made ones itself. */
export const GRADIENT_SHELVES: {
	id: Exclude<TGradientShelf, "ready">;
	name: string;
	icon: TIconName;
}[] = [
	{ id: "shape", name: "Shape", icon: "shapes" },
	{ id: "colors", name: "Colors", icon: "palette" },
	{ id: "look", name: "Look", icon: "sliders" },
	{ id: "effects", name: "Effects", icon: "layers" },
	{ id: "pattern", name: "Pattern", icon: "grid" },
];

export const GRADIENT_SHELF_ID = "gradient-shelf";

export interface IGradientShelfProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
}
