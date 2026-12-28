import { type ILinesRequest, linesPicture } from "../pictures/linesPicture";
import { type IDocPictureReply, playDoc, type TDocPictureAsk } from "../playing/docPlayer";
import { type IDocStillAsk, type IDocStillReply, stillOf } from "../playing/docStill";

import type { IReady } from "./offPage";

/**
 * Draws for the start page, and for File → New, away from the page: the lines someone draws,
 * their last document as it plays, and the small pictures of the others.
 */

export type TDrawingAsk =
	| { kind: "lines"; request: ILinesRequest }
	| { kind: "doc"; ask: TDocPictureAsk }
	| { kind: "still"; ask: IDocStillAsk };

/** A picture that was asked for; null when it can't be made there, for the page to make itself. */
export interface ILinesReply {
	id: number;
	bitmap: ImageBitmap | null;
}

export type TDrawingReply =
	| ({ kind: "lines" } & ILinesReply)
	| ({ kind: "doc" } & IDocPictureReply)
	| ({ kind: "still" } & IDocStillReply);

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<TDrawingAsk>) => void) | null;
	postMessage: (reply: TDrawingReply | IReady, moved?: Transferable[]) => void;
};

/** In a worker a canvas the drawing code makes is an OffscreenCanvas. */
const bitmapOf = async (
	draw: () => HTMLCanvasElement | Promise<HTMLCanvasElement>,
): Promise<ImageBitmap | null> => {
	try {
		return ((await draw()) as unknown as OffscreenCanvas).transferToImageBitmap();
	} catch {
		return null;
	}
};

scope.onmessage = async ({ data }) => {
	if (data.kind === "doc") {
		void playDoc(data.ask, (reply) => scope.postMessage({ kind: "doc", ...reply }));

		return;
	}

	const bitmap = await bitmapOf(() =>
		data.kind === "lines" ? linesPicture(data.request) : stillOf(data.ask),
	);
	const { id } = data.kind === "lines" ? data.request : data.ask;
	scope.postMessage({ kind: data.kind, id, bitmap }, bitmap ? [bitmap] : []);
};
scope.postMessage({ kind: "ready" });
