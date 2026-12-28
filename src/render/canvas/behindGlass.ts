import { type IDisplayList, type IDrawGroup } from "#/doc/display/drawList";
import { clearOf, type IGlassPane } from "#/doc/finishes/finishGlass";
import { multiply, scaleOf, type TMatrix } from "#/lib/math";

import { canvasOf, type IRect, spareCanvas, type TContext } from "./context";
import { isSameView, KEPT_PIXELS_EACH } from "./keptLayers";
import { type ILayer } from "./layers";

/**
 * What was last drawn to be seen through glass, by how deep that is: a pattern behind glass that's
 * being set, or that moves by itself, is drawn once, and only the glass again and again.
 */
interface IBehindGlass {
	groups: IDrawGroup[];
	view: TMatrix;
	rect: IRect;
	layer: ILayer;
}

const lastBehind = new Map<number, IBehindGlass>();

const isSameRect = (one: IRect, other: IRect) =>
	one.x === other.x &&
	one.y === other.y &&
	one.width === other.width &&
	one.height === other.height;

/** Whether two groups draw the same behind glass at a depth: outlines go by which they are, never by all in them. */
const isDrawnAlike = (one: IDrawGroup, other: IDrawGroup, depth: number) => {
	if (one === other) {
		return true;
	}

	if (
		one.items.length !== other.items.length ||
		one.opacity !== other.opacity ||
		one.blend !== other.blend ||
		one.clips?.length !== other.clips?.length ||
		one.items.some(
			({ path, clip }, i) => path !== other.items[i].path || clip !== other.items[i].clip,
		) ||
		one.clips?.some((clip, i) => clip !== other.clips?.[i])
	) {
		return false;
	}

	const restOf = ({ items, glow, layers }: IDrawGroup) =>
		JSON.stringify([
			glow,
			layers?.slice(depth + 1),
			items.map(({ path: _, clip: __, ...rest }) => rest),
		]);

	return restOf(one) === restOf(other);
};

const isKeptBehind = (groups: IDrawGroup[], depth: number, view: TMatrix) => {
	const last = lastBehind.get(depth);

	return (
		!!last &&
		isSameView(last.view, view) &&
		last.groups.length === groups.length &&
		groups.every((group, i) => isDrawnAlike(group, last.groups[i], depth))
	);
};

/** The canvas that what's behind glass goes on, and whether it's there already; null for a large one. */
export const behindGlassOf = (groups: IDrawGroup[], depth: number, rect: IRect, view: TMatrix) => {
	const [width, height] = [Math.ceil(rect.width), Math.ceil(rect.height)];
	const last = lastBehind.get(depth);

	if (width * height > KEPT_PIXELS_EACH) {
		return null;
	}

	if (last && isSameRect(last.rect, rect) && isKeptBehind(groups, depth, view)) {
		last.groups = groups;

		return { layer: last.layer, isDrawn: true };
	}

	let layer = last?.layer;

	if (!layer || layer.canvas.width !== width || layer.canvas.height !== height) {
		if (layer) {
			layer.canvas.width = 0;
			layer.canvas.height = 0;
		}

		layer = canvasOf(width, height) ?? undefined;
	}

	if (!layer) {
		lastBehind.delete(depth);

		return null;
	}

	lastBehind.set(depth, { groups, view, rect, layer });

	return { layer, isDrawn: false };
};

export const scaledRect = ({ x, y, width, height }: IRect, by: number): IRect => ({
	x: x * by,
	y: y * by,
	width: width * by,
	height: height * by,
});

/** Keeps what's drawn to where the glass isn't, and a pixel in under its edge. */
export const clipBesideGlass = (ctx: TContext, glass: IGlassPane, view: TMatrix) => {
	const under = 1 / scaleOf(view);
	const { minY, maxY } = glass.bounds;
	ctx.setTransform(...multiply(view, glass.matrix));
	ctx.beginPath();

	for (const [from, to] of clearOf(glass)) {
		ctx.rect(from - under, minY, to - from + under * 2, maxY - minY);
	}

	ctx.clip();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
};

/** Whether all that's changed since a list was last drawn there is the glass in front of it. */
export const isOnlyGlassNew = ({ groups }: IDisplayList, view: TMatrix) => {
	const from = groups.findIndex(({ layers }) => layers?.[0]?.glass);

	if (from < 0) {
		return false;
	}

	const id = groups[from].layers?.[0]?.id;
	const behind = groups.filter(({ layers }) => layers?.[0]?.id === id);

	return behind.length > groups.length / 2 && isKeptBehind(behind, 0, view);
};

let smallForGlass: HTMLCanvasElement | null = null;

export const glassSmall = () => {
	smallForGlass ??= spareCanvas();

	return smallForGlass;
};

/** Which of the spare canvases glass draws on by the way. */
export const GLASS_USES = { seen: 5, blurred: 6, tinted: 7, through: 8, whole: 9 };
