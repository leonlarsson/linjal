import { pointProperty } from "#/doc/animation/animatable";
import { repeatKeys, reverseKeys, spanOfKeys } from "#/doc/animation/retimeKeys";
import { type TEase, type TEaseCurve } from "#/doc/schema/animation";

import { ownerOf, removeKeyAt, SAME_TIME, setKey, valueAt } from "../animating/animate";
import { notify } from "../asking/toasts";
import { editedShape, editor, selectedShapes } from "../store/store";

// ---------------------------------------------------------------- animation

/**
 * Sets a keyframe for a property at the playhead, or removes the one that's there. `sets`
 * says which, for doing the same to several properties at once.
 */
export const toggleKey = (shapeId: string, property: string, sets?: boolean) => {
	const state = editor();
	const owner = ownerOf(state.doc, shapeId);

	if (!owner) {
		return;
	}

	const value = valueAt(state.doc, owner, property, state.time);

	if (value === null) {
		return;
	}

	const track = state.doc.animation.tracks.find(
		(candidate) => candidate.shapeId === shapeId && candidate.property === property,
	);
	const here = track?.keys.some((key) => Math.abs(key.time - state.time) < SAME_TIME) ?? false;
	const setsKey = sets ?? !here;
	state.commit(
		(doc) => {
			if (setsKey) {
				setKey(doc, shapeId, property, state.time, value);
			} else {
				removeKeyAt(doc, shapeId, property, state.time);
			}
		},
		{ coalesce: `toggle-key-${state.time}` },
	);
};

/** Takes a property's keyframes off shapes, as part of the edit named by `coalesce`. */
export const clearKeys = (shapeIds: string[], property: string, coalesce?: string) => {
	const ids = new Set(shapeIds);
	editor().commit(
		(doc) => {
			doc.animation.tracks = doc.animation.tracks.filter(
				(track) => !(ids.has(track.shapeId) && track.property === property),
			);
		},
		{ coalesce },
	);
};

/** Sets keyframes for where the selection is now: its points while editing, else its place, turn and size. */
export const keySelection = () => {
	const state = editor();
	const editing = editedShape(state);
	state.commit((doc) => {
		if (editing) {
			for (const point of editing.points) {
				const value = valueAt(state.doc, editing, pointProperty(point.id), state.time);

				if (value !== null) {
					setKey(doc, editing.id, pointProperty(point.id), state.time, value);
				}
			}

			return;
		}

		for (const shape of selectedShapes(state)) {
			for (const property of [
				"transform.x",
				"transform.y",
				"transform.rotation",
				"transform.scaleX",
				"transform.scaleY",
			]) {
				const value = valueAt(state.doc, shape, property, state.time);

				if (value !== null) {
					setKey(doc, shape.id, property, state.time, value);
				}
			}
		}
	});
};

/** Plays the picked keyframes backwards over the stretch of time they cover. */
export const reverseSelectedKeys = () => {
	const state = editor();
	const picked = new Set(state.selectedKeyIds);
	const span = spanOfKeys(state.doc.animation.tracks, picked);

	if (!span) {
		notify("Select two or more keyframes", "They're played backwards over the time they cover.");

		return;
	}

	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			reverseKeys(track, picked, span.start, span.end);
		}
	});
};

/** Repeats the picked keyframes again and again until the loop's end, and picks them all. */
export const repeatSelectedKeys = () => {
	const state = editor();
	const picked = new Set(state.selectedKeyIds);
	const span = spanOfKeys(state.doc.animation.tracks, picked);

	if (!span) {
		notify("Select two or more keyframes", "They're repeated until the end of the loop.");

		return;
	}

	const { duration } = state.doc.animation;

	if (span.end + (span.end - span.start) > duration + 1e-6) {
		notify("No room to repeat", "The selected keyframes already reach the end of the loop.");

		return;
	}

	const made: string[] = [];
	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			made.push(...repeatKeys(track, picked, span.start, span.end, duration));
		}
	});
	state.setSelectedKeyIds([...state.selectedKeyIds, ...made]);
};

/** Moves keyframes to new times, by id: a drag in the timeline. Finish with `settleKeys()`. */
export const moveKeys = (times: Record<string, number>) => {
	const state = editor();
	const { duration, framesPerSecond } = state.doc.animation;
	state.commit(
		(doc) => {
			for (const track of doc.animation.tracks) {
				let hasMoved = false;

				for (const key of track.keys) {
					const time = times[key.id];

					if (time !== undefined) {
						const frame = Math.round(Math.min(Math.max(time, 0), duration) * framesPerSecond);
						key.time = Math.min(frame / framesPerSecond, duration);
						hasMoved = true;
					}
				}

				if (hasMoved) {
					track.keys.sort((a, b) => a.time - b.time);
				}
			}
		},
		{ coalesce: "move-keys" },
	);
};

/** After a drag: where a moved keyframe landed on another of its track, the moved one stays. */
export const settleKeys = () => {
	const state = editor();
	const moved = new Set(state.selectedKeyIds);
	state.commit(
		(doc) => {
			for (const track of doc.animation.tracks) {
				track.keys = track.keys.filter(
					(key) =>
						moved.has(key.id) ||
						!track.keys.some(
							(other) =>
								other !== key && moved.has(other.id) && Math.abs(other.time - key.time) < SAME_TIME,
						),
				);
			}
		},
		{ coalesce: "move-keys" },
	);
	state.endCoalescing();
};

/** How the selected keyframes get to the ones after them. */
export const setEaseOfSelectedKeys = (ease: TEase, curve?: TEaseCurve) => {
	const state = editor();
	const ids = new Set(state.selectedKeyIds);
	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			for (const key of track.keys) {
				if (ids.has(key.id)) {
					key.ease = ease;
					key.easeCurve = ease === "custom" ? curve : undefined;
				}
			}
		}
	});
};

/** Removes whole tracks: the property goes back to its own value. */
export const removeTracks = (trackIds: string[]) => {
	const state = editor();
	state.commit((doc) => {
		doc.animation.tracks = doc.animation.tracks.filter((track) => !trackIds.includes(track.id));
	});
	const left = new Set(
		editor().doc.animation.tracks.flatMap((track) => track.keys.map((key) => key.id)),
	);
	state.setSelectedKeyIds(state.selectedKeyIds.filter((id) => left.has(id)));
};

/** Keyframes every point of the shape being edited (or of each selected shape) where it is now. */
export const keyPoints = () => {
	const state = editor();
	const shapes = editedShape(state) ? [editedShape(state)] : selectedShapes(state);
	state.commit((doc) => {
		for (const shape of shapes) {
			if (!shape) {
				continue;
			}

			for (const point of shape.points) {
				const value = valueAt(state.doc, shape, pointProperty(point.id), state.time);

				if (value !== null) {
					setKey(doc, shape.id, pointProperty(point.id), state.time, value);
				}
			}
		}
	});
	notify("Added point keyframes", "Move the playhead, then the points, to animate between them.");
};

export const deleteSelectedKeys = () => {
	const state = editor();
	const ids = new Set(state.selectedKeyIds);

	if (ids.size === 0) {
		return false;
	}

	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			track.keys = track.keys.filter((key) => !ids.has(key.id));
		}

		doc.animation.tracks = doc.animation.tracks.filter((track) => track.keys.length > 0);
	});
	state.setSelectedKeyIds([]);

	return true;
};

/** Removes every keyframe of the selected shapes. Their effects stay. */
export const clearKeyframes = () => {
	const state = editor();
	const ids = new Set(state.selection.shapeIds);
	state.commit((doc) => {
		doc.animation.tracks = doc.animation.tracks.filter((track) => !ids.has(track.shapeId));
	});
};
