import { useEffect } from "react";

import { useEditor } from "#/editor/store/store";

import { ExportDocDialog } from "./ExportDocDialog";

/** File → Export: the picture or the loop, as a file. */
export const ExportDialog = () => {
	const isPrint = useEditor((s) => s.dialog === "print");
	const isOpen = useEditor((s) => s.dialog === "export") || isPrint;
	const setDialog = useEditor((s) => s.setDialog);
	const doc = useEditor((s) => s.doc);
	// What plays behind the dialog waits until it's closed, so it takes nothing from an export.
	useEffect(() => {
		if (!isOpen || !useEditor.getState().isPlaying) {
			return;
		}

		const { setPlaying } = useEditor.getState();
		setPlaying(false);

		return () => setPlaying(true);
	}, [isOpen]);

	// Mounted only while open, so its choices start fresh and the preview costs nothing otherwise.
	return isOpen ? (
		<ExportDocDialog
			doc={doc}
			time={useEditor.getState().time}
			wants={isPrint ? "print" : undefined}
			onClose={() => setDialog(null)}
		/>
	) : null;
};
