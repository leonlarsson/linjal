import { type IDrawGroup, type IDrawLayer, type IPrint } from "#/doc/display/drawList";
import {
	applyMatrix,
	boundsOf,
	invert,
	multiply,
	scaleOf,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { type IRect, type TContext } from "./context";
import { BLUR_REACH, clipItem, layerOf, reachOf } from "./layers";

/** This many rows of a picture are printed at a time: a large one's pixels all at once take too much. */
const ROWS_PRINTED = 512;

/** Whether a print only keeps so much of each of its colors, which the canvas does without reading a pixel. */
const isTint = ({ curves }: IPrint) =>
	curves.every((curve) => curve.length === 2 && curve[0] === 0);

/**
 * The view a picture is drawn in for its prints. Those that only part its colors have it where the
 * middle one lies, which is then put down as it was drawn, as sharp as the picture by itself.
 */
export const viewForPrints = (prints: IPrint[], view: TMatrix) =>
	prints.every(isTint) ? multiply(view, prints[Math.floor(prints.length / 2)].matrix) : view;

export const isRead = ({ prints }: IDrawLayer) => !!prints && !prints.every(isTint);

/** Puts what's drawn at the corner of `source` down once for each print, its colors brought out by it. */
export const drawPrints = (
	ctx: TContext,
	prints: IPrint[],
	source: HTMLCanvasElement,
	rect: IRect,
	view: TMatrix,
	drawnAt: TMatrix,
) => {
	const spare = layerOf(4, rect.width, rect.height);

	if (!spare) {
		return;
	}

	const [width, height] = [Math.ceil(rect.width), Math.ceil(rect.height)];
	const put = (matrix: TMatrix) => {
		ctx.setTransform(...multiply(multiply(view, matrix), invert(drawnAt)));
		ctx.imageSmoothingEnabled = true;
		ctx.drawImage(spare.canvas, 0, 0, width, height, rect.x, rect.y, width, height);
	};

	if (prints.every(isTint)) {
		for (const { matrix, curves } of prints) {
			const [r, g, b] = curves.map(([, share]) => share * 255);
			spare.ctx.setTransform(1, 0, 0, 1, 0, 0);
			spare.ctx.clearRect(0, 0, width, height);
			spare.ctx.drawImage(source, 0, 0, width, height, 0, 0, width, height);
			spare.ctx.globalCompositeOperation = "multiply";
			spare.ctx.fillStyle = `rgb(${r} ${g} ${b})`;
			spare.ctx.fillRect(0, 0, width, height);
			// The fill took what's see-through too.
			spare.ctx.globalCompositeOperation = "destination-in";
			spare.ctx.drawImage(source, 0, 0, width, height, 0, 0, width, height);
			spare.ctx.globalCompositeOperation = "source-over";
			put(matrix);
		}

		return;
	}

	const from = source.getContext("2d", { willReadFrequently: true });

	if (!from) {
		return;
	}

	const tables = prints.map(({ curves }) => curves.map(tableOf));
	prints.forEach(({ matrix }, k) => {
		const [reds, greens, blues] = tables[k];

		for (let top = 0; top < height; top += ROWS_PRINTED) {
			const image = from.getImageData(0, top, width, Math.min(ROWS_PRINTED, height - top));
			const { data } = image;

			for (let i = 0; i < data.length; i += 4) {
				data[i] = reds[data[i]];
				data[i + 1] = greens[data[i + 1]];
				data[i + 2] = blues[data[i + 2]];
			}

			spare.ctx.putImageData(image, 0, top);
		}

		put(matrix);
	});
};

/** What each of the 256 values a channel has becomes by a curve. */
const tableOf = (values: number[]) =>
	Uint8ClampedArray.from({ length: 256 }, (_, i) => {
		const at = (i / 255) * (values.length - 1);
		const below = Math.min(Math.floor(at), values.length - 2);

		return (values[below] + (values[below + 1] - values[below]) * (at - below)) * 255;
	});

/**
 * The part of a picture that its prints show of it, where all of them are seen in `seen`: more than
 * that is no use, and prints far out of place would ask for a canvas larger than there can be.
 */
const readByPrints = (prints: IPrint[], seen: IRect, view: TMatrix, drawnAt: TMatrix): IRect => {
	const { x, y, width, height } = seen;
	const corners: TVec[] = [
		[x, y],
		[x + width, y],
		[x + width, y + height],
		[x, y + height],
	];
	const { minX, minY, maxX, maxY } = boundsOf(
		prints.flatMap(({ matrix }) => {
			const toSource = multiply(drawnAt, invert(multiply(view, matrix)));

			return corners.map((corner) => applyMatrix(toSource, corner));
		}),
	);
	const [left, top] = [Math.floor(minX) - 1, Math.floor(minY) - 1];

	return { x: left, y: top, width: Math.ceil(maxX) + 1 - left, height: Math.ceil(maxY) + 1 - top };
};

/**
 * The part of a canvas a group drawn as one takes: what its shapes reach, or its own clips where
 * it has any. One that's blurred is drawn that much further out, on the canvas or off it, so
 * what's just out of sight still blurs into what's in it.
 */
export const placeOfLayer = (
	ctx: TContext,
	layer: IDrawLayer,
	groups: IDrawGroup[],
	view: TMatrix,
	drawnAt: TMatrix,
): IRect | null => {
	const out = Math.ceil(
		((layer.blur ?? 0) / 2) * scaleOf(view) * BLUR_REACH +
			(layer.glass ? (layer.glass.reach + layer.glass.blur * 1.5) * scaleOf(view) + 2 : 0),
	);
	const { width, height } = ctx.canvas;
	const reaches = layer.clips
		? [
				reachOf(
					{ items: layer.clips.map(clipItem), glow: null } as unknown as IDrawGroup,
					view,
					0,
					0,
					true,
				),
			]
		: groups.map((group) => reachOf(group, view, width, height, out > 0));
	let [left, top] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
	let [right, bottom] = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];

	for (const reach of reaches) {
		if (reach) {
			left = Math.min(left, reach.x - out);
			top = Math.min(top, reach.y - out);
			right = Math.max(right, reach.x + reach.width + out);
			bottom = Math.max(bottom, reach.y + reach.height + out);
		}
	}

	left = Math.max(left, -out);
	top = Math.max(top, -out);
	right = Math.min(right, width + out);
	bottom = Math.min(bottom, height + out);

	if (right <= left || bottom <= top) {
		return null;
	}

	const seen = { x: left, y: top, width: right - left, height: bottom - top };

	return layer.prints ? readByPrints(layer.prints, seen, view, drawnAt) : seen;
};
