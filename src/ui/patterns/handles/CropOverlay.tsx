import { useHotkeys } from "@tanstack/react-hotkeys";
import { type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import {
	cropWith,
	draggedCrop,
	type IFrameSize,
	isWhole,
	MOST_CROP_ZOOM,
	matrixOfCrop,
	mostPulled,
	pulledCrop,
	type TCrop,
	type TCropCorner,
	WHOLE_PATTERN,
	zoomOfCrop,
} from "#/doc/patterns/shared/crop";
import { boxInsideMargin } from "#/doc/patterns/sizes";
import { spanOf } from "#/editor/canvas/pinch";
import type { IPatternPicture } from "#/editor/patterns/patternLink";
import { angleOf, clamp, lerp, radToDeg, type TVec } from "#/lib/math";
import { usePainter } from "#/render/pictures/usePainter";
import { Button, Icon, PlainSlider, type TIconName, useArrows } from "#/ui/kit";
import { BottomBar } from "#/ui/shell/BottomBar";
import { useMediaQuery } from "#/ui/shell/useMediaQuery";
import { zoomOfWheel } from "#/ui/shell/wheel";

import { DRAG_START } from "./PlaceHandles";

import styles from "./CropOverlay.module.css";

/** A pattern that's being cropped on its picture. */
export interface ICropping {
	crop: TCrop;
	onChange: (crop: TCrop) => void;
	/** Kept as it is now, or put back as it was when it began. */
	onDone: () => void;
	onCancel: () => void;
}

/** Where something is on the screen, in px from the corner of the picture's room. */
interface IPlace {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** How much one press of + or - brings it nearer, and of an arrow key moves it, in px on the screen. */
const KEY_ZOOM = 1.1;
const KEY_MOVE = 4;
/** From this near a quarter turn it goes to that by itself: under two fingers, and on the slider. */
const TURN_SNAP = 1.5;
const SLIDER_SNAP = 4;
/** How far two fingers turn before the pattern does: a pinch alone is never quite straight. */
const TWIST_START = 10;
/** How long a part that was picked by a corner takes to fill the frame, in ms. */
const SETTLE_MS = 180;
/** How many px a side what's round the frame is drawn in at the most: it's only seen faint. */
const MOST_AROUND = 2400;

/** To a quarter turn from just beside it. */
const snapped = (degrees: number, within: number) => {
	const quarter = Math.round(degrees / 90) * 90;

	return Math.abs(degrees - quarter) <= within ? quarter : degrees;
};

/** How it's cropped now, in a few words. */
export const cropInWords = (crop: TCrop, size: IFrameSize) =>
	isWhole(crop)
		? "Whole"
		: [
				`${Math.round(zoomOfCrop(crop, size) * 100)}%`,
				crop.rotation === 0 ? null : `${Math.round(crop.rotation * 10) / 10}°`,
			]
				.filter(Boolean)
				.join(" · ");

/** How much room is left round the picture while it's cropped, for what's outside it to be seen. */
export const cropRoomAround = (room: IFrameSize) =>
	clamp(Math.min(room.width, room.height) * 0.12, 28, 96);

interface ICropBarProps {
	cropping: ICropping;
	size: IFrameSize;
}

interface IBarSliderProps {
	icon: TIconName;
	label: string;
	words: string;
	slider: ReactNode;
}

const BarSlider = ({ icon, label, words, slider }: IBarSliderProps) => (
	<div className={styles.setting}>
		<span className={styles.icon}>
			<Icon name={icon} size={14} />
		</span>

		<span className={styles.label}>{label}</span>

		{slider}

		<span className={styles.value}>{words}</span>
	</div>
);

/**
 * The line under the picture while its pattern is cropped, in place of the usual one: so the only
 * zoom there is the pattern's, not how near the picture is looked at.
 */
export const CropBar = ({ cropping, size }: ICropBarProps) => {
	const { crop, onChange, onDone, onCancel } = cropping;
	const zoom = zoomOfCrop(crop, size);
	const zoomWords = `${Math.round(zoom * 100)}%`;
	const turnWords = `${Math.round(crop.rotation * 10) / 10}°`;

	return (
		<BottomBar
			start={
				<Button
					size="sm"
					icon="reset"
					disabled={isWhole(crop)}
					onClick={() => onChange(WHOLE_PATTERN)}
				>
					Reset
				</Button>
			}
			middle={
				<div className={styles.settings}>
					{/* By doublings, so each step brings it as much nearer as the one before. */}
					<BarSlider
						icon="zoom"
						label="Zoom"
						words={zoomWords}
						slider={
							<PlainSlider
								label="Zoom of the pattern"
								valueText={zoomWords}
								value={Math.log2(zoom) * 100}
								min={0}
								max={Math.log2(MOST_CROP_ZOOM) * 100}
								step={1}
								onChange={(value) => onChange(cropWith(crop, size, { zoom: 2 ** (value / 100) }))}
							/>
						}
					/>

					<BarSlider
						icon="rotateCw"
						label="Rotation"
						words={turnWords}
						slider={
							<PlainSlider
								label="Rotation of the pattern"
								valueText={turnWords}
								value={crop.rotation}
								min={-180}
								max={180}
								step={1}
								onChange={(degrees) => {
									// A step of the keyboard's isn't held at a quarter turn.
									const isDragged = Math.abs(degrees - crop.rotation) > 1;
									const rotation = isDragged ? snapped(degrees, SLIDER_SNAP) : degrees;
									onChange(cropWith(crop, size, { rotation }));
								}}
							/>
						}
					/>
				</div>
			}
			end={
				<>
					<Button size="sm" onClick={onCancel}>
						Cancel
					</Button>

					<Button size="sm" variant="primary" onClick={onDone}>
						Done
					</Button>
				</>
			}
		/>
	);
};

/** Everything in the room but one place in it. */
const allBut = (room: IFrameSize, { left, top, width, height }: IPlace) =>
	`path(evenodd, "M0 0H${room.width}V${room.height}H0ZM${left} ${top}h${width}v${height}h${-width}Z")`;

interface IAroundProps {
	/** The pattern alone as it's shown, however it's cropped. */
	picture: IPatternPicture;
	crop: TCrop;
	room: IFrameSize;
	/** The picture itself, and what's inside the pattern's margin. */
	whole: IPlace;
	frame: IPlace;
}

/** The rest of the pattern, where it lies round the picture: what could be shown instead. */
const Around = ({ picture, crop, room, whole, frame }: IAroundProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const painter = usePainter();
	// Moving it makes no other pattern: it's drawn once, whole, and only laid elsewhere.
	const key = JSON.stringify({ ...picture, settings: { ...picture.settings, crop: null } });
	const uncropped = useMemo(
		() => ({
			...picture,
			settings: { ...picture.settings, crop: WHOLE_PATTERN, borders: [] },
		}),
		[key],
	);
	const { box } = boxInsideMargin(
		{ minX: 0, minY: 0, maxX: picture.width, maxY: picture.height },
		picture.settings.margin,
	);
	const [boxWidth, boxHeight] = [box.maxX - box.minX, box.maxY - box.minY];
	const scale = Math.min(
		(frame.width / boxWidth) * window.devicePixelRatio,
		MOST_AROUND / Math.max(boxWidth, boxHeight),
	);
	const width = Math.max(Math.round(boxWidth * scale), 1);
	const height = Math.max(Math.round(boxHeight * scale), 1);
	useEffect(() => {
		const shown = canvas.current;
		const ctx = shown?.getContext("2d");
		const painted = painter.paintedNow()?.window.canvas;

		if (shown && ctx && painted) {
			// Made for this size, or for the one before while the next is on its way.
			shown.width = width;
			shown.height = height;
			ctx.drawImage(painted, 0, 0, width, height);
		}
	}, [painter.count]);
	useEffect(
		() =>
			painter.ask({
				picture: uncropped,
				whole: { width: picture.width, height: picture.height },
				width,
				height,
				placing: { x: -box.minX * scale, y: -box.minY * scale, scale },
			}),
		[uncropped, width, height],
	);
	const move = matrixOfCrop(crop, { minX: 0, minY: 0, maxX: frame.width, maxY: frame.height });

	return (
		<div className={styles.around} style={{ clipPath: allBut(room, whole) }}>
			<canvas
				ref={canvas}
				data-drawn={painter.count > 0 || undefined}
				style={{ ...frame, transform: `matrix(${move.join(",")})` }}
			/>
		</div>
	);
};

interface ICropOverlayProps {
	cropping: ICropping;
	/** The pattern alone, as large as it's shown: a grid's picked tile, or all of the picture. */
	picture: IPatternPicture;
	room: IFrameSize;
	whole: IPlace;
	/** What's inside the pattern's margin: how large it is in its own px, and where it's shown. */
	size: IFrameSize;
	frame: IPlace;
}

const CORNERS: TCropCorner[] = [
	[0, 0],
	[1, 0],
	[0, 1],
	[1, 1],
];

/** What the pointer or two fingers hold, and how the pattern was as they took hold of it. */
type THeld =
	| { what: "move"; from: TVec; crop: TCrop; isMoving: boolean }
	| { what: "corner"; id: number; corner: TCropCorner; from: TVec; most: number; crop: TCrop }
	| { what: "pinch"; from: TVec; span: number; last: number; turned: number; crop: TCrop };

/** From one angle to another the short way, in degrees. */
const shortWay = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** The part of the frame that's left as its corner is pulled in or out, the one across held still. */
interface IPulled {
	corner: TCropCorner;
	/** How large it is of the whole frame. */
	share: number;
}

const placeOfPulled = ({ left, top, width, height }: IPlace, { corner, share }: IPulled) => ({
	left: left + (corner[0] === 0 ? width * (1 - share) : 0),
	top: top + (corner[1] === 0 ? height * (1 - share) : 0),
	width: width * share,
	height: height * share,
});

/**
 * Over the picture while its pattern is cropped: the frame holds still, the rest of the pattern
 * shows faint round it, and a drag anywhere moves the pattern under it. The wheel and a pinch zoom,
 * two fingers turn, and a corner pulled in picks the part that then fills the frame.
 */
export const CropOverlay = ({ cropping, picture, room, whole, size, frame }: ICropOverlayProps) => {
	const { crop, onChange, onDone, onCancel } = cropping;
	const isCoarse = useMediaQuery("(pointer: coarse)");
	const surface = useRef<HTMLDivElement>(null);
	const held = useRef<THeld | null>(null);
	const fingers = useRef(new Map<number, TVec>());
	const [holding, setHolding] = useState<THeld["what"] | null>(null);
	const [pulled, setPulled] = useState<IPulled | null>(null);
	/** What's to do stays said until it's been done. */
	const [isBegun, setIsBegun] = useState(false);
	const hold = (next: THeld | null) => {
		held.current = next;
		setHolding(next?.what ?? null);
	};
	const change = (next: TCrop) => {
		if (JSON.stringify(next) !== JSON.stringify(crop)) {
			setIsBegun(true);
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
		if (
			event.button !== 0 ||
			settling.current ||
			held.current?.what === "corner" ||
			fingers.current.size === 2
		) {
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
			const next = {
				zoom,
				...(past !== 0 && { rotation: snapped(now.crop.rotation + past, TURN_SNAP) }),
			};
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

	/** The part that was picked grows till it fills the frame, what's in it staying as it is. */
	const settling = useRef<(() => void) | null>(null);
	const settle = (from: IPulled, was: TCrop) => {
		const began = performance.now();
		const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		let asked = 0;
		const goTo = (progress: number) => {
			const eased = 1 - (1 - progress) ** 3;
			const share = lerp(from.share, 1, eased);
			setPulled(progress < 1 ? { ...from, share } : null);
			latest.current.change(pulledCrop(was, size, from.corner, from.share, share));
		};
		const finish = () => {
			cancelAnimationFrame(asked);
			settling.current = null;
			goTo(1);
		};
		const step = () => {
			const progress = (performance.now() - began) / SETTLE_MS;

			if (progress >= 1 || isStill) {
				finish();

				return;
			}

			goTo(Math.max(progress, 0));
			asked = requestAnimationFrame(step);
		};
		settling.current = finish;
		step();
	};
	useEffect(() => () => settling.current?.(), []);
	const pull = (event: PointerEvent<HTMLElement>) => {
		const now = held.current;

		if (now?.what !== "corner" || now.id !== event.pointerId) {
			return;
		}

		// Along the frame's own diagonal, so the part has the picture's shape.
		const [dx, dy] = [event.clientX - now.from[0], event.clientY - now.from[1]];
		const outward: TVec = [
			(now.corner[0] === 1 ? 1 : -1) * frame.width,
			(now.corner[1] === 1 ? 1 : -1) * frame.height,
		];
		const along = (dx * outward[0] + dy * outward[1]) / (frame.width ** 2 + frame.height ** 2);
		const least = Math.max(zoomOfCrop(now.crop, size) / MOST_CROP_ZOOM, 0.1);
		setPulled({ corner: now.corner, share: clamp(1 + along, least, now.most) });
	};
	const letGoOfCorner = (event: PointerEvent<HTMLElement>) => {
		const now = held.current;

		if (now?.what !== "corner" || now.id !== event.pointerId) {
			return;
		}

		hold(null);

		if (pulled && Math.abs(pulled.share - 1) > 0.005) {
			settle(pulled, now.crop);
		} else {
			setPulled(null);
		}
	};

	useArrows(surface, {
		name: "Move the pattern",
		isMeant: (focused) => focused === surface.current,
		onMove: (dx, dy) => moveBy([dx * KEY_MOVE, dy * KEY_MOVE]),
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
					setPulled(null);
					change(now.crop);
				} else {
					onCancel();
				}
			},
			options: { meta: { name: "Put the pattern back" } },
		},
		...(["=", "Shift+=", "-", "Mod+=", "Mod+-"] as const).map((hotkey) => ({
			hotkey,
			callback: () => zoomBy(hotkey.endsWith("-") ? 1 / KEY_ZOOM : KEY_ZOOM),
			options: {
				ignoreInputs: true,
				meta: { name: hotkey.endsWith("-") ? "Zoom the pattern out" : "Zoom the pattern in" },
			},
		})),
	]);
	useHotkeys(
		[{ hotkey: "Enter", callback: onDone, options: { meta: { name: "Done cropping" } } }],
		{ target: surface },
	);
	// Read through this by a listener set up once: the wheel has to be kept from the page.
	const latest = useRef({ zoomBy, moveBy, shareAt, change });
	latest.current = { zoomBy, moveBy, shareAt, change };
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
		// The keyboard is on it from the start.
		element.focus({ preventScroll: true });

		return () => element.removeEventListener("wheel", onWheel);
	}, []);

	const shown = pulled ? placeOfPulled(frame, pulled) : frame;

	return (
		<div className={styles.overlay} data-one-step="" data-holding={holding ?? undefined}>
			<Around picture={picture} crop={crop} room={room} whole={whole} frame={frame} />

			{/* The picture is seen as it'll be, its margin too, but while a part of it is picked. */}
			<div className={styles.shade} style={{ clipPath: allBut(room, pulled ? shown : whole) }} />

			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields. */}
			<div
				ref={surface}
				className={styles.surface}
				role="group"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys move the pattern.
				tabIndex={0}
				aria-label="Crop the pattern"
				aria-description="The arrow keys move the pattern, + and - zoom it, Enter is done and Escape puts it back."
				onPointerDown={press}
				onPointerMove={drag}
				onPointerUp={lift}
				onPointerCancel={lift}
			>
				<div className={styles.frame} style={shown}>
					<span />

					<span />

					<span />

					<span />

					{CORNERS.map((corner) => (
						<div
							key={corner.join()}
							className={styles.corner}
							data-corner={corner.join()}
							onPointerDown={(event) => {
								if (event.button !== 0 || held.current || settling.current) {
									return;
								}

								// Not a drag of the pattern as well.
								event.stopPropagation();
								event.currentTarget.setPointerCapture(event.pointerId);
								const from = placeOf(event);
								const most = mostPulled(crop, size, corner);
								hold({ what: "corner", id: event.pointerId, corner, from, most, crop });
							}}
							onPointerMove={pull}
							onPointerUp={letGoOfCorner}
							onPointerCancel={letGoOfCorner}
						/>
					))}
				</div>
			</div>

			<p
				className={styles.words}
				style={{ top: Math.max(whole.top - 32, 4) }}
				data-done={isBegun || holding !== null || undefined}
			>
				{isCoarse
					? "Drag, pinch or pull a corner to choose what shows"
					: "Drag the pattern or a corner to choose what shows"}
			</p>
		</div>
	);
};
