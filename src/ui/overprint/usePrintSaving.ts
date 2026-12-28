import { useState } from "react";

import { docOfOverprint, type TOverprint } from "#/doc/print/overprint";
import { notify } from "#/editor/asking/toasts";
import { nameOfOverprint } from "#/editor/overprint/offeredPrints";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { exportDoc } from "#/render/exports";

import { useDone } from "../kit";

/** The print as its document, in its frame if it has one, by the name it's saved under. */
export const docToSave = (print: TOverprint) => ({
	...docOfOverprint(print, { framed: true }),
	name: nameOfOverprint(print),
});

/** Saves a print as a file: which one is being made, and which was made just now. */
export const usePrintSaving = (print: TOverprint) => {
	const { isDone, markDone } = useDone();
	const [making, setMaking] = useState<"png" | "svg" | null>(null);
	const save = async (format: "png" | "svg", scale = 1) => {
		setMaking(format);

		try {
			const doc = docToSave(print);
			downloadBlob(
				await exportDoc(doc, { format, scale, time: 0 }),
				`${fileNameOf(doc.name)}.${format}`,
			);
			markDone(format, `${format.toUpperCase()} saved`);
		} catch {
			notify(`Couldn't make the ${format.toUpperCase()}`, "Try a smaller size.", "error");
		}

		setMaking(null);
	};

	return { save, making, isDone, markDone };
};
