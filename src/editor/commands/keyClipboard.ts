import { isAnimatable, isOutlineProperty } from "#/doc/animation/animatable";
import { groupIdsUnder, wholeGroupOf } from "#/doc/groups";
import { DOCUMENT_ID, type TDoc } from "#/doc/schema";

import { ownerOf, SAME_TIME, setKey, valueAt } from "../animating/animate";
import { notify } from "../asking/toasts";
import { editor, selectedShapes } from "../store/store";

import { ownCopyIs } from "./ownCopy";
import { unlocked } from "./unlocked";

/** Keyframes copied in the timeline: where each belongs, and how long after the first it comes. */
let keyClipboard:
	| {
			shapeId: string;
			property: string;
			after: number;
			key: TDoc["animation"]["tracks"][number]["keys"][number];
	  }[]
	| null = null;

/** What Copy took last, which is what Paste gives back. */
let copiedLast: "shapes" | "keys" = "shapes";

export const noteShapesCopied = () => {
	copiedLast = "shapes";
};

export const hasKeyClipboard = () => keyClipboard !== null && copiedLast === "keys";

/** Copies the keyframes selected in the timeline. False when none is. */
export const copySelectedKeys = () => {
	const state = editor();
	const ids = new Set(state.selectedKeyIds);
	const taken = state.doc.animation.tracks.flatMap((track) =>
		track.keys
			.filter((key) => ids.has(key.id))
			.map((key) => ({ shapeId: track.shapeId, property: track.property, key })),
	);

	if (taken.length === 0) {
		return false;
	}

	const first = Math.min(...taken.map((one) => one.key.time));
	keyClipboard = taken.map((one) => ({ ...one, after: one.key.time - first }));
	copiedLast = "keys";
	// The system's clipboard gets a note, so a paste here isn't taken for something from outside.
	ownCopyIs(`${taken.length} keyframes`);
	notify(taken.length === 1 ? "Copied 1 keyframe" : `Copied ${taken.length} keyframes`);

	return true;
};

/**
 * What the copied keyframes are pasted onto when it isn't where they came from: a group selected
 * whole, or the shapes selected. Null when they go back: what they came from is all that's
 * selected (or is in the group that is), or nothing is.
 */
const otherTargets = (sources: string[]) => {
	const state = editor();
	const shapes = selectedShapes(state);
	const whole = wholeGroupOf(state.doc, shapes);

	if (whole && whole.id !== state.enteredGroupId) {
		const inside = new Set([whole.id, ...shapes.map((shape) => shape.id)]);

		for (const id of groupIdsUnder(state.doc, whole.id)) {
			inside.add(id);
		}

		return sources.every((id) => inside.has(id)) || unlocked(shapes).length === 0
			? null
			: [whole.id];
	}

	const targets = unlocked(shapes).map((shape) => shape.id);

	return targets.some((id) => !sources.includes(id)) ? targets : null;
};

/**
 * Pastes the copied keyframes with the first at the playhead: onto the shapes and groups they
 * came from, or, with others selected, onto each of those (what one's keyframes can give
 * another: every setting both have, but not points and surfaces; a move starts from where each
 * is). The document's own keyframes only ever go back to the document.
 */
export const pasteKeys = () => {
	const state = editor();

	if (!keyClipboard || keyClipboard.length === 0) {
		return;
	}

	const copied = keyClipboard;
	const sources = [...new Set(copied.map((one) => one.shapeId))].filter((id) => id !== DOCUMENT_ID);
	const targets = sources.length > 0 ? otherTargets(sources) : null;
	const { duration } = state.doc.animation;
	const pasted: string[] = [];
	let lateCount = 0;
	let unfitCount = 0;
	state.commit((doc) => {
		const place = (ownerId: string, one: (typeof copied)[number]) => {
			const owner = ownerOf(state.doc, ownerId);

			if (!owner || !isAnimatable(owner, one.property)) {
				unfitCount += 1;

				return;
			}

			const time = state.time + one.after;

			if (time > duration + SAME_TIME) {
				lateCount += 1;

				return;
			}

			setKey(doc, ownerId, one.property, time, structuredClone(one.key.value), one.key.ease);
			const track = doc.animation.tracks.find(
				(candidate) => candidate.shapeId === ownerId && candidate.property === one.property,
			);
			const key = track?.keys.find((candidate) => Math.abs(candidate.time - time) < SAME_TIME);

			if (key) {
				key.ease = one.key.ease;
				key.easeCurve = one.key.easeCurve;
				pasted.push(key.id);
			}
		};

		for (const one of copied) {
			if (!targets || one.shapeId === DOCUMENT_ID) {
				place(one.shapeId, one);
			}
		}

		if (!targets) {
			return;
		}

		// A move is pasted as a move from where each is now, not to where the first was.
		const from = copied.filter((one) => one.shapeId === sources[0]);
		const firstOf = (property: string) =>
			from
				.filter((one) => one.property === property)
				.reduce<(typeof from)[number] | null>(
					(first, one) => (first === null || one.after < first.after ? one : first),
					null,
				);

		for (const ownerId of targets) {
			const owner = ownerOf(state.doc, ownerId);
			const shifts = new Map<string, number>();

			for (const property of ["transform.x", "transform.y"]) {
				const first = firstOf(property);
				const now = owner ? valueAt(state.doc, owner, property, state.time) : null;

				if (first && typeof first.key.value === "number" && typeof now === "number") {
					shifts.set(property, now - first.key.value);
				}
			}

			for (const one of from) {
				if (isOutlineProperty(one.property)) {
					continue;
				}

				const shift = shifts.get(one.property);
				place(
					ownerId,
					shift !== undefined && typeof one.key.value === "number"
						? { ...one, key: { ...one.key, value: one.key.value + shift } }
						: one,
				);
			}
		}
	});
	state.setSelectedKeyIds(pasted);

	if (pasted.length === 0) {
		notify(
			"Nothing pasted",
			lateCount > 0
				? "The keyframes don't fit before the end of the loop."
				: "What's selected doesn't have the settings these keyframes change.",
		);
	} else if (lateCount > 0) {
		notify(
			`Pasted ${pasted.length} keyframes`,
			`${lateCount} would land past the end of the loop.`,
		);
	} else if (unfitCount > 0) {
		notify(
			`Pasted ${pasted.length} keyframes`,
			`${unfitCount} change settings that aren't there to paste onto.`,
		);
	}
};
