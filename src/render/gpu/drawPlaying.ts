import type { IDisplayList } from "#/doc/displayList";
import type { TMatrix } from "#/lib/math";

import {
	drawDisplayList,
	drawMark,
	grainTileOf,
	type IStillRuns,
	spareCanvas,
} from "../drawCanvas";
import { playLog } from "../playLog";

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

/** The card's own canvas with it drawn there, or why it isn't. */
const drawnByCard = (list: IDisplayList, view: TMatrix, width: number, height: number) => {
	if (playLog.wanted === "canvas") {
		return "not asked to";
	}
	const player = playerNow();
	if (!player) {
		return "no graphics card to use";
	}
	if (player.isLost()) {
		return "the card was lost";
	}
	if (card.slow >= MOST_SLOW) {
		return "the card was too slow";
	}
	const startedAt = performance.now();
	const frame = encodeFrame(list, Math.hypot(view[0], view[1]));
	const encoding = performance.now() - startedAt;
	if (!frame || !player.draw(frame, view, width, height)) {
		return "something only the canvas draws";
	}
	return { canvas: player.canvas, encoding };
};

/** Draws a frame of what plays, cropped to its artboard, over what's on the canvas. */
export const drawPlaying = (
	ctx: CanvasRenderingContext2D,
	list: IDisplayList,
	view: TMatrix,
	options: { stillRuns?: IStillRuns } = {},
) => {
	const { width, height } = ctx.canvas;
	const startedAt = performance.now();
	const drawn = drawnByCard(list, view, width, height);
	if (typeof drawn === "string") {
		drawDisplayList(ctx, list, view, { clipsToArtboard: true, ...options });
	} else {
		ctx.save();
		ctx.setTransform(...view);
		ctx.beginPath();
		ctx.rect(0, 0, list.width, list.height);
		ctx.clip();
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(drawn.canvas, 0, 0);
		ctx.restore();
	}
	const took = performance.now() - startedAt;
	if (typeof drawn !== "string") {
		card.slow = took - drawn.encoding > SLOW ? card.slow + 1 : Math.min(card.slow, 0);
	}
	if (playLog.isOn) {
		playLog.whyNotCard = typeof drawn === "string" ? drawn : null;
		playLog.drawn.push(
			typeof drawn === "string"
				? { by: "canvas", took, encoding: 0 }
				: { by: "card", took, encoding: drawn.encoding },
		);
	}
};
