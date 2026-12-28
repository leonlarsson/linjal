import type { TDoc } from "#/doc/schema";

import { isOpenAlready, openOnArrival, startDoc } from "../keeping/persistence";

import { drawWithSymmetry } from "./symmetry";
import type { INextLine } from "./symmetryOptions";

/**
 * Opens a document and starts drawing with symmetry in it.
 * The next line repeats, looks and moves as `line` says.
 * The center is in the document's px.      await openWithSymmetry.
 */
export const openWithSymmetry = async (doc: TDoc, line: INextLine = {}) => {
	const then = () => drawWithSymmetry(line);

	if (isOpenAlready()) {
		await startDoc(doc, { then });
	} else {
		openOnArrival(doc, null, { then });
	}
};
