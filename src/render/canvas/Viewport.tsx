import { useKeyHold } from "@tanstack/react-hotkeys";
import { type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useRef } from "react";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type IDisplayList } from "#/doc/display/drawList";
import { membersOf } from "#/doc/groups";
import { onBlocks } from "#/doc/pixels/blockLoader";
import { type TDoc } from "#/doc/schema";
import { type IPinchStart, pinchedTo, spanOf } from "#/editor/canvas/pinch";
import { pointerOnCanvas } from "#/editor/canvas/pointer";
import { setPlayedDoc, shownDocOf, withPreview } from "#/editor/canvas/shown";
import { onRedrawRequest, toolOverlay } from "#/editor/canvas/toolOverlay";
import { fitArtboard, spaceGesture, zoomAt } from "#/editor/canvas/view";
import {
	guideAt,
	guideDrag,
	hoveredGuide,
	hoverGuide,
	startGuideDrag,
	typeGuidePosition,
} from "#/editor/commands/guides";
import { holdForPress, playOnAfterPress } from "#/editor/commands/symmetry";
import { useOnionSkin } from "#/editor/pixels/frames";
import { usePixelOptions } from "#/editor/pixels/options";
import {
	enteredGroupOf,
	type IEditorState,
	type IView,
	MAX_ZOOM,
	MIN_ZOOM,
	toDoc,
	useEditor,
} from "#/editor/store/store";
import { toolOf } from "#/editor/tools";
import type { IPointer } from "#/editor/tools/types";
import { useLook } from "#/lib/look";
import { IDENTITY, type TMatrix, type TVec } from "#/lib/math";

import { openPatternPlayer } from "../playing/openPatternPlayer";
import { withPictures } from "../playing/patternPlayer";

import { buildBlocksAway } from "./builtBlocks";
import { type IRect } from "./context";
import { drawDisplayList } from "./drawCanvas";
import { listOfDrawnShape } from "./drawnShape";
import { isSameZoom, newLayerKeep, nextLayerFrame } from "./keptLayers";
import { reachOfList } from "./layers";
import { drawOverlay } from "./overlay";
import { Rulers } from "./Rulers";
import { drawSymmetryGuides } from "./symmetryGuides";
import { canvasTokens } from "./tokens";
import { useCanvasKeys } from "./useCanvasKeys";

import styles from "./Viewport.module.css";

interface IViewportProps {
	/** There's room for rulers: on a narrow screen the canvas keeps it all. */
	hasRulers: boolean;
	/** Asked for where the pointer is, on a right click. */
	onContextMenu: (at: { x: number; y: number }) => void;
	/**
	 * Looking, not editing (a template or a shared link, previewed): no tool is told of
	 * the pointer and nothing is drawn over the artwork; a drag moves the view, the wheel zooms
	 * it, and a press doesn't stop playback.
	 */
	isViewOnly?: boolean;
}

/** A canvas the size of the artboard, for showing it pixel for pixel. */
let pixelCanvas: HTMLCanvasElement | null = null;

/** How much of itself a shape outside the group being worked in shows. */
const FAINT = 0.25;
/** How long the playhead has stood still before patterns are drawn from their shapes again, in ms. */
const SETTLE_MS = 300;
/** The most pixels the artwork is kept as one picture in (64 MB): past that, it's drawn each frame. */
const KEPT_ART_PIXELS = 16_000_000;

const overlapOf = (one: IRect, other: IRect): IRect | null => {
	const x = Math.max(one.x, other.x);
	const y = Math.max(one.y, other.y);
	const right = Math.min(one.x + one.width, other.x + other.width);
	const bottom = Math.min(one.y + one.height, other.y + other.height);

	return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
};

/**
 * What of the artwork's reach to keep as a picture: what's in a canvas `width` × `height` and
 * as much again each way, less where that would be too many pixels, or nothing at all.
 */
const keptRectOf = (reach: IRect, width: number, height: number): IRect | null => {
	for (const share of [1, 0.5, 0.25]) {
		const round = {
			x: -width * share,
			y: -height * share,
			width: width * (1 + 2 * share),
			height: height * (1 + 2 * share),
		};
		const rect = overlapOf(reach, round);

		if (!rect) {
			return null;
		}

		const whole = {
			x: Math.floor(rect.x),
			y: Math.floor(rect.y),
			width: Math.ceil(rect.x + rect.width) - Math.floor(rect.x),
			height: Math.ceil(rect.y + rect.height) - Math.floor(rect.y),
		};

		if (whole.width * whole.height <= KEPT_ART_PIXELS) {
			return whole;
		}
	}

	return null;
};

/** Whether a kept picture holds all of the artwork that a canvas shows with `view`. */
const covers = (
	kept: { view: TMatrix; reach: IRect; rect: IRect },
	view: TMatrix,
	width: number,
	height: number,
) => {
	const shiftX = Math.floor(view[4]) - Math.floor(kept.view[4]);
	const shiftY = Math.floor(view[5]) - Math.floor(kept.view[5]);
	const shown = overlapOf(kept.reach, { x: -shiftX, y: -shiftY, width, height });

	if (!shown) {
		return true;
	}

	const { rect } = kept;

	return (
		shown.x >= rect.x &&
		shown.y >= rect.y &&
		shown.x + shown.width <= rect.x + rect.width &&
		shown.y + shown.height <= rect.y + rect.height
	);
};

const drawCheckerboard = (
	ctx: CanvasRenderingContext2D,
	view: IView,
	width: number,
	height: number,
) => {
	const cell = 8;
	const x0 = view.x;
	const y0 = view.y;
	const w = width * view.zoom;
	const h = height * view.zoom;
	ctx.save();
	ctx.beginPath();
	ctx.rect(x0, y0, w, h);
	ctx.clip();
	ctx.fillStyle = "#14171c";
	ctx.fillRect(x0, y0, w, h);
	ctx.fillStyle = "#1c2027";

	for (let row = 0; row * cell < h; row++) {
		for (let column = row % 2; column * cell < w; column += 2) {
			ctx.fillRect(x0 + column * cell, y0 + row * cell, cell, cell);
		}
	}

	ctx.restore();
};

/** The bit of `buttons` that a pen's other end sets. */
const PEN_ERASER = 32;

/** How far apart two taps of a finger still count as one spot, in px. */
const TAP_REACH = 28;

/**
 * The view of the document: one canvas that draws the artwork and the editor's marks over it,
 * and hands the pointer to the tool in hand.
 */
export const Viewport = ({ hasRulers, onContextMenu, isViewOnly = false }: IViewportProps) => {
	const viewing = useRef(isViewOnly);
	viewing.current = isViewOnly;
	const frame = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const showsRulers = useEditor((s) => s.preferences.showsRulers) && hasRulers;
	const isSpaceHeld = useKeyHold("Space");
	const spaceHeld = useRef(false);
	/** Has everything on the canvas be what the document has, for a press that may change it. */
	const settle = useRef(() => {});
	useEffect(() => {
		spaceHeld.current = isSpaceHeld;
	}, [isSpaceHeld]);
	const gesture = useRef<{
		isDown: boolean;
		pan: { from: TVec; view: IView } | null;
		lastDown: { time: number; at: TVec; count: number } | null;
		/** Fingers on the canvas, by pointer id, where each is now. */
		touches: Map<number, TVec>;
		/** Two fingers: how far apart and where they were when the second landed. */
		pinch: IPinchStart | null;
		/** A finger's press the tool hasn't been told of yet: a second finger may still land. */
		pending: { pointer: IPointer; timer: number } | null;
		/** After a pinch, until every finger is off: what's left of it isn't a tool's drag. */
		isAfterPinch: boolean;
		/** A pen has been used: among pixels it draws from then on, and a finger moves the view. */
		hasPen: boolean;
	}>({
		isDown: false,
		pan: null,
		lastDown: null,
		touches: new Map(),
		pinch: null,
		pending: null,
		isAfterPinch: false,
		hasPen: false,
	});

	// Set up before the page is first painted, and drawn then too, so the canvas never shows a
	// frame with nothing on it (on the way back from the patterns page, say).
	useLayoutEffect(() => {
		const element = canvas.current;
		const holder = frame.current;
		const ctx = element?.getContext("2d");

		if (!element || !holder || !ctx) {
			return;
		}

		let scheduled = 0;
		let hasFitted = false;
		// What the last frame drew, kept while what it's made from is the same, so a frame that
		// only moves the view, points at something or selects it builds nothing again; and the
		// pieces of groups that glow, fade or blend, kept while they and the zoom stay the same.
		let lastBuilt: { doc: TDoc; time: number; pictures: string; list: IDisplayList } | null = null;
		let lastFaint: { built: IDisplayList; inside: string; list: IDisplayList } | null = null;
		let lastDrawnList: IDisplayList | null = null;
		let lastDrawnView: TMatrix | null = null;
		const keptLayers = newLayerKeep();
		// The artwork as one picture, kept while it and the zoom stay the same: a frame that only
		// moves the view, or changes what's selected or pointed at, puts it back in one go and
		// draws the overlay over it. It holds what's in the window and some way round it (`rect`,
		// of all the artwork reaches, `reach`), and is made again when a pan goes past that.
		let keptArt: {
			list: IDisplayList;
			view: TMatrix;
			reach: IRect;
			rect: IRect;
			canvas: HTMLCanvasElement;
			clips: boolean;
		} | null = null;
		const letGoOfArt = () => {
			if (keptArt) {
				keptArt.canvas.width = 0;
				keptArt.canvas.height = 0;
				keptArt = null;
			}
		};

		// While the playhead moves, patterns too heavy for the page are shown by pictures of their
		// frames; once it has stood still a moment, everything is drawn from its shapes again.
		const player = openPatternPlayer(() => schedule());
		let movedAt = Number.NEGATIVE_INFINITY;
		let lastHead: { docId: string; time: number; isPlaying: boolean } | null = null;
		let settling = 0;
		settle.current = () => {
			const { doc, time, isPlaying } = useEditor.getState();
			lastHead = { docId: doc.id, time, isPlaying };
			movedAt = Number.NEGATIVE_INFINITY;
			setPlayedDoc(null);
		};
		const isHeadMoving = ({ doc, time, isPlaying }: IEditorState) => {
			if (lastHead?.docId !== doc.id) {
				movedAt = Number.NEGATIVE_INFINITY;
			} else if (lastHead.time !== time || lastHead.isPlaying !== isPlaying) {
				movedAt = performance.now();
			}

			lastHead = { docId: doc.id, time, isPlaying };
			window.clearTimeout(settling);
			const isMoving = isPlaying || performance.now() - movedAt < SETTLE_MS;

			if (isMoving && !isPlaying) {
				settling = window.setTimeout(schedule, SETTLE_MS);
			}

			return isMoving;
		};

		const draw = () => {
			scheduled = 0;
			const state = useEditor.getState();
			const ratio = window.devicePixelRatio || 1;
			const { width, height } = state.viewportSize;

			if (width === 0 || height === 0) {
				return;
			}

			const tokens = canvasTokens();
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			ctx.fillStyle = tokens.bg;
			ctx.fillRect(0, 0, width, height);

			if (state.doc.background.isTransparent) {
				drawCheckerboard(ctx, state.view, state.doc.width, state.doc.height);
			}

			const shown = withPreview(shownDocOf(state), state.preview);
			const { zoom, x, y } = state.view;
			const { showsPixels } = state.preferences;
			const view: TMatrix = [zoom * ratio, 0, 0, zoom * ratio, x * ratio, y * ratio];
			const isPlainly = state.isPlaying || !state.preferences.showsOutlines;
			const played =
				isHeadMoving(state) && isPlainly && player
					? player.play({
							doc: shown,
							time: state.time,
							isPlaying: state.isPlaying,
							...(showsPixels
								? { view: IDENTITY, width: shown.width, height: shown.height }
								: { view, width: element.width, height: element.height }),
						})
					: null;
			setPlayedDoc(played && { of: [state.doc, shown], doc: played.doc, time: state.time });
			const drawn = played?.doc ?? shown;
			const pictures = played?.key ?? "";
			const isAsBefore =
				lastBuilt?.doc === drawn &&
				lastBuilt.time === state.time &&
				lastBuilt.pictures === pictures;
			let built: IDisplayList;

			if (isAsBefore && lastBuilt) {
				built = lastBuilt.list;
			} else {
				const started = performance.now();
				const list = buildDisplayList(drawn, state.time);

				if (played) {
					built = withPictures(list, played.pictures);
				} else {
					built = list;
					player?.drewItself(
						{ doc: shown, time: state.time, isPlaying: state.isPlaying },
						performance.now() - started,
					);
				}
			}

			lastBuilt = { doc: drawn, time: state.time, pictures, list: built };
			// What marks over the artwork are drawn by: what the canvas shows under them.
			const marked = played ? { ...state, doc: played.doc } : state;
			// While working inside a group, everything outside it is drawn faint.
			const inside = state.isPlaying ? null : enteredGroupOf(state);
			let list = built;

			if (inside !== null) {
				if (lastFaint && lastFaint.built === built && lastFaint.inside === inside) {
					list = lastFaint.list;
				} else {
					const within = new Set(membersOf(state.doc, inside).map((shape) => shape.id));
					list = {
						...built,
						groups: built.groups.map((group) =>
							within.has(group.drawnWithId ?? group.shapeId)
								? group
								: { ...group, opacity: group.opacity * FAINT, blend: "normal" as const },
						),
					};
					lastFaint = { built, inside, list };
				}
			}

			if (showsPixels) {
				// The artboard at its own size, then enlarged with hard edges: what a sprite will look like.
				pixelCanvas ??= document.createElement("canvas");

				if (pixelCanvas.width !== list.width || pixelCanvas.height !== list.height) {
					pixelCanvas.width = list.width;
					pixelCanvas.height = list.height;
				}

				const pixels = pixelCanvas.getContext("2d");

				if (pixels) {
					pixels.setTransform(1, 0, 0, 1, 0, 0);
					pixels.clearRect(0, 0, list.width, list.height);
					drawDisplayList(pixels, list, [1, 0, 0, 1, 0, 0], { clipsToArtboard: true });
					ctx.imageSmoothingEnabled = false;
					ctx.drawImage(pixelCanvas, x, y, list.width * zoom, list.height * zoom);
					ctx.imageSmoothingEnabled = true;
				}
			} else {
				const clips = state.preferences.cropsToArtboard || viewing.current;

				if (
					keptArt &&
					(keptArt.list !== list ||
						keptArt.clips !== clips ||
						!isSameZoom(keptArt.view, view) ||
						!covers(keptArt, view, element.width, element.height))
				) {
					letGoOfArt();
				}

				// Only once a frame draws what the last one did at the same zoom (the view moving,
				// not the artwork): while it plays, is dragged or zooms, each frame's picture is
				// new, and one kept would only be thrown away.
				const hasRested = lastDrawnView !== null && isSameZoom(lastDrawnView, view);
				nextLayerFrame(keptLayers, isAsBefore && hasRested);

				if (!keptArt && isAsBefore && list === lastDrawnList && hasRested) {
					const reach = reachOfList(list, view, clips);
					const rect = reach && keptRectOf(reach, element.width, element.height);

					if (reach && rect) {
						const canvas = document.createElement("canvas");
						canvas.width = rect.width;
						canvas.height = rect.height;
						const art = canvas.getContext("2d");

						if (art) {
							drawDisplayList(
								art,
								list,
								[view[0], 0, 0, view[3], view[4] - rect.x, view[5] - rect.y],
								{
									clipsToArtboard: clips,
									keptLayers,
								},
							);
							keptArt = { list, view, reach, rect, canvas, clips };
						}
					}
				}

				if (keptArt) {
					ctx.setTransform(1, 0, 0, 1, 0, 0);
					ctx.drawImage(
						keptArt.canvas,
						keptArt.rect.x + Math.floor(view[4]) - Math.floor(keptArt.view[4]),
						keptArt.rect.y + Math.floor(view[5]) - Math.floor(keptArt.view[5]),
					);
				} else {
					drawDisplayList(ctx, list, view, {
						clipsToArtboard: clips,
						keptLayers,
					});
				}

				lastDrawnList = list;
				lastDrawnView = view;
			}

			const overlay = toolOverlay();

			if (state.preferences.showsExtras && !viewing.current) {
				// Under the line in hand, and while it plays too: lines are drawn as others turn.
				ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
				drawSymmetryGuides(ctx, marked);
			}

			if (overlay.drawnShape && !viewing.current) {
				drawDisplayList(
					ctx,
					listOfDrawnShape(state, overlay.drawnShape),
					[zoom * ratio, 0, 0, zoom * ratio, x * ratio, y * ratio],
					{ clipsToArtboard: state.preferences.cropsToArtboard },
				);
			}

			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

			if (!state.isPlaying && state.preferences.showsExtras && !viewing.current) {
				drawOverlay(ctx, marked, overlay);
			}

			const panning = gesture.current.pan !== null;
			const guide = guideDrag() ?? hoveredGuide();
			element.style.cursor = panning
				? "grabbing"
				: spaceHeld.current || viewing.current
					? "grab"
					: guide
						? guide.axis === "vertical"
							? "col-resize"
							: "row-resize"
						: (overlay.cursor ?? toolOf(state.tool).cursor);
		};
		const schedule = () => {
			if (scheduled === 0) {
				scheduled = requestAnimationFrame(draw);
			}
		};

		const resize = () => {
			const ratio = window.devicePixelRatio || 1;
			const { width, height } = holder.getBoundingClientRect();
			element.width = Math.max(Math.round(width * ratio), 1);
			element.height = Math.max(Math.round(height * ratio), 1);
			const state = useEditor.getState();
			const before = state.viewportSize;
			state.setViewportSize(width, height);

			if (!hasFitted && width > 0 && height > 0) {
				hasFitted = true;
				fitArtboard();
			} else if (hasFitted && (before.width !== width || before.height !== height)) {
				// What was in the middle of the canvas stays in its middle as a panel opens,
				// closes or is dragged wider.
				const { view } = state;
				state.setView({
					zoom: view.zoom,
					x: view.x + (width - before.width) / 2,
					y: view.y + (height - before.height) / 2,
				});
			}

			// Drawn now, before the page is painted: setting its size has just cleared it.
			cancelAnimationFrame(scheduled);
			draw();
		};
		const observer = new ResizeObserver(resize);
		observer.observe(holder);
		resize();

		// The wheel zooms towards the pointer; a trackpad's two fingers pan, its pinch zooms.
		const onWheel = (event: WheelEvent) => {
			event.preventDefault();
			const box = element.getBoundingClientRect();
			const at: TVec = [event.clientX - box.left, event.clientY - box.top];
			const isMouseWheel =
				event.deltaX === 0 && Number.isInteger(event.deltaY) && Math.abs(event.deltaY) >= 50;

			if (event.ctrlKey || event.metaKey) {
				zoomAt(at, Math.exp(-event.deltaY * (isMouseWheel ? 0.0025 : 0.012)));
			} else if (isMouseWheel && !event.shiftKey) {
				zoomAt(at, Math.exp(-event.deltaY * 0.0018));
			} else {
				const { view, setView } = useEditor.getState();
				const dx = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
				const dy = event.shiftKey && event.deltaX === 0 ? 0 : event.deltaY;
				setView({ zoom: view.zoom, x: view.x - dx, y: view.y - dy });
			}
		};
		element.addEventListener("wheel", onWheel, { passive: false });

		const unsubscribe = useEditor.subscribe(schedule);
		const unsubscribeLook = useLook.subscribe(schedule);
		// What the overlay shows of pixels goes by these: the frames beside this one, edges, what's picked.
		const unsubscribeOnion = useOnionSkin.subscribe(schedule);
		const unsubscribePixels = usePixelOptions.subscribe(schedule);
		const stopListening = onRedrawRequest(schedule);
		// A pixel picture was drawn without its blocks while they were on their way.
		const stopWaiting = onBlocks(() => {
			lastBuilt = null;
			schedule();
		});
		const stopBuilding = buildBlocksAway();

		return () => {
			stopBuilding();
			observer.disconnect();
			element.removeEventListener("wheel", onWheel);
			unsubscribe();
			unsubscribeOnion();
			unsubscribePixels();
			unsubscribeLook();
			stopListening();
			stopWaiting();
			cancelAnimationFrame(scheduled);
			window.clearTimeout(settling);
			letGoOfArt();
			player?.close();
			setPlayedDoc(null);
			settle.current = () => {};
		};
	}, []);

	/** The last press was the tool's own, though it's one that opens the menu: with Alt, say. */
	const keepsMenuShut = useRef(false);

	const pointerOf = (event: ReactPointerEvent<HTMLCanvasElement>, clickCount = 1): IPointer => {
		const box = event.currentTarget.getBoundingClientRect();
		const screen: TVec = [event.clientX - box.left, event.clientY - box.top];
		const doc = toDoc(useEditor.getState().view, screen);
		pointerOnCanvas.doc = doc;
		pointerOnCanvas.isTouch = event.pointerType === "touch";

		return {
			screen,
			doc,
			shift: event.shiftKey,
			alt: event.altKey,
			mod: event.ctrlKey || event.metaKey,
			button: event.button,
			clickCount,
			...(event.pointerType === "pen" && {
				pressure: event.pressure,
				isEraser: (event.buttons & PEN_ERASER) !== 0,
			}),
		};
	};

	/** The places a pointer was at between this move and the last: a pen says far more than one a frame. */
	const passedOf = (event: ReactPointerEvent<HTMLCanvasElement>): IPointer["passed"] => {
		const all = event.nativeEvent.getCoalescedEvents?.() ?? [];

		if (all.length < 2) {
			return undefined;
		}

		const box = event.currentTarget.getBoundingClientRect();
		const { view } = useEditor.getState();

		return all.slice(0, -1).map((one) => ({
			doc: toDoc(view, [one.clientX - box.left, one.clientY - box.top]),
			...(event.pointerType === "pen" && { pressure: one.pressure }),
		}));
	};

	/** Tells the tool of a finger's press that was held back. */
	const pressNow = () => {
		const now = gesture.current;
		const held = now.pending;

		if (!held) {
			return;
		}

		window.clearTimeout(held.timer);
		now.pending = null;
		now.isDown = true;
		const state = useEditor.getState();
		holdForPress(state);
		settle.current();
		toolOf(state.tool).onDown?.(held.pointer);
	};

	const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
		const state = useEditor.getState();
		const isToolsOwn =
			!isViewOnly && (toolOf(state.tool).takesMenuPress?.(pointerOf(event)) ?? false);
		keepsMenuShut.current = isToolsOwn;

		if (event.button === 2 && !isToolsOwn) {
			return;
		}

		const isTouch = event.pointerType === "touch";

		if (isTouch && gesture.current.hasPen && gesture.current.isDown && state.tool === "pixels") {
			// The hand that holds the pen, resting on the glass: it's no gesture.
			return;
		}

		event.currentTarget.setPointerCapture(event.pointerId);

		if (isTouch) {
			const touched = gesture.current;
			const box = event.currentTarget.getBoundingClientRect();
			touched.touches.set(event.pointerId, [event.clientX - box.left, event.clientY - box.top]);

			if (touched.touches.size === 2) {
				// Two fingers move and zoom the view. The first finger's press is never told to
				// the tool; if it already was (the second came late), what it began is dropped.
				if (touched.pending) {
					window.clearTimeout(touched.pending.timer);
					touched.pending = null;
				} else if (touched.isDown) {
					touched.isDown = false;
					toolOf(state.tool).onCancel?.();
					playOnAfterPress();
				}

				touched.pinch = {
					...spanOf(touched.touches),
					zoom: state.view.zoom,
					offset: [state.view.x, state.view.y],
				};
				touched.pan = null;

				return;
			}

			if (touched.touches.size > 2 || touched.isAfterPinch) {
				return;
			}
		}

		if (viewing.current) {
			gesture.current.pan = { from: pointerOf(event).screen, view: state.view };

			return;
		}

		// Something else may still hold the keyboard (a number box): typing a tool's key should work now.
		if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
			document.activeElement.blur();
		}

		const now = gesture.current;
		const pointer = pointerOf(event);

		if (event.button === 1 || spaceHeld.current) {
			now.pan = { from: pointer.screen, view: state.view };
			spaceGesture.hasPanned = true;

			return;
		}

		// Clicks close together in time and place count up: the second is a double click.
		const last = now.lastDown;
		const isRepeat =
			last !== null &&
			event.timeStamp - last.time < (isTouch ? 450 : 350) &&
			Math.hypot(pointer.screen[0] - last.at[0], pointer.screen[1] - last.at[1]) <
				(isTouch ? TAP_REACH : 5);
		const count = isRepeat && last ? last.count + 1 : 1;
		now.lastDown = { time: event.timeStamp, at: pointer.screen, count };
		// A guide under the Select tool is taken hold of before anything under it; a double click
		// on it types where it is.
		const guide =
			!isTouch && event.button === 0 && state.tool === "select" ? guideAt(pointer.doc) : null;

		if (guide) {
			event.currentTarget.releasePointerCapture(event.pointerId);

			if (count === 2) {
				// Once let go: the press itself still takes the keyboard from what opens during it.
				window.addEventListener("pointerup", () => typeGuidePosition(guide.id), { once: true });
			} else {
				startGuideDrag({ id: guide.id }, event.currentTarget, event);
			}

			return;
		}

		if (event.pointerType === "pen") {
			now.hasPen = true;
		}

		if (isTouch && now.hasPen && state.tool === "pixels") {
			now.pan = { from: pointer.screen, view: state.view };

			return;
		}

		if (isTouch) {
			// Held back a moment: a second finger landing makes it a pinch, not a press.
			now.pending = {
				pointer: { ...pointer, clickCount: count },
				timer: window.setTimeout(pressNow, 140),
			};

			return;
		}

		now.isDown = true;
		holdForPress(state);
		settle.current();
		toolOf(state.tool).onDown?.({ ...pointer, clickCount: count });
	};

	const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
		const state = useEditor.getState();
		const now = gesture.current;
		const pointer = pointerOf(event);
		hoverGuide(
			!now.isDown &&
				!now.pan &&
				!viewing.current &&
				state.tool === "select" &&
				event.pointerType !== "touch"
				? guideAt(pointer.doc)
				: null,
		);

		if (event.pointerType === "touch") {
			if (now.touches.has(event.pointerId)) {
				now.touches.set(event.pointerId, pointer.screen);
			}

			if (now.pinch && now.touches.size >= 2) {
				// The spot between the fingers stays under them as they spread and move.
				const { zoom, offset } = pinchedTo(now.pinch, now.touches, {
					min: MIN_ZOOM,
					max: MAX_ZOOM,
				});
				state.setView({ zoom, x: offset[0], y: offset[1] });

				return;
			}

			if (now.isAfterPinch) {
				return;
			}

			if (now.pending && !viewing.current) {
				const pressed = now.pending.pointer.screen;

				if (Math.hypot(pointer.screen[0] - pressed[0], pointer.screen[1] - pressed[1]) < 6) {
					return;
				}

				// The finger is dragging: the tool gets the press where it landed, then the move.
				pressNow();
			}
		}

		if (now.pan) {
			state.setView({
				zoom: now.pan.view.zoom,
				x: now.pan.view.x + pointer.screen[0] - now.pan.from[0],
				y: now.pan.view.y + pointer.screen[1] - now.pan.from[1],
			});

			return;
		}

		if (!viewing.current) {
			const isResting = event.pointerType === "touch" && now.hasPen && state.tool === "pixels";

			if (!isResting) {
				const passed = now.isDown ? passedOf(event) : undefined;
				toolOf(state.tool).onMove?.({ ...pointer, passed }, now.isDown);
			}
		}
	};

	const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
		const now = gesture.current;

		if (event.pointerType === "touch") {
			now.touches.delete(event.pointerId);

			if (now.pinch || now.isAfterPinch) {
				now.pinch = now.touches.size >= 2 ? now.pinch : null;
				now.isAfterPinch = now.touches.size > 0;

				return;
			}

			if (now.hasPen && useEditor.getState().tool === "pixels") {
				now.pan = null;

				return;
			}

			// A tap: the press and the lift, one after the other.
			if (!viewing.current) {
				pressNow();
			}
		}

		if (now.pan) {
			now.pan = null;
			useEditor.getState().setStatus(null);

			return;
		}

		if (!now.isDown) {
			return;
		}

		now.isDown = false;
		toolOf(useEditor.getState().tool).onUp?.(pointerOf(event));
		playOnAfterPress();
	};

	const crosshair = useCanvasKeys({
		canvas,
		isViewOnly,
		press: (pointer) => {
			const state = useEditor.getState();
			gesture.current.isDown = true;
			holdForPress(state);
			settle.current();
			toolOf(state.tool).onDown?.(pointer);
		},
		move: (pointer) => toolOf(useEditor.getState().tool).onMove?.(pointer, gesture.current.isDown),
		letGo: (pointer) => {
			gesture.current.isDown = false;
			toolOf(useEditor.getState().tool).onUp?.(pointer);
			playOnAfterPress();
		},
		cancel: () => {
			gesture.current.isDown = false;
			toolOf(useEditor.getState().tool).onCancel?.();
			playOnAfterPress();
		},
	});
	const name = useEditor((s) => s.doc.name);

	return (
		<div className={styles.withRulers} data-rulers={showsRulers || undefined}>
			<div ref={frame} className={styles.frame} data-holds-canvas="">
				<canvas
					ref={canvas}
					className={styles.canvas}
					// Its keys are its own (`useCanvasKeys`), so a screen reader hands them on.
					role={isViewOnly ? "img" : "application"}
					aria-label={isViewOnly ? name : "Canvas"}
					aria-description={
						isViewOnly
							? "The arrow keys move the view."
							: "The arrow keys move a crosshair, or what's selected. Enter clicks, Shift+Enter starts a drag and Enter ends it. F6 goes to the next panel."
					}
					tabIndex={0}
					// A press works the tool and leaves the keyboard to the shortcuts.
					onMouseDown={(event) => event.preventDefault()}
					onPointerDown={onPointerDown}
					onPointerLeave={() => {
						if (!gesture.current.isDown && !viewing.current) {
							toolOf(useEditor.getState().tool).onOut?.();
						}
					}}
					onPointerMove={onPointerMove}
					onPointerUp={onPointerUp}
					onPointerCancel={onPointerUp}
					onContextMenu={(event) => {
						event.preventDefault();

						if (keepsMenuShut.current) {
							return;
						}

						const box = event.currentTarget.getBoundingClientRect();
						pointerOnCanvas.doc = toDoc(useEditor.getState().view, [
							event.clientX - box.left,
							event.clientY - box.top,
						]);
						onContextMenu({ x: event.clientX, y: event.clientY });
					}}
				/>

				{crosshair && (
					<span
						className={styles.crosshair}
						data-holding={crosshair.isHolding || undefined}
						style={{ left: crosshair.at[0], top: crosshair.at[1] }}
					/>
				)}
			</div>

			{/* After the canvas in the page, so the canvas stays the first one; the grid places them. */}
			{showsRulers && <Rulers canvas={canvas} />}
		</div>
	);
};
