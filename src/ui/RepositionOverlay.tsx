import { useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent, useEffect, useRef, useState } from "react";

import {
	cropWith,
	draggedCrop,
	type IFrameSize,
	isWhole,
	type TCrop,
	WHOLE_PATTERN,
	zoomOfCrop,
} from "#/doc/patternCrop";
import { spanOf } from "#/editor/pinch";
import { angleOf, degToRad, radToDeg, rotate, type TVec } from "#/lib/math";

import { Button, Icon, useArrows } from "./kit";
import { DRAG_START } from "./PlaceHandles";
import { useMediaQuery, useStackedLayout } from "./useMediaQuery";
import { zoomOfWheel } from "./wheel";

import barStyles from "./PlaceHandles.module.css";
import styles from "./RepositionOverlay.module.css";

/** A pattern repositioned in its picture, while the mode for it is on. */
export interface IReposition {
	crop: TCrop;
	onChange: (crop: TCrop) => void;
	/** Kept as it is now, or put back as it was when the mode began. */
	onDone: () => void;
	onCancel: () => void;
}

/** How much one press of + or - brings it nearer, and of an arrow key moves it, in px on the screen. */
const KEY_ZOOM = 1.1;
const KEY_MOVE = 4;
/** Shift turns by steps of so many degrees; from this near a quarter turn it goes to that by itself. */
const TURN_STEP = 15;
const TURN_SNAP = 1.5;
/** How far two fingers turn before the pattern does: a pinch alone is never quite straight. */
const TWIST_START = 10;
/** Alt turns so much slower, as it drags a number. */
const SLOWLY = 0.1;

const isTouch = "(pointer: coarse)";

/** To a quarter turn from just beside it. */
const snapped = (degrees: number) => {
	const quarter = Math.round(degrees / 90) * 90;
	return Math.abs(degrees - quarter) <= TURN_SNAP ? quarter : degrees;
};

/** How it's repositioned now, in a few words. */
export const cropInWords = (crop: TCrop, size: IFrameSize) =>
	isWhole(crop)
		? "Whole"
		: [
				`${Math.round(zoomOfCrop(crop, size) * 100)}%`,
				crop.rotation === 0 ? null : `${Math.round(crop.rotation * 10) / 10}°`,
			]
				.filter(Boolean)
				.join(" · ");

interface IRepositionBarProps {
	reposition: IReposition;
	size: IFrameSize;
}

/** What to do while a pattern is repositioned, over the picture, and the ways out. */
export const RepositionBar = ({ reposition, size }: IRepositionBarProps) => {
	const { crop, onChange, onDone, onCancel } = reposition;
	const isCoarse = useMediaQuery(isTouch);
	const isNarrow = useStackedLayout();
	return (
		<div className={barStyles.bar}>
			<span className={barStyles.words}>
				{isCoarse
					? "Drag to move the pattern, pinch to zoom and turn it."
					: isNarrow
						? "Drag to move the pattern, scroll to zoom."
						: "Drag to move the pattern, scroll to zoom, and turn it by the handle. It stays the same pattern."}
			</span>

			<span className={styles.now}>{cropInWords(crop, size)}</span>

			<Button icon="reset" disabled={isWhole(crop)} onClick={() => onChange(WHOLE_PATTERN)}>
				Reset
			</Button>

			<Button onClick={onCancel}>Cancel</Button>

			<Button variant="primary" onClick={onDone}>
				Done
			</Button>
		</div>
	);
};

interface IRepositionOverlayProps {
	reposition: IReposition;
	/** What's inside the pattern's margin: how large it is in its own px, and where it's shown. */
	size: IFrameSize;
	frame: { left: number; top: number; width: number; height: number };
}

/** What the pointer or two fingers hold, and how the pattern was as they took hold of it. */
type THeld =
	| { what: "move"; from: TVec; crop: TCrop; isMoving: boolean }
	| { what: "turn"; last: number; turned: number; crop: TCrop }
	| { what: "pinch"; from: TVec; span: number; last: number; turned: number; crop: TCrop };

/** From one angle to another the short way, in degrees. */
const shortWay = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/**
 * Over the picture while its pattern is repositioned: a drag anywhere moves the pattern, the wheel
 * and a pinch zoom it, and the handle turns it. It's the whole pattern that's moved, as a photo is
 * in its frame; the handles that change the pattern itself are away meanwhile.
 */
export const RepositionOverlay = ({ reposition, size, frame }: IRepositionOverlayProps) => {
	const { crop, onChange, onDone, onCancel } = reposition;
	const surface = useRef<HTMLDivElement>(null);
	const held = useRef<THeld | null>(null);
	const fingers = useRef(new Map<number, TVec>());
	const [holding, setHolding] = useState<THeld["what"] | null>(null);
	const hold = (next: THeld | null) => {
		held.current = next;
		setHolding(next?.what ?? null);
	};
	const change = (next: TCrop) => {
		if (JSON.stringify(next) !== JSON.stringify(crop)) {
			onChange(next);
		}
	};
	/** A place on the screen as shares of what's inside the margin, and in px from the middle of it. */
	const shareAt = ([x, y]: TVec): TVec => {
		const box = surface.current?.getBoundingClientRect();
		return [
			(x - (box?.left ?? 0) - frame.left) / frame.width,
			(y - (box?.top ?? 0) - frame.top) / frame.height,
		];
	};
	const fromMiddle = (at: TVec): TVec => {
		const [x, y] = shareAt(at);
		return [(x - 0.5) * frame.width, (y - 0.5) * frame.height];
	};
	const placeOf = ({ clientX, clientY }: { clientX: number; clientY: number }): TVec => [
		clientX,
		clientY,
	];
	const zoomBy = (factor: number, at?: TVec) =>
		change(cropWith(crop, size, { zoom: zoomOfCrop(crop, size) * factor }, at));
	const moveBy = ([x, y]: TVec, from: TVec = [0.5, 0.5]) =>
		change(draggedCrop(crop, size, from, [from[0] + x / frame.width, from[1] + y / frame.height]));
	const twistOf = () => {
		const [a, b] = [...fingers.current.values()];
		return radToDeg(angleOf([b[0] - a[0], b[1] - a[1]]));
	};
	/** Two fingers are down, or one is again: from here it goes on from how it is now. */
	const takeHold = () => {
		const [first] = fingers.current.values();
		if (fingers.current.size === 2) {
			const { span, middle } = spanOf(fingers.current);
			hold({ what: "pinch", from: shareAt(middle), span, last: twistOf(), turned: 0, crop });
		} else if (fingers.current.size === 1) {
			hold({ what: "move", from: first, crop, isMoving: false });
		} else {
			hold(null);
		}
	};

	const press = (event: PointerEvent<HTMLElement>) => {
		if (event.button !== 0 || held.current?.what === "turn" || fingers.current.size === 2) {
			return;
		}
		surface.current?.setPointerCapture(event.pointerId);
		fingers.current.set(event.pointerId, placeOf(event));
		takeHold();
	};
	const drag = (event: PointerEvent<HTMLElement>) => {
		const now = held.current;
		if (!now || !fingers.current.has(event.pointerId)) {
			return;
		}
		const to = placeOf(event);
		fingers.current.set(event.pointerId, to);
		if (now.what === "pinch") {
			const { span, middle } = spanOf(fingers.current);
			const twist = twistOf();
			now.turned += shortWay(now.last, twist);
			now.last = twist;
			const past = Math.max(Math.abs(now.turned) - TWIST_START, 0) * Math.sign(now.turned);
			const zoom = (zoomOfCrop(now.crop, size) * span) / now.span;
			const next = { zoom, ...(past !== 0 && { rotation: snapped(now.crop.rotation + past) }) };
			change(cropWith(now.crop, size, next, now.from, shareAt(middle)));
			return;
		}
		if (now.what === "move") {
			const [dx, dy] = [to[0] - now.from[0], to[1] - now.from[1]];
			now.isMoving ||= Math.hypot(dx, dy) >= DRAG_START;
			if (now.isMoving) {
				// Shift keeps to the way it's gone the most, across or down.
				const isAcross = Math.abs(dx) >= Math.abs(dy);
				const end: TVec = !event.shiftKey
					? to
					: isAcross
						? [to[0], now.from[1]]
						: [now.from[0], to[1]];
				change(draggedCrop(now.crop, size, shareAt(now.from), shareAt(end)));
			}
		}
	};
	const lift = (event: PointerEvent<HTMLElement>) => {
		if (fingers.current.delete(event.pointerId)) {
			takeHold();
		}
	};

	const turn = (event: PointerEvent<HTMLElement>) => {
		const now = held.current;
		if (now?.what !== "turn") {
			return;
		}
		const angle = radToDeg(angleOf(fromMiddle(placeOf(event))));
		now.turned += shortWay(now.last, angle) * (event.altKey ? SLOWLY : 1);
		now.last = angle;
		const wanted = now.crop.rotation + now.turned;
		const rotation = event.shiftKey
			? Math.round(wanted / TURN_STEP) * TURN_STEP
			: event.ctrlKey || event.metaKey || event.altKey
				? wanted
				: snapped(Math.round(wanted));
		change(cropWith(now.crop, size, { rotation }));
	};

	useArrows(surface, {
		name: "Move the pattern",
		isMeant: (focused) => focused === surface.current,
		onMove: (dx, dy) => moveBy([dx * KEY_MOVE, dy * KEY_MOVE]),
	});
	const grip = useRef<HTMLButtonElement>(null);
	useArrows(grip, {
		name: "Turn the pattern",
		onMove: (dx, dy) => change(cropWith(crop, size, { rotation: crop.rotation + dx + dy })),
	});
	useHotkeys([
		{
			hotkey: "Escape",
			callback: () => {
				const now = held.current;
				if (now) {
					// What's being dragged is put back first.
					fingers.current.clear();
					hold(null);
					change(now.crop);
				} else {
					onCancel();
				}
			},
			options: { meta: { name: "Put the pattern back" } },
		},
		...(["=", "Shift+=", "-"] as const).map((hotkey) => ({
			hotkey,
			callback: () => zoomBy(hotkey === "-" ? 1 / KEY_ZOOM : KEY_ZOOM),
			options: {
				ignoreInputs: true,
				meta: { name: hotkey === "-" ? "Zoom the pattern out" : "Zoom the pattern in" },
			},
		})),
	]);
	useHotkeys(
		[{ hotkey: "Enter", callback: onDone, options: { meta: { name: "Done repositioning" } } }],
		{ target: surface },
	);
	// Read through this by a listener set up once: the wheel has to be kept from the page.
	const latest = useRef({ zoomBy, moveBy, shareAt });
	latest.current = { zoomBy, moveBy, shareAt };
	useEffect(() => {
		const element = surface.current;
		if (!element) {
			return;
		}
		const onWheel = (event: WheelEvent) => {
			event.preventDefault();
			// The picture under it would be zoomed as well.
			event.stopPropagation();
			const now = latest.current;
			const at = now.shareAt([event.clientX, event.clientY]);
			const wanted = zoomOfWheel(event);
			if (wanted.factor === null) {
				now.moveBy([-wanted.by[0], -wanted.by[1]], at);
			} else {
				now.zoomBy(wanted.factor, at);
			}
		};
		element.addEventListener("wheel", onWheel, { passive: false });
		// The keyboard is on it from the start, and goes back to the button that began it.
		const opener = document.activeElement;
		element.focus({ preventScroll: true });
		return () => {
			element.removeEventListener("wheel", onWheel);
			if (
				opener instanceof HTMLElement &&
				[document.body, element].includes(document.activeElement as HTMLElement)
			) {
				opener.focus({ preventScroll: true });
			}
		};
	}, []);

	// The handle goes round the middle as the pattern does, from straight up.
	const reach = Math.min(frame.width, frame.height) * 0.38;
	const [gripX, gripY] = rotate([0, -reach], degToRad(crop.rotation));
	const middle: TVec = [frame.left + frame.width / 2, frame.top + frame.height / 2];
	return (
		<div className={styles.overlay} data-one-step="" data-holding={holding ?? undefined}>
			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields. */}
			<div
				ref={surface}
				className={styles.surface}
				role="group"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys move the pattern.
				tabIndex={0}
				aria-label="Reposition the pattern"
				aria-description="The arrow keys move it, + and - zoom, Enter is done and Escape puts it back."
				onPointerDown={press}
				onPointerMove={drag}
				onPointerUp={lift}
				onPointerCancel={lift}
			/>

			<div className={styles.frame} style={frame}>
				<span />

				<span />

				<span />

				<span />
			</div>

			<svg className={styles.arm} style={{ left: middle[0], top: middle[1] }} aria-hidden="true">
				{holding === "turn" && <circle r={reach} />}

				<line className={styles.edge} x2={gripX} y2={gripY} />

				<line x2={gripX} y2={gripY} />
			</svg>

			<button
				ref={grip}
				type="button"
				className={styles.grip}
				role="slider"
				aria-label="Rotation of the pattern in its picture"
				aria-valuemin={-180}
				aria-valuemax={180}
				aria-valuenow={crop.rotation}
				aria-valuetext={`${crop.rotation}°`}
				data-held={holding === "turn" || undefined}
				style={{ left: middle[0] + gripX, top: middle[1] + gripY }}
				onPointerDown={(event) => {
					if (event.button !== 0 || held.current) {
						return;
					}
					event.currentTarget.setPointerCapture(event.pointerId);
					const last = radToDeg(angleOf(fromMiddle(placeOf(event))));
					hold({ what: "turn", last, turned: 0, crop });
				}}
				onPointerMove={turn}
				onPointerUp={() => hold(null)}
				onPointerCancel={() => hold(null)}
			>
				<Icon name="rotateCw" size={14} />
			</button>
		</div>
	);
};
