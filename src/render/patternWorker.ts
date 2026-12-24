import type { IDrawGroup } from "#/doc/displayList";
import type { IPatternPicture } from "#/editor/patternLink";

import { type IPackedList, listOfPicture, packedList } from "./pictureList";

/**
 * Makes a pattern's picture away from the page (`usePatternList()`): its shapes, then what
 * to draw, which a fine pattern takes a good part of a second over. The page only draws it.
 */

export interface IPatternRequest {
	id: number;
	picture: IPatternPicture;
}

export interface IPatternReply {
	id: number;
	/** For `unpackedList()`, every one of them, in the order they came. */
	list: IPackedList | null;
}

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<IPatternRequest>) => void) | null;
	postMessage: (reply: IPatternReply) => void;
};

let last: IDrawGroup[] = [];

scope.onmessage = ({ data: { id, picture } }) => {
	try {
		const list = listOfPicture(picture);
		scope.postMessage({ id, list: packedList(list, last) });
		last = list.groups;
	} catch {
		// The page makes it itself.
		scope.postMessage({ id, list: null });
	}
};
