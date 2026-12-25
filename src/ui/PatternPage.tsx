import { formatForDisplay, useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import {
	type CSSProperties,
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { buildDisplayList, type IDisplayList } from "#/doc/displayList";
import { allPlacedOf } from "#/doc/finishSettings";
import { unfinishedMarginOf } from "#/doc/finishSheet";
import { newDocOf } from "#/doc/makers";
import { cropOf, whyNoCrop } from "#/doc/patternCrop";
import {
	motionAfterThrow,
	type TPatternMotion,
	withMovingSkyKept,
	withSettingsEdit,
} from "#/doc/patternMotion";
import { type IPlacedList, pickedIn } from "#/doc/patternOwnSettings";
import { addressOfKind } from "#/doc/patternPages";
import { isRepeating } from "#/doc/patternRepeats";
import {
	boxInsideMargin,
	DEFAULT_PATTERN,
	makePattern,
	PATTERN_KINDS,
	patternKindOf,
	variantOf,
} from "#/doc/patterns";
import type { TDoc } from "#/doc/schema";
import { addressOfExample } from "#/editor/exampleLinks";
import { firstPattern } from "#/editor/firstPatterns";
import { kindOfPicture } from "#/editor/kindShowcase";
import {
	readPatternView,
	readShowsHandles,
	rememberPatternView,
	rememberShowsHandles,
	type TPatternView,
} from "#/editor/patternChoices";
import { straightTileOf } from "#/editor/patternCss";
import { exampleInHand, PATTERN_EXAMPLES } from "#/editor/patternExamples";
import {
	DEFAULT_GRID,
	docOfPicture,
	fullTileOf,
	gridTilesOf,
	type IPatternPicture,
	MOST_GRID_SIDE,
	MOST_PICTURE_SIDE,
	patternFromLink,
	patternToLink,
	pictureAcross,
	remixedGrid,
	shuffledGrid,
	tileAloneOf,
	tileSettingsOf,
	wholeSizeOf,
} from "#/editor/patternLink";
import { readSettingsMode, type TPatternSettings } from "#/editor/patterns";
import {
	lastPatternLink,
	openOnArrival,
	readKeptSoon,
	rememberPatternPage,
} from "#/editor/persistence";
import {
	historyFor,
	type IPictureHistory,
	nearStepsOf,
	pageHistory,
	startHistory,
} from "#/editor/pictureHistory";
import { type IPinchStart, pinchedTo, spanOf } from "#/editor/pinch";
import { fetchSharedPattern, patternShare, patternSourceOf, ShareError } from "#/editor/shares";
import { type ITabSteps, readTabSteps, tabStepsKeeper } from "#/editor/tabSteps";
import { notify } from "#/editor/toasts";
import { unlessTyping } from "#/editor/typing";
import { APP_NAME } from "#/lib/app";
import { downloadBlob, fileNameOf } from "#/lib/download";
import type { TVec } from "#/lib/math";
import { SHARE_KINDS } from "#/lib/shares";
import { copyAsCss } from "#/render/copyCss";
import { copyAsPng } from "#/render/copyPng";
import { drawDisplayList, newStillRuns, renderToCanvas } from "#/render/drawCanvas";
import type { TWantedExport } from "#/render/exportFormat";
import { exportDoc, fitsInCanvas } from "#/render/exports";
import type { IPatternLoop } from "#/render/patternLoop";
import { newPictureFollower } from "#/render/pictureFollower";
import { isHeavy } from "#/render/pictureList";
import { drawRested, type IPlacing, newRestedDrawing, putMoved } from "#/render/restedDrawing";
import { drawTiled, type IKeptTile, type ITiling, wholeTile } from "#/render/tiledPicture";
import { canvasTokens } from "#/render/tokens";
import { usePainter } from "#/render/usePainter";
import { pictureOfList, usePatternList } from "#/render/usePatternList";

import { AboutDialog } from "./AboutDialog";
import { BottomBar } from "./BottomBar";
import { CropBar, CropOverlay, cropInWords, cropRoomAround, type ICropping } from "./CropOverlay";
import { ExportDocDialog } from "./ExportDialog";
import {
	Button,
	ColorField,
	Hint,
	IconButton,
	Menu,
	MenuCheckboxItem,
	MenuItem,
	MenuPopup,
	MenuSeparator,
	MenuTrigger,
	Popover,
	pressWithoutFocus,
	ResizeHandle,
	Section,
	Segmented,
	SegmentedField,
	SelectField,
	SliderField,
	SplitButton,
	Toaster,
	Tooltip,
	TooltipProvider,
	Unseen,
	useArrows,
	useDialogInFront,
	useDone,
	VectorField,
	ZoomControls,
} from "./kit";
import { LinkScreen } from "./LinkScreen";
import { PageSwitch } from "./PageSwitch";
import { type IPatternGripsProps, PatternGrips } from "./PatternGrips";
import {
	Finishes,
	type IPatternMoves,
	type IPicturePlaces,
	PatternSettings,
	SettingsShown,
	Throws,
} from "./PatternSettings";
import { PatternVariations } from "./PatternVariations";
import { type IPlacingOnPicture, PlaceHandles, PlacingBar, shareInPicture } from "./PlaceHandles";
import { ShareDialog } from "./ShareDialog";
import { SupportLink, SupportMenuItem } from "./SupportLink";
import { type ITilesLook, useTilesLook } from "./TilesLook";
import { TopBar } from "./TopBar";
import { type IUndoButtonsProps, UndoButtons } from "./UndoButtons";
import { useFoldsToFit } from "./useFoldsToFit";
import { useMediaQuery, useNarrowLayout, useStackedLayout, useTinyLayout } from "./useMediaQuery";
import { usePatternPlayback } from "./usePatternPlayback";
import { usePictureHistory } from "./usePictureHistory";
import { usePrintKey } from "./usePrintKey";
import { sharedByLinkWords, ViewNote } from "./ViewNote";
import { MOST_IN_RUN } from "./variationLayout";
import { zoomOfWheel } from "./wheel";

import styles from "./PatternPage.module.css";

/** The sizes a picture is offered in, by what it's for; no two are the same size. */
const SIZES = [
	{ value: "desktop", name: "Desktop", width: 1920, height: 1080 },
	{ value: "desktopLarge", name: "Large desktop", width: 2560, height: 1440 },
	{ value: "fourK", name: "4K", width: 3840, height: 2160 },
	{ value: "ultrawide", name: "Ultrawide", width: 3440, height: 1440 },
	{ value: "laptop", name: "Laptop", width: 1440, height: 900 },
	{ value: "phone", name: "Phone", width: 1080, height: 1920 },
	{ value: "phoneTall", name: "Tall phone", width: 1290, height: 2796 },
	{ value: "tablet", name: "Tablet", width: 2048, height: 2732 },
	{ value: "square", name: "Square", width: 1080, height: 1080 },
	{ value: "post", name: "Portrait post", width: 1080, height: 1350 },
	{ value: "banner", name: "Banner", width: 1500, height: 500 },
	{ value: "tileSmall", name: "Small tile", width: 256, height: 256 },
	{ value: "tile", name: "Tile", width: 512, height: 512 },
	{ value: "tileLarge", name: "Large tile", width: 1024, height: 1024 },
] as const;

const SIZE_OPTIONS = [
	...SIZES.map(({ value, name, width, height }) => ({
		value: value as string,
		label: `${name} · ${width} × ${height}`,
	})),
	{ value: "custom", label: "Custom" },
];

/** The PNG sizes offered in the Export menu, as many times the picture's own. */
const PNG_SCALES = [1, 2, 4];

/** The picture is never drawn on screen with more pixels than this: a preview, not the export. */
const MOST_PREVIEW_PIXELS = 12_000_000;

const SIZE_OWNERS = [
	{ value: "whole", label: "Whole grid" },
	{ value: "each", label: "Each pattern" },
];

/** What the picture shows: the one pattern, that among variations to choose from, or a grid. */
const LAYOUTS: { value: TPatternView | "grid"; label: string }[] = [
	{ value: "one", label: "One" },
	{ value: "variations", label: "Variations" },
	{ value: "grid", label: "Grid" },
];

/** The settings column's width, which is dragged at its edge and kept in this browser. */
// The column keeps its scrollbar's room on both sides, which these allow for.
const SIDE_WIDTHS = { min: 312, max: 572, start: 352 };
const SIDE_WIDTH_KEY = `${APP_NAME.toLowerCase()}:patternsPanelWidth`;

const keptSideWidth = () => {
	try {
		const kept = Number(window.localStorage.getItem(SIDE_WIDTH_KEY));
		return kept >= SIDE_WIDTHS.min && kept <= SIDE_WIDTHS.max ? kept : SIDE_WIDTHS.start;
	} catch {
		return SIDE_WIDTHS.start;
	}
};

const BACK_TO_LINK_ABOUT = "Puts the pattern back as the link you opened had it.";

interface IOpening {
	/** The pattern in hand and the steps to it: what was in hand before is an undo back. */
	history: IPictureHistory;
	/** The pattern a link opened just now holds. */
	fromLink: IPatternPicture | null;
	/** The pattern as the link had it, whenever it was opened here, kept for Back to link. */
	linked: IPatternPicture | null;
	/** Where the playhead begins, in seconds: where the page it was picked on showed it. */
	startsAt: number;
}

/**
 * What the page opens with: the pattern a link it was opened by holds (someone's shared
 * pattern, which this browser then keeps), else what this tab had in hand, else the one this
 * browser showed last, else, on a first visit, one of those picked for it.
 */
const openingOf = (): IOpening => {
	const fallback = {
		settings: firstPattern(),
		grid: DEFAULT_GRID,
		width: SIZES[0].width,
		height: SIZES[0].height,
	};
	const fromLink = patternFromLink(window.location.hash, fallback);
	const inTab: ITabSteps | null = pageHistory.history
		? { history: pageHistory.history, linked: pageHistory.linked }
		: readTabSteps(fallback);
	const last = inTab ? null : patternFromLink(lastPatternLink(), fallback);
	const history = inTab?.history ?? (last && startHistory(last));
	if (fromLink) {
		// One picked on another page of the site is no link to go back to: undo has all there was.
		const { isOfferedPattern, opensAt = 0 } = window.history.state ?? {};
		const isLink = !isOfferedPattern;
		return {
			history: historyFor(fromLink, { history }),
			fromLink,
			linked: isLink ? fromLink : null,
			startsAt: opensAt * (fromLink.motion?.duration ?? 0),
		};
	}
	return {
		history: history ?? startHistory(fallback),
		fromLink,
		linked: inTab?.linked ?? null,
		startsAt: 0,
	};
};

/**
 * A tile as last made: what it was made from, its shapes as a list to draw, and a drawing of
 * that list at some scale, which is what's put on the canvas while anything moves.
 */
interface IDrawnTile {
	key: string;
	list: IDisplayList;
	canvas: HTMLCanvasElement;
	scale: number;
}

/** How long the grid rests before its tiles are drawn anew, and how long a frame gives to it. */
const GRID_REST_MS = 90;
const FRAME_BUDGET_MS = 10;

/**
 * Draws a grid on the canvas without holding the page up. At once, every tile from its kept
 * drawing, stretched over where it is now, so zooming and dragging cost a few pictures a frame.
 * Then, once things have rested, a few tiles to a frame: a tile whose settings changed is made
 * again, a kept drawing too coarse for this zoom is drawn again (in steps of twice the size, and
 * no finer than `MOST_PREVIEW_PIXELS` allows the whole picture), and past that the tiles in
 * view are drawn from their shapes, so they're sharp however close. A tile's pattern is made
 * for its own size in the picture, never for the zoom, so it's the same pattern at every zoom.
 * Gives back what stops it.
 */
const drawGrid = (
	shown: HTMLCanvasElement,
	picture: IPatternPicture,
	placing: IPlacing,
	drawn: Map<number, IDrawnTile>,
) => {
	const ctx = shown.getContext("2d");
	if (!ctx) {
		return () => {};
	}
	const whole = wholeSizeOf(picture);
	const { scale } = placing;
	const finest = Math.sqrt(MOST_PREVIEW_PIXELS / (whole.width * whole.height));
	const keptScale = Math.min(2 ** Math.ceil(Math.log2(scale)), finest);
	const tiles = gridTilesOf(picture);
	const place = ({ box }: (typeof tiles)[number]) => ({
		x: placing.x + Math.round(box.minX * scale),
		y: placing.y + Math.round(box.minY * scale),
		width: Math.max(Math.round((box.maxX - box.minX) * scale), 1),
		height: Math.max(Math.round((box.maxY - box.minY) * scale), 1),
	});
	const isInView = ({ x, y, width, height }: ReturnType<typeof place>) =>
		x < shown.width && y < shown.height && x + width > 0 && y + height > 0;
	const keyOf = ({ box, ...settings }: (typeof tiles)[number]) =>
		JSON.stringify([settings, box.maxX - box.minX, box.maxY - box.minY]);
	/** The tile from its kept drawing, or from its shapes when that's asked for. */
	const paint = (index: number, fromShapes = false) => {
		const last = drawn.get(index);
		const at = place(tiles[index]);
		if (!last || !isInView(at)) {
			return;
		}
		if (!fromShapes) {
			ctx.drawImage(last.canvas, at.x, at.y, at.width, at.height);
			return;
		}
		const { list } = last;
		drawDisplayList(ctx, list, [at.width / list.width, 0, 0, at.height / list.height, at.x, at.y], {
			clipsToArtboard: true,
		});
	};
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.clearRect(0, 0, shown.width, shown.height);
	ctx.fillStyle = picture.grid.backgroundColor;
	ctx.fillRect(placing.x, placing.y, whole.width * scale, whole.height * scale);
	// What's left for after the rest: each a tile and what to do to it.
	const waiting: (() => void)[] = [];
	tiles.forEach((tile, index) => {
		paint(index);
		const last = drawn.get(index);
		const key = keyOf(tile);
		if (last?.key !== key) {
			waiting.push(() => {
				const width = tile.box.maxX - tile.box.minX;
				const height = tile.box.maxY - tile.box.minY;
				const box = { minX: 0, minY: 0, maxX: width, maxY: height };
				const list = buildDisplayList(
					newDocOf({ width, height, ...makePattern({ ...tile, box, finishes: [] }) }),
					0,
				);
				drawn.set(index, { key, list, canvas: renderToCanvas(list, keptScale), scale: keptScale });
				paint(index);
			});
		} else if (last.scale < keptScale) {
			waiting.push(() => {
				drawn.set(index, {
					...last,
					canvas: renderToCanvas(last.list, keptScale),
					scale: keptScale,
				});
				paint(index);
			});
		}
		if (scale > keptScale * 1.01 && isInView(place(tile))) {
			waiting.push(() => paint(index, true));
		}
	});
	let frame = 0;
	const drawSome = () => {
		const start = performance.now();
		while (waiting.length > 0 && performance.now() - start < FRAME_BUDGET_MS) {
			waiting.shift()?.();
		}
		if (waiting.length > 0) {
			frame = requestAnimationFrame(drawSome);
		}
	};
	const rest = window.setTimeout(drawSome, drawn.size === 0 ? 0 : GRID_REST_MS);
	return () => {
		window.clearTimeout(rest);
		cancelAnimationFrame(frame);
	};
};

/** The zooms offered by name, and how far the picture can be zoomed at all. */
const ZOOMS = [0.25, 0.5, 1, 2, 4, 8];
const ZOOM_RANGE = { min: 0.05, max: 32 };

/** How much one press of Zoom in or Zoom out changes the zoom. */
const ZOOM_STEP = 1.25;

/** How far one press of an arrow key moves the picture, in px; with Shift, ten times as far. */
const VIEW_STEP = 24;

/** How far the pointer travels, in px, before a press on the picture is a drag and not a click. */
const DRAG_START = 3;

/** Of a picture dragged away, this much stays in view, in px. */
const KEPT_IN_VIEW = 48;

/**
 * How the picture is looked at: its zoom (screen px to one of its own, or null to fit the room)
 * and how far its middle is from the room's, in px.
 */
interface IPictureView {
	zoom: number | null;
	x: number;
	y: number;
}

const FITTED: IPictureView = { zoom: null, x: 0, y: 0 };

/** The picture in the room it's given, zoomed and dragged about, redrawn as the pattern changes. */
interface IPreviewProps {
	picture: IPatternPicture;
	/** The tile of a grid being worked on, which is outlined. */
	pickedTile: number | null;
	/** A click on a grid: the tile under it, or null between tiles. */
	onPickTile?: (index: number | null) => void;
	/** What's said and set about the picture itself, at the left of the line under it. */
	controls: ReactNode;
	/** Play and the playhead, after them, for a pattern that moves. */
	player?: ReactNode;
	/** It moves: its loop, whose frames are made in turn and kept (`usePatternList()`). */
	loop?: IPatternLoop;
	isPlaying: boolean;
	/** Something is open over it, as the export dialog: no more of its loop is made meanwhile. */
	isHeld: boolean;
	/** Hotspots or orbs are placed on it: a click adds one, and each has a handle. */
	placing?: IPlacingOnPicture;
	/** The pattern (or a grid's picked tile) can be taken hold of on it, and what a drag there changes. */
	grips?: Pick<IPatternGripsProps, "settings" | "onChange" | "onHold" | "onPick">;
	/** The pattern (or a grid's picked tile) is being cropped, which is all that's done meanwhile. */
	cropping?: ICropping;
	/** Where the pattern has handles: whether they show, which is set in the zoom's menu. */
	handles?: { areShown: boolean; onChange: (areShown: boolean) => void };
	/** It's a tile that repeats: how many of its copies are looked at. */
	tiles?: ITilesLook;
}

const Preview = ({
	picture,
	pickedTile,
	onPickTile,
	controls,
	player,
	loop,
	isPlaying,
	isHeld,
	placing,
	grips,
	cropping,
	handles,
	tiles: tilesLook,
}: IPreviewProps) => {
	const stage = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const drawnTiles = useRef(new Map<number, IDrawnTile>());
	const keptTile = useRef<IKeptTile | null>(null);
	const stillRuns = useRef(newStillRuns());
	const rested = useRef(newRestedDrawing());
	const drag = useRef<{ fromX: number; fromY: number; view: IPictureView; moved: boolean } | null>(
		null,
	);
	/** The fingers on the picture, where each is in the room. */
	const fingers = useRef(new Map<number, TVec>());
	/** Two fingers: as they were, and where the picture was, when the second landed. */
	const pinch = useRef<IPinchStart | null>(null);
	const [room, setRoom] = useState({ width: 0, height: 0 });
	const [lookedFrom, setView] = useState(FITTED);
	const own = wholeSizeOf(picture);
	// A tile with its copies is looked at as one picture of three by three, or as one without end.
	const copies = tilesLook && tilesLook.shown !== "one" ? tilesLook : null;
	const isEndless = copies?.shown === "fill";
	const isNine = copies !== null && !isEndless;
	const whole = isNine ? { width: own.width * 3, height: own.height * 3 } : own;
	const margin = room.width < 600 ? 10 : 24;
	const fit = Math.max(
		isEndless
			? // Two each way at least, and never larger than it is.
				Math.min(room.width / own.width / 2, room.height / own.height / 2, 1)
			: Math.min(
					(room.width - margin * 2) / whole.width,
					(room.height - margin * 2) / whole.height,
				),
		0.001,
	);
	const isGrid = picture.grid.enabled;
	const tiles = isGrid ? gridTilesOf(picture) : [];
	const pickedPattern = pickedTile === null ? undefined : tiles[pickedTile];
	const picked = pickedPattern?.box;
	/** While it's cropped, the picture (or the tile) is seen whole with room round it; then as before. */
	const viewToCrop = (): IPictureView => {
		const box = picked ?? { minX: 0, minY: 0, maxX: whole.width, maxY: whole.height };
		const around = cropRoomAround(room);
		const at = Math.max(
			Math.min(
				(room.width - around * 2) / (box.maxX - box.minX),
				(room.height - around * 2) / (box.maxY - box.minY),
			),
			0.001,
		);
		return {
			zoom: at,
			x: ((whole.width - box.minX - box.maxX) / 2) * at,
			y: ((whole.height - box.minY - box.maxY) / 2) * at,
		};
	};
	const view = cropping ? viewToCrop() : lookedFrom;
	const zoom = view.zoom ?? fit;
	const shownWidth = whole.width * zoom;
	const shownHeight = whole.height * zoom;
	const left = Math.round(room.width / 2 + view.x - shownWidth / 2);
	const top = Math.round(room.height / 2 + view.y - shownHeight / 2);
	/** The view at this zoom with the picture kept partly in the room. */
	const held = (next: IPictureView): IPictureView => {
		const at = next.zoom ?? fit;
		if (isEndless) {
			// Two tiles on it's the same again, however they're laid.
			return {
				zoom: next.zoom,
				x: next.x % (own.width * at * 2),
				y: next.y % (own.height * at * 2),
			};
		}
		const farX = Math.max((whole.width * at + room.width) / 2 - KEPT_IN_VIEW, 0);
		const farY = Math.max((whole.height * at + room.height) / 2 - KEPT_IN_VIEW, 0);
		return {
			zoom: next.zoom,
			x: Math.min(Math.max(next.x, -farX), farX),
			y: Math.min(Math.max(next.y, -farY), farY),
		};
	};
	/** Zooms by `factor`, the place of the picture under this point of the room staying put. */
	const zoomAt = (point: { x: number; y: number }, factor: number) => {
		const next = Math.min(Math.max(zoom * factor, ZOOM_RANGE.min), ZOOM_RANGE.max);
		const fromMiddleX = point.x - room.width / 2;
		const fromMiddleY = point.y - room.height / 2;
		setView(
			held({
				zoom: next,
				x: fromMiddleX - (fromMiddleX - view.x) * (next / zoom),
				y: fromMiddleY - (fromMiddleY - view.y) * (next / zoom),
			}),
		);
	};
	const zoomTo = (level: number) => zoomAt({ x: room.width / 2, y: room.height / 2 }, level / zoom);
	// The handlers below are read through this by listeners set up once.
	const latest = useRef({ zoomAt, held, view });
	latest.current = { zoomAt, held, view };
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
		// As on the editor's canvas: the wheel zooms towards the pointer, two fingers pan, a pinch zooms.
		const onWheel = (event: WheelEvent) => {
			event.preventDefault();
			const box = element.getBoundingClientRect();
			const at = { x: event.clientX - box.left, y: event.clientY - box.top };
			const { zoomAt: zoomNow, held: holdNow, view: viewNow } = latest.current;
			const { factor, by } = zoomOfWheel(event);
			if (factor === null) {
				setView(holdNow({ ...viewNow, x: viewNow.x - by[0], y: viewNow.y - by[1] }));
			} else {
				zoomNow(at, factor);
			}
		};
		element.addEventListener("wheel", onWheel, { passive: false });
		return () => {
			observer.disconnect();
			element.removeEventListener("wheel", onWheel);
		};
	}, []);
	useHotkeys(
		[
			{
				hotkey: "Mod+0",
				callback: () => setView(FITTED),
				options: { meta: { name: "Fit picture" } },
			},
			{ hotkey: "Mod+1", callback: () => zoomTo(1), options: { meta: { name: "Actual size" } } },
			{
				hotkey: "Mod+=",
				callback: () => zoomTo(zoom * ZOOM_STEP),
				options: { meta: { name: "Zoom in" } },
			},
			{
				hotkey: "Mod+-",
				callback: () => zoomTo(zoom / ZOOM_STEP),
				options: { meta: { name: "Zoom out" } },
			},
		],
		// They zoom the pattern then (`CropOverlay`).
		{ enabled: !cropping },
	);
	useArrows(canvas, {
		name: "Move view",
		onMove: (dx, dy) =>
			setView(held({ zoom, x: view.x - dx * VIEW_STEP, y: view.y - dy * VIEW_STEP })),
	});
	// Another number of tiles is another picture: seen whole first.
	const tilesShown = tilesLook?.shown;
	useEffect(() => setView(FITTED), [tilesShown]);
	// Each copy on whole pixels of the screen, so the picture of nine is a hair off its size.
	const sharpness = window.devicePixelRatio;
	const tile = copies && wholeTile(own, zoom * sharpness, copies.layout);
	const tileX = tile && Math.round((room.width / 2 + view.x) * sharpness - tile.width / 2);
	const tileY = tile && Math.round((room.height / 2 + view.y) * sharpness - tile.height / 2);
	const frame =
		tile && tileX !== null && tileY !== null
			? {
					left: (tileX - tile.width) / sharpness,
					top: (tileY - tile.height) / sharpness,
					width: (tile.width * 3) / sharpness,
					height: (tile.height * 3) / sharpness,
				}
			: { left, top, width: Math.round(shownWidth), height: Math.round(shownHeight) };
	// One pattern is drawn from its shapes each time, so it's sharp however close.
	// What would take the page long to draw (finishes, a fine weave) is drawn by a worker, and the
	// page only puts it where it goes; a loop that plays is drawn here, from the lists it's kept as.
	const isFinished = picture.settings.finishes.length > 0;
	const painter = usePainter();
	const canPaint = painter.canPaint && !copies && !isPlaying;
	const list = usePatternList(picture, loop, {
		isIdle: canPaint && !loop && (isFinished || painter.isHeavy),
		rests: isHeld,
	});
	const isListHeavy = useMemo(() => list !== null && isHeavy(list), [list]);
	const isPlainGrid = isGrid && !isFinished;
	const isPainted =
		canPaint && (isFinished || isListHeavy || (!isPlainGrid && (!list || painter.isHeavy)));
	// All of that's in the list, which comes a moment after the picture: going by the picture too,
	// each frame of a loop would be drawn twice, first as the frame before.
	const drawnFrom = isGrid || copies || isPainted ? picture : null;
	useLayoutEffect(() => {
		const shown = canvas.current;
		const ctx = shown?.getContext("2d");
		if (!shown || !ctx || room.width < 1 || room.height < 1) {
			return;
		}
		const width = Math.round(room.width * sharpness);
		const height = Math.round(room.height * sharpness);
		if (shown.width !== width || shown.height !== height) {
			shown.width = width;
			shown.height = height;
		}
		const placing = {
			x: Math.round(left * sharpness),
			y: Math.round(top * sharpness),
			scale: zoom * sharpness,
		};
		if (isPainted) {
			// The canvas doesn't show what was drawn there last any more.
			rested.current.list = null;
			const { width: wide, height: high } = whole;
			const painted = painter.paintedNow();
			const fits = painted?.width === wide && painted.height === high;
			// Until the first is there: a grid's tiles as they are, or whatever was there before.
			const stopTiles =
				isGrid && !fits ? drawGrid(shown, picture, placing, drawnTiles.current) : undefined;
			if (fits) {
				putMoved(ctx, [painted.whole, painted.window], placing);
			}
			const stopAsking = painter.ask({
				picture,
				whole: { width: wide, height: high },
				width,
				height,
				placing,
			});
			return () => {
				stopTiles?.();
				stopAsking();
			};
		}
		if (!list && !isGrid) {
			// Its first frame is on its way: what's there stays until then, where the view has it.
			const painted = painter.paintedNow();
			if (painted?.width === whole.width && painted.height === whole.height) {
				putMoved(ctx, [painted.whole, painted.window], placing);
			}
			return;
		}
		painter.forget();
		if (list && isFinished && !copies) {
			return drawRested(shown, list, placing, rested.current);
		}
		rested.current.list = null;
		if (!list) {
			return drawGrid(shown, picture, placing, drawnTiles.current);
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, width, height);
		if (copies && tile && tileX !== null && tileY !== null) {
			const { text, bg } = canvasTokens();
			const tiling: ITiling = {
				...tile,
				x: tileX,
				y: tileY,
				layout: copies.layout,
				sharpness,
				...(isNine && {
					within: {
						x: tileX - tile.width,
						y: tileY - tile.height,
						width: tile.width * 3,
						height: tile.height * 3,
					},
				}),
				...(copies.showsEdges && { edgeColors: [bg, text] }),
			};
			keptTile.current = drawTiled(ctx, list, tiling, keptTile.current);
			return;
		}
		drawDisplayList(ctx, list, [placing.scale, 0, 0, placing.scale, placing.x, placing.y], {
			clipsToArtboard: true,
			...(loop && { stillRuns: stillRuns.current }),
		});
	}, [
		drawnFrom,
		list,
		isPainted,
		painter.count,
		zoom,
		left,
		top,
		room,
		tilesShown,
		copies?.layout,
		copies?.showsEdges,
	]);
	// Dragged on the picture, a pattern that takes long to draw is moved as it was last meanwhile.
	// After every drawing, and after each change that has none yet.
	const follower = useRef(newPictureFollower());
	const [isGripped, setIsGripped] = useState(false);
	useLayoutEffect(() => {
		const shown = canvas.current;
		const drawn = isPainted ? painter.paintedNow()?.picture : list && pictureOfList(list);
		if (!(isGripped || cropping) || !shown || !drawn || loop || isGrid || copies) {
			follower.current.stop();
			return;
		}
		follower.current.follow({
			canvas: shown,
			picture,
			drawn,
			whole,
			placing: {
				x: Math.round(left * sharpness),
				y: Math.round(top * sharpness),
				scale: zoom * sharpness,
			},
		});
	});
	// The pattern that's taken hold of: the one there is, a grid's picked tile, or the tile in the
	// middle of its copies.
	const gripSize = picked
		? { width: picked.maxX - picked.minX, height: picked.maxY - picked.minY }
		: own;
	const gripArea = picked
		? {
				left: frame.left + picked.minX * zoom,
				top: frame.top + picked.minY * zoom,
				width: gripSize.width * zoom,
				height: gripSize.height * zoom,
			}
		: isGrid
			? null
			: copies
				? {
						left: frame.left + frame.width / 3,
						top: frame.top + frame.height / 3,
						width: frame.width / 3,
						height: frame.height / 3,
					}
				: frame;
	/** What's inside the pattern's margin, which it's cropped to, and where that's shown. */
	const cropRoom = useMemo(() => {
		const { width, height } = gripSize;
		const margin = (picked ? tiles[pickedTile ?? 0] : picture.settings).margin;
		const { box } = boxInsideMargin({ minX: 0, minY: 0, maxX: width, maxY: height }, margin);
		return { box, size: { width: box.maxX - box.minX, height: box.maxY - box.minY } };
	}, [gripSize.width, gripSize.height, picture, pickedTile]);
	/** The pattern that's cropped as a picture of its own: a tile is one, as large as it is there. */
	const patternToCrop = useMemo(() => {
		if (!pickedPattern) {
			return pictureAcross(picture.settings, own);
		}
		const { box: _place, ...settings } = pickedPattern;
		return pictureAcross({ ...settings, finishes: [] }, gripSize);
	}, [picture, pickedTile]);
	/**
	 * A finger lands on the picture, or on something over it. True where it's the only one; a second
	 * makes it a pinch, which zooms and moves the picture, whatever the first was on.
	 */
	const landFinger = (event: Pick<PointerEvent, "pointerId" | "clientX" | "clientY">) => {
		const shown = canvas.current;
		if (!shown) {
			return true;
		}
		const box = shown.getBoundingClientRect();
		fingers.current.set(event.pointerId, [event.clientX - box.left, event.clientY - box.top]);
		if (fingers.current.size === 1) {
			return true;
		}
		if (fingers.current.size === 2) {
			for (const id of fingers.current.keys()) {
				shown.setPointerCapture(id);
			}
			pinch.current = {
				...spanOf(fingers.current),
				zoom,
				offset: [room.width / 2 + view.x, room.height / 2 + view.y],
			};
			drag.current = null;
		}
		return false;
	};
	const isFitted = view.zoom === null && view.x === 0 && view.y === 0;
	// One stop for the whole grid, and the arrow keys from tile to tile: there can be a hundred.
	const tileButtons = useRef<HTMLDivElement>(null);
	const [tileReached, setTileReached] = useState(0);
	useArrows(tileButtons, {
		name: "Go to tile",
		enabled: isGrid,
		onMove: (dx, dy, { target }) => {
			const buttons = [...(tileButtons.current?.children ?? [])] as HTMLElement[];
			const at = buttons.indexOf(target as HTMLElement);
			const { columns, rows } = picture.grid;
			const column = Math.min(Math.max((at % columns) + dx, 0), columns - 1);
			const row = Math.min(Math.max(Math.floor(at / columns) + dy, 0), rows - 1);
			buttons[row * columns + column]?.focus();
		},
	});
	return (
		<div className={styles.preview}>
			{placing && <PlacingBar placing={placing} />}

			<div
				ref={stage}
				className={styles.stage}
				data-holds-canvas=""
				// Where each finger is, whatever it's on: heard before what it's on hears of it.
				onPointerMoveCapture={({ pointerId, clientX, clientY, currentTarget }) => {
					if (fingers.current.has(pointerId)) {
						const box = currentTarget.getBoundingClientRect();
						fingers.current.set(pointerId, [clientX - box.left, clientY - box.top]);
					}
				}}
				onPointerUpCapture={({ pointerId }) => fingers.current.delete(pointerId)}
				onPointerCancelCapture={({ pointerId }) => fingers.current.delete(pointerId)}
			>
				<canvas
					ref={canvas}
					className={styles.picture}
					role="img"
					tabIndex={0}
					onMouseDown={pressWithoutFocus}
					aria-description="The arrow keys move it."
					aria-label={
						isGrid ? "The patterns" : copies ? "The pattern's tile, repeated" : "The pattern"
					}
					data-picks={(isGrid && onPickTile !== undefined) || undefined}
					data-places={placing ? true : undefined}
					onPointerDown={(event) => {
						event.currentTarget.setPointerCapture(event.pointerId);
						if (event.pointerType === "touch" && !landFinger(event)) {
							return;
						}
						drag.current = { fromX: event.clientX, fromY: event.clientY, view, moved: false };
					}}
					onPointerMove={(event) => {
						const pinched = pinch.current;
						if (pinched) {
							if (fingers.current.size >= 2 && fingers.current.has(event.pointerId)) {
								// Placed by the picture's middle, which is what the view's x and y move.
								const { zoom: next, offset } = pinchedTo(pinched, fingers.current, ZOOM_RANGE);
								setView(
									held({
										zoom: next,
										x: offset[0] - room.width / 2,
										y: offset[1] - room.height / 2,
									}),
								);
							}
							return;
						}
						const grabbed = drag.current;
						if (!grabbed) {
							return;
						}
						const dx = event.clientX - grabbed.fromX;
						const dy = event.clientY - grabbed.fromY;
						if (!grabbed.moved && Math.hypot(dx, dy) < DRAG_START) {
							return;
						}
						grabbed.moved = true;
						setView(held({ zoom, x: grabbed.view.x + dx, y: grabbed.view.y + dy }));
					}}
					onPointerUp={(event) => {
						// What's left of a pinch, until every finger is off, is neither a drag nor a pick.
						if (pinch.current) {
							if (fingers.current.size === 0) {
								pinch.current = null;
							}
							drag.current = null;
							return;
						}
						const wasDrag = drag.current?.moved;
						drag.current = null;
						if (wasDrag || (!isGrid && !placing)) {
							return;
						}
						const bounds = event.currentTarget.getBoundingClientRect();
						const x = (event.clientX - bounds.left - left) / zoom;
						const y = (event.clientY - bounds.top - top) / zoom;
						if (placing) {
							const at = shareInPicture(placing, whole, [x, y]);
							if (at) {
								placing.onAdd(...at);
							}
							return;
						}
						const index = tiles.findIndex(
							({ box }) => x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY,
						);
						onPickTile?.(index < 0 ? null : index);
					}}
					onPointerCancel={() => {
						if (fingers.current.size === 0) {
							pinch.current = null;
						}
						drag.current = null;
					}}
				/>

				<div className={styles.frame} data-endless={isEndless || undefined} style={frame}>
					{picked && (
						<div
							className={styles.picked}
							style={{
								left: `${(picked.minX / whole.width) * 100}%`,
								top: `${(picked.minY / whole.height) * 100}%`,
								width: `${((picked.maxX - picked.minX) / whole.width) * 100}%`,
								height: `${((picked.maxY - picked.minY) / whole.height) * 100}%`,
							}}
						/>
					)}

					{/* The pointer picks a tile on the picture itself; these are how the keyboard does. */}
					{isGrid && onPickTile && (
						<div ref={tileButtons}>
							{tiles.map(({ box, kind }, index) => (
								<button
									// biome-ignore lint/suspicious/noArrayIndexKey: a tile is its place in the grid.
									key={index}
									type="button"
									className={styles.tileButton}
									tabIndex={index === Math.min(tileReached, tiles.length - 1) ? 0 : -1}
									aria-label={`Tile ${index + 1}, ${patternKindOf(kind).name}`}
									aria-pressed={index === pickedTile}
									aria-description="The arrow keys go to the other tiles."
									style={{
										left: `${(box.minX / whole.width) * 100}%`,
										top: `${(box.minY / whole.height) * 100}%`,
										width: `${((box.maxX - box.minX) / whole.width) * 100}%`,
										height: `${((box.maxY - box.minY) / whole.height) * 100}%`,
									}}
									onFocus={() => setTileReached(index)}
									onClick={() => onPickTile(index === pickedTile ? null : index)}
								/>
							))}
						</div>
					)}

					{placing && <PlaceHandles placing={placing} width={whole.width} height={whole.height} />}
				</div>

				{grips && gripArea && !placing && !cropping && room.width > 0 && (
					<PatternGrips
						// Another tile is another pattern: nothing of how the last one lay is kept.
						key={pickedTile ?? "one"}
						{...grips}
						picture={gripSize}
						area={gripArea}
						room={room}
						onFinger={landFinger}
						onHold={(isHeldNow, isDropped) => {
							setIsGripped(isHeldNow);
							grips.onHold(isHeldNow, isDropped);
						}}
					/>
				)}

				{cropping && gripArea && room.width > 0 && (
					<CropOverlay
						cropping={cropping}
						picture={patternToCrop}
						room={room}
						whole={gripArea}
						size={cropRoom.size}
						frame={{
							left: gripArea.left + (cropRoom.box.minX * gripArea.width) / gripSize.width,
							top: gripArea.top + (cropRoom.box.minY * gripArea.height) / gripSize.height,
							width: (cropRoom.size.width * gripArea.width) / gripSize.width,
							height: (cropRoom.size.height * gripArea.height) / gripSize.height,
						}}
					/>
				)}
			</div>

			{cropping ? (
				<CropBar cropping={cropping} size={cropRoom.size} />
			) : (
				<BottomBar
					start={controls}
					middle={player}
					end={
						<ZoomControls
							zoom={zoom}
							levels={ZOOMS}
							onZoomTo={zoomTo}
							onZoomIn={() => zoomTo(zoom * ZOOM_STEP)}
							onZoomOut={() => zoomTo(zoom / ZOOM_STEP)}
							onFit={() => setView(FITTED)}
							isFitted={isFitted}
							fitLabel="Fit picture"
							more={
								handles && (
									<MenuCheckboxItem
										label="Show handles"
										checked={handles.areShown}
										onCheckedChange={handles.onChange}
									/>
								)
							}
						/>
					}
				/>
			)}
		</div>
	);
};

/**
 * The pattern generator as a page of its own: the settings beside a large picture, to save
 * as an image, send as a link or carry into the editor. For someone who wants a background
 * and nothing else.
 */
/** The grid's own settings, which its Reset puts back; its tiles' patterns are left as they are. */
const GRID_LAYOUT = ["columns", "rows", "gap", "backgroundColor"] as const;

/** A canvas only goes so large: the PNG sizes past that are greyed in the Export menu. */
const fitsInPng = (whole: { width: number; height: number }, scale: number) =>
	fitsInCanvas(whole.width * scale, whole.height * scale);

/** What a picture is called where it's listed or shown: the kind of pattern, or a grid. */
const isCropTrack = ({ property }: { property: string }) => property.startsWith("crop.");

/** A picture with its pattern (or a tile's) in it as another had it, whatever else has changed since. */
const withCropOf = (
	from: IPatternPicture,
	picture: IPatternPicture,
	tile: number | null,
): IPatternPicture => {
	const { settings, grid, motion } = picture;
	if (tile !== null) {
		const was = tileSettingsOf(from.grid, tile);
		const own = { ...tileSettingsOf(grid, tile), crop: was.crop };
		const { [tile]: _own, ...others } = grid.ownTiles;
		// One that was the grid's own throw is that again.
		const isThrown = !from.grid.ownTiles[tile] && JSON.stringify(own) === JSON.stringify(was);
		return {
			...picture,
			grid: { ...grid, ownTiles: isThrown ? others : { ...others, [tile]: own } },
		};
	}
	return {
		...picture,
		settings: { ...settings, crop: from.settings.crop },
		...(motion && {
			motion: {
				...motion,
				tracks: [
					...motion.tracks.filter((track) => !isCropTrack(track)),
					...(from.motion?.tracks.filter(isCropTrack) ?? []),
				],
			},
		}),
	};
};

const nameOfPicture = (picture: IPatternPicture) =>
	picture.grid.enabled
		? "Grid"
		: (PATTERN_KINDS.find((each) => each.id === picture.settings.kind)?.name ?? "Pattern");

interface IExportMenuProps {
	picture: IPatternPicture;
	/** What the file is called, where the pattern has a name of its own; its kind without one. */
	name?: string;
	/** The moment a still is of, for a pattern that moves: the playhead. */
	time?: number;
	/** Its icon alone, where the bar has no room for the word. */
	isCompact?: boolean;
	/** Holds the picture's playing while the dialog is open, so it takes nothing from an export. */
	onHold: (isHeld: boolean) => void;
}

/**
 * Export, a menu of PNG at one, two or four times the size, SVG, Copy as CSS and Copy as PNG, on
 * the patterns page and on a shared pattern's view alike. It turns while the picture is made and ticks once
 * it's saved or copied.
 */
const ExportMenu = ({ picture, name, time = 0, isCompact, onHold }: IExportMenuProps) => {
	const { isDone, markDone } = useDone();
	const [isMaking, setIsMaking] = useState(false);
	const whole = wholeSizeOf(picture);
	const moves = !picture.grid.enabled && (picture.motion?.tracks.length ?? 0) > 0;
	const docNow = () => ({ ...docOfPicture(picture), ...(name && { name }) });
	// Paper and a moving pattern's loop are picked in the editor's own dialog, made for them.
	const [exported, setExported] = useState<{ doc: TDoc; wants: TWantedExport } | null>(null);
	const openDialog = (wants: TWantedExport) => {
		onHold(true);
		setExported({ doc: docNow(), wants });
	};
	usePrintKey(useDialogInFront() === null ? () => openDialog("print") : null);
	const save = async (format: "png" | "svg", scale = 1, doc: TDoc = docNow()) => {
		setIsMaking(true);
		try {
			const blob = await exportDoc(doc, { format, scale, time });
			downloadBlob(blob, `${fileNameOf(doc.name)}.${format}`);
			markDone("export", `${format.toUpperCase()} saved`);
		} catch {
			notify(`Couldn't make the ${format.toUpperCase()}`, "Try a smaller size.", "error");
		}
		setIsMaking(false);
	};
	const copy = async (copying: Promise<boolean>) => {
		setIsMaking(true);
		if (await copying) {
			markDone("export");
		}
		setIsMaking(false);
	};
	// One that repeats is exported as its tile; laid half a tile on, a straight one is two of them.
	const { settings, grid } = picture;
	const repeats = !grid.enabled && isRepeating({ ...settings, variant: variantOf(settings) });
	const straight =
		repeats && settings.repeatLayout !== "straight"
			? {
					width: whole.width * (settings.repeatLayout === "halfDrop" ? 2 : 1),
					height: whole.height * (settings.repeatLayout === "brick" ? 2 : 1),
				}
			: null;
	return (
		<>
			<Menu>
				<MenuTrigger
					button={{ icon: "download", isDone: isDone("export"), isBusy: isMaking, isCompact }}
				>
					Export
				</MenuTrigger>

				<MenuPopup align="end">
					{PNG_SCALES.map((scale) => (
						<MenuItem
							key={scale}
							label={scale === 1 ? "PNG" : `PNG at ${scale}×`}
							description={
								fitsInPng(whole, scale)
									? `${repeats ? "One tile, " : ""}${whole.width * scale} × ${whole.height * scale} px`
									: "Larger than a browser can make"
							}
							disabled={!fitsInPng(whole, scale)}
							onClick={() => void save("png", scale)}
						/>
					))}

					<MenuSeparator />

					<MenuItem
						label="SVG"
						description={
							repeats ? "One tile, sharp at any size" : "Lines and shapes, sharp at any size"
						}
						onClick={() => void save("svg")}
					/>

					{straight && (
						<MenuItem
							label="PNG of a straight tile"
							description={
								fitsInPng(straight, 1)
									? `${straight.width} × ${straight.height} px, for what lays tiles in a grid`
									: "Larger than a browser can make"
							}
							disabled={!fitsInPng(straight, 1)}
							onClick={() =>
								void save("png", 1, {
									...straightTileOf(picture, time),
									name: name ?? nameOfPicture(picture),
								})
							}
						/>
					)}

					<MenuSeparator />

					<MenuItem
						label="Copy as CSS"
						description={
							repeats
								? "A background that repeats, to paste into a rule"
								: "A background, to paste into a rule"
						}
						onClick={() =>
							void copy(copyAsCss(picture, { name: name ?? nameOfPicture(picture), time }))
						}
					/>

					<MenuItem
						label="Copy as PNG"
						description={
							fitsInPng(whole, 1)
								? "To paste into a chat or another app"
								: "Larger than a browser can make"
						}
						disabled={!fitsInPng(whole, 1)}
						onClick={() => void copy(copyAsPng(docNow(), { time }))}
					/>

					<MenuSeparator />

					<MenuItem
						label="Print…"
						description="PDF, or your printer, on paper of any size"
						shortcut={formatForDisplay("Mod+P")}
						onClick={() => openDialog("print")}
					/>

					{/* Greyed while it's still: Motion, in the settings, makes it move. */}
					<MenuItem
						label="Export animation…"
						description={moves ? "GIF, video or animated SVG of the loop" : "Pick a motion first"}
						disabled={!moves}
						onClick={() => openDialog("animation")}
					/>

					<MenuSeparator />

					<SupportMenuItem />
				</MenuPopup>
			</Menu>

			{exported && (
				<ExportDocDialog
					doc={exported.doc}
					time={time}
					wants={exported.wants}
					onClose={() => {
						onHold(false);
						setExported(null);
					}}
				/>
			)}
		</>
	);
};

/** Copies an address on this site, and says so: it leaves nothing else to see, so its button ticks. */
const useCopiedAddress = () => {
	const { isDone, markDone } = useDone();
	const copyAddress = async (address: string, whatItOpens: string) => {
		try {
			await navigator.clipboard.writeText(`${window.location.origin}${address}`);
			markDone("link");
			notify("Link copied", whatItOpens);
		} catch {
			notify("Couldn't copy the link", "This browser didn't allow it.", "error");
		}
	};
	return { copyAddress, isCopied: isDone("link") };
};

/** Where a shared pattern's link stands while it's read. */
interface ISharedArrival {
	picture: IPatternPicture | null;
	expiresAt: string | null;
	secondsLeft: number | null;
	failure: string | null;
}

/**
 * A short link's pattern (`/p/<id>`), open to be looked at as a shared document is: the picture
 * alone under a bar with its name, a line on where it's from, and Close, Export and Edit a copy.
 * Nothing is kept in this browser until Edit a copy, which opens the patterns page on it as a long
 * link would (so Back to link brings it back); Close goes to the page as it was.
 */
const SharedPatternView = ({ id }: { id: string }) => {
	const navigate = useNavigate();
	const [arrival, setArrival] = useState<ISharedArrival>({
		picture: null,
		expiresAt: null,
		secondsLeft: null,
		failure: null,
	});
	useEffect(() => {
		let isCurrent = true;
		const fallback = {
			settings: DEFAULT_PATTERN,
			grid: DEFAULT_GRID,
			width: SIZES[0].width,
			height: SIZES[0].height,
		};
		fetchSharedPattern(id, fallback, (secondsLeft) => {
			if (isCurrent) {
				setArrival((was) => ({ ...was, secondsLeft }));
			}
		})
			.then(({ picture, expiresAt }) => {
				if (isCurrent) {
					setArrival({ picture, expiresAt, secondsLeft: null, failure: null });
				}
			})
			.catch((error) => {
				if (isCurrent) {
					setArrival({
						picture: null,
						expiresAt: null,
						secondsLeft: null,
						failure: error instanceof ShareError ? error.message : "Try again in a moment.",
					});
				}
			});
		return () => {
			isCurrent = false;
		};
	}, [id]);
	const close = () => void navigate({ to: "/patterns" });
	const { picture, expiresAt, secondsLeft, failure } = arrival;
	if (!picture) {
		return (
			<LinkScreen
				noun="pattern"
				secondsLeft={secondsLeft}
				failure={failure}
				goOnLabel="Go to patterns"
				onGoOn={close}
			/>
		);
	}
	return (
		<PatternView
			picture={picture}
			name={nameOfPicture(picture)}
			address={`/${SHARE_KINDS.pattern.address}/${id}`}
			note={`${sharedByLinkWords(expiresAt)} Not kept in this browser until you edit a copy.`}
			onClose={close}
			onEdit={() => void navigate({ to: "/patterns", hash: patternToLink(picture) })}
		/>
	);
};

interface IPatternViewProps {
	picture: IPatternPicture;
	name: string;
	/** What names a file of it, where that's its own name and not only its kind's. */
	fileName?: string;
	/** The link it was opened by, from the slash: what Copy link copies. */
	address: string;
	/** Where it's from, on the line under the bar. */
	note: ReactNode;
	/** At the end of that line: the ways on to others like it. */
	steps?: ReactNode;
	/** How many seconds into its loop it opens, still. */
	startsAt?: number;
	onClose: () => void;
	onEdit: () => void;
}

/**
 * One pattern alone, to be looked at: a short link's once it's read, or an example (`ExamplePage`).
 * Still until it's played, if it moves.
 */
export const PatternView = ({
	picture,
	name,
	fileName,
	address,
	note,
	steps,
	startsAt,
	onClose: close,
	onEdit: edit,
}: IPatternViewProps) => {
	// The bar gives way as the window narrows: its name goes to the line under it and the coffee
	// link loses its words, then the buttons do, then the app's name.
	const isNarrow = useNarrowLayout();
	const isSmall = useMediaQuery("(max-width: 600px)");
	const isTiny = useTinyLayout();
	const { copyAddress, isCopied } = useCopiedAddress();
	const whole = wholeSizeOf(picture);
	const { playhead, isHeld, setHeld, shownPicture, player, loop, isPlaying } = usePatternPlayback(
		picture,
		startsAt,
	);
	const { look, control } = useTilesLook(picture);
	return (
		<TooltipProvider>
			<div className={styles.viewPage}>
				<TopBar
					keepsName={!isTiny}
					linksToEditor
					narrow="ends"
					middle={!isNarrow && <span className={styles.viewName}>{name}</span>}
					trail={
						<>
							<SupportLink isCompact={isNarrow} />

							<Button variant="ghost" onClick={close}>
								Close
							</Button>

							<Button
								icon="link"
								isDone={isCopied}
								isCompact={isSmall}
								onClick={() => void copyAddress(address, "Anyone who opens it sees this pattern.")}
							>
								Copy link
							</Button>

							<ExportMenu
								picture={picture}
								name={fileName}
								time={playhead}
								isCompact={isSmall}
								onHold={setHeld}
							/>

							<Button variant="primary" icon="pen" onClick={edit}>
								Edit a copy
							</Button>
						</>
					}
				/>

				<ViewNote name={isNarrow ? name : undefined} steps={steps}>
					{note}
				</ViewNote>

				<main className={styles.viewMain}>
					<Preview
						picture={shownPicture}
						pickedTile={null}
						controls={
							<>
								<span className={styles.viewSize}>{`${whole.width} × ${whole.height}`}</span>

								{look && control}
							</>
						}
						player={player}
						loop={loop}
						isPlaying={isPlaying}
						isHeld={isHeld}
						tiles={look}
					/>
				</main>
			</div>

			<Toaster />
		</TooltipProvider>
	);
};

interface IPatternPageProps {
	/** A short link's id (`/p/<id>`): the page opens on the pattern it holds once it's read. */
	sharedId?: string;
}

export const PatternPage = ({ sharedId }: IPatternPageProps) =>
	sharedId ? <SharedPatternView id={sharedId} /> : <OwnPatternPage />;

/** The generator: the settings beside the picture, kept in this browser as it changes. */
const OwnPatternPage = () => {
	const navigate = useNavigate();
	const [opening] = useState(openingOf);
	const { picture, setPicture, undoneTo, redoneTo, undo, redo, past, future, stepBy, endCrop } =
		usePictureHistory(opening.history, pageHistory);
	// The pattern as a link opened in this tab had it, so changes can be taken back to it.
	const [linkedPicture, setLinkedPicture] = useState(opening.linked);
	const [isSharing, setIsSharing] = useState(false);
	const isTiny = useTinyLayout();
	const [isAboutOpen, setIsAboutOpen] = useState(false);
	const [pickedTile, setPickedTile] = useState<number | null>(null);
	const [keepsProportion, setKeepsProportion] = useState(false);
	// On a phone the actions fill a row of their own, so the coffee link is beside the name.
	const isNarrow = useStackedLayout();
	// Folded as far as it takes to fit: the coffee link and Back to link lose their words, then
	// Copy link and Export, and undo and redo move beside the throws, then the last button and
	// the app's name.
	const topBar = useRef<HTMLElement>(null);
	const folds = useFoldsToFit(topBar, 4, isNarrow ? "stacked" : "row");
	const hasUndoInColumn = isNarrow || folds >= 2;
	const [isCustom, setIsCustom] = useState(false);
	const about = (
		<IconButton icon="info" label={`About ${APP_NAME}`} onClick={() => setIsAboutOpen(true)} />
	);
	const [sideWidth, setSideWidth] = useState(keptSideWidth);
	const { settings, grid, width, height } = picture;
	// One pattern is looked at alone or among variations of it; one a link brought,
	// alone.
	const [view, setView] = useState<TPatternView>(opening.fromLink ? "one" : readPatternView);
	const showView = (next: TPatternView) => {
		setView(next);
		rememberPatternView(next);
	};
	const changeGrid = (patch: Partial<typeof grid>) =>
		setPicture({ ...picture, grid: { ...grid, ...patch } });
	// How one pattern moves, and where the playhead is: the settings column and the picture show
	// the settings as they are there. One a link brought is still until it's played.
	const {
		motion,
		playhead,
		setTime,
		setPlaying,
		isHeld,
		setHeld,
		shownSettings,
		shownPicture,
		player,
		loop,
		isPlaying,
	} = usePatternPlayback(picture, opening.startsAt);
	// A pattern that starts moving plays, so the choice shows at once; one that stops, stops. An
	// example put in hand is still, at its start, until someone plays it: it was picked for its
	// looks. A first keyframe set by hand moves nothing yet: the playhead stays where it is, to be
	// moved to where the next one goes.
	const followMotion = (next: TPatternMotion | undefined, startsOver = false) => {
		const moves = !!next && next.tracks.length > 0;
		const isFirstKey = !!next && next.tracks.every((track) => track.keys.length === 1);
		if (moves && !isFirstKey && motion.tracks.length === 0 && !startsOver) {
			setTime(0);
			setPlaying(true);
		}
		if (!moves || startsOver) {
			setPlaying(false);
			setTime(0);
		}
	};
	const patternMoves: IPatternMoves = {
		motion,
		base: settings,
		time: playhead,
		onChange: (next, base, startsOver) => {
			setPicture({ ...picture, motion: next, settings: base ?? picture.settings });
			followMotion(next, startsOver);
		},
		onHold: setHeld,
	};
	// What's undone or redone is a picture as it was, named by its own size again.
	const step = (to: IPatternPicture | undefined, take: () => void) => {
		if (to) {
			take();
			followMotion(to.motion);
			setIsCustom(false);
		}
	};
	const undoButtons: IUndoButtonsProps = {
		canUndo: !!undoneTo,
		canRedo: !!redoneTo,
		onUndo: () => step(undoneTo, undo),
		onRedo: () => step(redoneTo, redo),
	};
	const undoKey = unlessTyping(undoButtons.onUndo);
	const redoKey = unlessTyping(undoButtons.onRedo);
	useHotkeys(
		[
			{ hotkey: "Mod+Z", ...undoKey, options: { ...undoKey.options, meta: { name: "Undo" } } },
			{
				hotkey: "Mod+Shift+Z",
				...redoKey,
				options: { ...redoKey.options, meta: { name: "Redo" } },
			},
			{ hotkey: "Mod+Y", ...redoKey, options: { ...redoKey.options, meta: { name: "Redo" } } },
		],
		{ enabled: useDialogInFront() === null },
	);
	const changeSettings = (next: TPatternSettings) =>
		setPicture({
			...picture,
			...withSettingsEdit(settings, motion, shownSettings, next, playhead),
		});
	// What was in hand before, shown beside the variations to go back to by its picture.
	const { earlier, later } = useMemo(
		() => nearStepsOf({ past, picture, future }, MOST_IN_RUN),
		[past, picture, future],
	);
	// A variation taken is a throw like Remix: what moves the pattern is made again for it.
	const takeVariation = (taken: TPatternSettings) => {
		const next = withMovingSkyKept(motion, settings, taken);
		if (motion.tracks.length === 0) {
			setPicture({ ...picture, settings: next });
			return;
		}
		const moved = motionAfterThrow(motion, settings, next, true);
		setPicture({ ...picture, settings: next, motion: moved });
		followMotion(moved);
	};
	// Hotspots or orbs placed on the picture itself; it ends when another kind is picked, and with a throw or an example (`PatternSettings`).
	const [placingIn, setPlacingIn] = useState<IPlacedList["id"] | null>(null);
	const placedList = grid.enabled
		? undefined
		: allPlacedOf(shownSettings, picture).find((one) => one.id === placingIn);
	const [pickedPlaceIds, setPickedPlaceIds] = useState<IPicturePlaces["pickedIds"]>({});
	const pickPlace = (list: IPlacedList["id"], id: string) =>
		setPickedPlaceIds((ids) => ({ ...ids, [list]: id }));
	const [addingToPicture, setAddingToPicture] = useState<string | null>(null);
	useEffect(() => {
		setPlacingIn(null);
	}, [grid.enabled, settings.kind]);
	const pickedPlace =
		placedList && pickedIn(placedList.items, pickedPlaceIds[placedList.id] ?? null);
	// What a click adds: what was chosen for it, else another like the one picked.
	const adding = addingToPicture ?? pickedPlace?.addedAs ?? null;
	const placing: IPlacingOnPicture | undefined =
		placedList && view === "one"
			? {
					list: placedList,
					// Light falls on all of the picture, its margin too where it's filled.
					margin:
						placedList.id === "lamps" ? unfinishedMarginOf(shownSettings) : shownSettings.margin,
					crop: placedList.id === "lamps" ? null : cropOf(shownSettings),
					pickedId: pickedPlaceIds[placedList.id] ?? null,
					onPick: (id) => pickPlace(placedList.id, id),
					adding,
					onAddingChange: setAddingToPicture,
					onAdd: (x, y) => {
						if ((placedList.count ?? placedList.items.length) < placedList.most) {
							const { patch, id } = placedList.withAdded(
								{ x, y },
								adding ?? undefined,
								pickedPlace?.id,
							);
							changeSettings({ ...shownSettings, ...patch });
							pickPlace(placedList.id, id);
						}
					},
					onMove: (id, x, y) =>
						changeSettings({ ...shownSettings, ...placedList.withMoved(id, x, y) }),
					onRemove: (id) => changeSettings({ ...shownSettings, ...placedList.without(id) }),
					onTip: (id, size, tip) =>
						changeSettings({ ...shownSettings, ...placedList.withTip?.(id, size, tip) }),
					onEnd: (id, x, y) =>
						changeSettings({ ...shownSettings, ...placedList.withEndAt?.(id, x, y) }),
					onDone: () => setPlacingIn(null),
				}
			: undefined;
	const resizeSide = (next: number) => {
		setSideWidth(next);
		try {
			window.localStorage.setItem(SIDE_WIDTH_KEY, String(next));
		} catch {
			// A browser that keeps nothing still resizes for this visit.
		}
	};
	// The pattern in view is kept in this browser, so a later visit opens on it, and the address
	// stays clean: a link that brought one is taken off once it's applied.
	// Copy link makes the link to send.
	useEffect(() => {
		rememberPatternPage(patternToLink(picture));
		if (window.location.hash) {
			window.history.replaceState(window.history.state, "", window.location.pathname);
		}
	}, [picture]);
	// All the examples are opened once (`PatternExamples`), not each time the page is loaded again.
	useEffect(() => {
		if (window.history.state?.opensExamples) {
			const { opensExamples: _done, ...state } = window.history.state;
			window.history.replaceState(state, "", window.location.pathname);
		}
	}, []);
	// The steps to it are kept for the tab, so loading the page again comes back to them.
	const keeper = useRef<ReturnType<typeof tabStepsKeeper> | null>(null);
	useEffect(() => {
		const made = tabStepsKeeper();
		keeper.current = made;
		return made.stop;
	}, []);
	useEffect(() => {
		pageHistory.linked = linkedPicture;
		keeper.current?.soon();
	}, [past, picture, future, linkedPicture]);
	const kindInHand = kindOfPicture(picture);
	const kindName = kindInHand && patternKindOf(kindInHand).name;
	// An example just as it came has a page of its own.
	const example = useMemo(
		() => (kindInHand ? exampleInHand(PATTERN_EXAMPLES, settings, motion) : null),
		[kindInHand, settings, motion],
	);
	// The editor is a click away: what it opens on is read in the meantime.
	useEffect(() => {
		readKeptSoon();
	}, []);
	// A link pasted into the address bar of this page, which doesn't load it again.
	useEffect(() => {
		const arrive = () => {
			const shared = patternFromLink(window.location.hash, picture);
			if (shared) {
				setPicture(shared);
				setLinkedPicture(shared);
				setView("one");
				setTime(0);
				setPlaying(false);
			}
		};
		window.addEventListener("hashchange", arrive);
		return () => window.removeEventListener("hashchange", arrive);
	}, [picture]);
	const preset = SIZES.find((size) => size.width === width && size.height === height);
	const sizeName = isCustom || !preset ? "custom" : preset.value;
	// A tile is worked on only while the grid shows and still has it.
	const tile =
		grid.enabled && pickedTile !== null && pickedTile < grid.columns * grid.rows
			? pickedTile
			: null;
	const tileSettings = tile === null ? null : tileSettingsOf(grid, tile);
	const setTile = (index: number, own: TPatternSettings | null) => {
		const { [index]: _dropped, ...others } = grid.ownTiles;
		changeGrid({ ownTiles: own ? { ...others, [index]: own } : others });
	};
	const whole = wholeSizeOf(picture);
	const [firstTile] = grid.enabled ? gridTilesOf(picture) : [];
	const tileSize = firstTile
		? `${Math.round(firstTile.box.maxX - firstTile.box.minX)} × ${Math.round(firstTile.box.maxY - firstTile.box.minY)}`
		: "";
	const canSavePng = fitsInPng(whole, 1);
	const colorsShown = tileSettings?.colors ?? settings.colors;
	const palette = useMemo(() => [...new Set(colorsShown)], [colorsShown]);
	const { copyAddress, isCopied } = useCopiedAddress();
	const copyLink = () =>
		copyAddress(`/patterns#${patternToLink(picture)}`, "Anyone who opens it sees this pattern.");
	// What a short link is listed as in this browser: the kind of pattern, or a grid.
	const shareName = nameOfPicture(picture);
	const isAsLinked =
		linkedPicture !== null && patternToLink(linkedPicture) === patternToLink(picture);
	const goBackTo = (linked: IPatternPicture) => {
		setPickedTile(null);
		setPicture(linked);
	};
	const openInEditor = () => {
		openOnArrival(docOfPicture(picture));
		void navigate({ to: "/" });
	};
	const { look: tilesLook, control: tilesControl } = useTilesLook(picture);
	const [showsHandles, setShowsHandles] = useState(readShowsHandles);
	// The picture as it was when something on it was taken hold of, for a drag that's dropped.
	const heldFrom = useRef<IPatternPicture | null>(null);
	const grips: IPreviewProps["grips"] = {
		settings: tileSettings ?? shownSettings,
		onChange: tile === null ? changeSettings : (next) => setTile(tile, next),
		// A pattern that moves waits where it is meanwhile, and goes on from there.
		onHold: (isHeldNow, isDropped) => {
			setHeld(isHeldNow);
			if (isHeldNow) {
				heldFrom.current = picture;
			} else if (isDropped && heldFrom.current) {
				setPicture(heldFrom.current);
			}
		},
		onPick: pickPlace,
	};
	// Cropped on the picture itself: how it was when that began, to be put back to.
	const [croppedFrom, setCroppedFrom] = useState<IPatternPicture | null>(null);
	const cropButton = useRef<HTMLButtonElement>(null);
	const inHand = tileSettings ?? shownSettings;
	const cropOff =
		!grid.enabled && view === "variations"
			? "Variations show six patterns at once. Pick One to crop yours."
			: grid.enabled && tile === null
				? "Click a pattern in the picture to crop it"
				: whyNoCrop(inHand);
	const stopCropping = () => {
		setCroppedFrom(null);
		setHeld(false);
	};
	useEffect(() => {
		if (croppedFrom) {
			stopCropping();
		}
	}, [grid.enabled, tile, settings.kind, view, placingIn, cropOff === null]);
	const cropping: ICropping | undefined =
		croppedFrom && !cropOff
			? {
					crop: inHand.crop,
					onChange: (crop) => grips.onChange({ ...inHand, crop }),
					onDone: () => {
						endCrop(croppedFrom, true);
						stopCropping();
					},
					onCancel: () => {
						endCrop(croppedFrom, false, () => setPicture(withCropOf(croppedFrom, picture, tile)));
						stopCropping();
					},
				}
			: undefined;
	// The keyboard goes back to the button that began it, which was away meanwhile.
	const isCropping = cropping !== undefined;
	const wasCropping = useRef(false);
	useEffect(() => {
		if (wasCropping.current && !isCropping && document.activeElement === document.body) {
			cropButton.current?.focus({ preventScroll: true });
		}
		wasCropping.current = isCropping;
	}, [isCropping]);
	const crop = cropOff ? null : cropOf(inHand);
	// Each of the variations is shown as one tile.
	const tilesShown = grid.enabled || view === "one" ? tilesControl : null;
	// What's set about the picture itself sits under it, apart from the pattern's settings: its
	// size in a popup (named by its preset and the size it comes out at), one pattern or a grid,
	// and how many of a tile's copies show.
	const pictureControls = (
		<div
			className={styles.controls}
			data-is-crowded=""
			data-has-tiles={tilesShown ? "" : undefined}
			data-moves={player ? "" : undefined}
		>
			<Popover
				label="Image size"
				side="top"
				trigger={
					<Button size="sm" icon="maximize">
						<span className={styles.sizeName}>
							{preset && !isCustom ? preset.name : "Custom"} ·{" "}
						</span>

						<span className={styles.sizeNumbers}>{`${whole.width} × ${whole.height}`}</span>
					</Button>
				}
			>
				<div className={styles.sizeFields}>
					<SelectField
						label="Preset"
						hint="How large the picture is, by what it's for: with Repeats on, how large its tile is. Custom takes any width and height."
						value={sizeName}
						options={SIZE_OPTIONS}
						onChange={(name) => {
							const size = SIZES.find((one) => one.value === name);
							setIsCustom(name === "custom");
							if (size && name !== "custom") {
								setPicture({ ...picture, width: size.width, height: size.height });
							}
						}}
					/>

					<VectorField
						label="Size"
						hint="The picture's width and height, in pixels."
						labels={["W", "H"]}
						value={[width, height]}
						min={16}
						max={MOST_PICTURE_SIDE}
						suffix="px"
						link={{
							isLinked: keepsProportion,
							onChange: setKeepsProportion,
							label: keepsProportion ? "Unlink width and height" : "Link width and height",
							about:
								"Linked, changing one changes the other by as much, so the shape stays the same.",
						}}
						onChange={([nextWidth, nextHeight]) => {
							setIsCustom(true);
							const sideOf = (side: number) =>
								Math.min(Math.max(Math.round(side), 16), MOST_PICTURE_SIDE);
							setPicture({ ...picture, width: sideOf(nextWidth), height: sideOf(nextHeight) });
						}}
					/>

					<SegmentedField
						label="Size is of"
						hint="For a grid: whether the size is the whole grid's, with the patterns sharing it, or each pattern's, with the whole image as large as they add up to."
						value={grid.sizesEachTile ? "each" : "whole"}
						options={SIZE_OWNERS}
						disabled={!grid.enabled}
						onChange={(owner) => changeGrid({ sizesEachTile: owner === "each" })}
					/>
				</div>
			</Popover>

			<Tooltip label="Choose the part of the pattern that shows: move, zoom and turn it. The picture keeps its size.">
				<span className={styles.shows}>
					<Button
						ref={cropButton}
						size="sm"
						icon="crop"
						disabled={!!cropOff}
						disabledReason={cropOff ?? undefined}
						onClick={() => {
							setPlacingIn(null);
							setCroppedFrom(picture);
							// A pattern that moves waits where it is meanwhile.
							setHeld(true);
						}}
					>
						<span className={styles.actionName}>Crop</span>

						{crop && (
							<span className={styles.cropShown}>
								{` · ${cropInWords(crop, tile === null ? picture : fullTileOf(picture))}`}
							</span>
						)}
					</Button>
				</span>
			</Tooltip>

			<Tooltip label="One pattern, that pattern among six variations to choose from, or a grid of tiles with a different one in each">
				<span className={styles.shows}>
					<Segmented
						size="sm"
						label="Shows"
						value={grid.enabled ? "grid" : view}
						options={LAYOUTS}
						onChange={(layout) => {
							if (layout !== "grid") {
								showView(layout);
								setPlacingIn(null);
							}
							if (grid.enabled !== (layout === "grid")) {
								changeGrid({ enabled: layout === "grid" });
							}
						}}
					/>
				</span>
			</Tooltip>

			{tilesShown}
		</div>
	);

	return (
		<TooltipProvider>
			<div
				className={styles.page}
				data-view={grid.enabled ? "grid" : view}
				style={{ "--side-width": `${sideWidth}px` } as CSSProperties}
			>
				<TopBar
					ref={topBar}
					keepsName={folds < 4}
					linksToEditor
					narrow="stacked"
					className={styles.top}
					lead={
						<>
							<h1 className={styles.title}>Patterns</h1>

							<PageSwitch current="patterns" />

							{/* On a phone the cup is at the right of the name's row. */}
							{isNarrow && (
								<span className={styles.cup}>
									{about}

									<SupportLink isCompact={isTiny} />
								</span>
							)}
						</>
					}
					trail={
						<div className={styles.actions}>
							{!isNarrow && about}

							{/* Where the actions fill their row, they're beside the throws. */}
							{!hasUndoInColumn && <UndoButtons {...undoButtons} />}

							<SplitButton
								icon="link"
								isDone={isCopied}
								isCompact={folds >= 2}
								onClick={() => void copyLink()}
								moreLabel="More ways to share"
								menu={
									<>
										<MenuItem
											label="Share this pattern…"
											icon="link"
											description="A short link anyone can open"
											onClick={() => setIsSharing(true)}
										/>

										<MenuItem
											label={`Copy link to the ${kindName ?? "kind's"} page`}
											icon="file"
											description={
												kindName
													? `What ${kindName} can be, not this exact pattern`
													: "A grid holds many kinds, so it has no page"
											}
											disabled={!kindInHand}
											onClick={() =>
												kindInHand &&
												void copyAddress(
													addressOfKind(kindInHand),
													`It shows what ${kindName} can be, not this exact pattern.`,
												)
											}
										/>

										<MenuItem
											label={`Copy link to ${example ? `“${example.name}”` : "the example"}`}
											icon="image"
											description={
												example
													? "This example's own page, previewed with its picture"
													: "Once an example is in hand, just as it came"
											}
											disabled={!example}
											onClick={() =>
												example &&
												void copyAddress(
													addressOfExample(example),
													"Anyone who opens it sees this example.",
												)
											}
										/>
									</>
								}
							>
								Copy link
							</SplitButton>

							{linkedPicture &&
								// Where the actions have little room, the arrow alone.
								(isNarrow || folds >= 1 ? (
									<IconButton
										icon="undo"
										label="Back to link"
										about={BACK_TO_LINK_ABOUT}
										disabled={isAsLinked}
										onClick={() => goBackTo(linkedPicture)}
									/>
								) : (
									<Tooltip label={BACK_TO_LINK_ABOUT}>
										<Button
											icon="undo"
											disabled={isAsLinked}
											onClick={() => goBackTo(linkedPicture)}
										>
											Back to link
										</Button>
									</Tooltip>
								))}

							{!isNarrow && <SupportLink isCompact={folds >= 1} />}

							<ExportMenu
								picture={picture}
								time={playhead}
								isCompact={folds >= 3}
								onHold={setHeld}
							/>

							<Button variant="primary" icon="edit" isCompact={folds >= 4} onClick={openInEditor}>
								Open in editor
							</Button>
						</div>
					}
				/>

				<aside className={styles.side}>
					<ResizeHandle
						label="Resize settings"
						edge="right"
						value={sideWidth}
						min={SIDE_WIDTHS.min}
						max={SIDE_WIDTHS.max}
						onChange={resizeSide}
						onReset={() => resizeSide(SIDE_WIDTHS.start)}
					/>

					<Unseen as="h2">Settings</Unseen>

					<div className={styles.settings}>
						{tile !== null && tileSettings ? (
							<>
								<div className={styles.tile}>
									<span className={styles.tileName}>Tile {tile + 1}</span>

									<Button size="sm" icon="chevronLeft" onClick={() => setPickedTile(null)}>
										Back
									</Button>
								</div>

								<div className={styles.tileActions}>
									<Tooltip label="Makes this the one pattern, filling the whole picture. The grid is kept: Shows brings it back.">
										<Button
											size="sm"
											icon="maximize"
											block
											onClick={() => {
												setPickedTile(null);
												setPicture({
													...picture,
													settings: tileAloneOf(picture, tile),
													grid: { ...grid, enabled: false },
												});
											}}
										>
											Use alone
										</Button>
									</Tooltip>

									<Button
										size="sm"
										icon="undo"
										block
										disabled={!grid.ownTiles[tile]}
										onClick={() => setTile(tile, null)}
									>
										Back to random
									</Button>
								</div>

								<PatternSettings
									settings={tileSettings}
									swatches={palette}
									undo={hasUndoInColumn ? undoButtons : undefined}
									isTile
									pictureSize={fullTileOf(picture)}
									onChange={(next) => setTile(tile, next)}
								/>
							</>
						) : grid.enabled ? (
							<>
								<Throws
									isForAll
									undo={hasUndoInColumn ? undoButtons : undefined}
									onRandomize={() => changeGrid({ seed: grid.seed + 1, ownTiles: {} })}
									onRemix={() => changeGrid(remixedGrid(picture, Math.floor(Math.random() * 1e9)))}
									onShuffle={() => changeGrid(shuffledGrid(picture))}
								/>

								<div className={styles.section}>
									<Section
										title="Grid"
										id="patterns.grid"
										action={
											<IconButton
												size="sm"
												icon="reset"
												label="Reset the grid's columns, rows, gap and background"
												disabled={GRID_LAYOUT.every((key) => grid[key] === DEFAULT_GRID[key])}
												onClick={() =>
													changeGrid(
														Object.fromEntries(GRID_LAYOUT.map((key) => [key, DEFAULT_GRID[key]])),
													)
												}
											/>
										}
									>
										<Hint>
											{grid.sizesEachTile
												? `The whole image is ${whole.width} × ${whole.height} px.`
												: `Each pattern is ${tileSize} px.`}{" "}
											Click one in the picture to change it.
										</Hint>

										{!canSavePng && (
											<Hint tone="warning">
												That's too large to save as a PNG. SVG still works, or use fewer columns and
												rows.
											</Hint>
										)}

										<SliderField
											label="Columns"
											value={grid.columns}
											min={1}
											max={MOST_GRID_SIDE}
											step={1}
											onChange={(columns) => changeGrid({ columns })}
										/>

										<SliderField
											label="Rows"
											value={grid.rows}
											min={1}
											max={MOST_GRID_SIDE}
											step={1}
											onChange={(rows) => changeGrid({ rows })}
										/>

										<SliderField
											label="Gap"
											hint="The space between tiles and round the edge, which shows the background."
											value={grid.gap}
											min={0}
											max={200}
											step={1}
											suffix="px"
											onChange={(gap) => changeGrid({ gap })}
										/>

										<ColorField
											label="Background"
											value={grid.backgroundColor}
											swatches={palette}
											onChange={(backgroundColor) => changeGrid({ backgroundColor })}
										/>
									</Section>
								</div>

								{/* The finishes are the whole picture's, shown on its first tile. */}
								<Finishes
									isAll
									settings={{ ...tileSettingsOf(grid, 0), finishes: settings.finishes }}
									pictureSize={fullTileOf(picture)}
									swatches={palette}
									keyOf={() => undefined}
									onChange={(patch) =>
										setPicture({ ...picture, settings: { ...settings, ...patch } })
									}
								/>

								<SettingsShown
									value={readSettingsMode()}
									onChange={() => {}}
									disabledReason="Click a pattern in the picture to change its settings"
								/>
							</>
						) : (
							<PatternSettings
								settings={shownSettings}
								swatches={palette}
								moves={patternMoves}
								undo={hasUndoInColumn ? undoButtons : undefined}
								places={{
									placingIn: placing ? placing.list.id : null,
									// They're placed on the pattern alone, where it's large.
									onPlacingIn: (list) => {
										setPlacingIn(list);
										// In a land it starts with another like the one picked.
										setAddingToPicture((what) => (list === "things" ? null : what));
										if (list) {
											showView("one");
										}
									},
									pickedIds: pickedPlaceIds,
									onPick: pickPlace,
								}}
								pictureSize={{ width, height }}
								onChange={changeSettings}
							/>
						)}
					</div>
				</aside>

				<main className={styles.main}>
					{view === "variations" && !grid.enabled ? (
						<PatternVariations
							picture={shownPicture}
							loop={loop}
							settings={settings}
							onTake={takeVariation}
							earlier={earlier}
							later={later}
							onStep={({ picture: to, by }) => step(to, () => stepBy(by))}
							controls={pictureControls}
							player={player}
						/>
					) : (
						<Preview
							picture={shownPicture}
							pickedTile={tile}
							onPickTile={setPickedTile}
							controls={pictureControls}
							player={player}
							loop={loop}
							isPlaying={isPlaying}
							isHeld={isHeld}
							placing={placing}
							grips={showsHandles && (tile !== null || !grid.enabled) ? grips : undefined}
							cropping={cropping}
							handles={{
								areShown: showsHandles,
								onChange: (shows) => {
									setShowsHandles(shows);
									rememberShowsHandles(shows);
								},
							}}
							tiles={tilesLook}
						/>
					)}
				</main>
			</div>

			<AboutDialog open={isAboutOpen} onOpenChange={setIsAboutOpen} />

			<ShareDialog
				kind="pattern"
				open={isSharing}
				onClose={() => setIsSharing(false)}
				name={shareName}
				of={patternSourceOf(picture)}
				request={() => patternShare(picture, shareName)}
			/>

			<Toaster />
		</TooltipProvider>
	);
};
