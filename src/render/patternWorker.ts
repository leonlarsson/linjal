import { buildDisplayList } from "#/doc/displayList";
import { docOfPicture, type IPatternPicture } from "#/editor/patternLink";

import { type ISentList, newListSender } from "./patternWire";
import { answerPictureWork, type TPictureWork } from "./smallPictures";
import type { IPoolRequest } from "./workerPool";

/**
 * Makes a pattern's picture away from the page (`usePatternList()`): its shapes, then what
 * to draw, which a fine pattern takes a good part of a second over. The page only draws it.
 * Small pictures of patterns are made here too, those drawn as well (`smallPictures.ts`).
 */

export interface IPatternRequest {
	id: number;
	picture: IPatternPicture;
}

export interface IPatternReply {
	id: number;
	list: ISentList | null;
}

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<IPatternRequest | IPoolRequest<TPictureWork>>) => void) | null;
	postMessage: (reply: unknown, handedOver?: Transferable[]) => void;
};

let send = newListSender();

scope.onmessage = ({ data }) => {
	if ("work" in data) {
		void answerPictureWork(data, (reply, handedOver) => scope.postMessage(reply, handedOver));
		return;
	}
	const { id, picture } = data;
	try {
		const list = send(buildDisplayList(docOfPicture(picture), 0));
		scope.postMessage({ id, list } satisfies IPatternReply, [list.numbers.buffer]);
	} catch {
		// The page makes it itself, and hasn't had what the next one would leave out.
		send = newListSender();
		scope.postMessage({ id, list: null } satisfies IPatternReply);
	}
};
