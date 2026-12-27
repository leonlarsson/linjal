import type { TMarkOutline } from "#/doc/path";

import type { IMark } from "./encode";

/**
 * The sheet marks are stamped from: each kind and size drawn once, several times over, each a part
 * of a pixel further across and down. A mark is then the very drawing a canvas makes of it, to an
 * eighth of a pixel, for the price of a small picture put down.
 */

export interface IMarkPlace {
	/** Its first drawing's corner on the sheet, and how large each drawing is. */
	x: number;
	y: number;
	width: number;
	height: number;
	/** How many drawings there are each way. */
	steps: number;
}

const SHEET_SIZE = 2048;

/** What the sheet is painted with: how one mark is drawn at the middle of a canvas's place. */
export type TDrawMark = (
	ctx: CanvasRenderingContext2D,
	mark: { outline: TMarkOutline; size: number; height: number },
) => void;

export const newMarkSheet = (canvas: HTMLCanvasElement, draw: TDrawMark) => {
	canvas.width = SHEET_SIZE;
	canvas.height = SHEET_SIZE;
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	const places = new Map<string, IMarkPlace | null>();
	let [x, y, tallest] = [0, 0, 0];
	/** What was drawn on it since it was last taken to the card, from the top down. */
	let changed: [number, number] | null = null;

	const clear = () => {
		ctx?.setTransform(1, 0, 0, 1, 0, 0);
		ctx?.clearRect(0, 0, SHEET_SIZE, SHEET_SIZE);
		places.clear();
		[x, y, tallest] = [0, 0, 0];
		changed = [0, SHEET_SIZE];
	};

	const add = (mark: IMark, scale: number): IMarkPlace | null => {
		const [a, b, c, d] = mark.turn.map((by) => by * scale);
		const reach = Math.max(mark.size, mark.height) / 2;
		const isTurned = Math.abs(b) > 1e-6 || Math.abs(c) > 1e-6;
		const long = isTurned ? Math.SQRT2 : 1;
		// Room for the part of a pixel it's moved, and for its soft edge.
		const width = Math.ceil(Math.hypot(a, c) * reach * long * 2) + 3;
		const height = Math.ceil(Math.hypot(b, d) * reach * long * 2) + 3;
		const steps = width > 96 ? 2 : 4;
		if (!ctx || Math.max(width, height) * steps > SHEET_SIZE / 2) {
			return null;
		}
		if (x + width * steps > SHEET_SIZE) {
			x = 0;
			y += tallest;
			tallest = 0;
		}
		if (y + height * steps > SHEET_SIZE) {
			return null;
		}
		for (let down = 0; down < steps; down++) {
			for (let across = 0; across < steps; across++) {
				ctx.save();
				ctx.setTransform(1, 0, 0, 1, x + across * width, y + down * height);
				ctx.beginPath();
				ctx.rect(0, 0, width, height);
				ctx.clip();
				ctx.transform(a, b, c, d, width / 2 + across / steps, height / 2 + down / steps);
				ctx.fillStyle = "#ffffff";
				draw(ctx, mark);
				ctx.restore();
			}
		}
		const place = { x, y, width, height, steps };
		x += width * steps;
		tallest = Math.max(tallest, height * steps);
		changed = changed
			? [Math.min(changed[0], y), Math.max(changed[1], y + tallest)]
			: [y, y + tallest];
		return place;
	};

	return {
		size: SHEET_SIZE,
		/** Where a mark is on the sheet, drawn there if it isn't yet; null for one too large for it. */
		placeOf: (mark: IMark, scale: number): IMarkPlace | null => {
			const key = `${mark.outline} ${mark.size} ${mark.height} ${mark.turn.join()} ${scale.toFixed(5)}`;
			let place = places.get(key);
			if (place === undefined) {
				place = add(mark, scale);
				places.set(key, place);
			}
			return place;
		},
		/** Starts it over, for marks there was no room for. */
		clear,
		/** The rows drawn on since this was last asked, for the card to take. */
		takeChanged: () => {
			const rows = changed;
			changed = null;
			return rows;
		},
	};
};
