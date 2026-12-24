import type { IPatternPicture } from "#/editor/patternLink";

import { type ISentList, newListSender } from "./patternWire";
import { listOfPicture } from "./pictureList";

/**
 * Makes a pattern's picture away from the page (`usePatternList()`): its shapes, then what
 * to draw, which a fine pattern takes a good part of a second over. The page only draws it.
 */

export interface IPatternRequest {
	id: number;
	picture: IPatternPicture;
	/** It's one of a loop's many, kept as they're made. */
	isFrame?: boolean;
}

export interface IPatternReply {
	id: number;
	list: ISentList | null;
}

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<IPatternRequest>) => void) | null;
	postMessage: (reply: IPatternReply, handedOver?: Transferable[]) => void;
};

let send = newListSender();

scope.onmessage = ({ data: { id, picture, isFrame } }) => {
	try {
		const list = send(listOfPicture(picture), isFrame);
		scope.postMessage({ id, list }, [list.numbers.buffer]);
	} catch {
		// The page makes it itself, and hasn't had what the next one would leave out.
		send = newListSender();
		scope.postMessage({ id, list: null });
	}
};
