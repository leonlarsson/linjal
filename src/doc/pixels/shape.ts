import type { IBounds } from "#/lib/math";

import { rectShape } from "../makers";
import type { TDoc, TShape } from "../schema";

import type { TSets } from "./block";
import { blocksHere } from "./blockLoader";
import { looksIn } from "./paint";
import {
	colorIdsOf,
	isBlockLayer,
	isPaintLayer,
	MOST_PIXELS_ACROSS,
	newPixels,
	PIXEL_LOOK_LENGTH,
	type TPixels,
} from "./schema";

/** A rectangle with a pixel picture across it. */
export const pixelShape = (pixels: TPixels, box: IBounds, name = "Pixels"): TShape => {
	const shape = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name,
		fill: null,
		pixels,
	});
	return { ...shape, stroke: { ...shape.stroke, enabled: false } };
};

/** The smallest a pixel can be on a page this large for one picture to go across it. */
export const leastPixelSize = (width: number, height: number) =>
	Math.ceil(Math.max(width, height) / MOST_PIXELS_ACROSS);

/** An empty picture across a page, its pixels so many of the page's px large; the last may reach past its edge. */
export const pixelsAcross = (width: number, height: number, pixelSize: number) => {
	const size = Math.max(pixelSize, leastPixelSize(width, height));
	const [across, down] = [Math.ceil(width / size), Math.ceil(height / size)];
	return pixelShape(newPixels(across, down), {
		minX: 0,
		minY: 0,
		maxX: across * size,
		maxY: down * size,
	});
};

/** An empty square picture in the middle of a page, its pixels as large as fit, whole px where they can be. */
export const squareWithin = (width: number, height: number, side: number) => {
	const fits = Math.min(width, height) / side;
	const across = (fits >= 1 ? Math.floor(fits) : fits) * side;
	const [minX, minY] = [Math.round((width - across) / 2), Math.round((height - across) / 2)];
	return pixelShape(newPixels(side, side), {
		minX,
		minY,
		maxX: minX + across,
		maxY: minY + across,
	});
};

/**
 * How large on the page the pixels of a drawing are, when it's pixel pictures that share one grid and
 * nothing else, so it can be exported at so many px a pixel; null for anything else.
 */
export const pixelSizeIn = ({ shapes }: Pick<TDoc, "shapes">): number | null => {
	let size: number | null = null;
	for (const shape of shapes) {
		if (shape.isHidden) {
			continue;
		}
		const { x, y, rotation, scaleX, scaleY } = shape.transform;
		if (!shape.pixels || rotation !== 0 || scaleX !== 1 || scaleY !== 1) {
			return null;
		}
		const [xs, ys] = [shape.points.map((p) => p.x), shape.points.map((p) => p.y)];
		const [left, top] = [Math.min(...xs), Math.min(...ys)];
		const [across, down] = [
			(Math.max(...xs) - left) / shape.pixels.width,
			(Math.max(...ys) - top) / shape.pixels.height,
		];
		const isOnGrid = [(left + x) / across, (top + y) / across].every(
			(at) => Math.abs(at - Math.round(at)) < 1e-6,
		);
		if (Math.abs(across - down) > 1e-6 || !isOnGrid || (size !== null && size !== across)) {
			return null;
		}
		size = across;
	}
	return size !== null && size > 1 ? size : null;
};

/** Whether anything shows of a picture. */
export const isPainted = ({ layers }: TPixels) =>
	layers.some((layer) => isBlockLayer(layer) && !layer.isHidden && layer.blocks.length > 0) ||
	layers.some(
		(layer) =>
			isPaintLayer(layer) &&
			!layer.isHidden &&
			layer.sheets.some(({ paint }) => paint.some(({ looks }) => looks.length > 0)),
	);

/** What in a picture written by hand would be dropped, in words. */
export const problemsInPixels = (pixels: TPixels): string[] => {
	const problems: string[] = [];
	const ids = colorIdsOf({ ...pixels, layers: [] });
	const frames = new Set(pixels.frames.map(({ id }) => id));
	const kit = blocksHere();
	for (const layer of pixels.layers) {
		if (isBlockLayer(layer)) {
			for (const { id, block, version, sets } of layer.blocks) {
				for (const problem of kit?.problemsOfUse({ block, version, sets: sets as TSets }) ?? []) {
					problems.push(`its block "${id}": ${problem}`);
				}
			}
			continue;
		}
		if (!isPaintLayer(layer)) {
			problems.push(`its layer "${layer.id}" is of the kind "${layer.kind}", which isn't drawn.`);
			continue;
		}
		for (const { frameId, paint } of layer.sheets) {
			if (!frames.has(frameId)) {
				problems.push(`its layer "${layer.id}" has a sheet for "${frameId}", which is no frame.`);
			}
			for (const box of paint) {
				const where = `the box at ${box.x}, ${box.y} of its layer "${layer.id}"`;
				const unknown = box.colors.find((id) => !ids.includes(id));
				if (unknown !== undefined) {
					problems.push(`${where} has the color "${unknown}", which is none here: it's gray.`);
				}
				if (box.looks.some((look) => look.length === 0 || look.length > PIXEL_LOOK_LENGTH)) {
					problems.push(`${where} has a look that isn't one to ${PIXEL_LOOK_LENGTH} numbers.`);
				}
				if (!looksIn(box).isWhole) {
					problems.push(
						`${where} is empty from where its "pixels" can't be read: too few of them, or a kind, a look or a distance there is none of.`,
					);
				}
				if (
					box.x < 0 ||
					box.y < 0 ||
					box.x + box.width > pixels.width ||
					box.y + box.height > pixels.height
				) {
					problems.push(`${where} reaches past the picture, and is cut off there.`);
				}
			}
		}
	}
	return problems;
};
