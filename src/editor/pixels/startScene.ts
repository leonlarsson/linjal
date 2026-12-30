import { repairDoc } from "#/doc/checking/repair";

import { startDoc } from "../keeping/saving";

import { enterPixels } from "./pictures";

/** One of the app's own pixel pictures as a document, with the pixel tools in hand; fetched when asked for. */
export const startScene = async (id: string) => {
	const { PIXEL_EXAMPLES } = await import("#/doc/pixels/examples");
	const doc = repairDoc(PIXEL_EXAMPLES.find((one) => one.id === id)?.make());

	if (!doc) {
		throw new Error(`No pixel picture is called ${id}`);
	}

	enterPixels();
	await startDoc(doc, { isFresh: true, then: () => enterPixels() });
};
