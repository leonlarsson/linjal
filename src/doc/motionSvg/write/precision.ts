/** How far from where it is something may be drawn, in px of the document: a share of its size. */
export const toleranceFor = (width: number, height: number) =>
	Math.min(Math.max(width, height) / 8000, 0.12);

/** How far off a color's channels may be, of 255. */
export const COLOR_TOLERANCE = 1.5;

/** How far off a share may be: how see-through something is, where a stop lies. */
export const SHARE_TOLERANCE = 0.005;

/** How many decimals say a length well enough where it may be off by `tolerance`. */
export const decimalsFor = (tolerance: number) =>
	Math.min(Math.max(Math.ceil(-Math.log10(tolerance * 1.001)), 0), 6);

export const pathDecimalsFor = (tolerance: number) =>
	Math.min(Math.max(Math.ceil(-Math.log10(tolerance * 1.6)), 0), 6);

export const FITTED = 0.6;
