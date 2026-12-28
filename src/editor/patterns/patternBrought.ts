import { keepOnHotReload } from "#/lib/hot";

import type { IPatternPicture } from "./patternLink";

/** A pattern the generator hands to Overprint, Explore or Slice, which start from it as they open. */
export const patternBrought = keepOnHotReload("patternBrought", () => ({
	picture: null as IPatternPicture | null,
}));
