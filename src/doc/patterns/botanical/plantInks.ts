import { colorOfLab, labOf, lightnessOf, mixColors } from "#/lib/color";
import type { TVec } from "#/lib/math";

import type { ILoop } from "../opArt/opArtFigures";
import type { TPatternOptions } from "../shared/parts";

/**
 * What Botanical's plants are drawn with: the colors of the pattern and the shades that go with
 * each, the levels things lie on, and what's handed to whatever draws one.
 */

/** How strong a petal's shade grows at most: past it, a red or an orange glares. */
const STRONG_ENOUGH = 0.165;

/** The colors things are drawn in, and the shades that go with each. */
export const inksOf = ({ colors }: Pick<TPatternOptions, "colors">) => {
	const [ground] = colors;
	const isDark = lightnessOf(ground) < 0.55;
	const lightest = colors.reduce((a, b) => (lightnessOf(b) > lightnessOf(a) ? b : a));

	return {
		ground,
		/** One of the colors by its number; past the last, a tone that goes with those there are. */
		of: (number: number) => {
			const last = colors[colors.length - 1];

			if (number <= colors.length || colors.length < 2) {
				return colors[Math.min(number, colors.length) - 1];
			}

			// What's inside a flower (the sixth) is pale on them all; what's before it's as the last.
			return number < 6 ? last : mixColors(last, isDark ? lightest : ground, 0.72);
		},
		/** The half of a leaf that's in shade: deeper, and no grayer. */
		shade: (color: string) => {
			const [light, a, b] = labOf(color);

			return colorOfLab([light * (isDark ? 0.8 : 0.84), a * 1.08, b * 1.08]);
		},
		/** The same for petals, whose shade is more of their own color. */
		glow: (color: string) => {
			const [light, a, b] = labOf(color);
			// A pale one grows stronger; one that's strong already only grows deeper.
			const by = Math.min(1.4, Math.max(STRONG_ENOUGH / Math.max(Math.hypot(a, b), 1e-4), 1.02));

			return colorOfLab([light * 0.85, a * by, b * by]);
		},
		/** The back of a leaf, where it folds over. */
		back: (color: string) => mixColors(color, isDark ? lightest : ground, isDark ? 0.34 : 0.45),
		/** A line round something, where it isn't drawn in lines alone. */
		outline: (color: string) => mixColors(color, isDark ? "#000000" : "#14100c", 0.55),
		/** A line inside something: what the ground would be if it showed through. */
		line: (color: string) => mixColors(color, ground, 0.62),
	};
};

type TInks = ReturnType<typeof inksOf>;

/** The levels inside one layer, the lowest first; a flower has as many again for each of its rows. */
export const [UNDER, BODY, INSIDE, LINES, OVER, TOP] = [0, 1, 2, 3, 4, 5];

/** What something is drawn in at one level: areas of a color, or lines where they have a width. */
export interface IPen {
	color: string;
	lineWidth?: number;
	/** How wide a line is at its end, as a share of where it starts. */
	taper?: number;
	/** It widens where it starts, as a side stem does out of the one it grows from. */
	isFlared?: boolean;
	/** A rim round each, in px, and its color where that isn't the ground's. */
	rim?: number;
	rimColor?: string;
}

export interface IDrawing {
	options: TPatternOptions;
	inks: TInks;
	/** Draws at a level of the layer a thing is in. */
	put: (level: number, pen: IPen, loops: ILoop[]) => void;
	/** The same for a thing's own outline, which is left empty and gets a line where that's asked for. */
	body: (level: number, pen: IPen, loops: ILoop[]) => void;
	/** Draws a line among the stems, so it grows out of them. */
	stalk: (pen: IPen, loops: ILoop[]) => void;
	/** How wide a fine line is, in px. */
	fine: number;
	rim: number;
	/**
	 * What something this many px long has room for, as if a leaf were drawn at its usual size: so a
	 * larger picture shows what a smaller one does, until leaves are too small for it to be seen.
	 */
	roomIn: (length: number) => number;
}

/** Where a thing sits on its stem as that stands at a moment. */
export interface ISeat {
	at: TVec;
	/** How far it has turned from how it grew. */
	turn: number;
	/** Which way it grew, whatever has turned it since. */
	grew: number;
	/** How large it has grown, as a share of what it will be. */
	grown: number;
	/** Which way the stem runs there. */
	way: number;
	/** The stem from its foot to there. */
	tail: TVec[];
}

/** How large a leaf is drawn as a rule, and the smallest at which it shows all it has, in px. */
const [USUAL_SIZE, SMALLEST_WHOLE] = [170, 110];

export const roomAt = (size: number) => {
	const scale = Math.max(size, SMALLEST_WHOLE) / USUAL_SIZE;

	return (length: number) => length / scale;
};
