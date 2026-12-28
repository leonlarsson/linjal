import { type Draft, produce } from "immer";
import { create } from "zustand";

import { surfaceOfProperty, surfaceTrackRenames } from "#/doc/animation/animatable";
import { freshTopologyOf, keepSurfaces } from "#/doc/geometry/topology";
import { deepestGroupHolding, tidyGroups } from "#/doc/groups";
import { syncLinked } from "#/doc/links";
import { DEFAULT_BRUSH, type IBrush } from "#/doc/makers";
import { numberDrawnNames } from "#/doc/names";
import { type TDoc } from "#/doc/schema";
import { type TEase } from "#/doc/schema/animation";
import { type TShape } from "#/doc/schema/shape";
import { STARTERS } from "#/doc/starters";
import { keepOnHotReload } from "#/lib/hot";
import { clamp } from "#/lib/math";

import { DEFAULT_SYMMETRY, type ISymmetryOptions } from "../commands/symmetryOptions";

/** The group being worked inside, or null: at the top of the document, or once that group is gone. */
export const enteredGroupOf = (state: Pick<IEditorState, "doc" | "enteredGroupId">) =>
	state.enteredGroupId !== null &&
	state.doc.groups.some((group) => group.id === state.enteredGroupId)
		? state.enteredGroupId
		: null;

/** Keyframes of a surface's fill stay with the surface when an edit gives it a new key. */
const withSurfaceTracksFollowing = (before: TDoc, after: TDoc) => {
	if (!after.animation.tracks.some((track) => surfaceOfProperty(track.property) !== null)) {
		return after;
	}

	const renames = surfaceTrackRenames(
		after.animation.tracks,
		new Map(before.shapes.map((shape) => [shape.id, shape])),
		new Map(after.shapes.map((shape) => [shape.id, shape])),
		(shape) => freshTopologyOf(shape).surfaces.map((surface) => surface.key),
	);

	if (renames.size === 0) {
		return after;
	}

	return produce(after, (draft) => {
		for (const track of draft.animation.tracks) {
			track.property = renames.get(track.id) ?? track.property;
		}
	});
};

/**
 * The editor's state: the document with its history, and everything about how it's being
 * looked at and worked on (the selection, the view, the playhead, the tool), which never goes
 * into the document.
 */

export type TToolId =
	| "select"
	| "edit"
	| "pen"
	| "pencil"
	| "dot"
	| "rect"
	| "ellipse"
	| "polygon"
	| "star"
	| "grid"
	| "text"
	| "bucket"
	| "gradient"
	| "eyedropper"
	| "artboard"
	| "hand"
	| "zoom"
	/** The pixel tools, all of them: `editor/pixels/options.ts` says which is in hand. */
	| "pixels";

export interface ISelection {
	/** The selected shapes. While editing one, it's the only one here. */
	shapeIds: string[];
	/** The shape whose points, edges and surfaces are being worked on; null in object mode. */
	editingId: string | null;
	pointIds: string[];
	edgeIds: string[];
	surfaceKeys: string[];
}

export const NO_SELECTION: ISelection = {
	shapeIds: [],
	editingId: null,
	pointIds: [],
	edgeIds: [],
	surfaceKeys: [],
};

/** Where the document sits on screen: a document point p shows at p × zoom + (x, y). */
export interface IView {
	zoom: number;
	x: number;
	y: number;
}

export interface IToolOptions {
	polygonCornerCount: number;
	starCornerCount: number;
	starInnerRadiusShare: number;
	/** Polygons and stars get lines from the middle to every corner. */
	hasSpokes: boolean;
	gridColumnCount: number;
	gridRowCount: number;
	gridHasDiagonals: boolean;
	/** How much the pencil smooths a drawn line, 0 to 1. */
	pencilSmoothing: number;
	/** The dot tool's distance between dots while dragging. */
	dotSpacing: number;
	/** What the bucket's light does when it shades facets. */
	facetLightAngle: number;
	facetContrast: number;
	/** Where the artboard holds still when its size is changed: [0, 0] its top left, [1, 1] its bottom right. */
	artboardAnchor: [number, number];
	/** The artwork is made larger or smaller with the artboard. */
	artboardScalesArtwork: boolean;
	/** The artboard's width and height change together, keeping their proportion. */
	artboardKeepsProportion: boolean;
	/** Whether what the drawing tools make repeats round a center, and how. */
	symmetry: ISymmetryOptions;
}

export interface IPreferences {
	snapsToGrid: boolean;
	snapsToPoints: boolean;
	/** Auto-select: a press on the canvas with the Select tool selects what's under it. Off, it moves what's already selected, wherever it lands. */
	selectsOnClick: boolean;
	gridSize: number;
	showsGrid: boolean;
	/**
	 * The editor's marks over the artwork: the selection's box and handles, guides, the grid,
	 * the artboard's edge. Off, the canvas shows the artwork alone, though everything still works.
	 */
	showsExtras: boolean;
	/** Rulers along the top and left of the canvas, which guides are dragged out of. */
	showsRulers: boolean;
	showsGuides: boolean;
	/** Guides stay where they are: a press on one goes to what's under it. */
	locksGuides: boolean;
	snapsToGuides: boolean;
	/** Draws the artboard at its own pixel size, enlarged without smoothing. */
	showsPixels: boolean;
	/** Outline view: the canvas draws every path as a thin line, with nothing filled. */
	showsOutlines: boolean;
	/** Leaves out whatever is off the artboard, as an export does. */
	cropsToArtboard: boolean;
	showsTimeline: boolean;
	showsLayers: boolean;
	showsInspector: boolean;
	/** Plays at the document's frame rate, as exports will, instead of as smoothly as the screen can. */
	playsInFrames: boolean;
	/** Whether the interface is dressed in pixels while pixels are drawn. */
	hasPixelLook: boolean;
	/** The panels' sizes, in px, as they were last dragged to. */
	sidePanelWidth: number;
	layersHeight: number;
	timelineHeight: number;
	/** Folded to its header: still there, taking a row. */
	isLayersFolded: boolean;
	isTimelineFolded: boolean;
	/** The tab of the properties panel that was opened last. */
	inspectorTab: "shape" | "style" | "motion" | "effects";
	/** The timeline lists every shape that moves, not only the selected ones. */
	timelineShowsAll: boolean;
	/** Whether a pixel picture's frames play small beside its strip. */
	showsFramePreview: boolean;
	/** Changing the loop's length moves every keyframe with it, so the animation slows or speeds up. */
	lengthStretchesKeys: boolean;
	/** Scale's width and height change together, keeping their proportion (the chain between them). */
	scaleKeepsProportion: boolean;
	/** The easing a new keyframe is given: how the value arrives at it. */
	newKeyEase: Exclude<TEase, "custom">;
	/** Shows the New document window on every start, not only when nothing was open last. */
	opensNewOnStart: boolean;
	/**
	 * Save writes back to the file a document was opened from or last saved to, where the
	 * browser can. Off, Save always downloads a copy.
	 */
	savesToSameFile: boolean;
	/** Shortcuts that are one key alone (V, K, ?) work. Off, only those with Ctrl, Alt or a named key do. */
	usesSingleKeys: boolean;
}

/** The panels' sizes before anyone drags them, and what a double-click on an edge goes back to. */
export const PANEL_SIZES = { sidePanelWidth: 356, layersHeight: 300, timelineHeight: 200 };

/** Every preference as it is before anyone changes it. */
export const DEFAULT_PREFERENCES: IPreferences = {
	snapsToGrid: false,
	snapsToPoints: true,
	selectsOnClick: true,
	gridSize: 16,
	showsGrid: false,
	showsExtras: true,
	showsRulers: true,
	showsGuides: true,
	locksGuides: false,
	snapsToGuides: true,
	showsPixels: false,
	showsOutlines: false,
	cropsToArtboard: false,
	showsTimeline: true,
	showsLayers: true,
	showsInspector: true,
	playsInFrames: false,
	hasPixelLook: true,
	...PANEL_SIZES,
	isLayersFolded: false,
	isTimelineFolded: false,
	inspectorTab: "shape",
	timelineShowsAll: false,
	showsFramePreview: true,
	lengthStretchesKeys: true,
	scaleKeepsProportion: true,
	newKeyEase: "easeInOut",
	opensNewOnStart: false,
	savesToSameFile: true,
	usesSingleKeys: true,
};

export interface IPreview {
	/** The shapes and groups to draw in place of the document's own. */
	apply: (doc: TDoc) => Pick<TDoc, "shapes" | "groups"> & Partial<Pick<TDoc, "animation">>;
	/** How many shapes it would make. */
	shapeCount: number;
	/** How long its loop is, in seconds, where that isn't the document's. */
	loopLength?: number;
}

/** Where a document open to be looked at came from (`viewing` in the store). */
export interface IViewing {
	from: "template" | "shared";
	/** When a shared link stops working (ISO), if known. */
	expiresAt: string | null;
}

export type TDialog =
	| "about"
	| "export"
	| "print"
	| "new"
	| "keys"
	| "guide"
	| "text"
	| "commands"
	| "pasteSvg"
	| "offset"
	| "guidePosition"
	| "scatter"
	| "turnIntoPixels"
	| "pixelSize"
	| "pattern"
	| "repeat"
	| "readyMotions"
	| "ease"
	| "lapEase"
	| "preferences"
	| "share"
	| null;

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 64;
const HISTORY_LIMIT = 200;

interface ICommitOptions {
	/** Commits in a row with the same key become one undo step (a drag, a slider, typing). */
	coalesce?: string;
	/**
	 * Where the document's corner now lies, when the edit moves everything in it (the artboard
	 * grew to the left): see `cornerOf()`. The view moves along, so what's drawn stays put.
	 */
	corner?: [number, number];
}

/**
 * Where a document's top left corner lies from where it was as the document was opened. An edit
 * that moves the corner moves everything's coordinates, and the view follows by the difference,
 * on undo and redo too. It's about looking at the document, so it's kept beside it, not in it.
 */
const corners = keepOnHotReload("doc-corners", () => new WeakMap<TDoc, [number, number]>());

export const cornerOf = (doc: TDoc): [number, number] => corners.get(doc) ?? [0, 0];

const setCorner = (doc: TDoc, corner: [number, number]) => {
	if (corner[0] !== 0 || corner[1] !== 0) {
		corners.set(doc, corner);
	}
};

/** The view that shows `next` where `before` was. */
const viewFollowing = (view: IView, before: TDoc, next: TDoc): IView => {
	const [from, to] = [cornerOf(before), cornerOf(next)];

	return from[0] === to[0] && from[1] === to[1]
		? view
		: {
				...view,
				x: view.x + (to[0] - from[0]) * view.zoom,
				y: view.y + (to[1] - from[1]) * view.zoom,
			};
};

export interface IEditorState {
	doc: TDoc;
	past: TDoc[];
	future: TDoc[];
	coalesceKey: string | null;

	selection: ISelection;
	tool: TToolId;
	/** The tools at hand are the pixel ones, in place of the vector ones. */
	isInPixels: boolean;
	view: IView;
	viewportSize: { width: number; height: number };
	/** The playhead, in seconds. */
	time: number;
	isPlaying: boolean;
	/** Changing an animatable property sets a keyframe at the playhead. */
	autoKey: boolean;
	/** Keyframes selected in the timeline, by id. */
	selectedKeyIds: string[];
	brush: IBrush;
	toolOptions: IToolOptions;
	preferences: IPreferences;
	dialog: TDialog;
	/**
	 * Nothing is open: the start page shows in the editor's place. A document is still in the
	 * store (an untouched one nothing shows), so nothing has to cope with there being none.
	 */
	isHome: boolean;
	setHome: (isHome: boolean) => void;
	/**
	 * A document from a link (a template, or one shared by link) open to be looked at: the
	 * artwork alone, playing, under a bar that offers to edit a copy. Not kept until then.
	 */
	viewing: IViewing | null;
	setViewing: (viewing: IViewing | null) => void;
	/** One line about what the tool in hand is doing, for the status bar. */
	status: string | null;
	/** The document as a file last had it (saved to one, opened from one, or started fresh). */
	docOnFile: TDoc | null;
	/** False when the last try to keep the document in this browser failed (storage full or off). */
	isKeptInBrowser: boolean;
	/** The name of the file Save writes back to, where the browser was given one for this document. */
	fileName: string | null;
	setSaved: (
		saved: Partial<Pick<IEditorState, "docOnFile" | "isKeptInBrowser" | "fileName">>,
	) => void;
	/** The groups shown open in the layer list. Any other is folded to its row. */
	unfoldedGroupIds: string[];
	/** The group being worked inside: only what's in it can be picked. Read it with `enteredGroupOf()`. */
	enteredGroupId: string | null;
	/** What the inspector's search holds: the settings shown are those it finds, from every tab. */
	inspectorQuery: string;
	setInspectorQuery: (inspectorQuery: string) => void;
	/** The document's own settings were asked for: the inspector opens them, whatever is in hand. */
	asksDocumentSettings: boolean;
	setAsksDocumentSettings: (asksDocumentSettings: boolean) => void;

	commit: (recipe: (doc: Draft<TDoc>) => void, options?: ICommitOptions) => void;
	/** Ends a run of coalesced commits, so the next one starts a new undo step. */
	endCoalescing: () => void;
	undo: () => void;
	redo: () => void;
	/**
	 * Changes the document as part of the step it's already at: no undo step of its own. For
	 * finishing an edit that had to wait (a font still on its way), never for an edit itself.
	 */
	amendDoc: (recipe: (doc: Draft<TDoc>) => void) => void;
	/** Opens another document, forgetting the history. */
	openDoc: (doc: TDoc) => void;

	select: (selection: Partial<ISelection>) => void;
	setTool: (tool: TToolId) => void;
	setView: (view: IView) => void;
	setViewportSize: (width: number, height: number) => void;
	setTime: (time: number) => void;
	/** Moves the playhead between frames: what smooth playback does. Everything else uses `setTime`. */
	setTimeBetweenFrames: (time: number) => void;
	setPlaying: (isPlaying: boolean) => void;
	setAutoKey: (autoKey: boolean) => void;
	setSelectedKeyIds: (ids: string[]) => void;
	setBrush: (brush: Partial<IBrush>) => void;
	setToolOptions: (options: Partial<IToolOptions>) => void;
	setPreferences: (preferences: Partial<IPreferences>) => void;
	setDialog: (dialog: TDialog) => void;
	/** Whether the pointer is over the timeline: the status bar then says what works there. */
	isOverTimeline: boolean;
	setOverTimeline: (isOverTimeline: boolean) => void;
	setGroupUnfolded: (groupId: string, isUnfolded: boolean) => void;
	/** Solo: the only shapes the canvas shows, or null for all of them. Read it with `soloOf()`. */
	soloIds: string[] | null;
	setSolo: (shapeIds: string[] | null) => void;
	/** Which stop of the gradient in hand is picked, on the canvas and in the panel alike. */
	pickedStop: number;
	setPickedStop: (index: number) => void;
	/** Steps into a group to work on what's in it (null: back out to the whole document). */
	enterGroup: (groupId: string | null) => void;
	setStatus: (status: string | null) => void;
	/**
	 * What a dialog would make of the document with its settings as they are, shown on the
	 * canvas without touching the document.
	 */
	preview: IPreview | null;
	setPreview: (preview: IPreview | null) => void;
	/** The pattern group the Generate pattern dialog is changing, or null when it makes a new one. */
	patternGroupId: string | null;
	/** The guide whose position is being typed (the `guidePosition` dialog). */
	typedGuideId: string | null;
}

/**
 * What's kept in step with every change, by code the store can't reach from here (text set
 * along a line is laid out again when the line changes, which takes its font). It's given the
 * document before and after a commit and returns the one to keep, as part of the same undo step.
 */
const following = keepOnHotReload("doc-following", () => ({
	follow: (_before: TDoc, next: TDoc): TDoc => next,
	opened: (_doc: TDoc) => {},
}));

/** What's told of every document as it's opened (text brings older documents up to date). */
export const setDocOpened = (opened: (doc: TDoc) => void) => {
	following.opened = opened;
};

export const setDocFollower = (follow: (before: TDoc, next: TDoc) => TDoc) => {
	following.follow = follow;
};

/** Drops whatever the selection names that the document no longer has. */
const selectionIn = (doc: TDoc, selection: ISelection): ISelection => {
	const shapeIds = selection.shapeIds.filter((id) => doc.shapes.some((shape) => shape.id === id));
	const editing = doc.shapes.find((shape) => shape.id === selection.editingId);

	if (!editing) {
		return shapeIds.length === selection.shapeIds.length && selection.editingId === null
			? selection
			: { ...NO_SELECTION, shapeIds };
	}

	const pointIds = new Set(editing.points.map((point) => point.id));
	const edgeIds = new Set(editing.edges.map((edge) => edge.id));

	return {
		shapeIds: [editing.id],
		editingId: editing.id,
		pointIds: selection.pointIds.filter((id) => pointIds.has(id)),
		edgeIds: selection.edgeIds.filter((id) => edgeIds.has(id)),
		// Surfaces are named by their edges, so one whose edges are all still there may still be one.
		surfaceKeys: selection.surfaceKeys.filter((key) =>
			key.split("+").every((id) => edgeIds.has(id)),
		),
	};
};

/**
 * The document the editor has before any is opened, made when it's first asked for: a server may
 * import this for a page that has no editor, and the Workers runtime makes no ids at import.
 */
const unopened = { doc: null as TDoc | null };

/** Tools for either kind of drawing: the others are the vector ones, or the pixel ones. */
export const isForBothModes = (tool: TToolId) =>
	tool === "select" || tool === "artboard" || tool === "hand" || tool === "zoom";

export const useEditor = keepOnHotReload("editor-store", () =>
	create<IEditorState>()((set, get) => ({
		get doc() {
			unopened.doc ??= STARTERS[0].create();

			return unopened.doc;
		},
		past: [],
		future: [],
		coalesceKey: null,

		selection: NO_SELECTION,
		tool: "select",
		isInPixels: false,
		view: { zoom: 1, x: 0, y: 0 },
		viewportSize: { width: 0, height: 0 },
		time: 0,
		isPlaying: false,
		autoKey: false,
		selectedKeyIds: [],
		brush: DEFAULT_BRUSH,
		toolOptions: {
			polygonCornerCount: 6,
			starCornerCount: 5,
			starInnerRadiusShare: 0.45,
			hasSpokes: false,
			gridColumnCount: 4,
			gridRowCount: 4,
			gridHasDiagonals: false,
			pencilSmoothing: 0.5,
			dotSpacing: 16,
			facetLightAngle: -120,
			facetContrast: 0.4,
			artboardAnchor: [0.5, 0.5],
			artboardScalesArtwork: false,
			artboardKeepsProportion: false,
			symmetry: DEFAULT_SYMMETRY,
		},
		preferences: DEFAULT_PREFERENCES,
		dialog: null,
		isHome: false,
		setHome: (isHome) => set({ isHome }),
		viewing: null,
		setViewing: (viewing) => set({ viewing }),
		status: null,
		preview: null,
		patternGroupId: null,
		typedGuideId: null,
		setPreview: (preview) => set({ preview }),
		unfoldedGroupIds: [],
		enteredGroupId: null,
		inspectorQuery: "",
		asksDocumentSettings: false,
		docOnFile: null,
		isKeptInBrowser: true,
		fileName: null,
		setSaved: (saved) => set(saved),

		commit: (recipe, options) => {
			const { doc, past, coalesceKey, selection, view } = get();
			const inside = enteredGroupOf(get());
			const before = inside === null ? null : new Set(doc.shapes.map((shape) => shape.id));
			let next = produce(doc, (draft) => {
				recipe(draft);

				if (draft.shapes.length > doc.shapes.length) {
					// A second rectangle is "Rectangle 2".
					const known = new Set(doc.shapes.map((shape) => shape.id));
					numberDrawnNames(draft.shapes as TShape[], (shape) => !known.has(shape.id));
				}

				// What's made while working inside a group is made in that group.
				if (before && draft.groups.some((group) => group.id === inside)) {
					for (const shape of draft.shapes) {
						if (shape.groupId === null && !before.has(shape.id)) {
							shape.groupId = inside;
						}
					}
				}

				// Whatever was done to the shapes, a group's stay together.
				tidyGroups(draft as TDoc);

				// A group that's gone takes its own keyframes with it.
				if (doc.groups.length > 0 && draft.animation.tracks.length > 0) {
					const kept = new Set(draft.groups.map((group) => group.id));
					const gone = new Set(
						doc.groups.filter((group) => !kept.has(group.id)).map((group) => group.id),
					);

					if (gone.size > 0 && draft.animation.tracks.some((track) => gone.has(track.shapeId))) {
						draft.animation.tracks = draft.animation.tracks.filter(
							(track) => !gone.has(track.shapeId),
						);
					}
				}
			});

			if (next === doc) {
				return;
			}

			next = keepSurfaces(doc, next);
			next = withSurfaceTracksFollowing(doc, next);
			// Linked copies take what was changed in one of them.
			next = syncLinked(doc, next);
			next = following.follow(doc, next);
			setCorner(next, options?.corner ?? cornerOf(doc));
			const continues = options?.coalesce !== undefined && options.coalesce === coalesceKey;
			set({
				doc: next,
				past: continues ? past : [...past.slice(-HISTORY_LIMIT + 1), doc],
				future: [],
				coalesceKey: options?.coalesce ?? null,
				selection: selectionIn(next, selection),
				view: viewFollowing(view, doc, next),
			});
		},
		endCoalescing: () => set({ coalesceKey: null }),
		undo: () => {
			const { doc, past, future, selection, view } = get();
			const previous = past[past.length - 1];

			if (!previous) {
				return;
			}

			set({
				doc: previous,
				past: past.slice(0, -1),
				future: [doc, ...future],
				coalesceKey: null,
				selection: selectionIn(previous, selection),
				view: viewFollowing(view, doc, previous),
				selectedKeyIds: [],
			});
		},
		redo: () => {
			const { doc, past, future, selection, view } = get();
			const [next, ...rest] = future;

			if (!next) {
				return;
			}

			set({
				doc: next,
				past: [...past, doc],
				future: rest,
				coalesceKey: null,
				selection: selectionIn(next, selection),
				view: viewFollowing(view, doc, next),
				selectedKeyIds: [],
			});
		},
		amendDoc: (recipe) => {
			const { doc } = get();
			const next = produce(doc, recipe);
			setCorner(next, cornerOf(doc));
			set({ doc: next });
		},

		openDoc: (doc) => {
			const { toolOptions } = get();
			set({
				doc,
				// A center put somewhere was for the document before: it's back in the middle.
				toolOptions: {
					...toolOptions,
					symmetry: {
						...toolOptions.symmetry,
						center: null,
						centerShapeId: null,
						turn: 0,
						isMovingCenter: false,
						lineEffects: [],
						lineBlend: "normal",
					},
				},
				past: [],
				future: [],
				coalesceKey: null,
				selection: NO_SELECTION,
				selectedKeyIds: [],
				time: 0,
				isPlaying: false,
				soloIds: null,
				fileName: null,
				isHome: false,
				viewing: null,
			});
			following.opened(doc);
		},

		enterGroup: (enteredGroupId) => set({ enteredGroupId }),
		setInspectorQuery: (inspectorQuery) => set({ inspectorQuery }),
		setAsksDocumentSettings: (asksDocumentSettings) => set({ asksDocumentSettings }),
		soloIds: null,
		setSolo: (soloIds) => set({ soloIds }),
		pickedStop: 0,
		setPickedStop: (pickedStop) => set({ pickedStop }),
		select: (selection) => {
			const next = { ...get().selection, ...selection };
			// Selecting something outside the group being worked in steps out as far as needed.
			const { doc, enteredGroupId } = get();

			if (enteredGroupId !== null && next.shapeIds.length > 0) {
				const picked = doc.shapes.filter((shape) => next.shapeIds.includes(shape.id));
				const holding = deepestGroupHolding(doc, enteredGroupId, picked);

				if (holding !== enteredGroupId) {
					set({ enteredGroupId: holding });
				}
			}

			// Text has no points of its own to work on: its outline is drawn from its words.
			// Nor has a pixel picture: they're only the box it lies in.
			const hasNoPoints =
				next.editingId !== null &&
				get().doc.shapes.some(
					(shape) => shape.id === next.editingId && (shape.text !== null || shape.pixels),
				);
			set({
				selection: hasNoPoints
					? { ...NO_SELECTION, shapeIds: next.editingId ? [next.editingId] : [] }
					: next,
			});
		},
		setTool: (tool) =>
			set({
				tool,
				status: null,
				isInPixels: tool === "pixels" || (get().isInPixels && isForBothModes(tool)),
			}),
		setView: (view) => set({ view: { ...view, zoom: clamp(view.zoom, MIN_ZOOM, MAX_ZOOM) } }),
		setViewportSize: (width, height) => set({ viewportSize: { width, height } }),
		setTime: (time) => {
			const { framesPerSecond } = get().doc.animation;
			const duration = get().preview?.loopLength ?? get().doc.animation.duration;
			// The playhead sits on frames, so a keyframe set now can be found again.
			const frame = Math.round(clamp(time, 0, duration) * framesPerSecond);
			set({ time: Math.min(frame / framesPerSecond, duration) });
		},
		setTimeBetweenFrames: (time) => {
			const { doc, preview } = get();
			set({ time: clamp(time, 0, preview?.loopLength ?? doc.animation.duration) });
		},
		setPlaying: (isPlaying) => {
			set({ isPlaying });

			if (!isPlaying) {
				// Paused, the playhead is on a frame again.
				get().setTime(get().time);
			}
		},
		setAutoKey: (autoKey) => set({ autoKey }),
		setSelectedKeyIds: (selectedKeyIds) => set({ selectedKeyIds }),
		setBrush: (brush) => set({ brush: { ...get().brush, ...brush } }),
		setToolOptions: (options) => set({ toolOptions: { ...get().toolOptions, ...options } }),
		setPreferences: (preferences) => set({ preferences: { ...get().preferences, ...preferences } }),
		setGroupUnfolded: (groupId, isUnfolded) => {
			const others = get().unfoldedGroupIds.filter((id) => id !== groupId);
			set({ unfoldedGroupIds: isUnfolded ? [...others, groupId] : others });
		},
		setDialog: (dialog) => set({ dialog }),
		isOverTimeline: false,
		setOverTimeline: (isOverTimeline) => set({ isOverTimeline }),
		setStatus: (status) => {
			if (get().status !== status) {
				set({ status });
			}
		},
	})),
);

// For end-to-end tests and poking about in the console: development only.
if (import.meta.env.DEV) {
	(globalThis as { __editorStore?: typeof useEditor }).__editorStore = useEditor;
}

/** The store's state, for code outside React. */
export const editor = () => useEditor.getState();

export const shapeById = (doc: TDoc, id: string | null) =>
	id === null ? undefined : doc.shapes.find((shape) => shape.id === id);

/** The selected shapes, bottom first. */
export const selectedShapes = (state: Pick<IEditorState, "doc" | "selection">) =>
	state.doc.shapes.filter((shape) => state.selection.shapeIds.includes(shape.id));

/** The shape being edited, or undefined in object mode. */
export const editedShape = (state: Pick<IEditorState, "doc" | "selection">) =>
	shapeById(state.doc, state.selection.editingId);

/** A document point on screen, and back. */
export const toScreen = (view: IView, p: [number, number]): [number, number] => [
	p[0] * view.zoom + view.x,
	p[1] * view.zoom + view.y,
];

export const toDoc = (view: IView, p: [number, number]): [number, number] => [
	(p[0] - view.x) / view.zoom,
	(p[1] - view.y) / view.zoom,
];
