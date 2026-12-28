import { type FIGURE_WORDS, type FIGURES } from "#/doc/patterns/figures/figureSchema";
import { type IFact, type IInks } from "#/doc/patterns/readouts/instrumentParts";
import { type TPen } from "#/doc/patterns/shared/pen";
import { TAU, type TVec } from "#/lib/math";

/**
 * The figures of Figures.
 * It says what it's made of, counted off the drawing.
 */

export type TFigure = (typeof FIGURES)[number];

/** The settings a figure may go by; those it doesn't are greyed where it's the only one shown. */
export type TFigureSetting = "lobeCount" | "hole" | "bend" | "swell" | "lean" | "accentShare";

export interface IFigureRoom {
	pen: TPen;
	at: TVec;
	reach: number;
	time: number;
	seed: number;
	inks: IInks;
	/** The width of its lines, before Weight. */
	thin: number;
	density: number;
	weight: number;
	lobeCount: number;
	hole: number;
	bend: number;
	swell: number;
	lean: number;
	accentShare: number;
}

export interface IFigure {
	label: string;
	uses: TFigureSetting[];
	words: readonly (typeof FIGURE_WORDS)[number][];
	draw: (room: IFigureRoom) => IFact[];
}

export const amountOf = (from: number, to: number, density: number) =>
	Math.round(from * (to / from) ** density);

export const on = ([x, y]: TVec, angle: number, far: number): TVec => [
	x + Math.cos(angle) * far,
	y + Math.sin(angle) * far,
];

/** Which of a row of parts take the accent: as large a share, all in one run. */
export const isLit = (i: number, amount: number, share: number) =>
	share > 0 && i < Math.max(Math.round(amount * share), 1);

/**
 * Areas in a row, those in the accent apart.
 * Neighbors go in shapes of their own, so that two that come to touch don't join.
 */
export const rowOfAreas = (room: IFigureRoom, outlines: TVec[][], name: string) => {
	const { pen, inks, accentShare } = room;

	for (const isChosen of [false, true]) {
		for (const odd of [0, 1]) {
			pen.area(
				outlines.filter(
					(_, i) => i % 2 === odd && isLit(i, outlines.length, accentShare) === isChosen,
				),
				isChosen ? inks.accent : inks.ink,
				isChosen ? `${name} in the accent` : name,
			);
		}
	}
};

export const stepsOf = ({ accentShare }: IFigureRoom, amount: number) =>
	accentShare > 0 ? amount : Math.max(Math.round(amount / 5), 1);

/** A smooth sway of a circle, about -1 to 1, that comes back after a turn and after a loop. */
export const swayRound = (random: () => number, lobes: number) => {
	const parts = [
		{ often: lobes, size: 1 },
		{ often: lobes + 1, size: 0.45 },
		{ often: Math.max(lobes - 1, 1), size: 0.35 },
	].map((part) => ({ ...part, from: random() * TAU, laps: random() < 0.5 ? -1 : 1 }));

	return (angle: number, phase: number, time: number) =>
		parts.reduce(
			(sum, { often, size, from, laps }) =>
				sum + size * Math.sin(often * angle + from + phase * often * 0.5 + laps * time * TAU),
			0,
		) / 1.8;
};
