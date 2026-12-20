import { buildDisplayList, type IDisplayList } from "#/doc/displayList";
import { docOfPicture, type IPatternPicture } from "#/editor/patternLink";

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
	list: IDisplayList | null;
}

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<IPatternRequest>) => void) | null;
	postMessage: (reply: IPatternReply) => void;
};

scope.onmessage = ({ data: { id, picture } }) => {
	try {
		scope.postMessage({ id, list: buildDisplayList(docOfPicture(picture), 0) });
	} catch {
		// The page makes it itself.
		scope.postMessage({ id, list: null });
	}
};
