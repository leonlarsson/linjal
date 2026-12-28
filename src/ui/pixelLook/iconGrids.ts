/**
 * How many pixels a side the icons of the pixel look are drawn on, the largest first: odd.
 * So each has a pixel in its middle.
 * `scripts/bake-pixel-look.mjs` writes `icons.json` by them.
 */
export const ICON_GRIDS = [15, 13, 11, 9] as const;
