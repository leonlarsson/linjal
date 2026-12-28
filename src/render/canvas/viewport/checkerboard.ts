import type { IView } from "#/editor/store/store";

/** Squares behind the artwork that show where its background is see-through. */
export const drawCheckerboard = (
	ctx: CanvasRenderingContext2D,
	view: IView,
	width: number,
	height: number,
) => {
	const cell = 8;
	const x0 = view.x;
	const y0 = view.y;
	const w = width * view.zoom;
	const h = height * view.zoom;
	ctx.save();
	ctx.beginPath();
	ctx.rect(x0, y0, w, h);
	ctx.clip();
	ctx.fillStyle = "#14171c";
	ctx.fillRect(x0, y0, w, h);
	ctx.fillStyle = "#1c2027";

	for (let row = 0; row * cell < h; row++) {
		for (let column = row % 2; column * cell < w; column += 2) {
			ctx.fillRect(x0 + column * cell, y0 + row * cell, cell, cell);
		}
	}

	ctx.restore();
};
