import { newShape } from "#/doc/makers";
import type { TShape } from "#/doc/schema/shape";

let plainShape: TShape | null = null;

/**
 * A shape as they all start, for what makes hundreds: read through the schema once.
 * Made when it's first asked for, since nothing with an id may be made as code loads.
 */
export const plainShapeOf = () => {
	plainShape ??= newShape({ fill: null });

	return plainShape;
};
