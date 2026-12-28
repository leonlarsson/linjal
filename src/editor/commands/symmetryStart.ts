import { type TDoc } from "#/doc/schema";

import { isOpenAlready, openOnArrival, startDoc } from "../keeping/persistence";

import { drawWithSymmetry } from "./symmetry";
import type { INextLine } from "./symmetryOptions";

/**
 * Opens a document and starts drawing with symmetry in it: for a page that has a drawing in
 * hand whose lines repeat (the start page, say) and sends it to the editor to be gone on with.
 * The next line repeats, looks and moves as `line` says, and as the last line in the document
 * does in whatever it leaves out. The center is in the document's px.
 *
 *     await openWithSymmetry(doc, { copyCount: 6, center: [300, 420], color: "#ff3d81" });
 *
 * Called from another page than the editor's, go to the editor (`/`) after it. The document is
 * kept in this browser from then on, as any that's worked on.
 */
export const openWithSymmetry = async (doc: TDoc, line: INextLine = {}) => {
	const then = () => drawWithSymmetry(line);

	if (isOpenAlready()) {
		await startDoc(doc, { then });
	} else {
		openOnArrival(doc, null, { then });
	}
};
