import { blocksFor } from "#/doc/pixels/blockLoader";
import type { IPatternPicture } from "#/editor/patterns/patternLink";

import { type IExportStart, newExportAnswerer, type TExportJob } from "../exports/exportWork";
import { type IPaintRequest, paintAsked } from "../pictures/paintPicture";
import { listOfPicture } from "../pictures/pictureList";
import { answerPictureWork, type TPictureWork } from "../pictures/smallPictures";
import { type ISentList, newListSender } from "../playing/patternWire";

import type { IPoolRequest } from "./workerPool";

/**
 * Makes a pattern's picture away from the page (`usePatternList()`): its shapes, then what
 * to draw, which a fine pattern takes a good part of a second over. The page only draws it.
 * What's drawn as well is made here too: small pictures of patterns (`smallPictures.ts`), the
 * one in hand where that would hold the page up (`paintPicture.ts`), and the frames of any
 * document that's exported (`exportWork.ts`), by workers that do nothing else.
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

type TRequest =
	| IPatternRequest
	| IPaintRequest
	| IExportStart
	| IPoolRequest<TPictureWork>
	| IPoolRequest<TExportJob>;

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<TRequest>) => void) | null;
	postMessage: (reply: unknown, handedOver?: Transferable[]) => void;
};

let send = newListSender();
/** Ready once the blocks its pixel pictures are made of are here, which most documents have none of. */
let answerExport: Promise<ReturnType<typeof newExportAnswerer>> | null = null;

scope.onmessage = ({ data }) => {
	if ("exporting" in data) {
		answerExport = blocksFor(data.exporting).then(() => newExportAnswerer(data));

		return;
	}

	if ("work" in data) {
		if ("thing" in data.work) {
			void answerExport?.then((answer) =>
				answer(data as IPoolRequest<TExportJob>, (reply, handedOver) =>
					scope.postMessage(reply, handedOver),
				),
			);

			return;
		}

		void answerPictureWork(data as IPoolRequest<TPictureWork>, (reply, handedOver) =>
			scope.postMessage(reply, handedOver),
		);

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
