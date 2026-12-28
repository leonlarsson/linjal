import { produce } from "immer";

import { worksOnGroupAsOne } from "#/doc/animation/effects";
import { sceneOf } from "#/doc/display/scene";
import { groupsForCopies, tracksForCopiedGroups } from "#/doc/groups";
import { writeAnimated } from "#/editor/animating/animate";
import { copiesWithTracks } from "#/editor/commands/clipboard";
import { editor, NO_SELECTION, shapeById } from "#/editor/store/store";
import { applyMatrix, type TVec } from "#/lib/math";

import { numberAt } from "./resizing";

export interface IStart {
	x: number;
	y: number;
	rotation: number;
	scaleX: number;
	scaleY: number;
	originOnPage: TVec;
}

export const moveThroughGroups = (
	starts: Map<string, IStart>,
): [number, number, number, number] | null => {
	const { doc, time } = editor();
	const [probeId] = starts.keys();
	const groupIds = new Set(doc.groups.map((group) => group.id));
	const hasGroupMotion =
		doc.groups.some(
			(group) =>
				group.transform.rotation !== 0 ||
				group.transform.scaleX !== 1 ||
				group.transform.scaleY !== 1 ||
				group.effects.some((effect) => effect.enabled && worksOnGroupAsOne(effect.kind)),
		) || doc.animation.tracks.some((track) => groupIds.has(track.shapeId));

	if (!hasGroupMotion || probeId === undefined) {
		return null;
	}

	const placeAfter = (dx: number, dy: number): TVec | null => {
		const trial = produce(doc, (draft) => {
			for (const [id, start] of starts) {
				writeAnimated(draft, id, "transform.x", start.x + dx);
				writeAnimated(draft, id, "transform.y", start.y + dy);
			}
		});
		const posed = sceneOf(trial, time).byId.get(probeId);

		return posed ? applyMatrix(posed.matrix, posed.shape.origin) : null;
	};
	const at = placeAfter(0, 0);
	const right = placeAfter(1, 0);
	const down = placeAfter(0, 1);

	if (!at || !right || !down) {
		return null;
	}

	const a = right[0] - at[0];
	const b = down[0] - at[0];
	const c = right[1] - at[1];
	const d = down[1] - at[1];
	const det = a * d - b * c;

	if (
		Math.abs(det) < 1e-6 ||
		(Math.abs(a - 1) < 1e-6 && Math.abs(d - 1) < 1e-6 && Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6)
	) {
		return null;
	}

	return [d / det, -b / det, -c / det, a / det];
};

export const startsOf = (shapeIds: string[]) => {
	const starts = new Map<string, IStart>();
	const { doc } = editor();

	for (const id of shapeIds) {
		const shape = shapeById(doc, id);

		if (!shape || shape.isLocked) {
			continue;
		}

		const x = numberAt(id, "transform.x");
		const y = numberAt(id, "transform.y");
		starts.set(id, {
			x,
			y,
			rotation: numberAt(id, "transform.rotation"),
			scaleX: numberAt(id, "transform.scaleX"),
			scaleY: numberAt(id, "transform.scaleY"),
			originOnPage: [shape.origin[0] + x, shape.origin[1] + y],
		});
	}

	return starts;
};

export const copyToMove = () => {
	const state = editor();
	const moving = state.selection.shapeIds;
	const originals = state.doc.shapes.filter((shape) => moving.includes(shape.id));
	const { copies, copiedTracks } = copiesWithTracks(originals, state.doc.animation.tracks, 0);
	const groups = groupsForCopies(state.doc, originals, copies);
	const groupTracks = tracksForCopiedGroups(state.doc.animation.tracks, copies, groups);
	state.commit((doc) => {
		doc.groups.push(...groups);
		doc.shapes.push(...copies);
		doc.animation.tracks.push(...copiedTracks, ...groupTracks);
	});
	const ids = copies.map((copy) => copy.id);
	state.select({ ...NO_SELECTION, shapeIds: ids });

	return startsOf(ids);
};
