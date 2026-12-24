import type { IPatternPicture } from "#/editor/patternLink";

import { type IPaintRequest, paintAsked } from "./paintPicture";
import { type ISentList, newListSender } from "./patternWire";
import { listOfPicture } from "./pictureList";
import { answerPictureWork, type TPictureWork } from "./smallPictures";
import type { IPoolRequest } from "./workerPool";

/**
 * Makes a pattern's picture away from the page (`usePatternList()`): its shapes, then what
 * to draw, which a fine pattern takes a good part of a second over. The page only draws it.
 * What's drawn as well is made here too: small pictures of patterns (`smallPictures.ts`), and the
 * one in hand where that would hold the page up (`paintPicture.ts`).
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

type TRequest = IPatternRequest | IPaintRequest | IPoolRequest<TPictureWork>;

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<TRequest>) => void) | null;
	postMessage: (reply: unknown, handedOver?: Transferable[]) => void;
};

let send = newListSender();

scope.onmessage = ({ data }) => {
	if ("work" in data) {
		void answerPictureWork(data, (reply, handedOver) => scope.postMessage(reply, handedOver));
		return;
	}
	if ("placing" in data) {
		void paintAsked(data, (reply, handedOver) => scope.postMessage(reply, handedOver));
		return;
	}
	const { id, picture, isFrame } = data;
	try {
		const list = send(listOfPicture(picture), isFrame);
		scope.postMessage({ id, list } satisfies IPatternReply, [list.numbers.buffer]);
	} catch {
		// The page makes it itself, and hasn't had what the next one would leave out.
		send = newListSender();
		scope.postMessage({ id, list: null } satisfies IPatternReply);
	}
};
