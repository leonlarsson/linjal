import { isDrawnAnew } from "../finishes/finishSettings";
import { pathOfGroup } from "../groups";
import { PATTERN_KINDS } from "../patterns/kinds/kinds";
import type { TDoc } from "../schema";

const KINDS_AS_PICTURES = new Set(
	PATTERN_KINDS.filter((kind) => kind.hidesSvg).map((kind) => kind.id),
);

/**
 * Whether an SVG of a document would only hold a picture, so there's none to offer.
 * That's so when all in it is patterns that say so (`hidesSvg`), and no finish draws them anew.
 */
export const hidesSvg = (doc: TDoc) => {
	const shown = doc.shapes.filter((shape) => !shape.isHidden);

	return (
		shown.length > 0 &&
		!isDrawnAnew(doc) &&
		shown.every(
			(shape) =>
				shape.finish ||
				pathOfGroup(doc, shape.groupId).some(
					({ pattern }) => pattern && KINDS_AS_PICTURES.has(pattern.kind),
				),
		)
	);
};
