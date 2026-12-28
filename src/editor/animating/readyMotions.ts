import { useMemo } from "react";

import { docMoves } from "#/doc/animation/pose";
import { membersOf, pathOfGroup } from "#/doc/groups";
import { newId } from "#/doc/ids";
import {
	calmOf,
	isChangedByHand,
	loopFor,
	readyMotionOf,
	readyMotionsOf,
	withoutReadyMotions,
	withReadyMotions,
} from "#/doc/readyMotions";
import { wordOfLetters } from "#/doc/readyMotions/keepUp";
import { type TDoc } from "#/doc/schema";
import { ReadyMotionSchema, type TReadyMotion } from "#/doc/schema/animation";
import { type TShape } from "#/doc/schema/shape";

import { ask } from "../asking/ask";
import { notify } from "../asking/toasts";
import { editor, type IEditorState, type IPreview, useEditor } from "../store/store";

/**
 * Ready-made motions in the editor: what they're put on, how they look before they're, and
 * writing them into the document (`doc/readyMotions/` works them out).
 */

/** What motions are put on: the whole drawing, or shapes and groups by their ids. */
export type TMotionTarget = "drawing" | "selection";

type TState = Pick<IEditorState, "doc" | "selection">;

/** What's selected, whole groups by their own ids. */
const selectedOwners = ({ doc, selection }: TState): string[] => {
	const picked = new Set(selection.shapeIds);
	const owners = new Set<string>();

	for (const shape of doc.shapes) {
		if (!picked.has(shape.id)) {
			continue;
		}

		const whole = pathOfGroup(doc, shape.groupId).find((group) =>
			membersOf(doc, group.id).every((member) => picked.has(member.id)),
		);
		owners.add(whole?.id ?? shape.id);
	}

	return [...owners];
};

/** The text whose letters are what's selected, where a motion took it apart: its words are still there to edit. */
export const textOfLetters = ({ doc, selection }: TState): TShape | null => {
	if (selection.shapeIds.length === 0 || !doc.animation.readyMotions) {
		return null;
	}

	const picked = new Set(selection.shapeIds);
	const word = wordOfLetters(
		doc,
		doc.shapes.filter((shape) => picked.has(shape.id)),
	)?.word;

	return word?.text ? word : null;
};

const isSameOwners = (a: string[], b: string[]) =>
	a.length === b.length && a.every((id) => b.includes(id));

/** The motions of what's selected: those put on just that, or whose own letters are selected. */
const motionsOfSelection = (state: TState): TReadyMotion[] => {
	const owners = selectedOwners(state);
	const all = readyMotionsOf(state.doc).filter((motion) => motion.ownerIds.length > 0);
	const found = all.find(
		(motion) =>
			isSameOwners(motion.ownerIds, owners) ||
			owners.every((id) => motion.madeIds.includes(id) || motion.ownerIds.includes(id)),
	);

	return found ? all.filter((motion) => isSameOwners(motion.ownerIds, found.ownerIds)) : [];
};

/** The motions a target has already, and the shapes and groups new ones would go on. */
export const motionsOn = (state: TState, target: TMotionTarget) => {
	if (target === "drawing") {
		return {
			ownerIds: [] as string[],
			motions: readyMotionsOf(state.doc).filter((motion) => motion.ownerIds.length === 0),
		};
	}

	const motions = state.selection.shapeIds.length > 0 ? motionsOfSelection(state) : [];

	return { ownerIds: motions[0]?.ownerIds ?? selectedOwners(state), motions };
};

/**
 * What the dialog opens on: what's selected, unless that's all there is, or the drawing has a
 * motion as a whole and what's selected has none of its own.
 */
export const startingTarget = (state: TState): TMotionTarget => {
	const { doc, selection } = state;
	const isAll = doc.shapes.every(
		(shape) => shape.isLocked || shape.isHidden || selection.shapeIds.includes(shape.id),
	);

	if (selection.shapeIds.length === 0) {
		return "drawing";
	}

	return motionsOfSelection(state).length > 0 ||
		(!isAll && motionsOn(state, "drawing").motions.length === 0)
		? "selection"
		: "drawing";
};

/** Why there's nothing to put a motion on, or null when there is. */
export const whyNoReadyMotions = (doc: Pick<TDoc, "shapes">): string | null =>
	doc.shapes.some((shape) => !shape.isHidden && !shape.isLocked)
		? null
		: "Draw or import something first.";

/** What the command does for what's selected now: every place that offers it says so. */
export const readyMotionsCommandName = (state: TState) =>
	motionsOn(state, startingTarget(state)).motions.length > 0 ? "Change motion…" : "Add motion…";

export const useReadyMotionsCommandName = () => {
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);

	return useMemo(() => readyMotionsCommandName({ doc, selection }), [doc, selection]);
};

export const openReadyMotions = () => {
	const why = whyNoReadyMotions(editor().doc);

	if (why) {
		notify("Nothing to move yet", why);

		return;
	}

	editor().setDialog("readyMotions");
};

export const newMotion = (
	motionId: string,
	ownerIds: string[],
	rest: Partial<TReadyMotion> = {},
): TReadyMotion =>
	ReadyMotionSchema.parse({
		length: readyMotionOf(motionId)?.length,
		...rest,
		id: newId(),
		motionId,
		ownerIds,
	});

/** Whether nothing but ready-made motions moves in a document: its loop is then theirs to set. */
export const isStillOtherwise = (doc: TDoc) => !docMoves(withoutReadyMotions(doc));

export interface IMotionsWanted {
	motions: TReadyMotion[];
	/** Those the document has that these take the place of. */
	inPlaceOf: TReadyMotion[];
	/** How long the loop is to be, in seconds. */
	loopLength: number;
}

/** How long a loop suits them together with what else was put on the drawing. */
export const suitedLoop = (doc: TDoc, { motions, inPlaceOf }: Omit<IMotionsWanted, "loopLength">) =>
	loopFor([...readyMotionsOf(doc).filter((one) => !inPlaceOf.includes(one)), ...motions]);

export const docWithMotions = (
	doc: TDoc,
	{ motions, inPlaceOf, loopLength }: IMotionsWanted,
): TDoc =>
	withReadyMotions(
		{ ...doc, animation: { ...doc.animation, duration: loopLength } },
		motions,
		inPlaceOf,
	);

/** The motions as the canvas shows them before they're in the document. */
export const motionsPreview = (wanted: IMotionsWanted): IPreview => ({
	apply: (doc) => {
		const { shapes, groups, animation } = docWithMotions(doc, wanted);

		return { shapes, groups, animation };
	},
	shapeCount: 0,
	loopLength: wanted.loopLength,
});

/** A moment at which everything that comes in is there: where the playhead rests. */
export const restingTime = (doc: TDoc) => {
	const [from, to] = calmOf(doc, readyMotionsOf(doc));

	return from > 0 ? (from + to) / 2 : 0;
};

const write = (wanted: IMotionsWanted) => {
	const next = docWithMotions(editor().doc, wanted);
	// What's made goes where it's made for, not into the group being worked inside.
	useEditor.setState({ enteredGroupId: null });
	editor().commit((doc) => {
		doc.shapes = next.shapes;
		doc.groups = next.groups;
		doc.animation = next.animation;
	});
};

/**
 * Puts motions on, in one undo step. Where what a motion made was changed by hand since, it
 * asks first: made anew, those changes are gone.
 */
export const applyMotions = (wanted: IMotionsWanted) => {
	const touched = wanted.inPlaceOf.filter((motion) => isChangedByHand(editor().doc, motion));

	if (touched.length === 0) {
		write(wanted);

		return;
	}

	const names = touched.map((motion) => readyMotionOf(motion.motionId)?.name ?? "a motion");
	ask({
		title: wanted.motions.length === 0 ? "Remove changed keyframes?" : "Replace changed keyframes?",
		description: `You changed what ${names.join(" and ")} made by hand. ${
			wanted.motions.length === 0 ? "Removing it removes" : "Updating makes it anew and loses"
		} those changes. Keyframes you added elsewhere stay.`,
		confirmLabel: wanted.motions.length === 0 ? "Remove" : "Replace",
		isDangerous: true,
		onConfirm: () => write(wanted),
	});
};
