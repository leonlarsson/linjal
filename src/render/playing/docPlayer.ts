import { docMoves } from "#/doc/animation/pose";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { blocksFor } from "#/doc/pixels/blockLoader";
import { type TDoc } from "#/doc/schema";
import { readDoc } from "#/editor/keeping/library";

import { drawDisplayList } from "../canvas/drawCanvas";
import { newLayerKeep, nextLayerFrame } from "../canvas/keptLayers";

import { STILL_AT } from "./docStill";

/**
 * Reads a kept document, draws it on a canvas of the page's and plays it there, all away from the
 * page (`ui/home/DocPicture.tsx`): however heavy it is, the page scrolls and answers as if it
 * weren't there.
 */

export type TDocPictureAsk =
	| { kind: "show"; canvas: OffscreenCanvas; id: string; width: number; height: number }
	/** In pixels, as the canvas is drawn. */
	| { kind: "size"; width: number; height: number }
	| { kind: "play"; isPlaying: boolean };

/** Its first picture is there, the document can't be read, or no picture can be made here. */
export interface IDocPictureReply {
	outcome: "drawn" | "unreadable" | "failed";
}

/** Frames drawn out of sight, further and further on, to see what one costs. */
const TRIED = 6;
/** What a frame may cost to be played, in ms, and how much of the time is spent on drawing at most. */
const MOST_COST = 26;
const MOST_BUSY = 0.65;

const scope = self as unknown as {
	requestAnimationFrame?: (step: (now: number) => void) => number;
};

let canvas: OffscreenCanvas | null = null;
let doc: TDoc | null = null;
let size = { width: 1, height: 1 };
let time = 0;
let isWanted = false;
/** Counts the times playing was begun, so a step from before stops. */
let run = 0;
/** What a frame costs at the size it is now, in ms; null until it's been tried. */
let cost: number | null = null;
const keptLayers = newLayerKeep();

const drawOn = (target: OffscreenCanvas, at: number) => {
	const ctx = target.getContext("2d");

	if (!ctx || !doc) {
		return;
	}

	const list = buildDisplayList(doc, at);
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.clearRect(0, 0, target.width, target.height);
	const scale = target.width / doc.width;
	nextLayerFrame(keptLayers, false);
	drawDisplayList(
		ctx as unknown as CanvasRenderingContext2D,
		list,
		[scale, 0, 0, target.height / doc.height, 0, 0],
		{ clipsToArtboard: true, keptLayers },
	);
};

/** The middle one of a few frames: the first are slow for any document. */
const triedCost = () => {
	if (!canvas || !doc) {
		return Number.POSITIVE_INFINITY;
	}

	const spare = new OffscreenCanvas(canvas.width, canvas.height);
	const costs: number[] = [];

	for (let i = 0; i < TRIED; i++) {
		const startedAt = performance.now();
		drawOn(spare, (time + i / 30) % doc.animation.duration);
		// Asked for a pixel, it has to have drawn them.
		spare.getContext("2d")?.getImageData(0, 0, 1, 1);
		costs.push(performance.now() - startedAt);
	}

	return costs.sort((a, b) => a - b)[Math.floor(TRIED / 2)];
};

const onNextFrame = (step: (now: number) => void) => {
	if (scope.requestAnimationFrame) {
		scope.requestAnimationFrame(step);
	} else {
		setTimeout(() => step(performance.now()), 16);
	}
};

const play = () => {
	run += 1;
	const mine = run;

	if (!isWanted || !doc || !canvas || !docMoves(doc)) {
		return;
	}

	cost ??= triedCost();

	// Too heavy to play smoothly: it stays the still it is.
	if (cost > MOST_COST) {
		return;
	}

	const gap = cost / MOST_BUSY;
	const { duration } = doc.animation;
	let [last, drawnAt] = [0, 0];
	const step = (now: number) => {
		if (mine !== run || !canvas) {
			return;
		}

		// Half a frame's grace, or a screen's own rhythm would make it wait one more.
		if (drawnAt === 0 || now - drawnAt > gap - 8) {
			time = (time + (last === 0 ? 0 : (now - last) / 1000)) % duration;
			last = now;
			drawnAt = now;
			drawOn(canvas, time);
		}

		onNextFrame(step);
	};
	onNextFrame(step);
};

export const playDoc = async (data: TDocPictureAsk, answer: (reply: IDocPictureReply) => void) => {
	try {
		if (data.kind === "play") {
			isWanted = data.isPlaying;
		} else {
			size = { width: data.width, height: data.height };

			if (data.kind === "show") {
				({ canvas } = data);
				doc = await readDoc(data.id);

				if (!doc) {
					answer({ outcome: "unreadable" });

					return;
				}

				await blocksFor(doc);
				time = doc.animation.duration * STILL_AT;
			}

			if (canvas && doc) {
				// The size as it is by now: another may have been asked for while it was read.
				canvas.width = size.width;
				canvas.height = size.height;
				cost = null;
				drawOn(canvas, time);
				answer({ outcome: "drawn" });
			}
		}

		play();
	} catch {
		run += 1;
		answer({ outcome: "failed" });
	}
};
