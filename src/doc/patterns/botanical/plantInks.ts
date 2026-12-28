import { colorOfLab, labOf, lightnessOf, mixColors } from "#/lib/color";
import type { TVec } from "#/lib/math";

import type { ILoop } from "../opArt/opArtFigures";
import type { TPattern } from "../patternSchema";

const STRONG_ENOUGH = 0.165;

/** The colors things are drawn in, and the shades that go with each. */
export const inksOf = ({ colors }: Pick<TPattern, "colors">) => {
	const [ground] = colors;
	const isDark = lightnessOf(ground) < 0.55;
	const lightest = colors.reduce((a, b) => (lightnessOf(b) > lightnessOf(a) ? b : a));

	return {
		ground,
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
		glow: (color: string) => {
			const [light, a, b] = labOf(color);
			// A pale one grows stronger; one that's strong already only grows deeper.
			const by = Math.min(1.4, Math.max(STRONG_ENOUGH / Math.max(Math.hypot(a, b), 1e-4), 1.02));

			return colorOfLab([light * 0.85, a * by, b * by]);
		},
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
	isFlared?: boolean;
	/** A rim round each, in px, and its color where that isn't the ground's. */
	rim?: number;
	rimColor?: string;
}

export interface IDrawing {
	options: TPattern;
	inks: TInks;
	put: (level: number, pen: IPen, loops: ILoop[]) => void;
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
	turn: number;
	/** Which way it grew, whatever has turned it since. */
	grew: number;
	/** How large it has grown, as a share of what it will be. */
	grown: number;
	way: number;
	tail: TVec[];
}

/** How large a leaf is drawn as a rule, and the smallest at which it shows all it has, in px. */
const [USUAL_SIZE, SMALLEST_WHOLE] = [170, 110];

export const roomAt = (size: number) => {
	const scale = Math.max(size, SMALLEST_WHOLE) / USUAL_SIZE;

	return (length: number) => length / scale;
};
