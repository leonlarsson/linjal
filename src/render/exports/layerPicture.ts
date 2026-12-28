import { type IDisplayList, type IDrawGroup, type IDrawLayer } from "#/doc/display/drawList";
import type { IBounds } from "#/lib/math";

import { drawDisplayList } from "../canvas/drawCanvas";

/** Large enough for paper or a large screen, and small enough for a browser to hold. */
const MOST_PIXELS = 24_000_000;

/** How many pixels to one of a document's px a picture of `box` has at most. */
export const mostScaleFor = ({ minX, minY, maxX, maxY }: IBounds) =>
	Math.sqrt(MOST_PIXELS / Math.max((maxX - minX) * (maxY - minY), 1));

/**
 * What's drawn as one and then blurred or seen through glass, as a picture of `box`: for a file
 * that has no other way to say it. `groups` are without that layer and those round it. It's by
 * itself, on nothing: how it's mixed in is the file's to say.
 */
export const pictureOfLayer = (
	groups: IDrawGroup[],
	{ blur, glass }: Pick<IDrawLayer, "blur" | "glass">,
	box: IBounds,
	scale: number,
) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(Math.round(width * scale), 1);
	canvas.height = Math.max(Math.round(height * scale), 1);
	const ctx = canvas.getContext("2d", { willReadFrequently: true });

	if (!ctx) {
		return null;
	}

	const layer = { id: "as-a-picture", opacity: 1, blend: "normal" as const, blur, glass };
	const list: IDisplayList = {
		width,
		height,
		backdrop: [],
		groups: groups.map((group) => ({ ...group, layers: [layer, ...(group.layers ?? [])] })),
	};
	const [across, down] = [canvas.width / width, canvas.height / height];
	drawDisplayList(ctx, list, [across, 0, 0, down, -box.minX * across, -box.minY * down], {
		clipsToArtboard: false,
	});

	return { canvas, pixels: ctx.getImageData(0, 0, canvas.width, canvas.height) };
};

const isAllSolid = ({ data }: ImageData) => {
	for (let i = 3; i < data.length; i += 4) {
		if (data[i] < 255) {
			return false;
		}
	}

	return true;
};

/** How fine glass is in an SVG: twice the document's own size, or as fine as fits. */
const SVG_SCALE = 2;

/** What's behind glass, as an SVG shows it across the whole document: a picture's address. */
export const glassAsImage = (
	groups: IDrawGroup[],
	layer: IDrawLayer,
	{ width, height }: { width: number; height: number },
) => {
	const box = { minX: 0, minY: 0, maxX: width, maxY: height };
	const made = pictureOfLayer(groups, layer, box, Math.min(SVG_SCALE, mostScaleFor(box)));

	if (!made) {
		return null;
	}

	// A tenth of the size, where there's nothing see-through in it to keep.
	return isAllSolid(made.pixels)
		? made.canvas.toDataURL("image/jpeg", 0.95)
		: made.canvas.toDataURL("image/png");
};
