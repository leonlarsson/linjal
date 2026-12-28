import { keepOnHotReload } from "#/lib/hot";

import { notify } from "../asking/toasts";
import { canRepeat } from "../commands/symmetry";
import { leavePixels, pictureInHand } from "../pixels/pictures";
import { type IEditorState, NO_SELECTION, type TToolId, useEditor } from "../store/store";

import { artboardTool } from "./artboard";
import { dotTool } from "./dot";
import { editTool } from "./edit";
import { gradientTool } from "./gradient";
import { handTool, zoomTool } from "./navigate";
import { bucketTool, eyedropperTool } from "./paint";
import { penTool } from "./pen";
import { pencilTool } from "./pencil";
import { withBlocks } from "./pixelBlocks";
import { pixelsTool } from "./pixels";
import { handleAt, selectTool } from "./select";
import { ellipseTool, gridTool, polygonTool, rectTool, starTool } from "./shapes";
import { withSizeDrag } from "./sizeDrag";
import { withSymmetryCenter } from "./symmetryCenter";
import { textTool } from "./text";
import type { ITool } from "./types";

/** Every tool, in the order the tool rail shows them. A null is a divider. */
export const TOOL_RAIL: (ITool | null)[] = [
	selectTool,
	editTool,
	null,
	penTool,
	pencilTool,
	dotTool,
	null,
	rectTool,
	ellipseTool,
	polygonTool,
	starTool,
	gridTool,
	textTool,
	null,
	bucketTool,
	gradientTool,
	eyedropperTool,
	null,
	artboardTool,
	handTool,
	zoomTool,
];

export const TOOLS: ITool[] = TOOL_RAIL.flatMap((tool) => (tool ? [tool] : []));

const BY_ID = new Map(
	// The pixel tools have a rail of their own (`ui/pixels/PixelRail.tsx`).
	[...TOOLS, pixelsTool].map((tool) => [
		tool.id,
		tool === selectTool
			? withBlocks(tool, (pointer) => handleAt(pointer) !== null)
			: withSizeDrag(canRepeat(tool.id) ? withSymmetryCenter(tool) : tool),
	]),
);

export const toolOf = (id: TToolId): ITool => BY_ID.get(id) ?? selectTool;

/**
 * However the tool changes (the rail, a key, a command), the one put down tidies up: a line
 * the pen was drawing ends, so no loose point is left behind, and the Select tool is never
 * left inside a shape's points. Subscribed once; a hot reload
 * only swaps what it calls.
 */
const leaving = keepOnHotReload("tool-leaving", () => {
	const holder = {
		leave: (_id: TToolId, _next: TToolId) => {},
		select: (_state: IEditorState) => {},
	};
	useEditor.subscribe((state, before) => {
		if (state.tool !== before.tool) {
			holder.leave(before.tool, state.tool);
		}

		if (state.isInPixels && state.selection !== before.selection) {
			holder.select(state);
		}
	});

	return holder;
});
leaving.select = (state) => {
	// Something else picked in the layers list: its tools are the vector ones.
	if (state.selection.shapeIds.length > 0 && !pictureInHand(state)) {
		leavePixels();
	}
};
leaving.leave = (id, next) => {
	const left = toolOf(id);

	if (left.onLeave) {
		left.onLeave();
	} else {
		left.onCancel?.();
	}

	const { doc, selection, select } = useEditor.getState();

	if (next === "select" && selection.editingId) {
		// The Select tool works on whole shapes: picking it steps out of a shape's points.
		select({ ...NO_SELECTION, shapeIds: [selection.editingId] });
	}

	if (next === "edit" && !selection.editingId && selection.shapeIds.length === 1) {
		// Edit points with one shape selected: straight into its points.
		const [shapeId] = selection.shapeIds;
		const shape = doc.shapes.find((candidate) => candidate.id === shapeId);

		if (shape?.text) {
			notify("Text has no points to edit", "Use Object → Convert to shapes first.");
		} else if (shape && !shape.pixels && !shape.isLocked) {
			select({ ...NO_SELECTION, shapeIds: [shapeId], editingId: shapeId });
		}
	}
};
