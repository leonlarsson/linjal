import "opentype.js";

/** What `toPathData()` takes besides a number of decimals, which its types leave out. */
declare module "opentype.js" {
	interface Path {
		toPathData(options: { decimalPlaces: number; flipY: boolean; optimize: boolean }): string;
	}
}
