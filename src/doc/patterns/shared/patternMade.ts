import type { TGroup } from "#/doc/schema";
import type { TShape } from "#/doc/schema/shape";
/** The shapes of a pattern, the lowest first, and the group they're in. */
export interface IPatternMade {
	shapes: TShape[];
	groups: TGroup[];
	/** On a tile that repeats, how long some shapes' lines are before they're the same again. */
	lineLengths?: Map<string, number>;
	startsDashesAtCorners?: boolean;
}
