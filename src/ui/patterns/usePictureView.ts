import { useHotkeys } from "@tanstack/react-hotkeys";
import {
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { unlessTyping } from "#/editor/asking/typing";
import { type IPinchStart, pinchedTo, spanOf } from "#/editor/canvas/pinch";
import { clamp, type TVec } from "#/lib/math";

import { useDialogInFront } from "../kit";
import { zoomOfWheel } from "../shell/wheel";

/** How a picture is looked at: fitted (no zoom), or so many px to a unit; and how far off the middle. */
export interface IPictureView {
	zoom: number | null;
	x: number;
	y: number;
}

interface ISize {
	width: number;
	height: number;
}

/** What's asked of a finger that lands. */
export type TFinger = Pick<PointerEvent, "pointerId" | "pointerType" | "clientX" | "clientY">;

const FITTED: IPictureView = { zoom: null, x: 0, y: 0 };

const ZOOM_STEP = 1.25;

/** Of a picture dragged away, so much stays in view, in px. */
const KEPT_IN_VIEW = 48;

interface IPictureViewOptions {
	/** How large the picture is, in its own units. */
	size: ISize;
	/** How many px to a unit show all of it in a room. */
	fitIn: (room: ISize) => number;
	range: { min: number; max: number };
	/** What it's called where the keys are listed: "Fit print". */
	name: string;
	/** Keeps a view in place at a zoom, for a picture without edges. */
	keepsIn?: (view: IPictureView, zoom: number) => IPictureView;
	/** Something of the picture's is in someone's hand: the wheel waits. */
	isBusy?: () => boolean;
	/** It's only looked at as it is: neither the wheel, the keys nor fingers zoom or move it. */
	isStill?: boolean;
	/** Hears of the wheel first: true when what's under the pointer has taken it. */
	takesWheel?: (event: WheelEvent) => boolean;
	/**
	 * Draws the picture where a pinch has it, once a frame, so nothing else on the page is worked out
	 * anew until the fingers are off: only then is the view another. Left out, it is all the while.
	 */
	drawsPinch?: (place: IPicturePlace) => void;
	/** For something done to it that wants it seen so in the room; after, it's looked at as before. */
	seenAs?: (room: ISize) => IPictureView;
}

/** Where a picture's corner is in its room, and how many px to one of its units. */
export interface IPicturePlace {
	left: number;
	top: number;
	zoom: number;
}

/**
 * A picture zoomed and moved about in the room its stage gives it, as on the editor's canvas: the
 * wheel zooms towards the pointer, two fingers on a trackpad move it and on the screen pinch it, and
 * Ctrl+0, Ctrl+1, Ctrl+= and Ctrl+- zoom. What a press or a drag does is up to whoever shows it.
 */
export const usePictureView = (
	stage: RefObject<HTMLElement | null>,
	{
		size,
		fitIn,
		range,
		name,
		keepsIn,
		isBusy,
		isStill = false,
		seenAs,
		takesWheel,
		drawsPinch,
	}: IPictureViewOptions,
) => {
	const [room, setRoom] = useState({ width: 0, height: 0 });
	const [lookedFrom, setView] = useState(FITTED);
	const view = seenAs?.(room) ?? lookedFrom;
	const fitted = fitIn(room);
	const zoom = view.zoom ?? fitted;
	/** The view with some of the picture kept in the room. */
	const held = (next: IPictureView): IPictureView => {
		const at = next.zoom ?? fitted;

		if (keepsIn) {
			return keepsIn(next, at);
		}

		const farX = Math.max((size.width * at + room.width) / 2 - KEPT_IN_VIEW, 0);
		const farY = Math.max((size.height * at + room.height) / 2 - KEPT_IN_VIEW, 0);

		return { zoom: next.zoom, x: clamp(next.x, -farX, farX), y: clamp(next.y, -farY, farY) };
	};
	/** Zooms to `level`, or by how it's now, a place of the room staying put: its middle, unless given. */
	const zoomTo = (
		level: number | ((now: number) => number),
		at: TVec = [room.width / 2, room.height / 2],
	) =>
		setView((now) => {
			const from = now.zoom ?? fitted;
			const next = clamp(typeof level === "number" ? level : level(from), range.min, range.max);
			const [dx, dy] = [at[0] - room.width / 2, at[1] - room.height / 2];

			return held({
				zoom: next,
				x: dx - ((dx - now.x) * next) / from,
				y: dy - ((dy - now.y) * next) / from,
			});
		});
	const fit = () => setView(FITTED);
	const zoomIn = () => zoomTo((now) => now * ZOOM_STEP);
	const zoomOut = () => zoomTo((now) => now / ZOOM_STEP);

	/** Where in the room the pointer is. */
	const placeOf = ({ clientX, clientY }: { clientX: number; clientY: number }): TVec => {
		const box = stage.current?.getBoundingClientRect();

		return [clientX - (box?.left ?? 0), clientY - (box?.top ?? 0)];
	};

	// Heard by hand, since React's own listener can't stop the page from scrolling.
	const onWheel = useRef<(event: WheelEvent) => void>(() => {});
	onWheel.current = (event) => {
		event.preventDefault();

		if (isStill || isBusy?.() || takesWheel?.(event)) {
			return;
		}

		const { factor, by } = zoomOfWheel(event);

		if (factor === null) {
			setView((now) => held({ zoom: now.zoom, x: now.x - by[0], y: now.y - by[1] }));
		} else {
			zoomTo((now) => now * factor, placeOf(event));
		}
	};
	// Measured before the page is first painted, so the picture is there from its first frame.
	useLayoutEffect(() => {
		const element = stage.current;

		if (!element) {
			return;
		}

		const measure = () => setRoom({ width: element.clientWidth, height: element.clientHeight });
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		measure();

		return () => observer.disconnect();
	}, []);
	useEffect(() => {
		const element = stage.current;
		const listen = (event: WheelEvent) => onWheel.current(event);
		element?.addEventListener("wheel", listen, { passive: false });

		return () => element?.removeEventListener("wheel", listen);
	}, []);

	const keys = [
		{ hotkey: "Mod+0", meta: `Fit ${name}`, run: fit },
		{ hotkey: "Mod+1", meta: "Actual size", run: () => zoomTo(1) },
		{ hotkey: "Mod+=", meta: "Zoom in", run: zoomIn },
		{ hotkey: "Mod+-", meta: "Zoom out", run: zoomOut },
	] as const;
	useHotkeys(
		keys.map(({ hotkey, meta, run }) => {
			const { callback, options } = unlessTyping(run);

			return { hotkey, callback, options: { ...options, meta: { name: meta } } };
		}),
		{ enabled: useDialogInFront() === null && !isStill },
	);

	/** The fingers on the picture, where each is in the room. */
	const fingers = useRef(new Map<number, TVec>());
	/** Two fingers: as they were, and where the picture was, when the second landed. */
	const pinch = useRef<IPinchStart | null>(null);
	/** Hears of a finger landing: true when it's one of a pinch, and does nothing else. */
	const landed = (event: TFinger) => {
		if (event.pointerType !== "touch" || isStill) {
			return false;
		}

		fingers.current.set(event.pointerId, placeOf(event));

		if (fingers.current.size === 2) {
			pinch.current = {
				...spanOf(fingers.current),
				zoom,
				offset: [room.width / 2 + view.x, room.height / 2 + view.y],
			};
		}

		return pinch.current !== null;
	};
	/** Where the picture's corner is in a view of it. */
	const placeIn = ({ zoom: near, x, y }: IPictureView): IPicturePlace => {
		const at = near ?? fitted;

		return {
			left: room.width / 2 + x - (size.width * at) / 2,
			top: room.height / 2 + y - (size.height * at) / 2,
			zoom: at,
		};
	};
	/** Where the fingers have the picture, until the page knows. */
	const pinchedNow = useRef<IPictureView | null>(null);
	const pinchFrame = useRef(0);
	const drawPinch = useRef(() => {});
	drawPinch.current = () => {
		if (pinchedNow.current && drawsPinch) {
			drawsPinch(placeIn(pinchedNow.current));
		} else if (pinchedNow.current) {
			setView(pinchedNow.current);
		}
	};
	useEffect(() => () => cancelAnimationFrame(pinchFrame.current), []);
	/**
	 * For a stage with more than the picture on it: hears of every finger, whatever it's on, before
	 * what it's on does, so one on a handle is part of a pinch too.
	 */
	const onStage = {
		onPointerMoveCapture: (event: ReactPointerEvent) => {
			if (fingers.current.has(event.pointerId)) {
				fingers.current.set(event.pointerId, placeOf(event));
			}
		},
		onPointerUpCapture: ({ pointerId }: ReactPointerEvent) => fingers.current.delete(pointerId),
		onPointerCancelCapture: ({ pointerId }: ReactPointerEvent) => fingers.current.delete(pointerId),
	};
	/** Hears of the pointer moving: true while it's a pinch, which zooms and moves the picture. */
	const pinched = (event: ReactPointerEvent) => {
		if (fingers.current.has(event.pointerId)) {
			fingers.current.set(event.pointerId, placeOf(event));
		}

		if (pinch.current && fingers.current.size >= 2) {
			// Placed by the picture's middle, which is what the view's x and y move.
			const { zoom: next, offset } = pinchedTo(pinch.current, fingers.current, range);
			pinchedNow.current = held({
				zoom: next,
				x: offset[0] - room.width / 2,
				y: offset[1] - room.height / 2,
			});
			// Both fingers tell of themselves in every frame.
			cancelAnimationFrame(pinchFrame.current);
			pinchFrame.current = requestAnimationFrame(() => drawPinch.current());
		}

		return pinch.current !== null;
	};
	/** Hears of a finger lifting: true for one of a pinch, which lasts until every finger is off. */
	const lifted = (event: ReactPointerEvent) => {
		fingers.current.delete(event.pointerId);
		const wasPinch = pinch.current !== null;

		if (fingers.current.size === 0) {
			pinch.current = null;
			cancelAnimationFrame(pinchFrame.current);

			if (pinchedNow.current) {
				setView(pinchedNow.current);
				pinchedNow.current = null;
			}
		}

		return wasPinch;
	};

	return {
		room,
		view,
		/** Where the picture's corner is in the room, and how near it's looked at. */
		...placeIn(view),
		/** How near it's looked at when all of it is seen. */
		fittedZoom: fitted,
		isFitted: view.zoom === null && view.x === 0 && view.y === 0,
		/** Moves it to so far off the middle, as near as looked at now. */
		moveTo: (x: number, y: number) => setView(held({ zoom, x, y })),
		placeOf,
		zoomTo,
		zoomIn,
		zoomOut,
		fit,
		fingers: { landed, pinched, lifted, onStage, ids: () => [...fingers.current.keys()] },
	};
};
