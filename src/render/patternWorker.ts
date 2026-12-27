import { blocksFor } from "#/doc/pixels/blockLoader";
import type { IPatternPicture } from "#/editor/patternLink";

import { type IExportStart, newExportAnswerer, type TExportJob } from "./exportWork";
import { encodeFrame, type IGpuFrame } from "./gpu/encode";
import { type IPaintRequest, paintAsked } from "./paintPicture";
import { type ISentList, newListSender } from "./patternWire";
import { listOfPicture } from "./pictureList";
import { answerPictureWork, type TPictureWork } from "./smallPictures";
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
	/** How large the graphics card draws it, where it's to: it's then made ready for that as well. */
	cardScale?: number;
}

export interface IPatternReply {
	id: number;
	list: ISentList | null;
	/** The same for the graphics card, if it can draw all that's in it. */
	forCard?: IGpuFrame | null;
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
	const { id, picture, isFrame, cardScale } = data;
	try {
		const made = listOfPicture(picture);
		const list = send(made, isFrame);
		const forCard = cardScale ? encodeFrame(made, cardScale) : null;
		scope.postMessage({ id, list, forCard } satisfies IPatternReply, [
			list.numbers.buffer,
			...(forCard ? [forCard.numbers.buffer, forCard.ramps.buffer] : []),
		]);
	} catch {
		// The page makes it itself, and hasn't had what the next one would leave out.
		send = newListSender();
		scope.postMessage({ id, list: null } satisfies IPatternReply);
	}
};
