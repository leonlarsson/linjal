import type { TPattern } from "#/doc/patterns/patternSchema";
import { TAU, type TVec } from "#/lib/math";

import { type ILoop, loopOf, placed } from "./iconLoops";
import { lettersOf, type TLetteringFont } from "./letterLoops";
import { type IRect, type TLevel, type TSheet } from "./sheet";

interface ILettering {
	font?: TLetteringFont;
	tall: number;
	/** How much wider than drawn. */
	stretch?: number;
	spacing?: number;
	isUpright?: boolean;
	color?: string;
	level?: TLevel;
}

export const write = (
	{ sheet, ink, level }: IPen,
	text: string,
	x: number,
	y: number,
	{ font = "mono", tall, stretch = 1, spacing = 0, isUpright, ...rest }: ILettering,
) => {
	const { loops, width } = lettersOf(text, font, spacing);
	const long = width * tall * stretch;
	sheet.fill(
		rest.level ?? level,
		rest.color ?? ink,
		placed(
			loops,
			isUpright
				? { x: x + tall, y: y + long, scale: [tall * stretch, tall], turn: -TAU / 4 }
				: { x, y: y + tall, scale: [tall * stretch, tall] },
		),
	);

	return long;
};

/** How tall words must be to be no longer than there's room for. */
export const tallToFit = (
	text: string,
	font: TLetteringFont,
	long: number,
	most: number,
	stretch = 1,
) => Math.min(most, long / Math.max(lettersOf(text, font).width * stretch, 0.1));

/** The part of a slanted stripe inside a box: `from` to `to` along its top, leaning by its height. */
const slantedIn = (rect: IRect, from: number, to: number): TVec[] => {
	const { x, y, width, height } = rect;
	const corners: TVec[] = [
		[from, y],
		[to, y],
		[to - height, y + height],
		[from - height, y + height],
	];
	const cut = (outline: TVec[], edge: number, isLeft: boolean) =>
		outline.flatMap((a, i): TVec[] => {
			const b = outline[(i + 1) % outline.length];
			const isIn = ([at]: TVec) => (isLeft ? at >= edge : at <= edge);
			const kept: TVec[] = isIn(a) ? [a] : [];

			if (isIn(a) !== isIn(b) && a[0] !== edge && b[0] !== edge) {
				kept.push([edge, a[1] + ((b[1] - a[1]) * (edge - a[0])) / (b[0] - a[0])]);
			}

			return kept;
		});

	return cut(cut(corners, x, true), x + width, false);
};

/**
 * Slanted stripes across a box, `share` of each step filled.
 * They run on by as many whole steps a loop as come nearest to `pace`.
 * So fine ones go as fast as coarse ones.
 */
export const hatchLoops = (
	rect: IRect,
	step: number,
	share: number,
	flow: number,
	pace: number,
): ILoop[] => {
	const loops: ILoop[] = [];
	const on = (flow * Math.max(Math.round(pace / step), 1)) % 1;

	for (let at = -step; at < rect.width + rect.height + step; at += step) {
		const from = rect.x + at + on * step;
		const outline = slantedIn(rect, from, from + step * share);

		if (outline.length > 2) {
			loops.push(loopOf(outline));
		}
	}

	return loops;
};

export interface IPen {
	sheet: TSheet;
	random: () => number;
	unit: number;
	level: TLevel;
	ground: string;
	ink: string;
	accent: string;
	/** How far round the loop its motion is, from 0 to under 1; at 0 it's still. */
	flow: number;
	nuIndustrial: TPattern["nuIndustrial"];
}
