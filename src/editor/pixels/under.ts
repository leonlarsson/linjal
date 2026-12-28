import { drawPixels, type IDrawnPixels, NOTHING, newDrawnPixels } from "#/doc/pixels/draw";
import type { IPixelBox } from "#/doc/pixels/paint";
import { isBlockLayer, isPaintLayer, type TPixelLayer, type TPixels } from "#/doc/pixels/schema";
import type { IPixelTool, TSpot } from "#/doc/pixels/tools";

import { layerInHand } from "./pictures";

/**
 * What a tool that works on what's there works on. That's the layer in hand where it has something, and
 * else the blocks one sees there: what's done to one is painted on it (`blockPaint.ts`), or where it can be
 * turned, on a layer right over its own, so what stands in front stays in front.
 */

const countIn = ({ at, width }: IDrawnPixels, { left, top, right, bottom }: IPixelBox) => {
	let count = 0;

	for (let y = top; y < bottom; y++) {
		for (let x = left; x < right; x++) {
			count += at[y * width + x] === NOTHING ? 0 : 1;
		}
	}

	return count;
};

const boxRound = ({ width, height }: TPixels, [x, y]: TSpot, size: number): IPixelBox | null => {
	const half = Math.max(Math.floor(size / 2), 1);
	const box = {
		left: Math.max(x - half, 0),
		top: Math.max(y - half, 0),
		right: Math.min(x + half + 1, width),
		bottom: Math.min(y + half + 1, height),
	};

	return box.left < box.right && box.top < box.bottom ? box : null;
};

/** Where a tool is pressed, and how much round there it works on. */
export interface IPress {
	spot: TSpot;
	size: number;
	frameId: string;
}

/**
 * The front layer that has something right where one presses, however thin that is (a lamp post before
 * a wood), or else fills at least a third of what's round it; null when none does.
 */
export const layerSeenIn = (pixels: TPixels, { spot, size, frameId }: IPress) => {
	const wide = boxRound(pixels, spot, size);
	const near = boxRound(pixels, spot, 1);

	if (!wide || !near) {
		return null;
	}

	const into = newDrawnPixels(pixels.width, pixels.height);
	const shown = pixels.layers.filter(({ isHidden }) => !isHidden).reverse();
	const frontIn = (box: IPixelBox, least: number) =>
		shown.find(({ id }) => {
			drawPixels(pixels, { layerId: id, frameId, box, into });

			return countIn(into, box) >= least;
		});
	const third = ((wide.right - wide.left) * (wide.bottom - wide.top)) / 3;

	return frontIn(near, 1) ?? frontIn(wide, third) ?? null;
};

/** The layer a tool pressed at a spot works on; one of blocks may be painted on over it, or on a block itself. */
export const layerToWorkOn = (
	pixels: TPixels,
	layerId: string | null,
	{ spot, size, frameId }: IPress,
) => {
	const inHand = layerInHand(pixels, layerId);
	const box = boxRound(pixels, spot, size);

	if (box && inHand) {
		const own = isPaintLayer(inHand)
			? countIn(drawPixels(pixels, { layerId: inHand.id, frameId, box }), box)
			: 0;
		const seen = own === 0 ? layerSeenIn(pixels, { spot, size, frameId }) : null;

		if (seen && isBlockLayer(seen)) {
			return seen;
		}
	}

	return inHand;
};

/** What such a tool sees: the layer it paints on, and the blocks right under it. */
export const seenUnder = (pixels: TPixels, layer: TPixelLayer, frameId: string): IDrawnPixels => {
	const own = drawPixels(pixels, { layerId: layer.id, frameId });
	const below = pixels.layers[pixels.layers.findIndex(({ id }) => id === layer.id) - 1];

	if (!below || below.isHidden || !isBlockLayer(below)) {
		return own;
	}

	const both = drawPixels(pixels, { layerId: below.id, frameId });
	own.at.forEach((value, i) => {
		if (value !== NOTHING) {
			both.at[i] = value;
		}
	});

	return both;
};

/** Why such a tool did nothing at a spot, in two parts for a message. */
export const whyNothingAt = (
	pixels: TPixels,
	layer: TPixelLayer,
	{ spot, size, frameId, tool }: { spot: TSpot; size: number; frameId: string; tool: IPixelTool },
): readonly [string, string] => {
	if (tool.foundNothing) {
		return tool.foundNothing;
	}

	const seen = layerSeenIn(pixels, { spot, size, frameId });

	if (seen && isBlockLayer(seen)) {
		return tool.id === "eraser"
			? [
					"Nothing painted there",
					"That's a block. Pick it with the Select tool to move or delete it.",
				]
			: [`${tool.name} changed nothing there`, "Try it somewhere else on the block."];
	}

	return seen && seen.id !== layer.id
		? [
				`Nothing on ${layer.name || "this layer"} there`,
				`What you see is on ${seen.name || "another layer"}. Pick that one in Layers.`,
			]
		: [
				`Nothing there for ${tool.name} to work on`,
				"It works on what's drawn. Stroke over something, like a roof or a tree.",
			];
};
