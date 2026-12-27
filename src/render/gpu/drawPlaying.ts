import type { IDisplayList } from "#/doc/displayList";
import type { TMatrix } from "#/lib/math";

import {
	drawDisplayList,
	drawMark,
	grainTileOf,
	type IStillRuns,
	spareCanvas,
} from "../drawCanvas";

import { encodeFrame } from "./encode";
import { type IPlayer, newPlayer } from "./play";

/**
 * How a playing picture is drawn: by the graphics card, where there is one and it can draw all
 * that's in the frame, or else as a still one is. What's on the page stays an ordinary canvas: the
 * card draws on one of its own, the only one there is, which is then put down there. Stills and
 * exports are always drawn by `drawDisplayList()`.
 */

/** Frames in a row this slow to hand over, in ms, say that it's no card, or one that's no help. */
const SLOW = 24;
const MOST_SLOW = 12;

const card: { player: IPlayer | null | undefined; slow: number } = { player: undefined, slow: 0 };

const playerNow = (): IPlayer | null => {
	if (card.player === undefined) {
		const allowsSlow =
			import.meta.env.DEV &&
			Boolean((globalThis as { __playsOnSlowCard?: boolean }).__playsOnSlowCard);
		card.player = newPlayer({
			canvas: spareCanvas(),
			spare: spareCanvas(),
			drawMark,
			grainTile: grainTileOf,
			allowsSlow,
		});
		card.slow = allowsSlow ? Number.NEGATIVE_INFINITY : 0;
	}
	return card.player;
};

/** Whether the card drew it, on its own canvas. */
const drawnByCard = (list: IDisplayList, view: TMatrix, width: number, height: number) => {
	const player = playerNow();
	if (!player || player.isLost() || card.slow >= MOST_SLOW) {
		return null;
	}
	const startedAt = performance.now();
	const frame = encodeFrame(list, Math.hypot(view[0], view[1]));
	if (!frame || !player.draw(frame, view, width, height)) {
		return null;
	}
	card.slow = performance.now() - startedAt > SLOW ? card.slow + 1 : Math.min(card.slow, 0);
	return player.canvas;
};

/** Draws a frame of what plays, cropped to its artboard, over what's on the canvas. */
export const drawPlaying = (
	ctx: CanvasRenderingContext2D,
	list: IDisplayList,
	view: TMatrix,
	options: { stillRuns?: IStillRuns } = {},
) => {
	const { width, height } = ctx.canvas;
	const drawn = drawnByCard(list, view, width, height);
	if (!drawn) {
		drawDisplayList(ctx, list, view, { clipsToArtboard: true, ...options });
		return;
	}
	ctx.save();
	ctx.setTransform(...view);
	ctx.beginPath();
	ctx.rect(0, 0, list.width, list.height);
	ctx.clip();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.drawImage(drawn, 0, 0);
	ctx.restore();
};
