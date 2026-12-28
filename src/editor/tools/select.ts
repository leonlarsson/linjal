import { lightConeOf } from "#/doc/display/lights";
import { unitOf } from "#/doc/groups";
import { moveOrigin } from "#/doc/operations";
import { wordOfLetters } from "#/doc/readyMotions/keepUp";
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

import { writeAnimated } from "../animating/animate";
import { changeAnimated } from "../animating/change";
import { cursorOfHandle, gizmoOf, OPPOSITE, type TGizmoHandle } from "../canvas/gizmo";
import { drawnBoundsOf } from "../canvas/hitTest";
import { coneHandlesOf } from "../canvas/lightCone";
import { reachScale } from "../canvas/pointer";
import { boxWidthAt } from "../canvas/textBoxHandle";
import { clearOverlay, setOverlay, toolOverlay } from "../canvas/toolOverlay";
import { isRiding, releaseFollow, slideRidersTo } from "../commands/follow";
import { exitGroup } from "../commands/groups";
import { snapDragToGuides, snapResizeToGuides } from "../commands/guides";
import { selectUnderPointer } from "../commands/selecting";
import { changeText } from "../commands/text";
import { enterPixels } from "../pixels/pictures";
import { editor, enteredGroupOf, NO_SELECTION, shapeById } from "../store/store";

import {
	coneHandleAt,
	handleAt,
	originAt,
	type TConeHandle,
	TEXT_BOX_HINT,
	textBoxAt,
} from "./selectParts/handles";
import { copyToMove, type IStart, moveThroughGroups, startsOf } from "./selectParts/moving";
import { linePick, stopPickingLine } from "./selectParts/picking";
import { followingSides, resizeStarts } from "./selectParts/resizing";
import { isInDoc, pickableAt, sceneNow } from "./shared";
import { type IPointer, type ITool } from "./types";

export type TDrag =
	| {
			kind: "move";
			from: TVec;
			starts: Map<string, IStart>;
			/** The box around what's dragged before it moved, found on the first move. */
			box?: IBounds | null;
			hasMoved: boolean;
			/**
			 * Set when a group's effect is moving or turning what's dragged.
			 * Turns a move on the page into the move to give the shapes, so they stay under the pointer.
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
	| { kind: "cone"; shapeId: string; handle: TConeHandle };

let drag: TDrag | null = null;

let gestureCount = 0;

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

	// Without auto-select a press moves what's already selected, wherever it lands.
	// Ctrl selects for that one press, and Shift and a double click work as ever.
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
		const [outside] = pickableAt(pointer.doc, undefined, true);

		if (outside) {
			state.select(NO_SELECTION);
			state.enterGroup(null);
			inside = null;
			hit = outside;
		}
	}

	if (!hit && !pointer.shift && pointer.clickCount < 2 && isInSelectionBox(pointer)) {
		// Nothing under the press, but it's inside the box around what's selected: that moves it.
		// So a shape with nothing filled can be dragged by its middle.
		// A click alone deselects.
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
	const unit = unitOf(state.doc, hit.base, inside) ?? { groupId: null, shapeIds: [id] };
	const letters =
		pointer.clickCount >= 2 && !pointer.alt ? wordOfLetters(state.doc, [hit.base]) : null;

	if (letters?.word.text && (unit.groupId === null || unit.groupId === letters.groupId)) {
		drag = null;
		setTimeout(() => editText(letters.word.id), 0);

		return;
	}

	if (pointer.clickCount >= 2 && !pointer.alt && unit.groupId !== null) {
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
		drag = null;
		setTimeout(() => enterPixels(id), 0);

		return;
	}

	if (pointer.clickCount >= 2 && !pointer.alt) {
		// Double click: into the shape, to work on its points.
		// Not with Alt, which is clicked again and again to go deeper.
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

const hover = (pointer: IPointer) => {
	if (linePick) {
		const found = linePick.find(pointer.doc);
		const [first = null, ...rest] = found?.shapeIds ?? [];
		const before = toolOverlay().hover?.shapeId ?? null;

		if (first !== before) {
			setOverlay({
				cursor: "crosshair",
				hover: first ? { shapeId: first, isTarget: true } : null,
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

			// What rides a line is slid along it.
			// The line decides where it is, so its own place changing would show nothing.
			if (!drag.isAlt && isRiding()) {
				if (!pointer.mod) {
					slideRidersTo(pointer.doc, drag.key);
					state.setStatus("Sliding along its path · Ctrl: take it off the path");

					return;
				}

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
