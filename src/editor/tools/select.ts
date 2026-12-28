import { produce } from "immer";

import { worksOnGroupAsOne } from "#/doc/animation/effects";
import { lightConeOf } from "#/doc/display/lights";
import type { IPosedShape } from "#/doc/display/posed";
import { sceneOf } from "#/doc/display/scene";
import {
	groupsForCopies,
	membersOf,
	pathOfGroup,
	tracksForCopiedGroups,
	unitOf,
} from "#/doc/groups";
import { moveOrigin } from "#/doc/operations";
import { wordOfLetters } from "#/doc/readyMotions/keepUp";
import type { TDoc } from "#/doc/schema";
import type { TShape } from "#/doc/schema/shape";
import { editText } from "#/editor/canvas/textInHand";
import {
	angleOf,
	applyMatrix,
	boundsOverlap,
	degToRad,
	distance,
	type IBounds,
	radToDeg,
	rotate,
	snapTo,
	sub,
	type TVec,
} from "#/lib/math";

import { valueAt, writeAnimated } from "../animating/animate";
import { changeAnimated } from "../animating/change";
import {
	cursorOfHandle,
	gizmoHandleAt,
	gizmoOf,
	OPPOSITE,
	type TGizmoHandle,
} from "../canvas/gizmo";
import { drawnBoundsOf } from "../canvas/hitTest";
import { coneHandlesOf } from "../canvas/lightCone";
import { reachScale } from "../canvas/pointer";
import { boxWidthAt, textBoxHandleOf } from "../canvas/textBoxHandle";
import { clearOverlay, setOverlay, toolOverlay } from "../canvas/toolOverlay";
import { copiesWithTracks } from "../commands/clipboard";
import { isRiding, releaseFollow, slideRidersTo } from "../commands/follow";
import { exitGroup } from "../commands/groups";
import { type IFollowingSide, snapDragToGuides, snapResizeToGuides } from "../commands/guides";
import { selectUnderPointer } from "../commands/selecting";
import { changeText } from "../commands/text";
import { enterPixels } from "../pixels/pictures";
import { editor, enteredGroupOf, type IEditorState, NO_SELECTION, shapeById } from "../store/store";

import { isInDoc, lineUnder, pickableAt, sceneNow } from "./shared";
import type { IPointer, ITool } from "./types";

interface IStart {
	x: number;
	y: number;
	rotation: number;
	scaleX: number;
	scaleY: number;
	/** Where the shape's origin is on the page. */
	originOnPage: TVec;
}

type TDrag =
	| {
			kind: "move";
			from: TVec;
			starts: Map<string, IStart>;
			/** The box around what's dragged before it moved, found on the first move. */
			box?: IBounds | null;
			hasMoved: boolean;
			/**
			 * Set when a group's effect is moving or turning what's dragged: turns a move on the
			 * page into the move to give the shapes, so they stay under the pointer.
			 */
			toOwn: [number, number, number, number] | null;
			key: string;
			/** Alt is held: moving drags copies, and letting go without moving picks what's under. */
			isAlt: boolean;
			/** The press itself changed the selection, so letting go doesn't go deeper yet. */
			hasPicked: boolean;
			/** The press was on nothing, inside the selection's box: let go without moving, it deselects. */
			deselectsOnClick?: boolean;
	  }
	| {
			kind: "resize";
			handle: TGizmoHandle;
			anchor: TVec;
			from: TVec;
			center: TVec;
			starts: Map<string, IStart>;
			key: string;
	  }
	| { kind: "turn"; center: TVec; fromAngle: number; starts: Map<string, IStart>; key: string }
	| { kind: "box"; from: TVec; isAdding: boolean; before: string[]; hasMoved: boolean }
	/** The bar beside a text: its box's width. `grabOffset` is how far off the edge it was taken. */
	| { kind: "textBox"; shapeId: string; grabOffset: number }
	/** The origin of the one selected shape: what it turns around, and what a mirror reflects across. */
	| { kind: "origin"; shapeId: string; key: string }
	/** A handle of the one selected spotlight's cone: the one that aims it, or one that opens it. */
	| { kind: "cone"; shapeId: string; handle: TConeHandle };

let drag: TDrag | null = null;
let gestureCount = 0;

/**
 * Where a group's own effect (a spin, a sway, a pulse) is at work on the shapes being moved,
 * a move of theirs isn't the same move on the page. This measures what one unit each way does
 * on the page right now and gives back the inverse: the move to make for a move wanted. Null
 * when no group effect is in play.
 */
const moveThroughGroups = (
	starts: Map<string, IStart>,
): [number, number, number, number] | null => {
	const { doc, time } = editor();
	const [probeId] = starts.keys();
	// A group moves its shapes by an effect, by its own motion, or by keyframes of that.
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

const numberAt = (shapeId: string, property: string) => {
	const { doc, time } = editor();
	const shape = shapeById(doc, shapeId);
	const value = shape ? valueAt(doc, shape, property, time) : null;

	return typeof value === "number" ? value : 0;
};

const startsOf = (shapeIds: string[]) => {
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

/** Makes what's being resized so many times as wide and as tall as it was, around the anchor. */
const resizeStarts = (doc: TDoc, starts: Map<string, IStart>, anchor: TVec, [fx, fy]: TVec) => {
	for (const [id, start] of starts) {
		// A shape lying on its side is stretched along its own other axis.
		const onItsSide = Math.abs(Math.sin(degToRad(start.rotation))) > Math.SQRT1_2;
		writeAnimated(doc, id, "transform.scaleX", start.scaleX * (onItsSide ? fy : fx));
		writeAnimated(doc, id, "transform.scaleY", start.scaleY * (onItsSide ? fx : fy));
		const shape = doc.shapes.find((candidate) => candidate.id === id);

		if (!shape) {
			continue;
		}

		const origin: TVec = [
			anchor[0] + (start.originOnPage[0] - anchor[0]) * fx,
			anchor[1] + (start.originOnPage[1] - anchor[1]) * fy,
		];
		writeAnimated(doc, id, "transform.x", origin[0] - shape.origin[0]);
		writeAnimated(doc, id, "transform.y", origin[1] - shape.origin[1]);
	}
};

/**
 * The sides of the selection's box that follow the pointer while it's resized, for guides to pull:
 * one for a side's handle, two for a corner's. Where a side comes is read off the box as it would
 * be, so it's right for shapes at an angle and in groups that move them too.
 */
const followingSides = (
	state: IEditorState,
	{ handle, starts, from }: Extract<TDrag, { kind: "resize" }>,
	{ anchor, factors, isHeld }: { anchor: TVec; factors: TVec; isHeld: boolean },
): IFollowingSide[] => {
	const boxAt = (at: TVec) => {
		const doc = produce(state.doc, (draft) => resizeStarts(draft, starts, anchor, at));

		return gizmoOf({ ...state, doc })?.bounds;
	};
	const sideOf = (index: 0 | 1): IFollowingSide[] => {
		const span = from[index] - anchor[index];
		const isAcross = index === 0;

		if (!(isAcross ? /[ew]/ : /[ns]/).test(handle) || Math.abs(span) < 1e-6) {
			return [];
		}

		const main = Math.abs(factors[index]) || 1;

		return [
			{
				axis: isAcross ? "vertical" : "horizontal",
				along: isHeld ? [factors[0] / main, factors[1] / main] : isAcross ? [1, 0] : [0, 1],
				span: isHeld ? span * Math.sign(factors[index] || 1) : span,
				at: (now) => {
					const box = boxAt(now);
					// Dragged past its other side, it's the other side of the box that follows.
					const isFar = span > 0 === now[index] >= 0;

					if (!box) {
						return Number.NaN;
					}

					return isAcross ? (isFar ? box.maxX : box.minX) : isFar ? box.maxY : box.minY;
				},
			},
		];
	};

	return [...sideOf(0), ...sideOf(1)];
};

const TEXT_BOX_HINT = "Drag: set the width the text wraps at · Double-click: no wrapping";

/** The bar beside the selected text, when the pointer is on it. */
const textBoxAt = (pointer: IPointer) => {
	const state = editor();
	const handle = textBoxHandleOf(state);

	return handle && distance(handle.at, pointer.doc) <= (8 * reachScale()) / state.view.zoom
		? handle
		: null;
};

/**
 * The one selected shape, with a symmetry, whose origin mark is under the pointer. A handle of
 * the box lying on the same spot is taken first, so this is asked after.
 */
const originAt = (pointer: IPointer) => {
	const state = editor();

	if (state.selection.shapeIds.length !== 1) {
		return null;
	}

	const posed = sceneNow().byId.get(state.selection.shapeIds[0]);

	// Only where it's what a symmetry works around: elsewhere it lies in the middle of the
	// shape, which is where a shape is taken to be moved.
	if (!posed || posed.base.isLocked || posed.base.text || posed.shape.symmetry.kind === "none") {
		return null;
	}

	const at = applyMatrix(posed.matrix, posed.shape.origin);

	return distance(at, pointer.doc) <= (8 * reachScale()) / state.view.zoom ? posed : null;
};

type TConeHandle = "aim" | "width";

/** The one selected spotlight whose cone has a handle under the pointer, and which handle. */
const coneHandleAt = (pointer: IPointer): { posed: IPosedShape; handle: TConeHandle } | null => {
	const state = editor();

	if (state.selection.shapeIds.length !== 1) {
		return null;
	}

	const posed = sceneNow().byId.get(state.selection.shapeIds[0]);
	const cone = posed && !posed.base.isLocked ? coneHandlesOf(posed, state.view.zoom) : null;

	if (!posed || !cone) {
		return null;
	}

	const reach = (8 * reachScale()) / state.view.zoom;

	if (distance(cone.aim, pointer.doc) <= reach) {
		return { posed, handle: "aim" };
	}

	return cone.edges.some((edge) => distance(edge, pointer.doc) <= reach)
		? { posed, handle: "width" }
		: null;
};

/** The gizmo handle under the pointer, or "turn" for the one that turns. */
export const handleAt = (pointer: IPointer): TGizmoHandle | "turn" | null => {
	const state = editor();
	const gizmo = gizmoOf(state);

	return gizmo && gizmoHandleAt(gizmo, pointer.doc, state.view.zoom);
};

/** A line being asked for: the next press on one hands it over, anything else calls it off. */
/**
 * A pick waiting for a click on the canvas: `find` says what's under the pointer that it takes
 * (its id, and the shapes to point out while hovering), `onPick` gets the id.
 */
let linePick: {
	find: (at: TVec) => { id: string; shapeIds: string[] } | null;
	onPick: (id: string) => void;
} | null = null;

/**
 * Asks for a line with the Select tool: the status bar says what for, a line under the
 * pointer stands out, a press on one hands it to `onPick`, and Escape or a press elsewhere
 * calls it off.
 */
export const pickLine = (
	status: string,
	accepts: (shape: TShape) => boolean,
	onPick: (lineId: string) => void,
) => {
	const state = editor();

	if (state.tool !== "select") {
		state.setTool("select");
	}

	linePick = {
		find: (at) => {
			const line = lineUnder(at, accepts);

			return line ? { id: line.id, shapeIds: [line.id] } : null;
		},
		onPick,
	};
	state.setStatus(status);
};

/**
 * Asks for a shape with the Select tool, as `pickLine()` asks for a line: a click takes what a
 * click would select there, a group or a shape, outside the group being worked in too. Its id
 * goes to `onPick`; what `refuses` says no to (by id, and its shapes) can't be picked.
 */
export const pickShape = (
	status: string,
	refuses: (id: string, shapeIds: string[]) => boolean,
	onPick: (id: string) => void,
) => {
	const state = editor();

	if (state.tool !== "select") {
		state.setTool("select");
	}

	linePick = {
		find: (at) => {
			const state = editor();
			const inside = enteredGroupOf(state);

			for (const posed of pickableAt(at, undefined, true)) {
				// What a click there selects; where that's refused (a group the line is in), the
				// next thing in, down to the shape itself.
				const path = pathOfGroup(state.doc, posed.base.groupId);
				const from = inside === null ? 0 : path.findIndex((group) => group.id === inside) + 1;
				const candidates = [
					...path.slice(from).map((group) => ({
						id: group.id,
						shapeIds: membersOf(state.doc, group.id).map((shape) => shape.id),
					})),
					{ id: posed.base.id, shapeIds: [posed.base.id] },
				];
				const taken = candidates.find(({ id, shapeIds }) => !refuses(id, shapeIds));

				if (taken) {
					return taken;
				}
			}

			return null;
		},
		onPick,
	};
	state.setStatus(status);
};

const stopPickingLine = () => {
	linePick = null;
	setOverlay({ hover: null, cursor: null, pointedIds: [] });
	editor().setStatus(null);
};

/** Whether the pointer is inside the box around what's selected. */
const isInSelectionBox = (pointer: IPointer) => {
	const box = gizmoOf(editor())?.bounds;
	const [x, y] = pointer.doc;

	return box !== undefined && x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;
};

const onDown = (pointer: IPointer) => {
	const state = editor();

	if (linePick) {
		const found = linePick.find(pointer.doc);
		const { onPick } = linePick;
		stopPickingLine();
		drag = null;

		if (found) {
			onPick(found.id);
		}

		return;
	}

	const gizmo = gizmoOf(state);
	const handle = handleAt(pointer);
	gestureCount++;
	const key = `select-${gestureCount}`;

	const textBox = textBoxAt(pointer);

	if (textBox) {
		if (pointer.clickCount >= 2) {
			// Double click on the bar: no box, each line as long as it's typed.
			state.endCoalescing();
			changeText(textBox.shapeId, { boxWidth: null });
			state.endCoalescing();
			drag = null;

			return;
		}

		// A step of its own, not one with whatever last changed the text.
		state.endCoalescing();
		const posed = sceneNow().byId.get(textBox.shapeId);
		const x = posed ? applyMatrix(posed.inverse, pointer.doc)[0] : textBox.edgeX;
		drag = { kind: "textBox", shapeId: textBox.shapeId, grabOffset: x - textBox.edgeX };

		return;
	}

	if (gizmo && handle === "turn") {
		drag = {
			kind: "turn",
			center: gizmo.center,
			fromAngle: Math.atan2(pointer.doc[1] - gizmo.center[1], pointer.doc[0] - gizmo.center[0]),
			starts: startsOf(state.selection.shapeIds),
			key,
		};

		return;
	}

	if (gizmo && handle && handle !== "turn") {
		const anchor = gizmo.handles.find((other) => other.id === OPPOSITE[handle])?.at ?? gizmo.center;
		drag = {
			kind: "resize",
			handle,
			anchor,
			center: gizmo.center,
			from: gizmo.handles.find((other) => other.id === handle)?.at ?? pointer.doc,
			starts: startsOf(state.selection.shapeIds),
			key,
		};

		return;
	}

	const cone = coneHandleAt(pointer);

	if (cone) {
		state.endCoalescing();
		drag = { kind: "cone", shapeId: cone.posed.base.id, handle: cone.handle };

		return;
	}

	const origin = originAt(pointer);

	if (origin) {
		state.endCoalescing();
		drag = { kind: "origin", shapeId: origin.base.id, key };

		return;
	}

	// Without auto-select a press moves what's already selected, wherever it lands; Ctrl
	// selects for that one press, and Shift and a double click work as ever.
	if (
		!state.preferences.selectsOnClick &&
		!pointer.mod &&
		!pointer.shift &&
		pointer.clickCount < 2 &&
		state.selection.shapeIds.length > 0
	) {
		drag = {
			kind: "move",
			from: pointer.doc,
			starts: startsOf(state.selection.shapeIds),
			hasMoved: false,
			toOwn: null,
			key,
			isAlt: pointer.alt,
			hasPicked: true,
		};

		return;
	}

	let inside = enteredGroupOf(state);
	let [hit] = pickableAt(pointer.doc);

	if (!hit && inside !== null && !pointer.shift && pointer.clickCount < 2) {
		// A press on a shape outside the group being worked in steps out and takes that shape.
		const [outside] = pickableAt(pointer.doc, undefined, true);

		if (outside) {
			state.select(NO_SELECTION);
			state.enterGroup(null);
			inside = null;
			hit = outside;
		}
	}

	if (!hit && !pointer.shift && pointer.clickCount < 2 && isInSelectionBox(pointer)) {
		// Nothing under the press, but it's inside the box around what's selected: that moves
		// it, so a shape with nothing filled can be dragged by its middle. A click alone deselects.
		drag = {
			kind: "move",
			from: pointer.doc,
			starts: startsOf(state.selection.shapeIds),
			hasMoved: false,
			toOwn: null,
			key,
			isAlt: pointer.alt,
			hasPicked: false,
			deselectsOnClick: true,
		};

		return;
	}

	if (!hit) {
		if (pointer.clickCount >= 2 && inside !== null) {
			// Double click outside the group being worked in: one step back out.
			exitGroup();
			drag = null;

			return;
		}

		if (!pointer.shift) {
			state.select(NO_SELECTION);
		}

		drag = {
			kind: "box",
			from: pointer.doc,
			isAdding: pointer.shift,
			before: pointer.shift ? state.selection.shapeIds : [],
			hasMoved: false,
		};

		return;
	}

	const id = hit.base.id;
	// What a click takes: the group one step in around the shape, or the shape; with Ctrl, the shape.
	const unit = unitOf(state.doc, hit.base, inside) ?? { groupId: null, shapeIds: [id] };
	const letters =
		pointer.clickCount >= 2 && !pointer.alt ? wordOfLetters(state.doc, [hit.base]) : null;

	if (letters?.word.text && (unit.groupId === null || unit.groupId === letters.groupId)) {
		// Double click on a letter a motion cut from a text: the text's words.
		drag = null;
		setTimeout(() => editText(letters.word.id), 0);

		return;
	}

	if (pointer.clickCount >= 2 && !pointer.alt && unit.groupId !== null) {
		// Double click on a group: into it, with what's under the pointer in there selected.
		state.enterGroup(unit.groupId);
		const within = unitOf(state.doc, hit.base, unit.groupId);
		state.select({ ...NO_SELECTION, shapeIds: (within?.shapeIds ?? [id]).filter(isInDoc) });
		drag = null;

		return;
	}

	if (pointer.clickCount >= 2 && !pointer.alt && hit.base.text) {
		// Double click on text: its words, not its points.
		drag = null;
		setTimeout(() => editText(id), 0);

		return;
	}

	if (pointer.clickCount >= 2 && !pointer.alt && hit.base.pixels) {
		// Double click on a pixel picture: to the pixel tools, on it.
		drag = null;
		setTimeout(() => enterPixels(id), 0);

		return;
	}

	if (pointer.clickCount >= 2 && !pointer.alt) {
		// Double click: into the shape, to work on its points. Not with Alt, which is clicked
		// again and again to go deeper.
		state.select({ ...NO_SELECTION, shapeIds: [id], editingId: id });
		state.setTool("edit");
		drag = null;

		return;
	}

	const isSelected = state.selection.shapeIds.includes(id);
	const together = pointer.mod && isInDoc(id) ? [id] : unit.shapeIds;

	if (pointer.shift) {
		state.select({
			...NO_SELECTION,
			shapeIds: isSelected
				? state.selection.shapeIds.filter((other) => !together.includes(other))
				: [...new Set([...state.selection.shapeIds, ...together])],
		});
		drag = null;

		return;
	}

	// With Alt, a selected shape under the pointer stays selected though another covers it.
	const keeps =
		isSelected ||
		(pointer.alt &&
			pickableAt(pointer.doc).some((posed) => state.selection.shapeIds.includes(posed.base.id)));

	if (!keeps) {
		state.select({ ...NO_SELECTION, shapeIds: together });
	}

	drag = {
		kind: "move",
		from: pointer.doc,
		starts: startsOf(editor().selection.shapeIds),
		hasMoved: false,
		toOwn: null,
		key,
		isAlt: pointer.alt,
		hasPicked: !keeps,
	};
};

/** Alt + drag leaves the shapes where they are and moves copies of them. */
const copyToMove = () => {
	const state = editor();
	const moving = state.selection.shapeIds;
	const originals = state.doc.shapes.filter((shape) => moving.includes(shape.id));
	// With their keyframes, as Duplicate and Paste copy them.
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

const hover = (pointer: IPointer) => {
	if (linePick) {
		const found = linePick.find(pointer.doc);
		const [first = null, ...rest] = found?.shapeIds ?? [];
		const before = toolOverlay().hover?.shapeId ?? null;

		if (first !== before) {
			setOverlay({
				cursor: "crosshair",
				hover: first ? { shapeId: first, isTarget: true } : null,
				// The rest of a group stands out too.
				pointedIds: rest,
			});
		}

		return;
	}

	const textBox = textBoxAt(pointer);
	const handle = textBox ? null : handleAt(pointer);
	const cursor = textBox
		? "ew-resize"
		: !handle && (coneHandleAt(pointer) || originAt(pointer))
			? "crosshair"
			: handle && cursorOfHandle(handle);
	const hit =
		handle || textBox || coneHandleAt(pointer) || originAt(pointer)
			? null
			: (pickableAt(pointer.doc)[0] ?? null);
	const movesSelection = !handle && !textBox && !hit && isInSelectionBox(pointer);
	// Over the bar beside a text, the status bar says what it does.
	const state = editor();

	if (textBox && state.status !== TEXT_BOX_HINT) {
		state.setStatus(TEXT_BOX_HINT);
	} else if (!textBox && state.status === TEXT_BOX_HINT) {
		state.setStatus(null);
	}

	const overlay = toolOverlay();
	const hoverId = hit ? hit.base.id : null;
	const before = overlay.hover && "shapeId" in overlay.hover ? overlay.hover.shapeId : null;
	const shown = cursor ?? (movesSelection ? "move" : null);

	if (overlay.cursor !== shown || before !== hoverId) {
		setOverlay({ cursor: shown, hover: hoverId ? { shapeId: hoverId } : null });
	}
};

const onMove = (pointer: IPointer, isDown: boolean) => {
	const state = editor();

	if (!isDown || !drag) {
		hover(pointer);

		return;
	}

	switch (drag.kind) {
		case "cone": {
			const posed = sceneNow().byId.get(drag.shapeId);
			const cone = posed ? coneHandlesOf(posed, state.view.zoom) : null;
			const local = posed ? lightConeOf(posed) : null;

			if (!posed || !cone || !local) {
				return;
			}

			if (drag.handle === "aim") {
				// The direction is in the light's own space, so that's where the pointer is asked.
				const towards = sub(applyMatrix(posed.inverse, pointer.doc), local.from);
				const angle = radToDeg(angleOf(towards));
				changeAnimated(
					[drag.shapeId],
					"light.cone.angle",
					pointer.shift ? snapTo(angle, 15) : Math.round(angle),
				);
				state.setStatus("Cone direction · Shift: steps of 15°");

				return;
			}

			// How far round from the middle line the pointer is, to either side.
			const off = angleOf(sub(pointer.doc, cone.from)) - cone.turn;
			const half = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
			const width = Math.min(Math.max(radToDeg(half) * 2, 1), 360);
			changeAnimated(
				[drag.shapeId],
				"light.cone.width",
				pointer.shift ? Math.max(snapTo(width, 15), 1) : Math.round(width),
			);
			state.setStatus("Cone width · Shift: steps of 15°");

			return;
		}
		case "origin": {
			const { shapeId, key: coalesce } = drag;
			const posed = sceneNow().byId.get(shapeId);

			if (!posed) {
				return;
			}

			// Onto one of the shape's own points when close, so a mirror's line lies exactly on an edge.
			const reach = (8 * reachScale()) / state.view.zoom;
			const near = posed.shape.points
				.map((point): TVec => [point.x, point.y])
				.map((point) => ({ point, far: distance(applyMatrix(posed.matrix, point), pointer.doc) }))
				.filter((one) => one.far <= reach)
				.sort((a, b) => a.far - b.far)[0];
			const to = near && !pointer.mod ? near.point : applyMatrix(posed.inverse, pointer.doc);
			state.commit(
				(doc) => {
					const shape = doc.shapes.find((candidate) => candidate.id === shapeId);

					if (shape) {
						moveOrigin(shape, to);
					}
				},
				{ coalesce },
			);
			state.setStatus(
				near && !pointer.mod ? "Origin on a point" : "Origin · Ctrl: don't snap to points",
			);

			return;
		}
		case "textBox": {
			const boxWidth = boxWidthAt(state, pointer.doc, drag.grabOffset);
			const text = shapeById(state.doc, drag.shapeId)?.text;

			if (boxWidth !== null && text && text.boxWidth !== boxWidth) {
				changeText(drag.shapeId, { boxWidth });
				state.setStatus(`Box width ${boxWidth} px`);
			}

			return;
		}
		case "move": {
			let dx = pointer.doc[0] - drag.from[0];
			let dy = pointer.doc[1] - drag.from[1];

			if (!drag.hasMoved && Math.hypot(dx, dy) * state.view.zoom < 3) {
				return;
			}

			if (!drag.hasMoved && drag.isAlt) {
				drag.starts = copyToMove();
			}

			if (!drag.hasMoved) {
				drag.toOwn = moveThroughGroups(drag.starts);
			}

			drag.hasMoved = true;

			// What rides a line is slid along it: the line decides where it is, so its own place
			// changing would show nothing.
			if (!drag.isAlt && isRiding()) {
				if (!pointer.mod) {
					slideRidersTo(pointer.doc, drag.key);
					state.setStatus("Sliding along its path · Ctrl: take it off the path");

					return;
				}

				// With Ctrl it comes off its line where it is, and moves freely from there.
				releaseFollow(drag.key);
				drag.starts = startsOf(editor().selection.shapeIds);
				drag.from = pointer.doc;
				drag.toOwn = moveThroughGroups(drag.starts);
				state.setStatus(null);
			}

			if (pointer.shift) {
				if (Math.abs(dx) > Math.abs(dy)) {
					dy = 0;
				} else {
					dx = 0;
				}
			}

			if (state.preferences.snapsToGrid && !pointer.mod) {
				dx = snapTo(dx, state.preferences.gridSize);
				dy = snapTo(dy, state.preferences.gridSize);
			}

			// The box around what's dragged, as it was when the drag began: its sides and middle
			// land on guides.
			drag.box ??= gizmoOf(state)?.bounds ?? null;

			if (drag.box && !pointer.mod) {
				[dx, dy] = snapDragToGuides(drag.box, [dx, dy]);
			}

			const { starts, toOwn } = drag;
			const ownX = toOwn ? toOwn[0] * dx + toOwn[1] * dy : dx;
			const ownY = toOwn ? toOwn[2] * dx + toOwn[3] * dy : dy;
			state.commit(
				(doc) => {
					for (const [id, start] of starts) {
						writeAnimated(doc, id, "transform.x", start.x + ownX);
						writeAnimated(doc, id, "transform.y", start.y + ownY);
					}
				},
				{ coalesce: drag.key },
			);
			state.setStatus(`Move  ${dx.toFixed(1)}, ${dy.toFixed(1)}`);
			break;
		}
		case "resize": {
			const { handle, starts } = drag;
			const anchor = pointer.alt ? drag.center : drag.anchor;
			const span: TVec = [drag.from[0] - anchor[0], drag.from[1] - anchor[1]];
			const now: TVec = [pointer.doc[0] - anchor[0], pointer.doc[1] - anchor[1]];
			let fx = handle === "n" || handle === "s" || Math.abs(span[0]) < 1e-6 ? 1 : now[0] / span[0];
			let fy = handle === "e" || handle === "w" || Math.abs(span[1]) < 1e-6 ? 1 : now[1] / span[1];

			if (pointer.shift) {
				// The same in both directions.
				const both =
					handle.length === 2
						? Math.max(Math.abs(fx), Math.abs(fy))
						: handle === "n" || handle === "s"
							? fy
							: fx;
				fx = handle.length === 2 ? Math.sign(fx || 1) * both : both;
				fy = handle.length === 2 ? Math.sign(fy || 1) * both : both;
			}

			if (!pointer.mod) {
				[fx, fy] = snapResizeToGuides(
					[fx, fy],
					followingSides(state, drag, { anchor, factors: [fx, fy], isHeld: pointer.shift }),
				);
			}

			state.commit((doc) => resizeStarts(doc, starts, anchor, [fx, fy]), { coalesce: drag.key });
			state.setStatus(`Resize  ${(fx * 100).toFixed(0)}% × ${(fy * 100).toFixed(0)}%`);
			break;
		}
		case "turn": {
			const { center, starts } = drag;
			let turned =
				Math.atan2(pointer.doc[1] - center[1], pointer.doc[0] - center[0]) - drag.fromAngle;

			if (pointer.shift) {
				turned = degToRad(snapTo(radToDeg(turned), 15));
			}

			state.commit(
				(doc) => {
					for (const [id, start] of starts) {
						const shape = doc.shapes.find((candidate) => candidate.id === id);

						if (!shape) {
							continue;
						}

						writeAnimated(doc, id, "transform.rotation", start.rotation + radToDeg(turned));
						const arm = rotate(
							[start.originOnPage[0] - center[0], start.originOnPage[1] - center[1]],
							turned,
						);
						writeAnimated(doc, id, "transform.x", center[0] + arm[0] - shape.origin[0]);
						writeAnimated(doc, id, "transform.y", center[1] + arm[1] - shape.origin[1]);
					}
				},
				{ coalesce: drag.key },
			);
			state.setStatus(`Rotate  ${radToDeg(turned).toFixed(1)}°`);
			break;
		}
		case "box": {
			const box: IBounds = {
				minX: Math.min(drag.from[0], pointer.doc[0]),
				minY: Math.min(drag.from[1], pointer.doc[1]),
				maxX: Math.max(drag.from[0], pointer.doc[0]),
				maxY: Math.max(drag.from[1], pointer.doc[1]),
			};
			setOverlay({ box, isSelectionBox: true });
			drag.hasMoved = true;
			const entered = enteredGroupOf(state);
			const scene = sceneNow();
			const ids = new Set(state.doc.shapes.map((shape) => shape.id));
			const boxed = scene.shapes
				.filter(
					(posed) =>
						ids.has(posed.base.id) &&
						!posed.base.isHidden &&
						!posed.base.isLocked &&
						(entered === null || unitOf(state.doc, posed.base, entered) !== null) &&
						boundsOverlap(drawnBoundsOf(scene, posed), box),
				)
				.map((posed) => posed.base.id);
			state.select({ ...NO_SELECTION, shapeIds: [...new Set([...drag.before, ...boxed])] });
			break;
		}
	}
};

const onUp = () => {
	if (drag?.kind === "box" && !drag.hasMoved && !drag.isAdding) {
		// A click on nothing lets go of everything, the group being worked in too: nothing stays faint.
		editor().enterGroup(null);
	}

	if (drag?.kind === "move" && drag.deselectsOnClick && !drag.hasMoved) {
		editor().select(NO_SELECTION);
		editor().enterGroup(null);
	}

	if (
		drag?.kind === "move" &&
		drag.isAlt &&
		!drag.deselectsOnClick &&
		!drag.hasMoved &&
		!drag.hasPicked
	) {
		// Alt + click where something is selected: the next shape below it.
		selectUnderPointer(1);
		drag = null;
		clearOverlay();

		return;
	}

	drag = null;
	clearOverlay();
	editor().endCoalescing();
	editor().setStatus(null);
};

export const selectTool: ITool = {
	id: "select",
	name: "Select",
	key: "V",
	hint: "Click: select · Drag: move · Shift+click: add · Alt+drag: duplicate · Alt+click: select underneath · Double-click: edit points, or step into a group",
	cursor: "default",
	onDown,
	onMove,
	onUp,
	onLeave: () => {
		if (linePick) {
			stopPickingLine();
		}
	},
	onCancel: () => {
		if (linePick) {
			stopPickingLine();

			return true;
		}

		const had = drag !== null;
		drag = null;
		clearOverlay();

		return had;
	},
};
