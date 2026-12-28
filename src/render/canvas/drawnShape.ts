import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { IDisplayList } from "#/doc/display/drawList";
import { membersOf } from "#/doc/groups";
import type { TDoc } from "#/doc/schema";
import type { TShape } from "#/doc/schema/shape";
import { shownShapeOf } from "#/editor/canvas/shown";
import type { IEditorState } from "#/editor/store/store";

/** What stamps a shape, hidden: it's needed to draw the stamps, and is in the picture already. */
const stampedBy = (doc: TDoc, { stamps }: TShape) => {
	if (!stamps.enabled) {
		return [];
	}

	const members = membersOf(doc, stamps.sourceId);

	return doc.shapes
		.filter((shape) => shape.id === stamps.sourceId || members.includes(shape))
		.map((shape) => ({ ...shape, isHidden: true }));
};

/**
 * A shape still being drawn as things to draw: the document with that shape alone, through the
 * same display list as everything else, so it shows live just as it'll be. The Viewport draws
 * it over the artwork it keeps, so a frame costs the line in hand however much is drawn already.
 */
export const listOfDrawnShape = (state: IEditorState, shape: TShape): IDisplayList => {
	const { doc } = state;
	const stamped = stampedBy(doc, shape);

	return buildDisplayList(
		{
			...doc,
			background: { ...doc.background, isTransparent: true },
			shapes: [...stamped, shownShapeOf(state, shape)],
			groups: stamped.length > 0 ? doc.groups : [],
			animation: { ...doc.animation, tracks: [] },
		},
		state.time,
	);
};
