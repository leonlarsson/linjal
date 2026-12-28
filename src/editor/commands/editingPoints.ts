import { surfaceProperty } from "#/doc/animation/animatable";
import { trackOf } from "#/doc/animation/pose";
import { isStraightEdge } from "#/doc/geometry/bezier";
import {
	connectWithLine,
	dissolvePoint,
	dropDoubledEdges,
	mergePoints,
	setEdgeCurved,
	setPointSmooth,
	weldPoints,
} from "#/doc/geometry/network";
import { topologyOf } from "#/doc/geometry/topology";
import { mainColorOf } from "#/doc/look/paint";
import { fanSurfaces, shadeFacets, subdivideEdges } from "#/doc/operations";
import { type TPaint } from "#/doc/schema/paint";

import { writeAnimated } from "../animating/animate";
import { notify } from "../asking/toasts";
import { editedShape, editor, selectedShapes, shapeById } from "../store/store";
import { pointsOfSelection } from "../tools/edit";
import { editShape } from "../tools/shared";

import { edgesInSelection } from "./selecting";
import { unlocked } from "./unlocked";

export const subdivideSelection = () => {
	const state = editor();
	const editing = editedShape(state);
	const edgeIds = edgesInSelection();

	if (!editing || edgeIds.length === 0) {
		return;
	}

	let made: string[] = [];
	editShape(editing.id, (shape) => {
		made = subdivideEdges(shape, edgeIds);
	});
	// Only the new points: an edge left selected would drag its far end along with them.
	state.select({ pointIds: made, edgeIds: [], surfaceKeys: [] });
};

/** Takes the selected points out of their lines without breaking the lines. */
export const dissolveSelection = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing || state.selection.pointIds.length === 0) {
		return;
	}

	let count = 0;
	editShape(
		editing.id,
		(shape) => {
			for (const id of state.selection.pointIds) {
				if (dissolvePoint(shape, id)) {
					count++;
				}
			}
		},
		{ changesSurfaces: true },
	);

	if (count === 0) {
		notify("Nothing to dissolve", "Only points with exactly two edges can be dissolved.");
	}
};

/** Merges selected points that sit on top of each other (or all of them, within a few pixels). */
export const weldSelection = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const among = state.selection.pointIds.length > 1 ? new Set(state.selection.pointIds) : undefined;
	let merged = 0;
	editShape(
		editing.id,
		(shape) => {
			merged = weldPoints(shape, 2 / state.view.zoom + 0.5, among);
		},
		{ changesSurfaces: true },
	);
	notify(
		merged > 0
			? `Welded ${merged} point${merged === 1 ? "" : "s"}`
			: "No points close enough to weld",
	);
};

/** Draws a line between two selected points, joining whatever it crosses. */
export const connectSelection = () => {
	const state = editor();
	const editing = editedShape(state);
	const [a, b, ...more] = state.selection.pointIds;

	if (!editing || !a || !b || more.length > 0) {
		return;
	}

	let made: string[] = [];
	editShape(
		editing.id,
		(shape) => {
			made = connectWithLine(shape, a, b);
		},
		{ changesSurfaces: true },
	);
	state.select({ pointIds: [], edgeIds: made, surfaceKeys: [] });
};

export const fanSelection = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing || state.selection.surfaceKeys.length === 0) {
		return;
	}

	let made: string[] = [];
	editShape(editing.id, (shape) => {
		made = fanSurfaces(shape, state.selection.surfaceKeys);
	});
	state.select({ pointIds: made, edgeIds: [], surfaceKeys: [] });
};

export const smoothSelection = (smooth: boolean) => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const ids = [...pointsOfSelection(editing, state.selection)];
	editShape(
		editing.id,
		(shape) => {
			if (smooth) {
				// Two points on the same spot look like one, but each has an edge of its own and
				// nothing to be smooth with: they become one point first. So do edges lying
				// exactly on one another, which make a point look like a meeting of three.
				const reach = 1.5 / state.view.zoom + 0.5;

				for (const id of ids) {
					const point = shape.points.find((candidate) => candidate.id === id);
					const twins = point
						? shape.points.filter(
								(other) =>
									other.id !== id && Math.hypot(other.x - point.x, other.y - point.y) < reach,
							)
						: [];

					for (const twin of twins) {
						mergePoints(shape, id, twin.id);
					}
				}

				dropDoubledEdges(shape);
			}

			for (const id of ids) {
				setPointSmooth(shape, id, smooth);
			}
		},
		{ changesSurfaces: true },
	);
	const kept = new Set(shapeById(editor().doc, editing.id)?.points.map((point) => point.id));
	state.select({ pointIds: state.selection.pointIds.filter((id) => kept.has(id)) });
};

export const curveSelection = (curved: boolean) => {
	const editing = editedShape(editor());
	const edgeIds = edgesInSelection();

	if (!editing || edgeIds.length === 0) {
		return;
	}

	editShape(editing.id, (shape) => {
		for (const id of edgeIds) {
			setEdgeCurved(shape, id, curved);
		}
	});
};

export const markSelectionAsDots = (isDot: boolean) => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const ids = pointsOfSelection(editing, state.selection);
	editShape(editing.id, (shape) => {
		for (const point of shape.points) {
			if (ids.has(point.id)) {
				point.isDot = isDot;
			}
		}

		if (isDot && !shape.dots.enabled) {
			shape.dots.enabled = true;
			shape.dots.placement = "markedPoints";
		}
	});
};

/** Fills the selected surfaces, or empties them with null. */
export const fillSelectedSurfaces = (paint: TPaint | null, coalesce?: string) => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const animated = state.selection.surfaceKeys.filter(
		(key) => paint && (state.autoKey || trackOf(state.doc, editing.id, surfaceProperty(key))),
	);

	if (paint && animated.length > 0) {
		// Where the fill has keyframes, the paint goes into one at the playhead.
		state.commit(
			(doc) => {
				for (const key of state.selection.surfaceKeys) {
					writeAnimated(doc, editing.id, surfaceProperty(key), paint);
				}
			},
			{ coalesce },
		);

		return;
	}

	editShape(
		editing.id,
		(shape) => {
			for (const key of state.selection.surfaceKeys) {
				if (paint) {
					shape.surfaces[key] = paint;
				} else if (shape.fill) {
					// Under the shape's own fill, the surface is kept empty.
					shape.surfaces[key] = null;
				} else {
					delete shape.surfaces[key];
				}
			}
		},
		{ coalesce },
	);
};

/** Shades a shape's surfaces (the selected ones while editing, else all) as the facets of one lit solid. */
export const shadeSelectionAsFacets = (color?: string) => {
	const state = editor();
	const { facetLightAngle, facetContrast } = state.toolOptions;
	const editing = editedShape(state);
	const shapes = editing ? [editing] : unlocked(selectedShapes(state));

	for (const shape of shapes) {
		const keys =
			editing && state.selection.surfaceKeys.length > 0 ? state.selection.surfaceKeys : undefined;
		const first = Object.values(shape.surfaces).find((paint) => paint?.kind === "solid");
		const base =
			color ??
			(shape.fill?.kind === "solid" ? shape.fill.color : null) ??
			(first?.kind === "solid" ? first.color : null) ??
			mainColorOf(shape.stroke.paint);
		editShape(
			shape.id,
			(draft) =>
				shadeFacets(
					draft,
					{ color: base, lightAngle: facetLightAngle, contrast: facetContrast, variation: 0.45 },
					keys,
				),
			{ coalesce: "shade-facets" },
		);
	}

	state.endCoalescing();

	if (shapes.every((shape) => topologyOf(shape).surfaces.length === 0)) {
		notify("No surfaces to shade", "Close a loop of lines to make a surface first.");
	}
};

export const isAnyEdgeCurved = () => {
	const editing = editedShape(editor());
	const ids = new Set(edgesInSelection());

	return editing?.edges.some((edge) => ids.has(edge.id) && !isStraightEdge(edge)) ?? false;
};
