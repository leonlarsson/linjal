import { applyPalette, GIFEncoder } from "gifenc";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { IDisplayList } from "#/doc/display/drawList";
import { keepOnlyLatestFrame } from "#/doc/patterns/motion/patternsAt";
import type { TDoc } from "#/doc/schema";

import { drawAsOnPage } from "../canvas/context";
import { renderToCanvas } from "../canvas/drawCanvas";
import { type ISentList, newListSender } from "../playing/patternWire";
import { newDrawingCheck } from "../workers/workerDrawing";
import type { IPoolReply, IPoolRequest } from "../workers/workerPool";

/**
 * What the exports that move are made of, a frame at a time: by workers, several at once, or by
 * the page (`exportFrames.ts`). Both make them with the same functions, so a file is the same
 * whoever made its frames.
 */

/** A frame's pixels, as a canvas gives them. */
export type TPixels = Pick<ImageData, "data" | "width" | "height">;

/** How a GIF's frames are written: the same for all of them. */
export interface IGifLook {
	palette: number[][];
	format: "rgb565" | "rgba4444";
	/** How long each stays up, in ms. */
	delay: number;
	/** Over and over, unless it plays once. */
	repeats: boolean;
	/** Which of the colors is no color, for a see-through GIF; -1 without one. */
	clearIndex: number;
}

interface IMoment {
	time: number;
}

interface IScaled extends IMoment {
	/** Pixels per document unit. */
	scale: number;
}

interface IGifFrame extends IScaled {
	look: IGifLook;
	/** What it looks like, where that has been drawn already. It's handed over, and gone after. */
	pixels: TPixels | null;
	/** The file's first, which starts with what a GIF opens with. */
	isFirst: boolean;
}

/** What has to be known of a frame to make each thing of it. */
export interface IExportWork {
	picture: IScaled;
	pixels: IScaled;
	gifFrame: IGifFrame;
	list: IMoment;
}

/** Each thing that's made of a frame. */
export interface IExportMade {
	/** To be drawn from: it's let go of once it has been used. */
	picture: CanvasImageSource;
	pixels: TPixels;
	/** Its bytes in the file. */
	gifFrame: Uint8Array<ArrayBuffer>;
	list: IDisplayList;
}

export type TExportThing = keyof IExportWork;

export type TExportJob = {
	[Thing in TExportThing]: { thing: Thing; work: IExportWork[Thing] };
}[TExportThing];

/** What's drawn in a frame, made when it's asked for: a GIF's may have been drawn already. */
type TListOf = () => IDisplayList;

const pixelsOf = (listOf: TListOf, scale: number): ImageData => {
	const canvas = renderToCanvas(listOf(), scale);
	const pixels = canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height);

	if (!pixels) {
		throw new Error("no canvas");
	}

	return pixels;
};

/** Handed to a worker that then failed, a frame's pixels are gone, and it's drawn again. */
const hasPixels = (pixels: TPixels | null): pixels is TPixels => !!pixels?.data.length;

/** How long what a GIF opens with is, in bytes: its size, its colors and whether it repeats. */
export const openingLengthOf = (firstFrame: Uint8Array, repeats: boolean) =>
	13 + 3 * (2 << (firstFrame[10] & 7)) + (repeats ? 19 : 0);

const gifFrameOf = (listOf: TListOf, { look, pixels, isFirst, scale }: IGifFrame) => {
	const { data, width, height } = hasPixels(pixels) ? pixels : pixelsOf(listOf, scale);
	const { palette, format, delay, repeats, clearIndex } = look;
	const gif = GIFEncoder({ auto: isFirst });
	gif.writeFrame(applyPalette(data, palette, format), width, height, {
		palette: isFirst ? palette : undefined,
		delay,
		repeat: repeats ? 0 : -1,
		transparent: clearIndex >= 0,
		transparentIndex: Math.max(clearIndex, 0),
		// A see-through frame must be wiped before the next, or frames pile up.
		dispose: clearIndex >= 0 ? 2 : 0,
	});

	return gif.bytes() as Uint8Array<ArrayBuffer>;
};

const MAKERS: {
	[Thing in TExportThing]: (listOf: TListOf, work: IExportWork[Thing]) => IExportMade[Thing];
} = {
	picture: (listOf, { scale }) => renderToCanvas(listOf(), scale),
	pixels: (listOf, { scale }) => pixelsOf(listOf, scale),
	gifFrame: gifFrameOf,
	list: (listOf) => listOf(),
};

/** Makes one thing of a frame, here and now, from what's drawn in it. */
export const makeFromList = <Thing extends TExportThing>(
	listOf: TListOf,
	thing: Thing,
	work: IExportWork[Thing],
): IExportMade[Thing] => MAKERS[thing](listOf, work);

/** The same, from the document. */
export const makeFromDoc = <Thing extends TExportThing>(
	doc: TDoc,
	thing: Thing,
	work: IExportWork[Thing],
) => makeFromList(() => buildDisplayList(doc, work.time), thing, work);

/** What a worker is told first: whose frames it's to make, and as which of the workers. */
export interface IExportStart {
	exporting: TDoc;
	workerId: number;
	/** How the page draws (`drawTestCard()`). */
	card: Uint8ClampedArray | null;
}

/**
 * What's drawn in a frame, for the page to make the rest: for an animated SVG, or because it
 * would come out another way here. It's sent by what's new in it since that worker's last.
 */
export interface IListSent {
	workerId: number;
	list: ISentList;
}

/** Each thing as a worker hands it over, where it isn't left to the page. */
export interface IExportSent {
	picture: ImageBitmap;
	pixels: TPixels;
	gifFrame: Uint8Array<ArrayBuffer>;
	list: IListSent;
}

export type TExportSent = IExportSent[TExportThing] | IListSent;

/** A worker's answers to one export, once it has been told what's exported. */
export const newExportAnswerer = ({ exporting: doc, workerId, card }: IExportStart) => {
	drawAsOnPage();
	// Each frame is another worker's or this one's once: what's kept to play it again is for nothing.
	keepOnlyLatestFrame();
	// Nothing changes it here, and what's looked up in its groups is only kept for good ones.
	Object.freeze(doc.groups);
	const isDrawnAlike = newDrawingCheck(card);
	const send = newListSender();
	const made = ({ thing, work }: TExportJob): [TExportSent, Transferable[]] => {
		let listOf = () => buildDisplayList(doc, work.time);

		if (thing !== "gifFrame" || !hasPixels(work.pixels)) {
			const list = listOf();

			if (thing === "list" || !isDrawnAlike(list, work.scale)) {
				const sent = send(list);

				return [{ workerId, list: sent }, [sent.numbers.buffer]];
			}

			listOf = () => list;
		}

		switch (thing) {
			case "picture": {
				const canvas = makeFromList(listOf, thing, work) as unknown as OffscreenCanvas;
				const picture = canvas.transferToImageBitmap();

				return [picture, [picture]];
			}
			case "pixels": {
				const { data, width, height } = makeFromList(listOf, thing, work);

				return [{ data, width, height }, [data.buffer]];
			}
			case "gifFrame": {
				const bytes = makeFromList(listOf, thing, work);

				return [bytes, [bytes.buffer]];
			}
			default:
				throw new Error("A list is sent as it is.");
		}
	};

	return (
		{ id, work }: IPoolRequest<TExportJob>,
		reply: (answer: IPoolReply<TExportSent>, handedOver?: Transferable[]) => void,
	) => {
		try {
			const [sent, handedOver] = made(work);
			reply({ id, made: sent }, handedOver);
		} catch {
			reply({ id, made: null });
		}
	};
};
