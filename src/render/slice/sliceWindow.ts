import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { IDisplayList } from "#/doc/display/drawList";
import { docOfSlice } from "#/doc/slice/docOfSlice";
import { placedSlice } from "#/doc/slice/placedSlice";
import { type TSlice } from "#/doc/slice/sliceSchema";

import { spareCanvas } from "../canvas/context";
import { drawDisplayList } from "../canvas/drawCanvas";
import type { IPrintWindow } from "../overprint/platePicture";

/** The picture without the patterns of pieces that aren't in the window: making those takes longest. */
const seenOf = (slice: TSlice, { x, y, scale, width, height }: IPrintWindow): TSlice => {
	const seen = new Set(
		placedSlice(slice)
			.pieces.filter(({ outline }) => {
				const across = outline.map((place) => place[0] * scale + x);
				const down = outline.map((place) => place[1] * scale + y);

				return (
					Math.max(...across) > 0 &&
					Math.min(...across) < width &&
					Math.max(...down) > 0 &&
					Math.min(...down) < height
				);
			})
			.map(({ piece }) => piece.id),
	);

	return {
		...slice,
		pieces: slice.pieces.map((piece) => (seen.has(piece.id) ? piece : { ...piece, pattern: null })),
	};
};

/** The last one drawn from, since who looks from close by goes on looking round. */
const last: { of: string; list: IDisplayList | null } = { of: "", list: null };

/** What's looked at of a slice drawn from its own shapes, as sharp as an export. */
export const makeSliceWindow = (slice: TSlice, window: IPrintWindow): Promise<ImageBitmap> => {
	const { x, y, scale, width, height } = window;
	const canvas = spareCanvas();
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");

	if (!context) {
		throw new Error("There's no canvas to draw it on.");
	}

	const seen = seenOf(slice, window);
	const of = JSON.stringify(seen);
	const list = last.of === of && last.list ? last.list : buildDisplayList(docOfSlice(seen), 0);
	last.of = of;
	last.list = list;
	drawDisplayList(context, list, [scale, 0, 0, scale, x, y], { clipsToArtboard: true });

	return createImageBitmap(canvas);
};
