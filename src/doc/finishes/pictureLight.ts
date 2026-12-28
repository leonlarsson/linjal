import { parseColor } from "#/lib/color";
import { multiply, scaleOf, type TMatrix } from "#/lib/math";

import type { IDrawGroup, IDrawItem } from "../display/drawList";
import { withFlatPixels } from "../pixels/picture/flat";
import type { TBlend } from "../schema/look";

import { makeCover } from "./light/cover";
import { makeInk } from "./light/inkOnSheets";
import { type IMask, makeMasks } from "./light/masks";
import { type ISheet, makeSheets } from "./light/sheets";

/**
 * What a drawn picture looks like from far away.
 * It's worked out here and not by a canvas.
 * So it comes out the same in a browser, in a worker, on a server and in a test.
 */

export interface IPictureGrid {
	width: number;
	height: number;
	matrix: TMatrix;
	/** What shows where nothing is drawn. */
	ground: string;
}

/** The colors of a picture, four numbers for each place: red, green and blue from 0 to 1, and 1. */
export const lightOfPicture = (
	drawn: IDrawGroup[],
	{ width, height, matrix, ground }: IPictureGrid,
): Float32Array => {
	const cover = makeCover(width, height);
	const { coverFill, coverStroke } = cover;
	const maskOf = makeMasks(cover, width, height);
	const sheets = makeSheets(width, height);
	const { newSheet, giveBack, blur } = sheets;
	const { putCovered, putSheet, putPrints } = makeInk({ width, height, matrix }, cover, sheets);

	const drawItem = (
		sheet: ISheet,
		item: IDrawItem,
		opacity: number,
		blend: TBlend,
		clips: IMask[],
	) => {
		const toGrid = multiply(matrix, item.matrix);
		const within = item.clip ? [...clips, maskOf(item.clip, toGrid)] : clips;
		const { fill, stroke } = item;

		if (fill) {
			coverFill(item.path, toGrid, !!fill.isNonzero, fill.hasSeam);
			putCovered(sheet, fill.paint, toGrid, opacity, blend, within);
		}

		if (stroke) {
			const seen = coverStroke(item.path, toGrid, stroke);
			putCovered(sheet, stroke.paint, toGrid, opacity * seen, blend, within);
		}
	};

	const drawGroup = (sheet: ISheet, group: IDrawGroup) => {
		const { items, opacity, blend, glow } = group;
		const clips = (group.clips ?? []).map((clip) => maskOf(clip, matrix));

		if (!glow && (items.length === 1 || (opacity === 1 && blend === "normal"))) {
			for (const item of items) {
				drawItem(sheet, item, opacity, blend, clips);
			}

			return;
		}

		const own = newSheet();

		for (const item of items) {
			drawItem(own, item, 1, "normal", []);
		}

		if (glow) {
			const shine = newSheet();
			putSheet(shine, own, 1, "normal", []);
			blur(shine, glow.radius * scaleOf(matrix));

			for (let left = glow.strength; left > 0; left--) {
				putSheet(sheet, shine, Math.min(left, 1) * opacity, blend, clips, glow.color);
			}

			giveBack(shine);
		}

		putSheet(sheet, own, opacity, blend, clips);
		giveBack(own);
	};

	const draw = (sheet: ISheet, all: IDrawGroup[], depth: number) => {
		for (let i = 0; i < all.length; i++) {
			const layer = all[i].layers?.[depth];

			if (!layer) {
				drawGroup(sheet, all[i]);
				continue;
			}

			let end = i + 1;

			while (end < all.length && all[end].layers?.[depth]?.id === layer.id) {
				end++;
			}

			const own = newSheet();
			draw(own, all.slice(i, end), depth + 1);
			blur(own, (layer.blur ?? 0) * scaleOf(matrix));
			const clips = (layer.clips ?? []).map((clip) => maskOf(clip, matrix));

			if (layer.prints) {
				putPrints(sheet, own, layer, clips);
			} else {
				putSheet(sheet, own, layer.opacity, layer.blend, clips);
			}

			giveBack(own);
			i = end - 1;
		}
	};

	const made = newSheet();
	const { r, g, b } = parseColor(ground);

	for (let i = 0; i < width * height; i++) {
		made.data.set([r / 255, g / 255, b / 255, 1], i * 4);
	}

	draw(made, withFlatPixels(drawn), 0);

	return made.data;
};
