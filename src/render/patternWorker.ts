import { blocksFor } from "#/doc/pixels/blockLoader";
import type { IPatternPicture } from "#/editor/patternLink";

import { type IExportStart, newExportAnswerer, type TExportJob } from "./exportWork";
import { encodeFrame } from "./gpu/encode";
import { type IGlide, newGlider } from "./gpu/glide";
import { buffersOf, newFrameSender, packFrame, type TSentFrame } from "./gpu/packed";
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
	/**
	 * How large the graphics card draws it, where it's to: it's then made ready for that instead,
	 * unless there's something in it only the canvas draws.
	 */
	cardScale?: number;
	/** It's one of a row this worker makes, to have those between them too. */
	glide?: IGlide;
}

export interface IPatternReply {
	id: number;
	list: ISentList | null;
	/** In place of the list, ready for the graphics card. */
	forCard?: TSentFrame | null;
	glided?: { back: number; frames: TSentFrame[] | null }[];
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

const glideTo = newGlider();
const sendFrame = newFrameSender();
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
	const { id, picture, isFrame, cardScale, glide } = data;
	try {
		const made = listOfPicture(picture);
		if (cardScale) {
			const encoded = glide ? null : encodeFrame(made, cardScale);
			const { frame, glided } = glide
				? glideTo(made, cardScale, glide)
				: { frame: encoded && packFrame(encoded).packed, glided: [] };
			if (frame) {
				// The next of a row is held against this one, so a copy of it is what's handed over.
				const { numbers, values, ramps } = frame;
				const kept = glide
					? { ...frame, numbers: numbers.slice(), values: values.slice(), ramps: ramps.slice() }
					: frame;
				const reply: IPatternReply = {
					id,
					list: null,
					forCard: sendFrame(kept),
					glided: glided.map(({ back, frames }) => ({
						back,
						frames: frames?.map(sendFrame) ?? null,
					})),
				};
				scope.postMessage(reply, buffersOf([kept, ...glided.flatMap((one) => one.frames ?? [])]));
				return;
			}
		}
		const list = send(made, isFrame);
		scope.postMessage({ id, list } satisfies IPatternReply, [list.numbers.buffer]);
	} catch {
		// The page makes it itself, and hasn't had what the next one would leave out.
		send = newListSender();
		scope.postMessage({ id, list: null } satisfies IPatternReply);
	}
};
