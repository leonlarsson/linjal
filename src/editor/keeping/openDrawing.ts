import type { ISize } from "#/doc/artboard";
import { newDoc } from "#/doc/makers";
import { AnimationSchema } from "#/doc/schema/animation";

import {
	DRAWING_GROUND,
	type IDrawnLine,
	movingShapeOfLine,
	TURN_SECONDS,
} from "../patterns/drawnLines";
import { editor } from "../store/store";

import { startDoc } from "./persistence";

interface IDrawing {
	lines: IDrawnLine[];
	colors: string[];
	/** How large the place they were drawn in is. */
	size: ISize;
	/** How far their picture has turned, in seconds of its turn. */
	seconds: number;
}

/**
 * Opens lines drawn on the start page in the editor, as a shape each, just as they're seen there.
 * They're put on a blank artboard in one undo step, so undoing it leaves the artboard.
 */
export const openDrawing = ({ lines, colors, size, seconds }: IDrawing) =>
	startDoc(
		newDoc({
			name: "Drawing",
			...size,
			animation: AnimationSchema.parse({ duration: TURN_SECONDS }),
			background: { ...newDoc().background, color: DRAWING_GROUND },
		}),
		{
			isFresh: true,
			then: () =>
				editor().commit((doc) => {
					doc.shapes.push(...lines.map((line) => movingShapeOfLine(line, colors, size, seconds)));
				}),
		},
	);
