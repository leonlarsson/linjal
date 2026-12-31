import {
	MOST_BENDS,
	MOST_RIBBONS,
	MOST_SPOTS,
	type TGradient,
} from "#/doc/gradients/gradientSchema";

import type { TGradientTool } from "./bends";
import { ribbonsInHand, type TCloth, withRibbonsInHand } from "./ribbons";
import { spotsInHand, withSpotsInHand } from "./spots";

/** What a tool takes hold of, each of which is in hand as a bend is. */
export interface IHolding {
	/** What one of them is called, and several. */
	name: string;
	names: string;
	most: number;
	/** Said when there are as many as there can be. */
	full: string;
	inHand: (gradient: TGradient) => TGradient;
	/** The gradient itself again, as a hand left them; new ribbons are of this cloth. */
	put: (gradient: TGradient, held: TGradient, cloth: TCloth) => TGradient;
}

const BENDS: IHolding = {
	name: "Bend",
	names: "bends",
	most: MOST_BENDS,
	full: "That's all the bends one can have",
	inHand: (gradient) => gradient,
	put: (_gradient, held) => held,
};

const RIBBONS: IHolding = {
	name: "Ribbon",
	names: "ribbons",
	most: MOST_RIBBONS,
	full: "That's all the ribbons one can have",
	inHand: ribbonsInHand,
	put: withRibbonsInHand,
};

/** The colors of a mesh. */
const COLORS: IHolding = {
	name: "Color",
	names: "colors",
	most: MOST_SPOTS,
	full: "That's all the colors a mesh can have",
	inHand: spotsInHand,
	put: withSpotsInHand,
};

export const holdingOf = (tool: TGradientTool): IHolding =>
	tool === "place" ? COLORS : tool === "draw" ? RIBBONS : BENDS;

/** What the bin takes away with a tool in hand, and why it can't now. */
export const removalOf = (tool: TGradientTool, count: number, isPicked: boolean) => {
	const { name, names } = holdingOf(tool);
	const one = name.toLowerCase();

	// A mesh keeps one color, and which of them goes is never a guess.
	if (tool === "place") {
		const why = !isPicked ? "No color picked" : count < 2 ? "One is the least" : undefined;

		return { label: `Remove ${one}`, why };
	}

	return {
		label: isPicked || count < 2 ? `Remove ${one}` : `Remove last ${one}`,
		why: count === 0 ? `No ${names} yet` : undefined,
	};
};
