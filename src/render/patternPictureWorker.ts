import { buildDisplayList } from "#/doc/displayList";
import { docOfPicture, type IPatternPicture } from "#/editor/patternLink";

import { renderToCanvas } from "./drawCanvas";

/**
 * Makes small pictures of patterns away from the page (`usePatternPicture()`), whole: the shapes,
 * the drawing and the file, so a wall of them takes nothing from what's being scrolled or typed.
 */

export interface IPictureRequest {
	id: string;
	picture: IPatternPicture;
	/** How wide to draw it, in pixels. */
	width: number;
}

export interface IPictureReply {
	id: string;
	/** Null when it can't be made here, for the page to make itself. */
	blob: Blob | null;
}

/** Small to keep and quick to show; a browser that can't write it gives a PNG instead. */
const PICTURE_FILE = { type: "image/webp", quality: 0.9 };

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<IPictureRequest>) => void) | null;
	postMessage: (reply: IPictureReply) => void;
};

scope.onmessage = async ({ data: { id, picture, width } }) => {
	try {
		const list = buildDisplayList(docOfPicture(picture), 0);
		// In a worker the canvas is an OffscreenCanvas (`spareCanvas()`).
		const drawn = renderToCanvas(list, width / list.width) as unknown as OffscreenCanvas;
		scope.postMessage({ id, blob: await drawn.convertToBlob(PICTURE_FILE) });
	} catch {
		scope.postMessage({ id, blob: null });
	}
};
