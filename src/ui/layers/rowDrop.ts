import type { DragEvent } from "react";

/** What a row of a list of layers does with a row dragged over it: say on which side, and take it. */
export const rowDrop = (
	onDragOver: (side: "above" | "below" | null) => void,
	onDropped: (data: string) => void,
) => ({
	onDragOver: (event: DragEvent<HTMLDivElement>) => {
		event.preventDefault();
		const box = event.currentTarget.getBoundingClientRect();
		onDragOver(event.clientY < box.top + box.height / 2 ? "above" : "below");
	},
	onDragLeave: () => onDragOver(null),
	onDrop: (event: DragEvent<HTMLDivElement>) => {
		event.preventDefault();
		const data = event.dataTransfer.getData("text/plain");
		onDragOver(null);
		onDropped(data);
	},
});
