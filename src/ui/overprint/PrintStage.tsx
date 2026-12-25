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
	FIRST_FRAME,
	framesRound,
	heldOnSheet,
	INK_SCALES,
	marginOf,
	marginOfPlate,
	pressOf,
	type TOverprint,
	type TOverprintInk,
} from "#/doc/overprint";
import { nameOfPattern } from "#/editor/overprints";
import { hotkeyWhen } from "#/editor/typing";
import { clamp, type TVec } from "#/lib/math";
import { SMALL_PLATE, usePlates, useSharpWindow, useWholePrint } from "#/render/plates";
import { drawInks, drawPaper, type ISheetPlace, inkAt } from "#/render/printPicture";

import { useArrows, ZoomControls } from "../kit";
import { usePictureView } from "../usePictureView";

import styles from "./PrintStage.module.css";

/** How wide plates are drawn, for how close the sheet is looked at; past the last it's drawn anew. */
const PLATE_WIDTHS = [480, 720, 960, 1280, 1760, 2400];

/** The room left round a sheet that's fitted, in px; `PrintStill` leaves as much. */
const ROUND_SHEET = 32;
const ROUND_SHEET_NARROW = 16;

const ZOOMS = [0.25, 0.5, 1, 2, 4];
const ZOOM_RANGE = { min: 0.1, max: 12 };

/** How far the pointer goes before a press is a drag, in px. */
const DRAG_START = 3;
/** Within so many px of where a plate belongs, or degrees of a straight turn, it catches there. */
const CATCH = 7;
const CATCH_TURN = 3;
/** How near a fine line has to be to be taken hold of, in px. */
const REACH = 6;
/** What an arrow key slides an ink by, in the sheet's units. */
const NUDGE = 4;

/** How the press goes, in ms: a moment of bare paper, then each ink rolled on and a pause after it. */
const PRESS_WAIT = 350;
const ROLL = 1050;
const ROLL_PAUSE = 240;
/** How large the sheet hangs beside how it lay, less with a wide frame, which needs the room. */
const HUNG = 0.9;
const HUNG_FRAMED = 0.945;
/** How tall the roller's line of wet ink is, in the sheet's units. */
const ROLLER = 14;

/** Being worked on, going through the press, or done and on the wall. */
export type TPrintStage = "table" | "press" | "wall";

type TDrag =
	| { kind: "view"; from: TVec; x: number; y: number; hasMoved: boolean }
	| { kind: "slide"; from: TVec; ink: TOverprintInk; hasMoved: boolean }
	| { kind: "size" | "turn"; from: TVec; ink: TOverprintInk; hasMoved: boolean };

interface IPrintStageProps {
	print: TOverprint;
	/** The print Another will give, drawn while there's nothing else to do so it's there at once. */
	next: TOverprint;
	pickedId: string | null;
	onPick: (id: string | null) => void;
	onChange: (print: TOverprint) => void;
	/** The first whole picture is on the canvas, so what stood in for it can go. */
	onShown: () => void;
	stage: TPrintStage;
	/** So many inks are down, or on their way; `isDone` once the last one is. */
	onPressed: (count: number, isDone: boolean) => void;
}

const withInk = (print: TOverprint, ink: TOverprintInk): TOverprint => ({
	...print,
	inks: print.inks.map((one) => (one.id === ink.id ? ink : one)),
});

const rounded = (value: number, to: number) => Math.round(value / to) * to;

/** An ink slid to a place, to a tenth of a percent of the sheet, some of it always on the paper. */
const slidTo = (ink: TOverprintInk, x: number, y: number) =>
	heldOnSheet({
		...ink,
		x: Number(rounded(x, 0.001).toFixed(3)),
		y: Number(rounded(y, 0.001).toFixed(3)),
	});

/** What the line under the print says: what's under way, or what there is to do. */
const hintOf = (kind: TDrag["kind"] | null, ink: TOverprintInk | null) => {
	if (ink && kind === "turn") {
		return `Turned ${ink.turn}°`;
	}
	if (ink && kind === "size") {
		return `Size ${Math.round(ink.scale * 100)}%`;
	}
	if (ink && kind === "slide" && ink.x === 0 && ink.y === 0) {
		return "Where it belongs";
	}
	return (
		<>
			Take hold of any ink
			<span className={styles.onSheet}> on the sheet</span> and slide it.
		</>
	);
};

/** Slow at both ends, as a roller is. */
const eased = (share: number) => (share < 0.5 ? 2 * share ** 2 : 1 - (2 - 2 * share) ** 2 / 2);

/**
 * The print, as large as there's room for: an ink is slid by dragging it, and the one that's picked
 * has handles to size and turn it by. The wheel and two fingers zoom, and a drag on bare paper moves
 * the sheet, as on every picture here. Printed, its inks go down one by one, and it hangs framed.
 */
export const PrintStage = ({
	print,
	next,
	pickedId,
	onPick,
	onChange,
	onShown,
	stage: phase,
	onPressed,
}: IPrintStageProps) => {
	const stage = useRef<HTMLDivElement>(null);
	const isOnTable = phase === "table";
	const canvas = useRef<HTMLCanvasElement>(null);
	const {
		room,
		view,
		zoom,
		left,
		top,
		isFitted,
		moveTo,
		placeOf: inStage,
		zoomTo,
		zoomIn,
		zoomOut,
		fit,
		fingers,
	} = usePictureView(stage, {
		name: "print",
		size: print,
		range: ZOOM_RANGE,
		fitIn: ({ width, height }) => {
			const round = (width < 540 ? ROUND_SHEET_NARROW : ROUND_SHEET) * 2;
			return Math.max(
				Math.min((width - round) / print.width, (height - round) / print.height),
				0.02,
			);
		},
		isBusy: () => drag.current !== null,
		isStill: !isOnTable,
	});
	const sharpness = Math.min(window.devicePixelRatio || 1, 2);

	// While an ink is in someone's hand, where it is is the stage's own: the page hears of it once,
	// when it's let go, so nothing else is worked out meanwhile.
	const [inHand, setInHand] = useState<TOverprintInk | null>(null);
	const drag = useRef<TDrag | null>(null);
	const [isDragging, setIsDragging] = useState<TDrag["kind"] | null>(null);
	const held = inHand ? withInk(print, inHand) : print;

	// The plates as fine as they're looked at, once the zoom has rested; and small, for what's
	// pointed at.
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
		if (!canvas.current || !context || !shown || room.width === 0 || phase === "press") {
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

	// The press: all of the inks before one, and that one down to where the roller is.
	const placeNow = useRef(place);
	placeNow.current = place;
	const pixelsNow = useRef(pixels);
	pixelsNow.current = pixels;
	useLayoutEffect(() => {
		if (!isOnTable) {
			fit();
		}
	}, [isOnTable]);
	useEffect(() => {
		const [element, context] = [canvas.current, canvas.current?.getContext("2d")];
		if (phase !== "press" || !element || !context) {
			return;
		}
		const { inks, width, height, paper } = print;
		const under = document.createElement("canvas");
		let underKey = "";
		let counted = 0;
		let frame = 0;
		let start: number | null = null;
		const roll = (now: number) => {
			start ??= now + PRESS_WAIT;
			const turn = Math.max(now - start, 0) / (ROLL + ROLL_PAUSE);
			const rolling = Math.floor(turn);
			if (rolling >= inks.length) {
				onPressed(inks.length, true);
				return;
			}
			if (now >= start && counted <= rolling) {
				counted = rolling + 1;
				onPressed(counted, false);
			}
			const { x, y, scale } = placeNow.current;
			// The window may be resized, or a phone turned, while it's on its way.
			const room = pixelsNow.current;
			if (element.width !== room.width || element.height !== room.height) {
				element.width = room.width;
				element.height = room.height;
			}
			const key = JSON.stringify([x, y, scale, rolling, element.width, element.height]);
			if (key !== underKey) {
				underKey = key;
				under.width = element.width;
				under.height = element.height;
				const onto = under.getContext("2d");
				if (onto) {
					drawPaper(onto, print, placeNow.current);
					drawInks(onto, print, inks.slice(0, rolling), placeNow.current);
				}
			}
			context.setTransform(1, 0, 0, 1, 0, 0);
			context.clearRect(0, 0, element.width, element.height);
			context.drawImage(under, 0, 0);
			const down = eased(Math.min(((turn - rolling) * (ROLL + ROLL_PAUSE)) / ROLL, 1));
			if (down > 0) {
				const ink = inks[rolling];
				context.save();
				context.beginPath();
				context.rect(x, y, width * scale, height * scale * down);
				context.clip();
				drawInks(context, print, [ink], placeNow.current);
				if (down < 1) {
					context.globalCompositeOperation = pressOf(paper.color).blend;
					context.fillStyle = ink.color;
					context.fillRect(x, y + (height * down - ROLLER) * scale, width * scale, ROLLER * scale);
				}
				context.restore();
			}
			frame = requestAnimationFrame(roll);
		};
		frame = requestAnimationFrame(roll);
		return () => cancelAnimationFrame(frame);
	}, [phase]);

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
				!isFree && Math.abs(share * side * zoom) < CATCH ? 0 : share;
			return slidTo(
				ink,
				caught(ink.x + (at[0] - from[0]) / zoom / print.width, print.width),
				caught(ink.y + (at[1] - from[1]) / zoom / print.height, print.height),
			);
		}
		const middle = middleOf(ink);
		const [was, is] = [from, at].map((one): TVec => [one[0] - middle[0], one[1] - middle[1]]);
		if (kind === "size") {
			const by = Math.hypot(...is) / Math.max(Math.hypot(...was), 1);
			const scale = clamp(ink.scale * by, INK_SCALES.min, INK_SCALES.max);
			const isWhole = !isFree && Math.abs(scale - 1) < 0.02;
			return heldOnSheet({ ...ink, scale: isWhole ? 1 : Number(scale.toFixed(3)) });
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

	const press = (event: ReactPointerEvent, kind?: "size" | "turn") => {
		if (event.button !== 0) {
			return;
		}
		if (!isOnTable) {
			// A press on it while it's printed has it done at once.
			if (phase === "press") {
				onPressed(print.inks.length, true);
			}
			return;
		}
		const at = inStage(event);
		stage.current?.setPointerCapture(event.pointerId);
		if (fingers.landed(event)) {
			// A second finger makes it a pinch of the sheet, whatever the first was on.
			letGo(true);
			drag.current = null;
			setIsDragging(null);
			return;
		}
		const picked = held.inks.find(({ id }) => id === pickedId);
		const ink = kind ? picked : inkUnder(at);
		drag.current = !ink
			? { kind: "view", from: at, x: view.x, y: view.y, hasMoved: false }
			: { kind: kind ?? "slide", from: at, ink, hasMoved: false };
	};

	const move = (event: ReactPointerEvent) => {
		const at = inStage(event);
		if (fingers.pinched(event)) {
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
			moveTo(now.x + at[0] - now.from[0], now.y + at[1] - now.from[1]);
			return;
		}
		hold(draggedTo(now, at, event.ctrlKey || event.metaKey || event.altKey));
	};

	const release = (event: ReactPointerEvent, isDropped = false) => {
		if (fingers.lifted(event)) {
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

	const picked = held.inks.find(({ id }) => id === pickedId);
	const slidBy = (dx: number, dy: number) => {
		if (picked) {
			onChange(
				withInk(
					print,
					slidTo(
						picked,
						picked.x + (dx * NUDGE) / print.width,
						picked.y + (dy * NUDGE) / print.height,
					),
				),
			);
		}
	};
	useArrows(stage, { name: "Slide ink", onMove: slidBy, enabled: !!picked && isOnTable });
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
		{ target: stage, enabled: !!picked && isOnTable },
	);
	const inset = picked ? marginOf({ ...print, margin: marginOfPlate(picked, print) }) : 0;
	const sheet = { width: print.width * zoom, height: print.height * zoom };
	// Every print hangs framed: one that's saved without a frame, in the plain one it could have.
	const frames = framesRound({
		...print,
		frames: print.frames.length > 0 ? print.frames : [FIRST_FRAME],
	});
	const outside = ((frames.at(-1)?.to ?? 0) * 2) / Math.min(print.width, print.height);
	const box = picked && {
		width: (print.width - inset * 2) * picked.scale * zoom,
		height: (print.height - inset * 2) * picked.scale * zoom,
		at: middleOf(picked),
	};
	const cursor = !isOnTable
		? "default"
		: isDragging
			? isDragging === "view" || isDragging === "slide"
				? "grabbing"
				: undefined
			: isOverInk
				? "grab"
				: "default";
	return (
		<div className={styles.preview} data-stage={phase}>
			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields */}
			<div
				ref={stage}
				className={styles.stage}
				role="group"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys slide the picked ink from here
				tabIndex={0}
				aria-label={
					picked
						? `Sheet. The arrow keys slide ${nameOfPattern(picked.pattern).toLowerCase()}`
						: "Sheet"
				}
				style={{ cursor } as CSSProperties}
				data-dragging={isDragging ?? undefined}
				onPointerDown={(event) => press(event)}
				onPointerMove={move}
				onPointerUp={(event) => release(event)}
				onPointerCancel={(event) => release(event, true)}
				onPointerLeave={() => setIsOverInk(false)}
			>
				<div
					className={styles.sheet}
					style={
						{
							transformOrigin: `${left + sheet.width / 2}px ${top + sheet.height / 2}px`,
							"--hung": Math.min(HUNG, HUNG_FRAMED / (1 + outside)),
						} as CSSProperties
					}
				>
					<div className={styles.frame} style={{ left, top, ...sheet }}>
						{frames
							.map(({ id, color, to }) => (
								<div
									key={id}
									style={{ inset: (-to * sheet.width) / print.width, background: color }}
								/>
							))
							.reverse()}
					</div>

					<canvas ref={canvas} className={styles.canvas} />
				</div>

				{box && picked && isOnTable && room.width > 0 && (
					<div
						className={styles.plate}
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

			<div className={styles.line} data-zoomed={!isFitted || undefined} inert={!isOnTable}>
				<p className={styles.hint}>{hintOf(isDragging, inHand)}</p>

				<ZoomControls
					zoom={zoom}
					levels={ZOOMS}
					fitLabel="Fit print"
					isFitted={isFitted}
					onFit={fit}
					onZoomTo={zoomTo}
					onZoomIn={zoomIn}
					onZoomOut={zoomOut}
				/>
			</div>
		</div>
	);
};
