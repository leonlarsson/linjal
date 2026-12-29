import type { IDisplayList } from "#/doc/display/drawList";
import type { TMatrix } from "#/lib/math";

import type { IRect } from "../context";
import { drawDisplayList } from "../drawCanvas";
import { holdsInk, INK_RESTS } from "../drawMarbled";
import { isSameZoom, newLayerKeep, nextLayerFrame } from "../keptLayers";
import { reachOfList } from "../layers";

/** The most pixels the artwork is kept as one picture in (64 MB): past that, it's drawn each frame. */
const KEPT_ART_PIXELS = 16_000_000;

const overlapOf = (one: IRect, other: IRect): IRect | null => {
	const x = Math.max(one.x, other.x);
	const y = Math.max(one.y, other.y);
	const right = Math.min(one.x + one.width, other.x + other.width);
	const bottom = Math.min(one.y + one.height, other.y + other.height);

	return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
};

/** What of the artwork's reach to keep as a picture. */
const keptRectOf = (reach: IRect, width: number, height: number): IRect | null => {
	for (const share of [1, 0.5, 0.25]) {
		const round = {
			x: -width * share,
			y: -height * share,
			width: width * (1 + 2 * share),
			height: height * (1 + 2 * share),
		};
		const rect = overlapOf(reach, round);

		if (!rect) {
			return null;
		}

		const whole = {
			x: Math.floor(rect.x),
			y: Math.floor(rect.y),
			width: Math.ceil(rect.x + rect.width) - Math.floor(rect.x),
			height: Math.ceil(rect.y + rect.height) - Math.floor(rect.y),
		};

		if (whole.width * whole.height <= KEPT_ART_PIXELS) {
			return whole;
		}
	}

	return null;
};

/** Whether a kept picture holds all of the artwork that a canvas shows with `view`. */
const covers = (
	kept: { view: TMatrix; reach: IRect; rect: IRect },
	view: TMatrix,
	width: number,
	height: number,
) => {
	const shiftX = Math.floor(view[4]) - Math.floor(kept.view[4]);
	const shiftY = Math.floor(view[5]) - Math.floor(kept.view[5]);
	const shown = overlapOf(kept.reach, { x: -shiftX, y: -shiftY, width, height });

	if (!shown) {
		return true;
	}

	const { rect } = kept;

	return (
		shown.x >= rect.x &&
		shown.y >= rect.y &&
		shown.x + shown.width <= rect.x + rect.width &&
		shown.y + shown.height <= rect.y + rect.height
	);
};

/** The artwork as one picture: what's in the window and some way round it. */
interface IKeptArt {
	list: IDisplayList;
	view: TMatrix;
	reach: IRect;
	rect: IRect;
	canvas: HTMLCanvasElement;
	clips: boolean;
}

/**
 * Draws the artwork on the canvas.
 * Once it has rested it's kept as a picture, put back in one go while only the view moves.
 * The pieces of groups that glow, fade or blend are kept too, while they and the zoom stay the same.
 */
export const artOnCanvas = (schedule: () => void) => {
	const keptLayers = newLayerKeep();
	let kept: IKeptArt | null = null;
	let lastList: IDisplayList | null = null;
	let lastView: TMatrix | null = null;
	let resting = 0;

	const letGo = () => {
		window.clearTimeout(resting);

		if (kept) {
			kept.canvas.width = 0;
			kept.canvas.height = 0;
			kept = null;
		}
	};

	const keep = (
		list: IDisplayList,
		view: TMatrix,
		clips: boolean,
		{ width, height }: HTMLCanvasElement,
	) => {
		const reach = reachOfList(list, view, clips);
		const rect = reach && keptRectOf(reach, width, height);

		if (!reach || !rect) {
			return;
		}

		const canvas = document.createElement("canvas");
		canvas.width = rect.width;
		canvas.height = rect.height;
		const art = canvas.getContext("2d");

		if (art) {
			drawDisplayList(art, list, [view[0], 0, 0, view[3], view[4] - rect.x, view[5] - rect.y], {
				clipsToArtboard: clips,
				keptLayers,
				inkCare: "shown",
			});
			kept = { list, view, reach, rect, canvas, clips };
		}
	};

	/** `isAsBefore` when the list was made from the very same document and time as the last. */
	const draw = (
		ctx: CanvasRenderingContext2D,
		list: IDisplayList,
		view: TMatrix,
		{ clips, isAsBefore }: { clips: boolean; isAsBefore: boolean },
	) => {
		const { canvas } = ctx;

		if (
			kept &&
			(kept.list !== list ||
				kept.clips !== clips ||
				!isSameZoom(kept.view, view) ||
				!covers(kept, view, canvas.width, canvas.height))
		) {
			letGo();
		}

		// Only once a frame draws what the last one did at the same zoom.
		const hasRested = lastView !== null && isSameZoom(lastView, view);
		nextLayerFrame(keptLayers, isAsBefore && hasRested);

		if (!kept && isAsBefore && list === lastList && hasRested) {
			keep(list, view, clips, canvas);
		}

		if (kept) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(
				kept.canvas,
				kept.rect.x + Math.floor(view[4]) - Math.floor(kept.view[4]),
				kept.rect.y + Math.floor(view[5]) - Math.floor(kept.view[5]),
			);
		} else {
			const hasInk = holdsInk(list);
			drawDisplayList(ctx, list, view, { clipsToArtboard: clips, keptLayers, inkCare: "quick" });

			if (hasInk) {
				window.clearTimeout(resting);
				resting = window.setTimeout(schedule, INK_RESTS);
			}
		}

		lastList = list;
		lastView = view;
	};

	return { draw, letGo };
};
