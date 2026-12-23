import type { IPatternPicture } from "#/editor/patternLink";

import { drawVariation, type IVariationPicture } from "./variationPicture";

/** Makes and draws a pattern's variations away from the page (`variationStudio.ts`). */

export interface IVariationRequest {
	id: number;
	picture: IPatternPicture;
	width: number;
}

export interface IVariationReply {
	id: number;
	/** Null where it couldn't be made here: the page then makes it itself. */
	made: IVariationPicture | null;
}

const scope = self as unknown as {
	onmessage: ((event: MessageEvent<IVariationRequest>) => void) | null;
	postMessage: (reply: IVariationReply, transfer?: Transferable[]) => void;
};

scope.onmessage = async ({ data: { id, picture, width } }) => {
	try {
		const made = await drawVariation(picture, width);
		scope.postMessage({ id, made }, [made.image]);
	} catch {
		scope.postMessage({ id, made: null });
	}
};
