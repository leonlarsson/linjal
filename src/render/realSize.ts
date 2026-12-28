import { MM_PER_INCH, mmOf, type TPrintUnit } from "#/doc/print/paper";

import { largestInCanvas } from "./exports";

/**
 * How large a picture is out in the world, for the formats that can say so in their file: an SVG,
 * and a PNG, which also has so many pixels to each inch of it.
 */
export interface IRealSize {
	/** `px` says nothing about the world: the picture is as many pixels as it's drawn at. */
	unit: TPrintUnit;
	/** How wide it is; its height follows. */
	inches: number;
	/** How many of a PNG's pixels go to an inch. */
	dotsPerInch: number;
}

/** What print shops ask for, coarsest first: a screen's, a large poster's, and a photo's. */
export const USUAL_DOTS_PER_INCH = [72, 150, 300];
export const MOST_DOTS_PER_INCH = 2400;

const CSS_PIXELS_PER_INCH = 96;

/** As wide as the drawing is on a screen, until someone says otherwise. */
export const startingSizeOf = ({ width }: { width: number }): IRealSize => ({
	unit: "px",
	inches: width / CSS_PIXELS_PER_INCH,
	dotsPerInch: 300,
});

/** How wide it is in its own unit, to a hundredth, as it's shown and as a file says it. */
export const lengthOf = ({ unit, inches }: IRealSize) =>
	Math.round(((inches * MM_PER_INCH) / mmOf(unit, CSS_PIXELS_PER_INCH)) * 100) / 100;

/** The same, the other way round. */
export const inchesOf = (length: number, unit: TPrintUnit) =>
	(length * mmOf(unit, CSS_PIXELS_PER_INCH)) / MM_PER_INCH;

/** The most pixels to an inch a browser can draw a picture of this size with, in whole ones. */
export const mostDotsPerInchOf = (
	{ width, height }: { width: number; height: number },
	inches: number,
) => Math.min(Math.floor(largestInCanvas(width, height) * (width / inches)), MOST_DOTS_PER_INCH);
