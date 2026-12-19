import {
	DEFAULT_PATTERN,
	makePattern,
	type TPatternOptions,
	withPatternAdded,
	withPatternRemade,
} from "#/doc/patterns";
import type { TShape } from "#/doc/schema";
import { freshTopologyOf } from "#/doc/topology";
import { keepOnHotReload } from "#/lib/hot";
import type { IBounds } from "#/lib/math";

import { gizmoOf } from "./gizmo";
import { editor, type IPreview, NO_SELECTION, useEditor } from "./store";

/**
 * What a pattern fills: the artboard, the box around what's selected, or the inside of the
 * one selected shape.
 */
export type TPatternTarget = "artboard" | "selection" | "outline";

/** A pattern's settings without where it goes: what the dialog changes. */
export type TPatternSettings = Omit<TPatternOptions, "box">;

/** The settings last used this visit, which the dialog starts from. */
const last = keepOnHotReload("pattern-settings", () => ({ settings: DEFAULT_PATTERN }));

export const lastPatternSettings = (): TPatternSettings => last.settings;

/** What the dialog is asked to fill when it's next opened. */
const asked = keepOnHotReload("pattern-asked", () => ({ target: "artboard" as TPatternTarget }));

/** Opens the dialog on a new pattern, to fill the artboard unless told otherwise. */
export const openPatternDialog = (target: TPatternTarget = "artboard") => {
	asked.target = target;
	editor().setDialog("pattern");
};

/** What the dialog was opened to fill. */
export const askedPatternTarget = (): TPatternTarget => asked.target;

/** The one selected shape, when it encloses something a pattern could go inside. */
export const outlineForPattern = (): TShape | null => {
	const { doc, selection } = editor();
	if (selection.shapeIds.length !== 1) {
		return null;
	}
	const shape = doc.shapes.find((one) => one.id === selection.shapeIds[0]);
	return shape && !shape.text && freshTopologyOf(shape).surfaces.length > 0 ? shape : null;
};

export const patternBox = (target: TPatternTarget): IBounds => {
	const state = editor();
	const selected = target === "artboard" ? null : gizmoOf(state)?.bounds;
	return selected ?? { minX: 0, minY: 0, maxX: state.doc.width, maxY: state.doc.height };
};

/** Where a pattern being made would go. */
export interface IPatternPlace {
	target: TPatternTarget;
	isBehind: boolean;
	/** The pattern group being changed, which keeps its place, or null for a new one. */
	groupId: string | null;
}

const optionsAt = (settings: TPatternSettings, place: IPatternPlace): TPatternOptions => {
	const state = editor();
	const kept = state.doc.groups.find((group) => group.id === place.groupId)?.pattern;
	return { ...settings, box: kept?.box ?? patternBox(place.target) };
};

/** What the canvas shows while the dialog is open: the document as Add or Update would leave it. */
export const patternPreview = (settings: TPatternSettings, place: IPatternPlace): IPreview => {
	const options = optionsAt(settings, place);
	const outline = place.target === "outline" ? outlineForPattern() : null;
	const { groupId } = place;
	return {
		apply: (doc) =>
			groupId
				? withPatternRemade(doc, groupId, options)
				: withPatternAdded(doc, options, place.isBehind, outline),
		shapeCount: makePattern(options).shapes.length,
	};
};

/** Makes a pattern part of the document, or makes its group again, in one step, and selects it. */
export const applyPattern = (settings: TPatternSettings, place: IPatternPlace) => {
	const state = editor();
	const options = optionsAt(settings, place);
	const outline = place.target === "outline" ? outlineForPattern() : null;
	last.settings = settings;
	let groupId = place.groupId;
	state.commit((doc) => {
		const next = groupId
			? withPatternRemade(doc, groupId, options)
			: withPatternAdded(doc, options, place.isBehind, outline);
		groupId ??= next.groups.at(-1)?.id ?? null;
		doc.shapes = next.shapes;
		doc.groups = next.groups;
	});
	const made = editor().doc.shapes.filter((shape) => shape.groupId === groupId);
	state.select({ ...NO_SELECTION, shapeIds: made.map((shape) => shape.id) });
};

/** Opens the dialog on a pattern's group, to change its settings. */
export const editPattern = (groupId: string) => {
	useEditor.setState({ patternGroupId: groupId, dialog: "pattern" });
};

/** Another throw of a pattern's own settings. */
export const shufflePattern = (groupId: string) => {
	const pattern = editor().doc.groups.find((group) => group.id === groupId)?.pattern;
	if (pattern) {
		const { box: _box, ...settings } = pattern;
		applyPattern(
			{ ...settings, seed: settings.seed + 1 },
			{ target: "artboard", isBehind: false, groupId },
		);
	}
};
