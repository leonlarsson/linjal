import type { IPatternPicture } from "#/editor/patterns/patternLink";

import { spareCanvas } from "../canvas/drawCanvas";

import { isHeavy, listOfPicture } from "./pictureList";
import {
	drawCoarse,
	drawSteady,
	type IPlacing,
	isMostlyKept,
	newSteadyDrawing,
	SLOW_MS,
} from "./restedDrawing";

/**
 * Makes a picture and draws it in a worker (`usePainter()`), for one that would hold the page up. What takes long is handed over coarse first and then sharp; what has been asked for
 * since is always done before anything is drawn finer.
 */

export interface IPaintRequest {
	id: number;
	/** Null for the one asked for last. */
	picture: IPatternPicture | null;
	/** The size of the canvas it's for, and where in it the picture goes. */
	width: number;
	height: number;
	placing: IPlacing;
}

export interface IPaintReply {
	id: number;
	/** Null when it can't be drawn here, for the page to do itself. */
	image: ImageBitmap | null;
	/** Whether the page would take long to draw it. */
	isHeavy: boolean;
}

type TReply = (reply: IPaintReply, handedOver?: Transferable[]) => void;

let canvas: HTMLCanvasElement | null = null;
const steady = newSteadyDrawing();

let picture: IPatternPicture | null = null;
let latest: IPaintRequest | null = null;
let isPainting = false;
/** How long the last one took to draw sharp; the first might take long. */
let took = Number.POSITIVE_INFINITY;

/** Lets what has been sent meanwhile come in. */
const turn = () => new Promise((done) => setTimeout(done, 0));

const paint = async (
	{ id, width, height, placing }: IPaintRequest,
	wanted: IPatternPicture,
	reply: TReply,
) => {
	const list = listOfPicture(wanted);
	canvas ??= spareCanvas();

	if (canvas.width !== width || canvas.height !== height) {
		canvas.width = width;
		canvas.height = height;
	}

	const ctx = canvas.getContext("2d");

	if (!ctx) {
		throw new Error("No canvas to draw on");
	}

	const heavy = isHeavy(list);
	const handOver = () => {
		const image = (ctx.canvas as unknown as OffscreenCanvas).transferToImageBitmap();
		reply({ id, image, isHeavy: heavy }, [image]);
	};

	if (took > SLOW_MS && !isMostlyKept(steady, canvas, list, placing)) {
		drawCoarse(ctx, list, placing);
		handOver();
		await turn();

		if (latest) {
			return;
		}
	}

	const from = performance.now();
	drawSteady(ctx, list, placing, steady);
	handOver();
	took = performance.now() - from;
};

/** Takes a picture that's asked for, or a new place for the one before, and answers when it's drawn. */
export const paintAsked = async (request: IPaintRequest, reply: TReply) => {
	picture = request.picture ?? picture;
	latest = request;

	if (isPainting) {
		return;
	}

	isPainting = true;

	while (latest && picture) {
		const asked: IPaintRequest = latest;
		latest = null;

		try {
			await paint(asked, picture, reply);
		} catch {
			reply({ id: asked.id, image: null, isHeavy: false });
		}

		await turn();
	}

	isPainting = false;
};
