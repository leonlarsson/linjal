import { buildDisplayList } from "#/doc/displayList";
import type { TDoc } from "#/doc/schema";
import { docOfPlan, type INamePlan } from "#/editor/names/doc";

import { createPacker, type IPackedList } from "./pack";

export interface INameRequest {
	/** Which picture it's of, with the picture itself the first time this maker is asked for it. */
	picture: number;
	plan?: INamePlan;
	frame: number;
	time: number;
}

export interface INameReply {
	picture: number;
	frame: number;
	/** What to draw, or null when it couldn't be made. */
	list: IPackedList | null;
	/** How long it took to make, in ms. */
	took: number;
}

/** Makes frames of one picture after another: each picture's document once, then a frame a request. */
export const createNameMaker = () => {
	let current: { picture: number; doc: TDoc; pack: ReturnType<typeof createPacker> } | null = null;
	return ({ picture, plan, frame, time }: INameRequest): INameReply => {
		const since = performance.now();
		const reply = (list: IPackedList | null) => ({
			picture,
			frame,
			list,
			took: performance.now() - since,
		});
		try {
			if (plan) {
				current = { picture, doc: docOfPlan(plan), pack: createPacker() };
			}
			return reply(
				current?.picture === picture ? current.pack(buildDisplayList(current.doc, time)) : null,
			);
		} catch {
			return reply(null);
		}
	};
};
