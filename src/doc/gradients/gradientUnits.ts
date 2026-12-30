import type { TVec } from "#/lib/math";

/**
 * How many pixels one unit of a gradient's own is in a picture of a size.
 * It goes by how much picture there is, not by its height.
 * So a tall one and a wide one show about as much of the same shape.
 */
export const unitsOf = (width: number, height: number) => Math.sqrt(width * height) / 2.6;

/** A place in a picture (px from its corner, down) as a gradient has it: from its middle, and up. */
export const placeIn = (width: number, height: number, [x, y]: TVec): TVec => {
	const unit = unitsOf(width, height);

	return [(x - width / 2) / unit, (height / 2 - y) / unit];
};

/** The other way round. */
export const pixelsOf = (width: number, height: number, [x, y]: TVec): TVec => {
	const unit = unitsOf(width, height);

	return [width / 2 + x * unit, height / 2 - y * unit];
};
