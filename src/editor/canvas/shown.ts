import type { IScene } from "#/doc/display/posed";
import { sceneOf } from "#/doc/display/scene";
import { mainColorOf } from "#/doc/look/paint";
import type { TDoc } from "#/doc/schema";
import type { TShape } from "#/doc/schema/shape";

import type { IEditorState, IPreview } from "../store/store";

/**
 * The document as the canvas shows it, which isn't always as it is: Solo leaves out all but
 * some shapes, and Outline view draws every path as a thin line with nothing filled. Only the
 * canvas and picking on it read this; the document itself, and every export, are untouched.
 */

type TState = Pick<IEditorState, "doc" | "soloIds" | "preferences" | "view" | "isPlaying">;

/** A shape as a hairline of its paths, whatever its look: for Outline view. */
const asOutline = (shape: TShape, width: number): TShape => ({
	...shape,
	fill: null,
	surfaces: {},
	pixels: undefined,
	stroke: {
		...shape.stroke,
		enabled: true,
		widthProfile: [],
		paint: {
			kind: "solid",
			color: shape.stroke.enabled
				? mainColorOf(shape.stroke.paint)
				: shape.fill
					? mainColorOf(shape.fill)
					: mainColorOf(shape.stroke.paint),
		},
		width,
		dashLength: 0,
		trimStart: 0,
		trimEnd: 1,
	},
	points: shape.points.some(({ widthShare }) => widthShare !== undefined)
		? shape.points.map(({ widthShare: _, ...point }) => point)
		: shape.points,
	edges: shape.edges.map((edge) =>
		edge.width === null && !edge.isHidden ? edge : { ...edge, width: null, isHidden: false },
	),
	glow: { ...shape.glow, enabled: false },
	dots: { ...shape.dots, enabled: false },
	opacity: 1,
	blend: "normal",
});

let last: { doc: TDoc; solo: string[] | null; width: number | null; shown: TDoc } | null = null;

/** The ids Solo shows, or null when it's off (or names nothing that's still there). */
export const soloOf = (state: Pick<IEditorState, "doc" | "soloIds">): Set<string> | null => {
	if (!state.soloIds) {
		return null;
	}

	const ids = new Set(state.soloIds);

	return state.doc.shapes.some((shape) => ids.has(shape.id)) ? ids : null;
};

let lastPreviewed: { doc: TDoc; preview: IPreview; shown: TDoc } | null = null;

/** A document as a dialog's preview would leave it. */
export const withPreview = (doc: TDoc, preview: IPreview | null): TDoc => {
	if (!preview) {
		return doc;
	}

	if (lastPreviewed && lastPreviewed.doc === doc && lastPreviewed.preview === preview) {
		return lastPreviewed.shown;
	}

	const shown: TDoc = { ...doc, ...preview.apply(doc) };
	lastPreviewed = { doc, preview, shown };

	return shown;
};

/**
 * How wide Outline view draws its lines, null when it's off: one screen pixel at any zoom, in
 * steps so zooming doesn't rebuild it every frame.
 */
const outlineWidthOf = (state: Pick<IEditorState, "preferences" | "view" | "isPlaying">) =>
	state.preferences.showsOutlines && !state.isPlaying
		? 2 ** (Math.round(Math.log2(1.25 / state.view.zoom) * 2) / 2)
		: null;

/** A shape that isn't in the document yet, as the canvas would show it. */
export const shownShapeOf = (state: TState, shape: TShape): TShape => {
	const width = outlineWidthOf(state);

	return width === null ? shape : asOutline(shape, width);
};

export const shownDocOf = (state: TState): TDoc => {
	const solo = state.isPlaying ? null : state.soloIds;
	const width = outlineWidthOf(state);

	if (!solo && width === null) {
		return state.doc;
	}

	if (last && last.doc === state.doc && last.solo === solo && last.width === width) {
		return last.shown;
	}

	const only = soloOf(state);
	const shown: TDoc = {
		...state.doc,
		groups:
			width === null
				? state.doc.groups
				: state.doc.groups.map((group) => ({
						...group,
						opacity: 1,
						blend: "normal" as const,
						isClipped: false,
					})),
		shapes: state.doc.shapes.map((shape) => {
			const kept = only && !only.has(shape.id) ? { ...shape, isHidden: true } : shape;

			return width === null || kept.isHidden ? kept : asOutline(kept, width);
		}),
	};
	last = { doc: state.doc, solo, width, shown };

	return shown;
};

/**
 * While the playhead moves, patterns that move may be shown by pictures of them: the canvas then
 * draws a document with a rectangle in place of each (`render/playing/patternPlayer.ts`), and leaves it
 * here for whoever asks what's on the canvas without anything being changed by it, so pointing
 * at the picture doesn't make every shape of the pattern again for each frame.
 */
let played: { of: TDoc[]; doc: TDoc; time: number } | null = null;

/** `of` is the document it stands for, as it is and as Solo and Outline view have it. */
export const setPlayedDoc = (now: typeof played) => {
	played = now;
};

/**
 * The document's shapes as the canvas shows them at the playhead: to point at, or to draw marks
 * over. What changes the document asks `sceneOf()`, which has every shape there is.
 */
export const sceneShown = ({ doc, time }: Pick<IEditorState, "doc" | "time">): IScene =>
	played?.of.includes(doc) ? sceneOf(played.doc, played.time) : sceneOf(doc, time);
