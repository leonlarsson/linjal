import { newId } from "#/doc/ids";
import type { TGuide } from "#/doc/schema";
import { type IBounds, snapTo, type TVec } from "#/lib/math";

import { reachScale } from "../canvas/pointer";
import { requestRedraw } from "../canvas/toolOverlay";
import { editor, toDoc, useEditor } from "../store/store";

/**
 * Guides: lines dragged out of the rulers to line things up with. They're kept in the document
 * (`doc.guides`) and drawn by the overlay only. Whether they show, hold still and are snapped
 * to are preferences.
 */

/** How near a press must be to a guide to take hold of it, in screen px. */
const GRAB_REACH = 4;

/** How near something must come to a guide to snap onto it, in screen px. */
const SNAP_REACH = 7;

/** How far a press must move before it drags a guide, in screen px: a click leaves it where it is. */
const DRAG_AFTER = 3;

interface IGuideDrag {
	/** The guide being moved, or null while a new one is dragged out of a ruler. */
	id: string | null;
	axis: TGuide["axis"];
	position: number;
	/** The pointer is over the canvas: let go anywhere else, the guide is removed (or not made). */
	isOnCanvas: boolean;
}

const held: { drag: IGuideDrag | null; hoveredId: string | null } = { drag: null, hoveredId: null };

/** The guide being dragged, for the overlay and the rulers. */
export const guideDrag = () => held.drag;

/** The guides to draw: the document's, with the one being dragged where the pointer has it. */
export const shownGuides = (): TGuide[] => {
	const { doc, preferences } = editor();

	if (!preferences.showsGuides || !preferences.showsExtras) {
		return [];
	}

	const drag = held.drag;

	if (!drag) {
		return doc.guides;
	}

	const others = doc.guides.filter((guide) => guide.id !== drag.id);

	return drag.isOnCanvas
		? [...others, { id: drag.id ?? "new", axis: drag.axis, position: drag.position }]
		: others;
};

/** The guide a press at a place on the page would take hold of. */
export const guideAt = (at: TVec): TGuide | null => {
	const { doc, preferences, view } = editor();

	if (!preferences.showsGuides || !preferences.showsExtras || preferences.locksGuides) {
		return null;
	}

	const reach = (GRAB_REACH * reachScale()) / view.zoom;
	let best: { guide: TGuide; away: number } | null = null;

	for (const guide of doc.guides) {
		const away = Math.abs((guide.axis === "vertical" ? at[0] : at[1]) - guide.position);

		if (away <= reach && (!best || away < best.away)) {
			best = { guide, away };
		}
	}

	return best?.guide ?? null;
};

/** The guide under the pointer, which the canvas shows by its cursor. */
export const hoveredGuide = () =>
	held.hoveredId === null
		? null
		: (editor().doc.guides.find((guide) => guide.id === held.hoveredId) ?? null);

/** Notes which guide the pointer is over. */
export const hoverGuide = (guide: TGuide | null) => {
	const id = guide?.id ?? null;

	if (id !== held.hoveredId) {
		held.hoveredId = id;
		requestRedraw();
	}
};

/**
 * Drags a guide until the pointer lets go: one of the document's, or a new one out of a ruler.
 * It lands on whole pixels (with Shift, on the grid); let go off the canvas, it's removed.
 */
export const startGuideDrag = (
	target: { id: string } | { axis: TGuide["axis"] },
	canvas: HTMLElement,
	event: { clientX: number; clientY: number; shiftKey: boolean },
) => {
	const existing =
		"id" in target ? editor().doc.guides.find((guide) => guide.id === target.id) : null;
	const axis = existing?.axis ?? ("axis" in target ? target.axis : "horizontal");
	let isMoved = !existing;
	const place = (at: { clientX: number; clientY: number; shiftKey: boolean }) => {
		isMoved ||= Math.hypot(at.clientX - event.clientX, at.clientY - event.clientY) >= DRAG_AFTER;
		const box = canvas.getBoundingClientRect();
		const { view, preferences, setStatus } = editor();
		const [x, y] = toDoc(view, [at.clientX - box.left, at.clientY - box.top]);
		const raw = axis === "vertical" ? x : y;
		held.drag = {
			id: existing?.id ?? null,
			axis,
			position:
				existing && !isMoved
					? existing.position
					: at.shiftKey
						? snapTo(raw, preferences.gridSize)
						: Math.round(raw),
			isOnCanvas:
				at.clientX >= box.left &&
				at.clientX <= box.right &&
				at.clientY >= box.top &&
				at.clientY <= box.bottom,
		};
		setStatus(
			held.drag.isOnCanvas
				? `Guide at ${held.drag.position} px · Double-click: type its position · Shift: on the grid · Drag off the canvas to remove`
				: "Let go to remove the guide",
		);
		requestRedraw();
	};
	const stop = () => {
		window.removeEventListener("pointermove", place);
		window.removeEventListener("pointerup", drop);
		window.removeEventListener("pointercancel", cancel);
		held.drag = null;
		editor().setStatus(null);
		requestRedraw();
	};
	const cancel = () => stop();
	const drop = () => {
		const drag = held.drag;
		stop();

		if (!drag) {
			return;
		}

		if (existing && drag.isOnCanvas && drag.position === existing.position) {
			return;
		}

		editor().commit((doc) => {
			if (!drag.isOnCanvas) {
				doc.guides = doc.guides.filter((guide) => guide.id !== drag.id);
			} else if (existing) {
				const guide = doc.guides.find((one) => one.id === existing.id);

				if (guide) {
					guide.position = drag.position;
				}
			} else {
				doc.guides.push({ id: newId(), axis, position: drag.position });
			}
		});
	};
	window.addEventListener("pointermove", place);
	window.addEventListener("pointerup", drop);
	window.addEventListener("pointercancel", cancel);
	place(event);
};

/** Opens the dialog that types where a guide is. */
export const typeGuidePosition = (guideId: string) =>
	useEditor.setState({ dialog: "guidePosition", typedGuideId: guideId });

/** Puts a guide at an exact position. What's typed in one visit is one undo step. */
export const setGuidePosition = (guideId: string, position: number) =>
	editor().commit(
		(doc) => {
			const guide = doc.guides.find((one) => one.id === guideId);

			if (guide) {
				guide.position = position;
			}
		},
		{ coalesce: `guide-${guideId}` },
	);

/** Removes every guide, as one undo step. */
export const clearGuides = () => {
	if (editor().doc.guides.length > 0) {
		editor().commit((doc) => {
			doc.guides = [];
		});
	}
};

/** How near a guide something must come to snap to it, in the page's own px: 0 while none is snapped to. */
export const guideSnapReach = () => {
	const { preferences, view } = editor();

	return preferences.showsGuides && preferences.showsExtras && preferences.snapsToGuides
		? (SNAP_REACH * reachScale()) / view.zoom
		: 0;
};

/** How far to move so that one of some positions lands on the nearest guide of an axis in reach. */
const pullOf = (guides: TGuide[], axis: TGuide["axis"], positions: number[], reach: number) => {
	let best: number | null = null;

	for (const guide of guides) {
		if (guide.axis !== axis) {
			continue;
		}

		for (const position of positions) {
			const pull = guide.position - position;

			if (Math.abs(pull) <= reach && (best === null || Math.abs(pull) < Math.abs(best))) {
				best = pull;
			}
		}
	}

	return best;
};

/**
 * A place moved onto the guides within reach: across onto a vertical one, up or down onto a
 * horizontal one, each by itself. Says which of the two it did.
 */
export const snapToGuides = (at: TVec, guides: TGuide[], reach: number) => {
	const dx = reach > 0 ? pullOf(guides, "vertical", [at[0]], reach) : null;
	const dy = reach > 0 ? pullOf(guides, "horizontal", [at[1]], reach) : null;

	return {
		at: [at[0] + (dx ?? 0), at[1] + (dy ?? 0)] as TVec,
		isAcross: dx !== null,
		isDown: dy !== null,
	};
};

/** `snapToGuides` with the document's guides, as the preferences have them. */
export const snapPointToGuides = (at: TVec) =>
	snapToGuides(at, editor().doc.guides, guideSnapReach());

/**
 * A move of a box changed so that one of its sides or its middle lands on a guide in reach:
 * how shapes dragged with the Select tool snap.
 */
export const snapMoveToGuides = (
	box: IBounds,
	move: TVec,
	guides: TGuide[],
	reach: number,
): TVec => {
	if (reach <= 0) {
		return move;
	}

	const across = [box.minX, (box.minX + box.maxX) / 2, box.maxX].map((x) => x + move[0]);
	const down = [box.minY, (box.minY + box.maxY) / 2, box.maxY].map((y) => y + move[1]);

	return [
		move[0] + (pullOf(guides, "vertical", across, reach) ?? 0),
		move[1] + (pullOf(guides, "horizontal", down, reach) ?? 0),
	];
};

/** `snapMoveToGuides` with the document's guides, as the preferences have them. */
export const snapDragToGuides = (box: IBounds, move: TVec) =>
	snapMoveToGuides(box, move, editor().doc.guides, guideSnapReach());

/** A side of what's being resized that follows the pointer. */
export interface IFollowingSide {
	axis: TGuide["axis"];
	/** How the sizes across and down change for it: one of them, or both where they're held together. */
	along: TVec;
	/** Where it is when what's resized is this many times as wide and as tall. */
	at: (factors: TVec) => number;
	/** Roughly how far it moves for a step of 1 along `along`. */
	span: number;
}

/** How near a side must come to its guide to count as on it, in px of the page. */
const ON_GUIDE = 0.001;

/**
 * The steps `along` to take so that a side lands on a position, or null when it can't be brought
 * there. A shape at an angle doesn't grow by as much as its handle is dragged, so where its side
 * comes is asked for and the step corrected; an upright one is there at the first try.
 */
const stepOnto = (side: IFollowingSide, from: TVec, position: number) => {
	const factorsAt = (step: number): TVec => [
		from[0] + side.along[0] * step,
		from[1] + side.along[1] * step,
	];
	let before = { step: 0, off: side.at(from) - position };
	let step = -before.off / side.span;

	for (let tries = 0; tries < 8 && Number.isFinite(step); tries++) {
		const off = side.at(factorsAt(step)) - position;

		if (Math.abs(off) <= ON_GUIDE) {
			return factorsAt(step);
		}

		const slope = (off - before.off) / (step - before.step);
		before = { step, off };
		step -= off / slope;
	}

	return null;
};

/**
 * How many times as wide and as tall to make something being resized, changed so that the sides
 * that follow the pointer land on guides in reach. Two sides held together (Shift) go by the one
 * nearest its guide.
 */
export const snapSizeToGuides = (
	factors: TVec,
	sides: IFollowingSide[],
	guides: TGuide[],
	reach: number,
): TVec => {
	if (reach <= 0) {
		return factors;
	}

	const pulled = sides
		.flatMap((side) => {
			if (!guides.some((guide) => guide.axis === side.axis)) {
				return [];
			}

			const at = side.at(factors);
			const pull = pullOf(guides, side.axis, [at], reach);

			return pull === null ? [] : [{ side, pull, position: at + pull }];
		})
		.sort((a, b) => Math.abs(a.pull) - Math.abs(b.pull));
	const areHeldTogether = sides.some((side) => side.along[0] !== 0 && side.along[1] !== 0);
	const taken = areHeldTogether ? pulled.slice(0, 1) : pulled;
	let snapped = factors;

	// Making a shape at an angle taller widens it too, so the two sides take turns until both are there.
	for (let round = 0; round < 6; round++) {
		for (const { side, position } of taken) {
			snapped = stepOnto(side, snapped, position) ?? snapped;
		}

		if (taken.every(({ side, position }) => Math.abs(side.at(snapped) - position) <= ON_GUIDE)) {
			break;
		}
	}

	return snapped;
};

/** `snapSizeToGuides` with the document's guides, as the preferences have them. */
export const snapResizeToGuides = (factors: TVec, sides: IFollowingSide[]) =>
	snapSizeToGuides(factors, sides, editor().doc.guides, guideSnapReach());
