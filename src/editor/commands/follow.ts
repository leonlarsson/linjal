import { shareOfDistance, startFor } from "#/doc/animation/follow";
import { poseShape } from "#/doc/animation/pose";
import { lineOfShape } from "#/doc/display/followers";
import { sceneOf } from "#/doc/display/scene";
import { wholeGroupOf } from "#/doc/groups";
import type { TDoc } from "#/doc/schema";
import { FollowSchema, type TFollow, type TShape } from "#/doc/schema/shape";
import { measurePath } from "#/doc/text/textOnPath";
import { applyMatrix, type TVec } from "#/lib/math";

import { writeAnimated } from "../animating/animate";
import { notify } from "../asking/toasts";
import { editor, selectedShapes } from "../store/store";
import { sceneNow } from "../tools/shared";

/**
 * Moving along a path: a shape, or a group as one, rides another shape's line a whole number
 * of times per loop (`doc/animation/follow.ts`, placed by `poseFollowers()` in the display list). The
 * rider names its line (`follow.lineId`), so the line can be reshaped, moved or animated after.
 */

/** What the selection is as a rider: the one group it's the whole of, or its shapes. */
export const ridersOf = (
	state: Pick<ReturnType<typeof editor>, "doc" | "selection" | "enteredGroupId">,
) => {
	const shapes = selectedShapes(state);
	// Stepped into a group with everything in it selected, it's the shapes that are meant.
	const whole = wholeGroupOf(state.doc, shapes);
	const group = whole && whole.id !== state.enteredGroupId ? whole : undefined;

	return { group: group ?? null, shapes: group ? [] : shapes };
};

/** What they follow now: the group's, or the first shape's. */
export const followOfRiders = (riders: ReturnType<typeof ridersOf>): TFollow | null =>
	riders.group ? riders.group.follow : (riders.shapes[0]?.follow ?? null);

/** Whether a shape has a line something could ride: anything drawn with lines, but not an image. */
export const canBeFollowed = (shape: TShape) => shape.edges.length > 0;

const writeFollow = (recipe: (follow: TFollow | null) => TFollow | null, coalesce?: string) => {
	const state = editor();
	const riders = ridersOf(state);
	const ids = new Set(riders.shapes.map((shape) => shape.id));
	state.commit(
		(doc) => {
			if (riders.group) {
				const group = doc.groups.find((candidate) => candidate.id === riders.group?.id);

				if (group) {
					group.follow = recipe(group.follow);
				}

				return;
			}

			for (const shape of doc.shapes) {
				if (ids.has(shape.id) && !shape.isLocked) {
					shape.follow = recipe(shape.follow);
				}
			}
		},
		{ coalesce },
	);
};

/** Sets what's selected to ride a line. Returns whether it did. */
export const followLine = (lineId: string) => {
	const state = editor();
	const riders = ridersOf(state);
	const line = state.doc.shapes.find((shape) => shape.id === lineId);
	const isOwn =
		riders.shapes.some((shape) => shape.id === lineId) ||
		(riders.group !== null && selectedShapes(state).some((shape) => shape.id === lineId));

	if (!line || !canBeFollowed(line) || isOwn) {
		notify("Pick another line", "A shape can't ride its own line.");

		return false;
	}

	// A rider keeps how it rides when it's given another line.
	writeFollow((follow) => (follow ? { ...follow, lineId } : FollowSchema.parse({ lineId })));

	return true;
};

/** Changes how what's selected rides its line. */
export const changeFollow = (changes: Partial<Omit<TFollow, "lineId">>, coalesce?: string) =>
	writeFollow((follow) => (follow ? { ...follow, ...changes } : follow), coalesce);

/** Changes the trail of what's selected: each rider keeps the rest of its own. */
export const changeTrail = (changes: Partial<TFollow["trail"]>, coalesce?: string) =>
	writeFollow(
		(follow) => (follow ? { ...follow, trail: { ...follow.trail, ...changes } } : follow),
		coalesce,
	);

/** The lines what's selected could ride: every shape with a line, but not one of its own. */
export const linesToRide = (state: Pick<ReturnType<typeof editor>, "doc" | "selection">) => {
	const own = new Set(selectedShapes(state).map((shape) => shape.id));

	// Not text either: its outline is a line, but not one anyone means to ride.
	return state.doc.shapes.filter(
		(shape) => canBeFollowed(shape) && !shape.text && !own.has(shape.id),
	);
};

/**
 * Takes what's selected off its line, and leaves it where the line had it at the playhead: its
 * own place takes up what the line was adding.
 */
export const releaseFollow = (coalesce?: string) => {
	const state = editor();
	const riders = ridersOf(state);
	const ids = new Set(selectedShapes(state).map((shape) => shape.id));
	const freed: TDoc = {
		...state.doc,
		groups: state.doc.groups.map((group) =>
			group.id === riders.group?.id ? { ...group, follow: null } : group,
		),
		shapes: state.doc.shapes.map((shape) =>
			!riders.group && ids.has(shape.id) ? { ...shape, follow: null } : shape,
		),
	};
	// Where each shape's origin is on the page with the line, and without it.
	const riding = sceneOf(state.doc, state.time).byId;
	const free = sceneOf(freed, state.time).byId;
	const moves = new Map<string, TVec>();

	for (const id of ids) {
		const now = riding.get(id);
		const then = free.get(id);

		if (now && then) {
			const [x, y] = applyMatrix(now.matrix, now.shape.origin);
			const [wasX, wasY] = applyMatrix(then.matrix, then.shape.origin);
			moves.set(id, [x - wasX, y - wasY]);
		}
	}

	state.commit(
		(doc) => {
			if (riders.group) {
				const group = doc.groups.find((candidate) => candidate.id === riders.group?.id);

				if (group) {
					group.follow = null;
				}
			}

			for (const shape of doc.shapes) {
				const by = moves.get(shape.id);

				if (!by || shape.isLocked) {
					continue;
				}

				if (!riders.group) {
					shape.follow = null;
				}

				writeAnimated(
					doc,
					shape.id,
					"transform.x",
					poseShape(doc, shape, state.time, false).transform.x + by[0],
				);
				writeAnimated(
					doc,
					shape.id,
					"transform.y",
					poseShape(doc, shape, state.time, false).transform.y + by[1],
				);
			}
		},
		{ coalesce },
	);
};

/** Whether what's selected rides a line: every selected shape, or the group they're the whole of. */
export const isRiding = () => {
	const riders = ridersOf(editor());

	return riders.group
		? riders.group.follow !== null
		: riders.shapes.length > 0 && riders.shapes.every((shape) => shape.follow !== null);
};

/** Where a rider would start so that right now it's at the spot of its line nearest to `at`. */
const startNearest = (follow: TFollow, at: TVec): number | null => {
	const state = editor();
	const line = sceneNow().byId.get(follow.lineId);
	const chain = line ? lineOfShape(line.shape) : null;

	if (!line || !chain) {
		return null;
	}

	const path = measurePath(chain);
	const [x, y] = applyMatrix(line.inverse, [at[0] - follow.offset[0], at[1] - follow.offset[1]]);
	// The nearest spot on the line, as a distance along it.
	let best = { gap: Number.POSITIVE_INFINITY, along: 0 };

	for (let i = 1; i < path.spots.length; i++) {
		const [ax, ay] = path.spots[i - 1];
		const [bx, by] = path.spots[i];
		const length = (bx - ax) ** 2 + (by - ay) ** 2;
		const t =
			length > 0
				? Math.min(Math.max(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length, 0), 1)
				: 0;
		const gap = Math.hypot(x - (ax + (bx - ax) * t), y - (ay + (by - ay) * t));

		if (gap < best.gap) {
			best = { gap, along: path.lengths[i - 1] + (path.lengths[i] - path.lengths[i - 1]) * t };
		}
	}

	const wanted = shareOfDistance(path, best.along, follow.pace);

	// Back and forth it turns round at the ends: the two aren't one place even on a closed line.
	return startFor(
		follow,
		wanted,
		state.time,
		state.doc.animation.duration,
		!follow.goesBackAndForth,
	);
};

/**
 * A drag of what rides a line slides it along the line: where it starts changes, so that at
 * the playhead it's at the spot of the line nearest the pointer. Returns whether the selection
 * is riders (and so whether the drag was taken); mixed with shapes that ride nothing, it isn't.
 */
export const slideRidersTo = (at: TVec, coalesce: string) => {
	if (!isRiding()) {
		return false;
	}

	writeFollow((follow) => {
		const startShare = follow ? startNearest(follow, at) : null;

		return follow && startShare !== null ? { ...follow, startShare } : follow;
	}, coalesce);

	return true;
};
