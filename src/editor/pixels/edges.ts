import { blocksInFrame } from "#/doc/pixels/blockFrames";
import { onBlocks } from "#/doc/pixels/blockLoader";
import { drawPixels, type IDrawnPixels, newDrawnPixels } from "#/doc/pixels/draw";
import { blockAt } from "#/doc/pixels/layers/blocks";
import { takesPaint } from "#/doc/pixels/ownPaint";
import type { IPixelBox } from "#/doc/pixels/paint";
import { SHADES } from "#/doc/pixels/ramps";
import {
	colorIdsOf,
	isBlockLayer,
	isPaintLayer,
	type TPixels,
	type TPlacedBlock,
} from "#/doc/pixels/schema";
import { type IPixelTool, type ISight, sightOf, type TToolSets } from "#/doc/pixels/tools";

import { layerInHand } from "./pictures";
import { seenUnder } from "./under";

/**
 * Where a tool that goes by edges finds them, to be shown before one strokes there. It asks the tool
 * itself (`worksAt`), of each thing as a stroke begun on it would see it (`under.ts`, `blockPaint.ts`),
 * and only where that thing is in front.
 */

interface IAsked {
	tool: IPixelTool;
	sets: TToolSets;
	frameId: string;
	layerId: string | null;
}

/** A thing that can be stroked over: where it is, what a stroke on it sees, and whether one is let. */
interface IThing {
	box: IPixelBox;
	isThing: ISight["isThing"];
	/** Null for one that's only in the way. */
	sight: ISight | null;
}

const blockThing = (
	placed: TPlacedBlock,
	ids: readonly string[],
	/** What a stroke sees that goes on a layer over the block, and not on the block. */
	seenOver: () => ISight,
): IThing | null => {
	const found = blockAt(placed, 0, ids);

	if (!found) {
		return null;
	}

	const { image, left, top, right, bottom } = found;
	const { of, shade, width } = image;
	const placeOf = (x: number, y: number) =>
		x < left || y < top || x >= right || y >= bottom ? -1 : (y - top) * width + x - left;
	const isThing = (x: number, y: number) => (of[placeOf(x, y)] ?? -1) >= 0;
	const own: ISight = {
		isThing,
		at: (x, y) => {
			const i = placeOf(x, y);

			return isThing(x, y)
				? of[i] * SHADES + Math.min(Math.max(Math.round(shade[i]), 0), SHADES - 1)
				: -1;
		},
	};

	return {
		box: { left, top, right, bottom },
		isThing,
		sight: takesPaint(placed) ? own : seenOver(),
	};
};

/** Everything in a frame, the front one first. */
const thingsIn = (pixels: TPixels, { frameId, layerId }: IAsked): IThing[] => {
	const ids = colorIdsOf(pixels);
	const whole = { left: 0, top: 0, right: pixels.width, bottom: pixels.height };
	const inHand = layerInHand(pixels, layerId);

	return [...pixels.layers].reverse().flatMap((layer): IThing[] => {
		if (layer.isHidden) {
			return [];
		}

		if (isBlockLayer(layer)) {
			let seen: ISight | null = null;
			const seenOver = () => {
				seen ??= sightOf(drawPixels(pixels, { layerId: layer.id, frameId }), ids.length);

				return seen;
			};

			return [...blocksInFrame(layer.blocks, pixels.frames, frameId)]
				.reverse()
				.flatMap((placed) => {
					const thing = blockThing(placed, ids, seenOver);

					return thing ? [layer.isLocked ? { ...thing, sight: null } : thing] : [];
				});
		}

		const { isThing } = sightOf(drawPixels(pixels, { layerId: layer.id, frameId }), ids.length);
		const isWorkedOn = isPaintLayer(layer) && layer.id === inHand?.id && !layer.isLocked;
		const sight = isWorkedOn ? sightOf(seenUnder(pixels, layer, frameId), ids.length) : null;

		return [{ box: whole, isThing, sight }];
	});
};

const findEdges = (pixels: TPixels, asked: IAsked): IDrawnPixels => {
	const { width, height } = pixels;
	const found = newDrawnPixels(width, height);
	const isTaken = new Uint8Array(width * height);
	const { worksAt } = asked.tool;

	for (const { box, isThing, sight } of thingsIn(pixels, asked)) {
		for (let y = Math.max(box.top, 0); y < Math.min(box.bottom, height); y++) {
			for (let x = Math.max(box.left, 0); x < Math.min(box.right, width); x++) {
				const i = y * width + x;

				if (!isTaken[i] && isThing(x, y)) {
					isTaken[i] = 1;

					if (sight && worksAt?.(sight, x, y, asked.sets)) {
						found.at[i] = 0;
					}
				}
			}
		}
	}

	return found;
};

let last: { pixels: TPixels; asked: IAsked; edges: IDrawnPixels } | null = null;

// A block that's built only now has edges too.
onBlocks(() => {
	last = null;
});

/** The pixels a tool can work from, each 0 and the rest `NOTHING`; kept while nothing it goes by changes. */
export const edgesFor = (pixels: TPixels, asked: IAsked): IDrawnPixels => {
	const known = last;
	const isKnown =
		known?.pixels === pixels &&
		known.asked.tool === asked.tool &&
		known.asked.sets === asked.sets &&
		known.asked.frameId === asked.frameId &&
		known.asked.layerId === asked.layerId;

	if (known && isKnown) {
		return known.edges;
	}

	const edges = findEdges(pixels, asked);
	last = { pixels, asked, edges };

	return edges;
};
