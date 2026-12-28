import { type Hotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { type RefObject, useEffect, useRef, useState } from "react";

import { announce } from "#/editor/asking/announce";
import { hotkeyWhen } from "#/editor/asking/typing";
import { pointerOnCanvas } from "#/editor/canvas/pointer";
import { canNudge } from "#/editor/commands/arranging";
import { shapesUnderPointer, toggleEditing } from "#/editor/commands/selecting";
import { toDoc, useEditor } from "#/editor/store/store";
import type { IPointer } from "#/editor/tools/types";
import type { TVec } from "#/lib/math";

/** How near an edge of the canvas the crosshair gets before the view moves along, in px. */
const EDGE = 24;
/** How far an arrow key moves a view that's only looked at, in px; with Shift, five times as far. */
const VIEW_STEP = 48;
/** How long the crosshair rests before what's under it is said, in ms. */
const SAID_AFTER = 500;

const ARROWS: {
	key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
	way: TVec;
	to: string;
}[] = [
	{ key: "ArrowLeft", way: [-1, 0], to: "left" },
	{ key: "ArrowRight", way: [1, 0], to: "right" },
	{ key: "ArrowUp", way: [0, -1], to: "up" },
	{ key: "ArrowDown", way: [0, 1], to: "down" },
];

/** How far one press moves the crosshair, in px: held down, it gathers speed. */
const stepOf = (repeats: number) => Math.min(1 + Math.floor(repeats / 4) * 2, 16);

interface ICanvasKeysOptions {
	canvas: RefObject<HTMLCanvasElement | null>;
	isViewOnly: boolean;
	/** What the pointer's press, move and letting go do, for a crosshair in its place. */
	press: (pointer: IPointer) => void;
	move: (pointer: IPointer) => void;
	letGo: (pointer: IPointer) => void;
	/** The button isn't down after all: what was being dragged is dropped. */
	cancel: () => void;
}

/**
 * The canvas worked with the keyboard, once Tab has reached it: a crosshair stands in for the
 * pointer, so every tool works by it without knowing. The arrow keys move the crosshair, or what's
 * selected when there's something to nudge; Enter clicks, and Shift+Enter holds the button down till
 * the next Enter, for what's done by dragging. Gives where the crosshair is, or null while the
 * keyboard is elsewhere or the arrows are nudging.
 */
export const useCanvasKeys = ({
	canvas,
	isViewOnly,
	press,
	move,
	letGo,
	cancel,
}: ICanvasKeysOptions) => {
	const [isReached, setIsReached] = useState(false);
	const [at, setAt] = useState<TVec>([0, 0]);
	const [isHolding, setIsHolding] = useState(false);
	const nudges = useEditor(canNudge) && !isHolding;
	// Keys come faster than renders: a held arrow goes on from here.
	const now = useRef<{ at: TVec | null; repeats: number }>({ at: null, repeats: 0 });

	useEffect(() => {
		const element = canvas.current;

		if (!element) {
			return;
		}

		// The pointer never gives the canvas the keyboard (see `onMouseDown` there): only Tab does.
		const onFocus = () => {
			const { width, height } = useEditor.getState().viewportSize;
			now.current.at ??= [Math.round(width / 2), Math.round(height / 2)];
			now.current.at = [Math.min(now.current.at[0], width), Math.min(now.current.at[1], height)];
			setAt(now.current.at);
			setIsReached(true);
		};
		const onBlur = () => setIsReached(false);
		element.addEventListener("focus", onFocus);
		element.addEventListener("blur", onBlur);

		return () => {
			element.removeEventListener("focus", onFocus);
			element.removeEventListener("blur", onBlur);
		};
	}, [canvas]);

	const pointerAt = (screen: TVec): IPointer => {
		const doc = toDoc(useEditor.getState().view, screen);
		pointerOnCanvas.doc = doc;
		pointerOnCanvas.isTouch = false;

		return { screen, doc, shift: false, alt: false, mod: false, button: 0, clickCount: 1 };
	};
	const pointerNow = () => pointerAt(now.current.at ?? at);

	const moveCrosshair = ([x, y]: TVec, times: number, isRepeat: boolean) => {
		const { view, setView, viewportSize } = useEditor.getState();
		now.current.repeats = isRepeat ? now.current.repeats + 1 : 0;
		const step = stepOf(now.current.repeats) * times;
		const [fromX, fromY] = now.current.at ?? at;
		const to: TVec = [fromX + x * step, fromY + y * step];
		const inside: TVec = [
			Math.min(Math.max(to[0], EDGE), Math.max(viewportSize.width - EDGE, EDGE)),
			Math.min(Math.max(to[1], EDGE), Math.max(viewportSize.height - EDGE, EDGE)),
		];

		if (inside[0] !== to[0] || inside[1] !== to[1]) {
			// At the edge the page moves under it instead.
			setView({ zoom: view.zoom, x: view.x + inside[0] - to[0], y: view.y + inside[1] - to[1] });
		}

		now.current.at = inside;
		setAt(inside);
		move(pointerNow());
	};

	// What's under the crosshair once it rests, for whoever can't see it.
	const isShown = isReached && !isViewOnly && !nudges;
	useEffect(() => {
		if (!isShown) {
			return;
		}

		const timer = setTimeout(() => {
			const [x, y] = toDoc(useEditor.getState().view, at);
			const [top] = shapesUnderPointer();
			announce(`${Math.round(x)}, ${Math.round(y)}${top ? `, ${top.name}` : ""}`);
		}, SAID_AFTER);

		return () => clearTimeout(timer);
	}, [isShown, at]);

	const selection = useEditor((s) => s.selection);
	useEffect(() => {
		if (!isReached || isViewOnly) {
			return;
		}

		const { doc } = useEditor.getState();
		const { shapeIds, editingId, pointIds } = selection;
		const named = doc.shapes.find((shape) => shape.id === (editingId ?? shapeIds[0]));

		if (editingId) {
			const count = pointIds.length;
			announce(
				`Editing the points of ${named?.name ?? "a shape"}${count > 0 ? `, ${count} selected` : ""}`,
			);
		} else if (shapeIds.length > 0) {
			announce(shapeIds.length === 1 ? `${named?.name} selected` : `${shapeIds.length} selected`);
		}
	}, [selection, isReached, isViewOnly]);

	const click = () => {
		if (isHolding) {
			setIsHolding(false);
			letGo(pointerNow());

			return;
		}

		if (nudges && useEditor.getState().tool === "select") {
			toggleEditing();

			return;
		}

		press(pointerNow());
		letGo(pointerNow());
	};
	const hold = () => {
		if (isHolding) {
			click();

			return;
		}

		setIsHolding(true);
		press(pointerNow());
	};
	const drop = () => {
		setIsHolding(false);
		cancel();
	};
	// The keyboard went elsewhere in the middle of a drag.
	useEffect(() => {
		if (isHolding && !isReached) {
			drop();
		}
	}, [isHolding, isReached]);
	const onCanvas = (
		hotkey: Hotkey,
		name: string,
		callback: (event: KeyboardEvent) => void,
		isMeant = () => true,
	) => {
		const { options, ...made } = hotkeyWhen(
			(target) => target === canvas.current && isMeant(),
			callback,
		);

		return { hotkey, ...made, options: { ...options, meta: { name, group: "On the canvas" } } };
	};
	const goes = () => !nudges;
	const moveView = ([x, y]: TVec, times: number) => {
		const { view, setView } = useEditor.getState();
		const step = VIEW_STEP * times;
		setView({ zoom: view.zoom, x: view.x - x * step, y: view.y - y * step });
	};
	useHotkeys(
		isViewOnly
			? ARROWS.flatMap(({ key, way, to }) => [
					onCanvas(key, `Move view ${to}`, () => moveView(way, 1)),
					onCanvas(`Shift+${key}`, `Move view ${to} ×5`, () => moveView(way, 5)),
				])
			: [
					...ARROWS.flatMap(({ key, way, to }) => [
						onCanvas(
							key,
							`Move crosshair ${to}`,
							(event) => moveCrosshair(way, 1, event.repeat),
							goes,
						),
						onCanvas(
							`Shift+${key}`,
							`Move crosshair ${to} ×10`,
							(event) => moveCrosshair(way, 10, event.repeat),
							goes,
						),
					]),
					onCanvas("Enter", "Click, or edit the points of what's selected", click),
					onCanvas("Shift+Enter", "Hold the button down, for dragging", hold),
					onCanvas("Escape", "Drop what's being dragged", drop, () => isHolding),
				],
		{ target: canvas },
	);

	return isShown ? { at, isHolding } : null;
};
