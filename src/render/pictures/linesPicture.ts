import type { ISize } from "#/doc/artboard";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { newDoc } from "#/doc/makers";
import { type IDrawnLine, shapeOfLine } from "#/editor/patterns/drawnLines";

import { renderToCanvas } from "../canvas/drawCanvas";

/** Lines drawn on the start page, to be made a picture of: glow and all, as the editor draws them. */
export interface ILinesRequest {
	id: number;
	lines: IDrawnLine[];
	colors: string[];
	/** The place they're drawn in. */
	size: ISize;
	/** The side of the square round its middle the picture is of, large enough to turn in. */
	side: number;
	/** Pixels of the picture to one of the page's. */
	ratio: number;
}

export const linesPicture = ({ lines, colors, size, side, ratio }: ILinesRequest) => {
	const doc = newDoc({ width: side, height: side });
	doc.background.isTransparent = true;
	doc.shapes = lines.map((line) => {
		const shape = shapeOfLine(line, colors, size);
		const [x, y] = [(side - size.width) / 2, (side - size.height) / 2];

		return { ...shape, transform: { ...shape.transform, x, y } };
	});

	return renderToCanvas(buildDisplayList(doc, 0), ratio);
};
