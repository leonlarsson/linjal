import { type IDocStillAsk, type IDocStillReply, stillOf } from "../playing/docStill";

import type { IReady } from "./offPage";

/** Draws the small pictures of the kept documents, for the start page and File → New, away from the page. */
export type TDrawingReply = { kind: "still" } & IDocStillReply;

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<IDocStillAsk>) => void) | null;
	postMessage: (reply: TDrawingReply | IReady, moved?: Transferable[]) => void;
};

/** Null when it can't be made here, for the page to make itself. */
const bitmapOf = async (ask: IDocStillAsk): Promise<ImageBitmap | null> => {
	try {
		return ((await stillOf(ask)) as unknown as OffscreenCanvas).transferToImageBitmap();
	} catch {
		return null;
	}
};

scope.onmessage = async ({ data }) => {
	const bitmap = await bitmapOf(data);
	scope.postMessage({ kind: "still", id: data.id, bitmap }, bitmap ? [bitmap] : []);
};
scope.postMessage({ kind: "ready" });
