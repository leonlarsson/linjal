import { clamp, lerp } from "#/lib/math";

/**
 * Where the parts of a guilloche lie in a picture of any shape. They're placed along its longer
 * side and across its shorter one, so what's composed for a wide picture stands on end in a tall
 * one, and what's near an end stays as near it: a rosette in a corner is in the corner of every
 * picture. Everything's measured by the shorter side.
 */

interface ISize {
	width: number;
	height: number;
}

export interface IPlace {
	x: number;
	y: number;
}

/** The shape places are given in, wide by tall. */
const COMPOSED_FOR = 16 / 9;

/** How far from either end nothing moves as the picture gets longer or shorter, in shorter sides. */
const HELD_AT_ENDS = 0.25;

/** How a style takes to a picture shorter than it's composed for. */
interface IFitting {
	/** How large its parts still are in a square one. */
	least: number;
	/** They're spread evenly from end to end, whatever is near one. */
	isSpread?: boolean;
	/** They're as much wider or narrower as the picture is longer or shorter: bands side by side. */
	fillsUp?: boolean;
	/** They lie as much nearer its middle line as they're smaller, so what bends does so as gently. */
	isFlattened?: boolean;
}
const FITTINGS: Record<string, IFitting> = {
	banknote: { least: 0.82 },
	lace: { least: 0.84, isSpread: true },
	waves: { least: 0.62, isSpread: true, isFlattened: true },
	friezes: { least: 1, isSpread: true, fillsUp: true },
};
const PLAIN: IFitting = { least: 1 };
const fittingOf = (variant: string) => FITTINGS[variant] ?? PLAIN;

export const isTall = ({ width, height }: ISize) => height > width;

const longOf = ({ width, height }: ISize) => Math.max(width, height) / Math.min(width, height);

/** How large what's placed is drawn in a picture of a size, beside what it's set to. */
export const fitOf = (variant: string, size: ISize) => {
	const { least, fillsUp } = fittingOf(variant);

	return fillsUp
		? longOf(size) / COMPOSED_FOR
		: lerp(least, 1, clamp((longOf(size) - 1) / (COMPOSED_FOR - 1), 0, 1));
};

/** How far along the picture a share of it is, in shorter sides. */
export const alongOf = (variant: string, x: number, size: ISize) => {
	const long = longOf(size);
	const wanted = x * COMPOSED_FOR;

	if (fittingOf(variant).isSpread) {
		return x * long;
	}

	const end = COMPOSED_FOR - HELD_AT_ENDS;

	if (wanted <= HELD_AT_ENDS) {
		return wanted;
	}

	return wanted >= end
		? long - (COMPOSED_FOR - wanted)
		: HELD_AT_ENDS + ((wanted - HELD_AT_ENDS) * (long - 2 * HELD_AT_ENDS)) / (end - HELD_AT_ENDS);
};

/** The other way round: what share is so far along it. */
const shareAlong = (variant: string, along: number, size: ISize) => {
	const long = longOf(size);

	if (fittingOf(variant).isSpread) {
		return along / long;
	}

	const end = COMPOSED_FOR - HELD_AT_ENDS;
	const wanted =
		along <= HELD_AT_ENDS
			? along
			: along >= long - HELD_AT_ENDS
				? COMPOSED_FOR - (long - along)
				: HELD_AT_ENDS +
					((along - HELD_AT_ENDS) * (end - HELD_AT_ENDS)) / (long - 2 * HELD_AT_ENDS);

	return wanted / COMPOSED_FOR;
};

/** How far across the picture a share of it is, in shorter sides. */
export const acrossOf = (variant: string, y: number, size: ISize) =>
	fittingOf(variant).isFlattened ? 0.5 + (y - 0.5) * fitOf(variant, size) : y;

/** Where a part's place is in a picture, as shares of the way across and down it. */
export const placeIn = (variant: string, { x, y }: IPlace, size: ISize): IPlace => {
	const along = alongOf(variant, x, size) / longOf(size);
	const across = acrossOf(variant, y, size);

	return isTall(size) ? { x: across, y: along } : { x: along, y: across };
};

/** The place a part is given to be there. */
export const placeFrom = (variant: string, { x, y }: IPlace, size: ISize): IPlace => {
	const [along, across] = isTall(size) ? [y, x] : [x, y];

	return {
		x: shareAlong(variant, along * longOf(size), size),
		y: fittingOf(variant).isFlattened ? 0.5 + (across - 0.5) / fitOf(variant, size) : across,
	};
};
