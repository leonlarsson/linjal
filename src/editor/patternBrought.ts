import { keepOnHotReload } from "#/lib/hot";

import type { IPatternPicture } from "./patternLink";

/** A pattern the generator hands to the overprint page, which makes a print round it as it opens. */
export const patternBrought = keepOnHotReload("patternBrought", () => ({
	picture: null as IPatternPicture | null,
}));
