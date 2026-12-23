import { useMemo } from "react";

import { membersOf, pathOfGroup } from "#/doc/groups";
import { motionOfGroup, type TPatternMotion, withMotionOf } from "#/doc/patternMotion";
import {
	DEFAULT_PATTERN,
	makePattern,
	randomPattern,
	type TPatternOptions,
	withPatternAdded,
	withPatternRemade,
} from "#/doc/patterns";
import { PatternSchema, type TDoc, type TShape } from "#/doc/schema";
import { topologyOf } from "#/doc/topology";
import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";
import type { IBounds } from "#/lib/math";

import { gizmoOf } from "./gizmo";
import { DEFAULT_GRID, patternToLink } from "./patternLink";
import { openOnPatternPage } from "./persistence";
import { editor, type IPreview, NO_SELECTION, useEditor } from "./store";
import { notify } from "./toasts";
import { readWords } from "./wordLetters";
import { withoutWords } from "./wordLooks";

/**
 * What a pattern fills: the artboard, the box around what's selected, or the inside of the
 * one selected shape.
 */
export type TPatternTarget = "artboard" | "selection" | "outline";

/** A pattern's settings without where it goes: what the dialog changes. */
export type TPatternSettings = Omit<TPatternOptions, "box">;

const SETTINGS_KEY = `${APP_NAME.toLowerCase()}:pattern`;

/** The settings kept from the last visit, if this browser has any it can still read. */
const keptSettings = (): TPatternSettings => {
	try {
		const kept = PatternSchema.omit({ box: true }).safeParse(
			JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null"),
		);
		return kept.success ? kept.data : DEFAULT_PATTERN;
	} catch {
		return DEFAULT_PATTERN;
	}
};

/** The settings last used, which the dialog starts from: kept in this browser between visits. */
const last = keepOnHotReload("pattern-settings", () => ({ settings: keptSettings() }));

// Over the defaults, so a setting added since they were kept still has a value.
export const lastPatternSettings = (): TPatternSettings => ({
	...DEFAULT_PATTERN,
	...last.settings,
});

const rememberSettings = (settings: TPatternSettings) => {
	last.settings = settings;
	try {
		// What's written on it isn't kept: a name is no business of the next visit's.
		localStorage.setItem(SETTINGS_KEY, JSON.stringify(withoutWords(settings)));
	} catch {
		// A browser that keeps nothing still remembers them for this visit.
	}
};

/**
 * Whether the pattern settings show the few most use, every one, or every one with what moves
 * it (each preset's speed and amount, the loop's length, the motion settings and a keyframe
 * diamond on each number): kept in this browser.
 */
export type TPatternSettingsMode = "simple" | "all" | "animate";

const MODE_KEY = `${APP_NAME.toLowerCase()}:pattern-settings`;

/** How the settings were last shown, Simple when nothing's kept (or storage is off). */
export const readSettingsMode = (): TPatternSettingsMode => {
	try {
		const kept = localStorage.getItem(MODE_KEY);
		return kept === "all" || kept === "animate" ? kept : "simple";
	} catch {
		return "simple";
	}
};

export const rememberSettingsMode = (mode: TPatternSettingsMode) => {
	try {
		localStorage.setItem(MODE_KEY, mode);
	} catch {
		// Kept for this visit only, by whoever holds it.
	}
};

/** What the dialog is asked to fill when it's next opened. */
const asked = keepOnHotReload("pattern-asked", () => ({
	target: "artboard" as TPatternTarget,
	startsFrom: null as TPatternSettings | null,
}));

/**
 * The pattern's group when what's selected is one whole pattern or part of one, else null. A
 * pattern can keep some of its shapes in groups of its own inside it (a clipped one, a line drawn
 * to one side), so it's looked for among all the groups around each shape.
 */
export const patternOfSelection = (
	doc: Pick<TDoc, "shapes" | "groups">,
	shapeIds: string[],
): string | null => {
	if (shapeIds.length === 0 || !doc.groups.some((group) => group.pattern)) {
		return null;
	}
	const ids = new Set(shapeIds);
	const groupIds = new Set(
		doc.shapes.filter((shape) => ids.has(shape.id)).map((shape) => shape.groupId),
	);
	const patternIds = new Set(
		[...groupIds].map(
			(id) =>
				pathOfGroup(doc, id)
					.reverse()
					.find((group) => group.pattern)?.id ?? null,
		),
	);
	const [only = null] = patternIds;
	return patternIds.size === 1 ? only : null;
};

const selectedPatternId = (): string | null => {
	const { doc, selection } = editor();
	return patternOfSelection(doc, selection.shapeIds);
};

/** What `openPatternDialog()` does with these selected: every place that offers it says so. */
export const patternCommandName = (doc: Pick<TDoc, "shapes" | "groups">, shapeIds: string[]) =>
	patternOfSelection(doc, shapeIds) ? "Change pattern…" : "Generate pattern…";

/** `patternCommandName()` for what's selected now, kept up to date. */
export const usePatternCommandName = () => {
	const shapes = useEditor((s) => s.doc.shapes);
	const groups = useEditor((s) => s.doc.groups);
	const shapeIds = useEditor((s) => s.selection.shapeIds);
	return useMemo(
		() => patternCommandName({ shapes, groups }, shapeIds),
		[shapes, groups, shapeIds],
	);
};

/**
 * Opens the dialog on a new pattern, to fill the artboard unless told otherwise, starting from
 * the settings last used there unless given others (`startsFrom`: the start page's Pattern…
 * opens it on a random one). With a pattern selected it opens on that one instead, to change
 * it: asking for a pattern while holding one means that one, not a second laid over it.
 */
export const openPatternDialog = (
	target: TPatternTarget = "artboard",
	startsFrom: TPatternSettings | null = null,
) => {
	const groupId = target === "artboard" ? selectedPatternId() : null;
	if (groupId) {
		useEditor.setState({ patternGroupId: groupId, dialog: "pattern" });
		return;
	}
	asked.target = target;
	asked.startsFrom = startsFrom;
	editor().setDialog("pattern");
};

/** The settings a new pattern's dialog starts from: those it was asked to, or the last used. */
export const startingPatternSettings = (): TPatternSettings =>
	asked.startsFrom ?? lastPatternSettings();

/** A whole pattern at random, for the dialog to open on (the start page's Pattern…). */
export const randomPatternSettings = (): TPatternSettings =>
	randomPattern(Math.floor(Math.random() * 1e9));

/** What the dialog was opened to fill. */
export const askedPatternTarget = (): TPatternTarget => asked.target;

/** Why a pattern can't go inside what's selected, in a few words, or null when it can. */
export const whyNoPatternInside = (shapes: TShape[], shapeIds: string[]): string | null => {
	if (shapeIds.length !== 1) {
		return "Select only one shape";
	}
	const shape = shapes.find((one) => one.id === shapeIds[0]);
	return shape && topologyOf(shape).surfaces.length > 0
		? null
		: "Only a closed shape can hold a pattern";
};

/** `whyNoPatternInside()` for what's selected now, kept up to date. */
export const useWhyNoPatternInside = () => {
	const shapes = useEditor((s) => s.doc.shapes);
	const shapeIds = useEditor((s) => s.selection.shapeIds);
	return useMemo(() => whyNoPatternInside(shapes, shapeIds), [shapes, shapeIds]);
};

/** The one selected shape, when it encloses something a pattern could go inside. */
export const outlineForPattern = (): TShape | null => {
	const { doc, selection } = editor();
	return whyNoPatternInside(doc.shapes, selection.shapeIds) === null
		? (doc.shapes.find((one) => one.id === selection.shapeIds[0]) ?? null)
		: null;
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

/** The box a pattern goes in: its group's own when it's being changed, else what it's to fill. */
export const boxOfPlace = (place: IPatternPlace): IBounds =>
	editor().doc.groups.find((group) => group.id === place.groupId)?.pattern?.box ??
	patternBox(place.target);

const optionsAt = (settings: TPatternSettings, place: IPatternPlace): TPatternOptions => ({
	...settings,
	box: boxOfPlace(place),
});

/** What the canvas shows while the dialog is open: the document as Add or Update would leave it. */
export const patternPreview = (
	settings: TPatternSettings,
	place: IPatternPlace,
	motion?: TPatternMotion,
): IPreview => {
	const options = optionsAt(settings, place);
	const outline = place.target === "outline" ? outlineForPattern() : null;
	return {
		apply: (doc) => made(doc, options, place, outline, motion),
		shapeCount: makePattern(options).shapes.length,
	};
};

/** The group a new pattern was given: the first one that's new, as those inside it come after it. */
const addedGroupId = (before: Pick<TDoc, "groups">, after: Pick<TDoc, "groups">) =>
	after.groups[before.groups.length]?.id ?? null;

/**
 * The document's shapes and groups with the pattern made (a new one, or its group again), and,
 * given a motion, its animation with the pattern's settings keyframed by it.
 */
const made = (
	doc: TDoc,
	options: TPatternOptions,
	place: IPatternPlace,
	outline: TShape | null,
	motion?: TPatternMotion,
): Pick<TDoc, "shapes" | "groups"> & Partial<Pick<TDoc, "animation">> => {
	const next = place.groupId
		? withPatternRemade(doc, place.groupId, options)
		: withPatternAdded(doc, options, place.isBehind, outline);
	const groupId = place.groupId ?? addedGroupId(doc, next);
	return motion && groupId ? { ...next, animation: withMotionOf(doc, groupId, motion) } : next;
};

/** Makes a pattern part of the document, or makes its group again, in one step, and selects it. */
export const applyPattern = (
	settings: TPatternSettings,
	place: IPatternPlace,
	/** How its settings are keyframed, in place of how they were; left out, they stay as they are. */
	motion?: TPatternMotion,
) => {
	const state = editor();
	const options = optionsAt(settings, place);
	const outline = place.target === "outline" ? outlineForPattern() : null;
	rememberSettings(settings);
	let groupId = place.groupId;
	state.commit((doc) => {
		const next = made(doc as TDoc, options, place, outline, motion);
		groupId ??= addedGroupId(doc, next);
		doc.shapes = next.shapes;
		doc.groups = next.groups;
		if (next.animation) {
			doc.animation = next.animation;
		}
	});
	// All of it, the shapes in groups of its own too, so the pattern is selected as one.
	const inside = groupId ? membersOf(editor().doc, groupId) : [];
	state.select({ ...NO_SELECTION, shapeIds: inside.map((shape) => shape.id) });
};

/** Opens the dialog on a pattern's group, to change its settings. */
export const editPattern = (groupId: string) => {
	useEditor.setState({ patternGroupId: groupId, dialog: "pattern" });
};

/** A pattern as it is here, taken to the patterns page; the document keeps its own. */
export const openPatternOnPage = (groupId: string) => {
	const { doc } = editor();
	const pattern = doc.groups.find((group) => group.id === groupId)?.pattern;
	if (pattern) {
		const { box, ...settings } = pattern;
		const link = patternToLink({
			settings,
			grid: DEFAULT_GRID,
			width: Math.max(Math.round(box.maxX - box.minX), 1),
			height: Math.max(Math.round(box.maxY - box.minY), 1),
			motion: { ...motionOfGroup(doc, groupId), duration: doc.animation.duration },
		});
		void openOnPatternPage(link);
	}
};

/** Another throw of a pattern's own settings. */
export const shufflePattern = async (groupId: string) => {
	const pattern = editor().doc.groups.find((group) => group.id === groupId)?.pattern;
	if (pattern) {
		const { box: _box, ...settings } = pattern;
		try {
			await readWords([settings]);
		} catch {
			notify("Couldn't get the letters", "Check your connection and try again.", "error");
			return;
		}
		applyPattern(
			{ ...settings, seed: settings.seed + 1 },
			{ target: "artboard", isBehind: false, groupId },
		);
	}
};
