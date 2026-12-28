import { type IDrawGroup, type IDrawItem, MITER_LIMIT } from "#/doc/display/drawList";
import { type TPath } from "#/doc/geometry/path";
import { multiply, scaleOf, type TMatrix } from "#/lib/math";

import { type TContext } from "./context";
import { isOpaque, styleOf } from "./fillStyles";
import { drawPicture, drawPixelPicture, type IPicturedItem } from "./pixelPictures";
import { clipTo, keptPathOf, rowPartsOf, trace } from "./tracePaths";

/**
 * How wide the hairline that closes the gap between two surfaces is, in pixels: wide enough
 * to cover the pixel a shared edge runs through wherever in it the edge lies.
 */
const SEAM_WIDTH = 1.5;

/** Whether a hairline of an item's own paint goes under it and its neighbours. */
const hasSeam = (item: IDrawItem) =>
	!!item.fill?.hasSeam && !item.stroke && !item.clip && isOpaque(item.fill.paint);

/** An item's outline as a hairline of its own paint. */
const drawSeam = (ctx: TContext, item: IDrawItem, view: TMatrix) => {
	if (!item.fill) {
		return;
	}

	const matrix = multiply(view, item.matrix);
	ctx.setTransform(...matrix);
	trace(ctx, item.path);
	ctx.strokeStyle = styleOf(ctx, item.fill.paint);
	ctx.lineWidth = SEAM_WIDTH / (scaleOf(matrix) || 1);
	ctx.lineCap = "butt";
	ctx.lineJoin = "round";
	ctx.setLineDash([]);
	ctx.stroke();
};

/** Whether a path is level rows that touch: lines apart from each other would only get bolder. */
const hasRowsThatMeet = ([first]: TPath) => first?.[0] === "R" && first[2];

/**
 * Whether a group is pixel art's rows and nothing else, each now less than a pixel tall. `depth` is
 * how many of the groups drawn as one that it's in are being drawn already.
 */
export const hasSmallRows = (
	{ items, glow, opacity, blend, clips, layers }: IDrawGroup,
	view: TMatrix,
	depth: number,
) => {
	const stroke = items[0]?.stroke;

	return (
		items.length === 1 &&
		!!stroke &&
		stroke.cap === "butt" &&
		!stroke.dash &&
		!items[0].fill &&
		!glow &&
		opacity === 1 &&
		blend === "normal" &&
		!clips?.length &&
		(layers?.length ?? 0) <= depth &&
		stroke.width * scaleOf(multiply(view, items[0].matrix)) < 1 - 1e-6 &&
		isOpaque(stroke.paint) &&
		hasRowsThatMeet(items[0].path)
	);
};

/** How much taller rows are drawn under themselves where they're small, in pixels. */
const ROW_OVERLAP = 1;

/** A group of small rows as it goes under itself: each row reaching under the ones beside it. */
export const withTallerRows = (group: IDrawGroup, view: TMatrix): IDrawGroup => ({
	...group,
	items: group.items.map((item) => ({
		...item,
		stroke: item.stroke && {
			...item.stroke,
			width: item.stroke.width + ROW_OVERLAP / (scaleOf(multiply(view, item.matrix)) || 1),
		},
	})),
});

/**
 * Draws items in order. Surfaces that share an edge would show what's under them along it,
 * since each is smoothed at its edge by itself: so a run of them first gets every outline as
 * a hairline of its own paint, and then the fills go over those. An edge between two colours
 * is then a blend of the two, where it lies, and one between two of a colour isn't seen.
 */
export const drawItems = (ctx: TContext, items: IDrawItem[], view: TMatrix) => {
	// One save round them all: each item sets all it draws with, so only one with a clip
	// needs its own (a pattern's thousands of cells would otherwise save and restore each).
	ctx.save();

	for (let at = 0; at < items.length; ) {
		let end = at;

		while (end < items.length && hasSeam(items[end])) {
			end++;
		}

		for (const item of items.slice(at, end)) {
			drawSeam(ctx, item, view);
		}

		for (const item of items.slice(at, Math.max(end, at + 1))) {
			drawItem(ctx, item, view, true);
		}

		at = Math.max(end, at + 1);
	}

	ctx.restore();
};

/** Draws one item; `isSaved` when the caller saved the context round it and items like it. */
export const drawItem = (ctx: TContext, item: IPicturedItem, view: TMatrix, isSaved = false) => {
	const matrix = multiply(view, item.matrix);

	if (item.picture) {
		ctx.save();
		drawPicture(ctx, item.picture, matrix);
		ctx.restore();

		return;
	}

	const savesOwn = !isSaved || item.clip !== undefined;

	if (savesOwn) {
		ctx.save();
	}

	ctx.setTransform(...matrix);

	if (item.clip) {
		clipTo(ctx, item.clip);
	}

	const kept = keptPathOf(item.path, scaleOf(matrix));

	if (!kept) {
		trace(ctx, item.path);
	}

	if (item.fill?.paint.kind === "pixels") {
		drawPixelPicture(ctx, item.fill.paint, item.path);
	} else if (item.fill) {
		const style = styleOf(ctx, item.fill.paint);
		ctx.fillStyle = style;
		const rule = item.fill.isNonzero ? "nonzero" : "evenodd";

		if (kept) {
			ctx.fill(kept, rule);
		} else {
			ctx.fill(rule);
		}
	}

	if (item.stroke) {
		const { paint, width, cap, join, dash, dashOffset } = item.stroke;
		ctx.strokeStyle = styleOf(ctx, paint);
		ctx.lineWidth = width;
		ctx.lineCap = cap;
		ctx.lineJoin = join;
		ctx.miterLimit = MITER_LIMIT;
		ctx.setLineDash(dash ?? []);
		ctx.lineDashOffset = dashOffset;
		const isTurned = Math.abs(matrix[1]) > 1e-9 || Math.abs(matrix[2]) > 1e-9;
		// Parts drawn one by one would show where they lie over each other if they blended.
		const isPlain = ctx.globalAlpha === 1 && ctx.globalCompositeOperation === "source-over";
		const parts = isTurned && !dash && isPlain && isOpaque(paint) ? rowPartsOf(item.path) : null;

		if (parts) {
			for (const part of parts) {
				ctx.stroke(part);
			}
		} else if (kept) {
			ctx.stroke(kept);
		} else {
			ctx.stroke();
		}
	}

	if (savesOwn) {
		ctx.restore();
	}
};
