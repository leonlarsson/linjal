import { mixColors, shade } from "#/lib/color";
import { hashToUnit } from "#/lib/math";

import type { TMidCenturyCut, TMidCenturyPiece } from "./midCenturySchema";

/**
 * Which color everything takes, told by its number in the pattern's colors alone.
 * So a color set never changes what goes with what, and colors that turn never flip.
 */

export interface IDealtColors {
	/** The color behind, before the first cut and past each. */
	grounds: number[];
	/** Each piece's bands, from the outermost in. */
	bands: number[][];
	/** What shows where two bands cross. */
	crossing: (
		front: [number, number],
		behind: [number, number],
		over: number,
		under: number,
	) => number;
	/** What's seen in place of a color that lies on ground of its own. */
	instead: (color: number) => number;
}

/** The one of so many colors that suits best: the lowest penalty, with a throw between equals. */
const bestOf = (
	count: number,
	throwOf: (color: number) => number,
	penalty: (color: number) => number,
) => {
	let [best, least] = [0, Number.POSITIVE_INFINITY];

	for (let color = 0; color < count; color++) {
		const cost = throwOf(color) + penalty(color);

		if (cost < least) {
			[best, least] = [color, cost];
		}
	}

	return best;
};

interface IDealt {
	pieces: Pick<TMidCenturyPiece, "id" | "colorNumber">[];
	bandCounts: number[];
	cuts: Pick<TMidCenturyCut, "id" | "colorNumber">[];
	/** Which of the grounds each piece's middle lies on. */
	groundOf: number[];
	seed: number;
}

export const dealtColors = (
	{ pieces, bandCounts, cuts, groundOf, seed }: IDealt,
	count: number,
): IDealtColors => {
	const throwOf = (what: string) => (color: number) => hashToUnit(`${seed} ${what} ${color}`);
	const own = (number: number) => (number > 0 ? (number - 1) % count : null);
	const grounds = [0];

	for (const cut of cuts) {
		grounds.push(
			own(cut.colorNumber) ??
				bestOf(count, throwOf(`cut ${cut.id}`), (color) => (grounds.includes(color) ? 4 : 0)),
		);
	}

	const used = new Array<number>(count).fill(0);
	const bands: number[][] = [];
	pieces.forEach((piece, i) => {
		const all: number[] = [];
		const near = [bands[i - 1] ?? [], bands[i - 2] ?? []];

		for (let band = 0; band < bandCounts[i]; band++) {
			const color =
				(band === 0 ? own(piece.colorNumber) : null) ??
				bestOf(count, throwOf(`${piece.id} ${band}`), (one) => {
					const before = all.at(-1) === one ? 100 : 0;
					const behind =
						band > 0 ? 0 : grounds[groundOf[i]] === one ? 8 : grounds.includes(one) ? 1.5 : 0;
					const beside = near[0].includes(one) ? 1.6 : near[1].includes(one) ? 0.5 : 0;

					return before + behind + beside + used[one] * 0.45 + (all.includes(one) ? 0.6 : 0);
				});
			all.push(color);
			used[color] += band === 0 ? 1 : 0.5;
		}

		bands.push(all);
	});

	return {
		grounds,
		bands,
		instead: (color) => grounds.find((one) => one !== color) ?? (color + 1) % count,
		crossing: ([front], [behind, behindBand], a, b) => {
			const what = `${pieces[front].id} ${pieces[behind].id} ${behindBand}`;

			return bestOf(
				count,
				throwOf(what),
				(one) => (one === a ? 100 : 0) + (one === b ? 50 : 0) + (grounds.includes(one) ? 0.7 : 0),
			);
		},
	};
};

/** What two flat colors make where one is printed over the other. */
export const blended = (front: string, behind: string) =>
	shade(mixColors(front, behind, 0.5), -0.12);
