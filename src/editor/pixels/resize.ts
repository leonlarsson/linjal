import { withArtboard } from "#/doc/artboard";
import { boxOfPicture, fillsArtboard } from "#/doc/pixels/picture/resize";
import type { TDoc } from "#/doc/schema";

import { fitArtboardIfLost } from "../canvas/view";
import { cornerOf, useEditor } from "../store/store";

import { selectMask } from "./mask";
import type { TPixelShape } from "./pictures";

/**
 * Puts a picture that has been given another size in the document, as one step.
 * One that lay over the whole artboard takes the artboard with it.
 * So a sprite's file is still the sprite and nothing else.
 */
export const putResized = (before: TPixelShape, after: TPixelShape) => {
	const { doc, commit } = useEditor.getState();
	const withIt: TDoc = {
		...doc,
		shapes: doc.shapes.map((shape) => (shape.id === before.id ? after : shape)),
	};
	selectMask(before, null);

	if (!fillsArtboard(before, doc)) {
		commit((draft) => {
			draft.shapes = withIt.shapes;
		});

		return;
	}

	const { minX, minY, width, height } = boxOfPicture(after);
	const { doc: next } = withArtboard(withIt, {
		minX,
		minY,
		maxX: minX + width,
		maxY: minY + height,
	});
	const [x, y] = cornerOf(doc);
	commit((draft) => void Object.assign(draft, next), { corner: [x + minX, y + minY] });
	fitArtboardIfLost();
};
