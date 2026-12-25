import { useHotkeys } from "@tanstack/react-hotkeys";
import {
	type CSSProperties,
	type PointerEvent as ReactPointerEvent,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import {
	FARTHEST,
	INK_SCALES,
	marginOf,
	type TOverprint,
	type TOverprintInk,
} from "#/doc/overprint";
import { patternKindOf } from "#/doc/patterns";
import { type IPinchStart, pinchedTo, spanOf, wheelAsks } from "#/editor/pinch";
import { hotkeyWhen, unlessTyping } from "#/editor/typing";
import { clamp, type TVec } from "#/lib/math";
import { SMALL_PLATE, usePlates, useSharpWindow, useWholePrint } from "#/render/plates";
import { drawInks, drawPaper, type ISheetPlace, inkAt } from "#/render/printPicture";

import { BottomBar } from "../BottomBar";
import { useArrows, useDialogInFront, ZoomControls } from "../kit";

import styles from "./PrintStage.module.css";

/** How wide plates are drawn, for how close the sheet is looked at; past the last it's drawn anew. */
const PLATE_WIDTHS = [480, 720, 960, 1280, 1760, 2400];

/** The room left round a sheet that's fitted, in px; `PrintStill` leaves as much. */
const ROUND_SHEET = 28;
const ROUND_SHEET_NARROW = 14;

const ZOOMS = [0.25, 0.5, 1, 2, 4];
const ZOOM_RANGE = { min: 0.1, max: 12 };
const ZOOM_STEP = 1.25;

/** How far the pointer goes before a press is a drag, in px. */
const DRAG_START = 3;
/** Within so many px of where a plate belongs, or degrees of a straight turn, it catches there. */
const CATCH = 7;
const CATCH_TURN = 3;
/** How near a fine line has to be to be taken hold of, in px. */
const REACH = 6;
/** What an arrow key slides an ink by, in the sheet's units. */
const NUDGE = 4;
/** Of a sheet dragged away, so much stays in view, in px. */
const KEPT_IN_VIEW = 64;

/** How the sheet is looked at: fitted (no zoom), or so many px to a unit; and how far off the middle. */
interface ISheetView {
	zoom: number | null;
	x: number;
	y: number;
}

const FITTED: ISheetView = { zoom: null, x: 0, y: 0 };

type TDrag =
	| { kind: "view"; from: TVec; view: ISheetView; hasMoved: boolean }
	| { kind: "slide"; from: TVec; ink: TOverprintInk; hasMoved: boolean }
	| { kind: "size" | "turn"; from: TVec; ink: TOverprintInk; hasMoved: boolean };

interface IPrintStageProps {
	print: TOverprint;
	/** The print Randomize will give, drawn while there's nothing else to do so it's there at once. */
	next: TOverprint;
	pickedId: string | null;
	onPick: (id: string | null) => void;
	onChange: (print: TOverprint) => void;
	/** The first whole picture is on the canvas, so what stood in for it can go. */
	onShown: () => void;
}

const withInk = (print: TOverprint, ink: TOverprintInk): TOverprint => ({
	...print,
	inks: print.inks.map((one) => (one.id === ink.id ? ink : one)),
});

const rounded = (value: number, to: number) => Math.round(value / to) * to;

/** A share of the sheet, to a tenth of a percent, and never so far that the plate is off the paper. */
const slid = (share: number) =>
	Number(clamp(rounded(share, 0.001), -FARTHEST, FARTHEST).toFixed(3));

/** What the line under the print says: what's under way, or what there is to do. */
const noteOf = (kind: TDrag["kind"] | null, ink: TOverprintInk | null) => {
	if (ink && kind === "turn") {
		return `Turned ${ink.turn}°`;
	}
	if (ink && kind === "size") {
		return `Size ${Math.round(ink.scale * 100)}%`;
	}
	if (ink && kind === "slide" && ink.x === 0 && ink.y === 0) {
		return "Where it belongs";
	}
	return "Drag an ink to slide it";
};

/**
 * The print, as large as there's room for: an ink is slid by dragging it, and the one that's picked
 * has handles to size and turn it by. The wheel and two fingers zoom, and a drag on bare paper moves
 * the sheet, as on every picture here.
 */
export const PrintStage = ({
	print,
	next,
	pickedId,
	onPick,
	onChange,
	onShown,
}: IPrintStageProps) => {
	const stage = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const [room, setRoom] = useState({ width: 0, height: 0, sharpness: 1 });
	useLayoutEffect(() => {
		if (!stage.current) {
			return;
		}
		const observer = new ResizeObserver(([{ contentRect }]) =>
			setRoom({
				width: contentRect.width,
				height: contentRect.height,
				sharpness: Math.min(window.devicePixelRatio || 1, 2),
			}),
		);
		observer.observe(stage.current);
		return () => observer.disconnect();
	}, []);

	// While an ink is in someone's hand, where it is is the stage's own: the page hears of it once,
	// when it's let go, so nothing else is worked out meanwhile.
	const [inHand, setInHand] = useState<TOverprintInk | null>(null);
	const drag = useRef<TDrag | null>(null);
	const [isDragging, setIsDragging] = useState<TDrag["kind"] | null>(null);
	const held = inHand ? withInk(print, inHand) : print;

	const [view, setView] = useState<ISheetView>(FITTED);
	const round = room.width < 540 ? ROUND_SHEET_NARROW : ROUND_SHEET;
	const fitted = Math.max(
		Math.min((room.width - round * 2) / print.width, (room.height - round * 2) / print.height),
		0.02,
	);
	const zoom = view.zoom ?? fitted;
	const left = room.width / 2 + view.x - (print.width * zoom) / 2;
	const top = room.height / 2 + view.y - (print.height * zoom) / 2;
	/** Keeps some of the sheet in view. */
	const kept = (next: ISheetView): ISheetView => {
		const scale = next.zoom ?? fitted;
		const farX = Math.max((room.width + print.width * scale) / 2 - KEPT_IN_VIEW, 0);
		const farY = Math.max((room.height + print.height * scale) / 2 - KEPT_IN_VIEW, 0);
		return { ...next, x: clamp(next.x, -farX, farX), y: clamp(next.y, -farY, farY) };
	};
	/** Zooms with a place in the stage staying where it is: its middle, unless given. */
	const zoomTo = (to: number, at: TVec = [room.width / 2, room.height / 2]) => {
		setView((now) => {
			const from = now.zoom ?? fitted;
			const next = clamp(to, ZOOM_RANGE.min, ZOOM_RANGE.max);
			const [dx, dy] = [at[0] - room.width / 2, at[1] - room.height / 2];
			return kept({
				zoom: next,
				x: dx - ((dx - now.x) * next) / from,
				y: dy - ((dy - now.y) * next) / from,
			});
		});
	};

	// The plates as fine as they're looked at, once the zoom has rested; and small, for what's
	// pointed at.
	const { sharpness } = room;
	const largest = Math.max(1, ...print.inks.map(({ scale }) => scale));
	const wantedWidth = print.width * zoom * sharpness * Math.min(largest, 1.5);
	const [restedWidth, setRestedWidth] = useState(0);
	useEffect(() => {
		if (room.width === 0 || isDragging) {
			return;
		}
		const next =
			PLATE_WIDTHS.find((width) => width >= wantedWidth * 0.92) ?? PLATE_WIDTHS.at(-1) ?? 0;
		const rest = window.setTimeout(() => setRestedWidth(next), restedWidth === 0 ? 0 : 200);
		return () => window.clearTimeout(rest);
	}, [wantedWidth, room.width === 0, isDragging]);
	const prints = useMemo(() => [print], [print]);
	usePlates(prints, SMALL_PLATE);
	usePlates(prints, restedWidth);
	const shown = useWholePrint(held);
	const isWhole = shown?.inks === held.inks;
	const ahead = useMemo(() => (isWhole && !isDragging ? [next] : []), [next, isWhole, isDragging]);
	usePlates(ahead, SMALL_PLATE);
	usePlates(ahead, restedWidth);

	const place: ISheetPlace = {
		x: Math.round(left * sharpness),
		y: Math.round(top * sharpness),
		scale: zoom * sharpness,
	};
	const pixels = {
		width: Math.max(Math.round(room.width * sharpness), 1),
		height: Math.max(Math.round(room.height * sharpness), 1),
	};
	const isPastPlates = wantedWidth > (PLATE_WIDTHS.at(-1) ?? 0) * 1.15;
	const sharp = useSharpWindow(
		isDragging ? null : shown,
		isPastPlates ? { ...place, ...pixels } : null,
	);

	// The sheet with every ink on it but the one that's moved, which stays the same all through a drag.
	const rest = useRef<{ canvas: HTMLCanvasElement; key: string } | null>(null);
	useLayoutEffect(() => {
		const context = canvas.current?.getContext("2d");
		if (!canvas.current || !context || !shown || room.width === 0) {
			return;
		}
		if (canvas.current.width !== pixels.width || canvas.current.height !== pixels.height) {
			canvas.current.width = pixels.width;
			canvas.current.height = pixels.height;
		}
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, pixels.width, pixels.height);
		if (inHand) {
			const under = shown.inks.filter(({ id }) => id !== inHand.id);
			const key = JSON.stringify([place, pixels, inHand.id]);
			if (rest.current?.key !== key) {
				const made = rest.current?.canvas ?? document.createElement("canvas");
				made.width = pixels.width;
				made.height = pixels.height;
				const onto = made.getContext("2d");
				if (onto) {
					drawPaper(onto, shown, place);
					drawInks(onto, shown, under, place);
				}
				rest.current = { canvas: made, key };
			}
			context.drawImage(rest.current.canvas, 0, 0);
			drawInks(context, shown, [inHand], place);
		} else {
			rest.current = null;
			if (sharp) {
				context.drawImage(sharp, 0, 0);
			} else {
				drawPaper(context, shown, place);
				drawInks(context, shown, shown.inks, place);
			}
		}
		onShown();
	});

	const inStage = ({ clientX, clientY }: { clientX: number; clientY: number }): TVec => {
		const box = stage.current?.getBoundingClientRect();
		return [clientX - (box?.left ?? 0), clientY - (box?.top ?? 0)];
	};
	const onSheet = ([x, y]: TVec): TVec => [(x - left) / zoom, (y - top) / zoom];
	const isOnSheet = ([x, y]: TVec) => x >= 0 && y >= 0 && x <= print.width && y <= print.height;
	const inkUnder = (at: TVec) => {
		const spot = onSheet(at);
		return isOnSheet(spot) ? inkAt(held, spot, REACH / zoom) : null;
	};
	const [isOverInk, setIsOverInk] = useState(false);

	/** Where the middle of an ink's plate is in the stage. */
	const middleOf = ({ x, y }: TOverprintInk): TVec => [
		left + (0.5 + x) * print.width * zoom,
		top + (0.5 + y) * print.height * zoom,
	];

	// One change to a frame, however often the pointer is heard from.
	const frame = useRef(0);
	const latest = useRef<TOverprintInk | null>(null);
	const hold = (ink: TOverprintInk) => {
		latest.current = ink;
		if (frame.current === 0) {
			frame.current = requestAnimationFrame(() => {
				frame.current = 0;
				setInHand(latest.current);
			});
		}
	};
	const letGo = (isDropped: boolean) => {
		cancelAnimationFrame(frame.current);
		frame.current = 0;
		const ink = latest.current;
		latest.current = null;
		setInHand(null);
		if (ink && !isDropped) {
			onChange(withInk(print, ink));
		}
	};

	/** An ink as a drag has it now. With Ctrl or Alt nothing catches. */
	const draggedTo = (
		{ kind, from, ink }: Exclude<TDrag, { kind: "view" }>,
		at: TVec,
		isFree: boolean,
	): TOverprintInk => {
		if (kind === "slide") {
			const caught = (share: number, side: number) =>
				!isFree && Math.abs(share * side * zoom) < CATCH ? 0 : slid(share);
			return {
				...ink,
				x: caught(ink.x + (at[0] - from[0]) / zoom / print.width, print.width),
				y: caught(ink.y + (at[1] - from[1]) / zoom / print.height, print.height),
			};
		}
		const middle = middleOf(ink);
		const [was, is] = [from, at].map((one): TVec => [one[0] - middle[0], one[1] - middle[1]]);
		if (kind === "size") {
			const by = Math.hypot(...is) / Math.max(Math.hypot(...was), 1);
			const scale = clamp(ink.scale * by, INK_SCALES.min, INK_SCALES.max);
			const isWhole = !isFree && Math.abs(scale - 1) < 0.02;
			return { ...ink, scale: isWhole ? 1 : Number(scale.toFixed(3)) };
		}
		const by = ((Math.atan2(is[1], is[0]) - Math.atan2(was[1], was[0])) * 180) / Math.PI;
		const turn = ((((ink.turn + by + 180) % 360) + 360) % 360) - 180;
		const straight = rounded(turn, 45);
		return {
			...ink,
			turn:
				!isFree && Math.abs(turn - straight) < CATCH_TURN ? straight : Math.round(turn * 10) / 10,
		};
	};

	const fingers = useRef(new Map<number, TVec>());
	const pinch = useRef<IPinchStart | null>(null);

	const press = (event: ReactPointerEvent, kind?: "size" | "turn") => {
		if (event.button !== 0) {
			return;
		}
		const at = inStage(event);
		stage.current?.setPointerCapture(event.pointerId);
		if (event.pointerType === "touch") {
			fingers.current.set(event.pointerId, at);
			if (fingers.current.size === 2) {
				// A second finger makes it a pinch of the sheet, whatever the first was on.
				letGo(true);
				drag.current = null;
				setIsDragging(null);
				pinch.current = {
					...spanOf(fingers.current),
					zoom,
					offset: [room.width / 2 + view.x, room.height / 2 + view.y],
				};
				return;
			}
			if (pinch.current) {
				return;
			}
		}
		const picked = held.inks.find(({ id }) => id === pickedId);
		const ink = kind ? picked : inkUnder(at);
		drag.current = !ink
			? { kind: "view", from: at, view, hasMoved: false }
			: { kind: kind ?? "slide", from: at, ink, hasMoved: false };
	};

	const move = (event: ReactPointerEvent) => {
		const at = inStage(event);
		if (fingers.current.has(event.pointerId)) {
			fingers.current.set(event.pointerId, at);
		}
		if (pinch.current) {
			if (fingers.current.size >= 2) {
				const { zoom: next, offset } = pinchedTo(pinch.current, fingers.current, ZOOM_RANGE);
				setView(
					kept({ zoom: next, x: offset[0] - room.width / 2, y: offset[1] - room.height / 2 }),
				);
			}
			return;
		}
		const now = drag.current;
		if (!now) {
			if (event.pointerType === "mouse") {
				setIsOverInk(inkUnder(at) !== null);
			}
			return;
		}
		if (!now.hasMoved) {
			if (Math.hypot(at[0] - now.from[0], at[1] - now.from[1]) < DRAG_START) {
				return;
			}
			now.hasMoved = true;
			setIsDragging(now.kind);
		}
		if (now.kind === "view") {
			setView(
				kept({
					zoom,
					x: now.view.x + at[0] - now.from[0],
					y: now.view.y + at[1] - now.from[1],
				}),
			);
			return;
		}
		hold(draggedTo(now, at, event.ctrlKey || event.metaKey || event.altKey));
	};

	const release = (event: ReactPointerEvent, isDropped = false) => {
		fingers.current.delete(event.pointerId);
		if (pinch.current) {
			if (fingers.current.size === 0) {
				pinch.current = null;
			}
			return;
		}
		const now = drag.current;
		drag.current = null;
		setIsDragging(null);
		if (!now) {
			return;
		}
		if (now.kind === "view") {
			if (!now.hasMoved && !isDropped) {
				onPick(null);
			}
			return;
		}
		if (now.hasMoved) {
			letGo(isDropped);
		}
		if (!isDropped) {
			onPick(now.ink.id);
		}
	};

	// The wheel zooms towards the pointer; heard by hand, since React's own can't stop the page's.
	const wheel = useRef<(event: WheelEvent) => void>(() => {});
	wheel.current = (event) => {
		event.preventDefault();
		if (drag.current) {
			return;
		}
		const asked = wheelAsks(event);
		if ("zoomBy" in asked) {
			zoomTo(zoom * asked.zoomBy, inStage(event));
		} else {
			const [dx, dy] = asked.moveBy;
			setView((now) => kept({ zoom, x: now.x + dx, y: now.y + dy }));
		}
	};
	useEffect(() => {
		const element = stage.current;
		const listen = (event: WheelEvent) => wheel.current(event);
		element?.addEventListener("wheel", listen, { passive: false });
		return () => element?.removeEventListener("wheel", listen);
	}, []);

	const picked = held.inks.find(({ id }) => id === pickedId);
	const slidBy = (dx: number, dy: number) => {
		if (picked) {
			onChange(
				withInk(print, {
					...picked,
					x: slid(picked.x + (dx * NUDGE) / print.width),
					y: slid(picked.y + (dy * NUDGE) / print.height),
				}),
			);
		}
	};
	useArrows(stage, { name: "Slide ink", onMove: slidBy, enabled: !!picked });
	const remove = hotkeyWhen(
		() => true,
		() => {
			if (picked) {
				onChange({ ...print, inks: print.inks.filter(({ id }) => id !== picked.id) });
				onPick(null);
			}
		},
	);
	useHotkeys(
		(["Delete", "Backspace"] as const).map((hotkey) => ({
			hotkey,
			callback: remove.callback,
			options: { ...remove.options, meta: { name: "Remove ink" } },
		})),
		{ target: stage, enabled: !!picked },
	);
	const isFitted = view.zoom === null && view.x === 0 && view.y === 0;
	const keys = [
		{ hotkey: "Mod+0", name: "Fit print", run: () => setView(FITTED) },
		{ hotkey: "Mod+1", name: "Actual size", run: () => zoomTo(1) },
		{ hotkey: "Mod+=", name: "Zoom in", run: () => zoomTo(zoom * ZOOM_STEP) },
		{ hotkey: "Mod+-", name: "Zoom out", run: () => zoomTo(zoom / ZOOM_STEP) },
	] as const;
	useHotkeys(
		keys.map(({ hotkey, name, run }) => {
			const { callback, options } = unlessTyping(run);
			return { hotkey, callback, options: { ...options, meta: { name } } };
		}),
		{ enabled: useDialogInFront() === null },
	);

	const inset = marginOf(print);
	const box = picked && {
		width: (print.width - inset * 2) * picked.scale * zoom,
		height: (print.height - inset * 2) * picked.scale * zoom,
		at: middleOf(picked),
	};
	const cursor = isDragging
		? isDragging === "view" || isDragging === "slide"
			? "grabbing"
			: undefined
		: isOverInk
			? "grab"
			: "default";
	return (
		<div className={styles.preview}>
			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields */}
			<div
				ref={stage}
				className={styles.stage}
				role="group"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys slide the picked ink from here
				tabIndex={0}
				aria-label={
					picked
						? `Print. The arrow keys slide ${patternKindOf(picked.pattern.kind).name.toLowerCase()}`
						: "Print"
				}
				style={{ cursor } as CSSProperties}
				data-dragging={isDragging ?? undefined}
				onPointerDown={(event) => press(event)}
				onPointerMove={move}
				onPointerUp={(event) => release(event)}
				onPointerCancel={(event) => release(event, true)}
				onPointerLeave={() => setIsOverInk(false)}
			>
				<canvas ref={canvas} className={styles.canvas} />

				{box && picked && room.width > 0 && (
					<div
						className={styles.frame}
						aria-hidden
						style={{
							width: box.width,
							height: box.height,
							left: box.at[0] - box.width / 2,
							top: box.at[1] - box.height / 2,
							rotate: `${picked.turn}deg`,
						}}
					>
						{(["nw", "ne", "sw", "se"] as const).map((corner) => (
							<span
								key={corner}
								className={styles.corner}
								data-corner={corner}
								onPointerDown={(event) => {
									event.stopPropagation();
									press(event, "size");
								}}
							/>
						))}

						<span
							className={styles.knob}
							onPointerDown={(event) => {
								event.stopPropagation();
								press(event, "turn");
							}}
						/>
					</div>
				)}
			</div>

			<BottomBar
				start={<span className={styles.note}>{noteOf(isDragging, inHand)}</span>}
				end={
					<ZoomControls
						zoom={zoom}
						levels={ZOOMS}
						fitLabel="Fit print"
						isFitted={isFitted}
						onFit={() => setView(FITTED)}
						onZoomTo={(to) => zoomTo(to)}
						onZoomIn={() => zoomTo(zoom * ZOOM_STEP)}
						onZoomOut={() => zoomTo(zoom / ZOOM_STEP)}
					/>
				}
			/>
		</div>
	);
};
