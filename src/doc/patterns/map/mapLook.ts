import { type TMapLand } from "#/doc/patterns/map/mapSchema";
import { type TLetterFace } from "#/doc/text/characters";

/**
 * The sheet a map is drawn on.
 * It's measured in units of its own, a hundredth of the pattern's size, about its middle.
 * So a map drawn larger has larger letters and signs too.
 */

/** What a style draws its map with when nothing is turned up or down. */
export interface IMapLook {
	land: Exclude<TMapLand, "auto">;
	face: TLetterFace | "typewriter";
	/** How much there is of each part, from 0 to 1. */
	shares: Record<
		| "shading"
		| "heightColors"
		| "woods"
		| "rivers"
		| "towns"
		| "roads"
		| "railways"
		| "symbols"
		| "overprint"
		| "names"
		| "grid"
		| "travelers",
		number
	>;
}

export interface IMapInks {
	paper: string;
	relief: string;
	water: string;
	green: string;
	accent: string;
	ink: string;
	/** A second land color, where a set has one. */
	field: string;
	/** All but the paper, in order. */
	all: string[];
	isDark: boolean;
}

export interface ILabel {
	color: string;
	size?: number;
	face?: TLetterFace | "typewriter";
	gap?: number;
	steps?: number;
	halo?: string | null;
	isBold?: boolean;
	spacing?: number;
	box?: string;
	isCentered?: boolean;
}

/** Whether a paper is dark enough for light lines. */
export const isDarkColor = (color: string) => {
	const [r, g, b] = [1, 3, 5].map((from) => Number.parseInt(color.slice(from, from + 2), 16));

	return r * 0.3 + g * 0.59 + b * 0.11 < 110;
};
