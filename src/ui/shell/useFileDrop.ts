import { type DragEvent, useState } from "react";

import type { IFileHandle } from "#/editor/keeping/fileHandles";

type TBringIn = (files: File[], handles: (IFileHandle | null)[]) => Promise<void>;

/** Files dropped on something: what to put on its element, and whether any are held over it now. */
export const useFileDrop = (bringIn: TBringIn) => {
	const [isDropping, setDropping] = useState(false);
	const dropHandlers = {
		onDragOver: (event: DragEvent) => {
			if (event.dataTransfer.types.includes("Files")) {
				event.preventDefault();
				event.dataTransfer.dropEffect = "copy";
				setDropping(true);
			}
		},
		onDragLeave: (event: DragEvent) => {
			// Moving onto something inside it isn't leaving it.
			if (
				!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))
			) {
				setDropping(false);
			}
		},
		onDrop: (event: DragEvent) => {
			event.preventDefault();
			setDropping(false);
			// Where the browser hands over the files themselves, a dropped document is saved back to
			// its file. They must be asked for now, while the drop lasts.
			const files = [...event.dataTransfer.files];
			const asked = [...event.dataTransfer.items]
				.filter((item) => item.kind === "file")
				.map((item) => {
					const get = (item as { getAsFileSystemHandle?: () => Promise<unknown> })
						.getAsFileSystemHandle;

					return get ? get.call(item).catch(() => null) : null;
				});
			void Promise.all(asked).then((handles) =>
				bringIn(
					files,
					handles.map((handle) =>
						handle && (handle as { kind?: string }).kind === "file"
							? (handle as IFileHandle)
							: null,
					),
				),
			);
		},
	};

	return { isDropping, dropHandlers };
};
