import { useHotkeys } from "@tanstack/react-hotkeys";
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

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type IDisplayList } from "#/doc/display/drawList";
import { allPlacedOf } from "#/doc/finishes/finishSettings";
import { unfinishedMarginOf } from "#/doc/finishes/finishSheet";
import { newDocOf } from "#/doc/makers";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { shuffled, thrownFrom } from "#/doc/patterns/holds";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import {
	motionAfterThrow,
	type TPatternMotion,
	withMovingSkyKept,
	withSettingsEdit,
} from "#/doc/patterns/motion";
import { addressOfExample, addressOfKind } from "#/doc/patterns/pages";
import { pickedIn } from "#/doc/patterns/settings/itemLists";
import { type IPlacedList } from "#/doc/patterns/settings/items";
import { cropOf, whyNoCrop } from "#/doc/patterns/shared/crop";
import { isRepeating } from "#/doc/patterns/shared/repeats";
import { boxInsideMargin } from "#/doc/patterns/sizes";
import { notify, notifyUnreadableLink } from "#/editor/asking/toasts";
import { unlessTyping } from "#/editor/asking/typing";
import {
	readSettingsMode,
	rememberSettingsMode,
	type TPatternSettings,
} from "#/editor/commands/patterns";
import { exampleInHand, PATTERN_EXAMPLES } from "#/editor/examples/patternExamples";
import { openOnArrival, readKeptSoon } from "#/editor/keeping/persistence";
import { startWithNewPattern } from "#/editor/keeping/startAnew";
import {
	FIRST_SIZE,
	firstPattern,
	firstSizeHere,
	sizeOfThrow,
} from "#/editor/patterns/firstPatterns";
import { kindOfPicture } from "#/editor/patterns/kindShowcase";
import { patternBrought } from "#/editor/patterns/patternBrought";
import {
	heldNow,
	newThrow,
	readPatternView,
	readShowsHandles,
	rememberChosenSize,
	rememberPatternView,
	rememberShowsHandles,
	type TPatternView,
} from "#/editor/patterns/patternChoices";
import { patternInHand } from "#/editor/patterns/patternInHand";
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
} from "#/editor/patterns/patternLink";
import {
	historyFor,
	type IPictureHistory,
	nearStepsOf,
	pageHistory,
	startHistory,
} from "#/editor/patterns/pictureHistory";
import { thrownApart } from "#/editor/patterns/randomize";
import {
	fetchSharedPattern,
	patternShare,
	patternSourceOf,
	ShareError,
} from "#/editor/sharing/shares";
import { APP_NAME } from "#/lib/app";
import { forgetHash } from "#/lib/forgetHash";
import { SHARE_KINDS } from "#/lib/shares";
import { drawDisplayList, renderToCanvas } from "#/render/canvas/drawCanvas";
import { newStillRuns } from "#/render/canvas/stillRuns";
import { canvasTokens } from "#/render/canvas/tokens";
import { newPictureFollower } from "#/render/pictures/pictureFollower";
import { isHeavy } from "#/render/pictures/pictureList";
import {
	drawRested,
	type IPlacing,
	newRestedDrawing,
	putMoved,
} from "#/render/pictures/restedDrawing";
import { drawTiled, type IKeptTile, type ITiling, wholeTile } from "#/render/pictures/tiledPicture";
import { usePainter } from "#/render/pictures/usePainter";
import type { IPatternLoop } from "#/render/playing/patternLoop";
import { pictureOfList, usePatternList } from "#/render/playing/usePatternList";

import { AboutDialog } from "../dialogs/AboutDialog";
import { ShareDialog } from "../dialogs/ShareDialog";
import {
	Button,
	ColorField,
	Hint,
	IconButton,
	MenuCheckboxItem,
	MenuItem,
	MenuSeparator,
	Popover,
	pressWithoutFocus,
	ResizeHandle,
	Section,
	Segmented,
	SegmentedField,
	SelectField,
	SliderField,
	Toaster,
	Tooltip,
	TooltipProvider,
	TourCard,
	Unseen,
	useArrows,
	useDialogInFront,
	VectorField,
	ZoomControls,
} from "../kit";
import { SimpleBar } from "../patternSimple/SimpleBar";
import type { TShelf } from "../patternSimple/shelves";
import { BottomBar } from "../shell/BottomBar";
import { LinkScreen } from "../shell/LinkScreen";
import { SupportLink } from "../shell/SupportLink";
import { TopBar } from "../shell/TopBar";
import { type IUndoButtonsProps } from "../shell/UndoButtons";
import { useCopiedAddress } from "../shell/useCopiedAddress";
import {
	useMediaQuery,
	useNarrowLayout,
	useStackedLayout,
	useTinyLayout,
} from "../shell/useMediaQuery";
import { sharedByLinkWords, ViewNote } from "../shell/ViewNote";

import {
	CropBar,
	CropOverlay,
	cropInWords,
	cropRoomAround,
	type ICropping,
} from "./handles/CropOverlay";
import { type IPatternGripsProps, PatternGrips } from "./handles/PatternGrips";
import {
	type IPlacingOnPicture,
	PlaceHandles,
	PlacingBar,
	shareInPicture,
} from "./handles/PlaceHandles";
import { PatternBar } from "./PatternBar";
import { fitsInPng, nameOfPicture, PatternExportMenu } from "./PatternExportMenu";
import { PatternVariations } from "./PatternVariations";
import { PatternWelcome } from "./PatternWelcome";
import { PictureBoundary } from "./PictureBoundary";
import { PLAY_PAGES, type TPlayAddress } from "./playPages";
import {
	Finishes,
	type IPatternMoves,
	type IPicturePlaces,
	PatternSettings,
	SettingsShown,
	type TFullSettingsMode,
	Throws,
} from "./settings/PatternSettings";
import { type ITilesLook, useTilesLook } from "./TilesLook";
import { usePatternKept } from "./usePatternKept";
import { usePatternPlayback } from "./usePatternPlayback";
import { usePatternTour } from "./usePatternTour";
import { usePictureHistory } from "./usePictureHistory";
import { type TFinger, usePictureView } from "./usePictureView";
import { MOST_IN_RUN } from "./variationLayout";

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
	/** It was opened by a link that nothing could be read of. */
	isUnreadable: boolean;
	/** The pattern as the link had it, whenever it was opened here, kept for Back to link. */
	linked: IPatternPicture | null;
	/** Where the playhead begins, in seconds: where the page it was picked on showed it. */
	startsAt: number;
	/** New to the generator: nobody had a pattern here before, and no one's link brought them. */
	isNewcomer: boolean;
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
		...FIRST_SIZE,
	};
	const fromLink = patternFromLink(window.location.hash, fallback);
	const inHand = patternInHand(fallback);
	const history = inHand?.history ?? null;

	if (fromLink) {
		// One picked on another page of the site is no link to go back to: undo has all there was.
		const { isOfferedPattern, opensAt = 0 } = window.history.state ?? {};
		// Pressed before that page's scripts ran, it was loaded as any link is, from this site.
		const isFromHere = document.referrer.startsWith(`${window.location.origin}/`);
		const isLink = !isOfferedPattern;

		return {
			history: historyFor(fromLink, { history }),
			fromLink,
			isUnreadable: false,
			linked: isLink ? fromLink : null,
			startsAt: opensAt * (fromLink.motion?.duration ?? 0),
			isNewcomer: !inHand && (!isLink || isFromHere),
		};
	}

	return {
		history: history ?? startHistory({ ...fallback, ...firstSizeHere() }),
		fromLink,
		isUnreadable: window.location.hash.length > 1,
		linked: inHand?.linked ?? null,
		startsAt: 0,
		isNewcomer: !inHand || !!window.history.state?.isNewHere,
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
			try {
				waiting.shift()?.();
			} catch (error) {
				// One tile that can't be drawn stays empty, and the others are drawn all the same.
				console.error(error);
			}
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

/** How far one press of an arrow key moves the picture, in px; with Shift, ten times as far. */
const VIEW_STEP = 24;

/** How far the pointer travels, in px, before a press on the picture is a drag and not a click. */
const DRAG_START = 3;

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
	/** It has all of its room: no margin round it, and under it only what plays it. */
	isBare?: boolean;
	/** It fills its room, whatever falls outside: a peek at it while there's little of that. */
	isPeek?: boolean;
	/** A finger swept over it while it's seen whole: on to the next (1) or the one before. */
	onSwipe?: (by: -1 | 1) => void;
	/** What's over the picture at its sides. */
	beside?: ReactNode;
}

/** How far a finger goes along, in px, and how much further than up or down, for it to be a swipe. */
const SWIPE = { least: 48, straighter: 1.5 };

/** How much of a picture has to show for it to fill its room: a little may fall outside. */
const LEAST_SHOWN = 0.8;

/**
 * How near a picture with a room to itself is seen: filling that where it's about the same shape,
 * else whole, a little in from the sides.
 */
const filledOrFitted = (
	picture: { width: number; height: number },
	room: { width: number; height: number },
	isFilled: boolean,
) => {
	const ways = [room.width / picture.width, room.height / picture.height];
	const [whole, filled] = [Math.min(...ways), Math.max(...ways)];

	return isFilled || whole / filled >= LEAST_SHOWN ? filled : whole * 0.94;
};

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
	isBare = false,
	isPeek = false,
	onSwipe,
	beside,
}: IPreviewProps) => {
	const stage = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const drawnTiles = useRef(new Map<number, IDrawnTile>());
	const keptTile = useRef<IKeptTile | null>(null);
	const stillRuns = useRef(newStillRuns());
	const rested = useRef(newRestedDrawing());
	const drag = useRef<{
		fromX: number;
		fromY: number;
		x: number;
		y: number;
		moved: boolean;
		/** A finger on a picture that's seen whole, which goes on to another. */
		isSwipe: boolean;
	} | null>(null);
	const own = wholeSizeOf(picture);
	// A tile with its copies is looked at as one picture of three by three, or as one without end.
	const copies = tilesLook && tilesLook.shown !== "one" ? tilesLook : null;
	const isEndless = copies?.shown === "fill";
	const isNine = copies !== null && !isEndless;
	const whole = isNine ? { width: own.width * 3, height: own.height * 3 } : own;
	const isGrid = picture.grid.enabled;
	const tiles = isGrid ? gridTilesOf(picture) : [];
	const pickedPattern = pickedTile === null ? undefined : tiles[pickedTile];
	const picked = pickedPattern?.box;
	/** While it's cropped, the picture (or the tile) is seen whole with room round it; then as before. */
	const viewToCrop = (room: { width: number; height: number }) => {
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
	const {
		room,
		view,
		zoom,
		isFitted,
		moveTo,
		placeOf,
		zoomTo,
		zoomIn,
		zoomOut,
		fit,
		fingers,
		...at
	} = usePictureView(stage, {
		name: "picture",
		size: whole,
		range: ZOOM_RANGE,
		fitIn: ({ width, height }) => {
			const margin = width < 600 ? 10 : 24;

			return Math.max(
				isEndless
					? // Two each way at least, and never larger than it is.
						Math.min(width / own.width / 2, height / own.height / 2, 1)
					: isBare
						? filledOrFitted(whole, { width, height }, isPeek)
						: Math.min((width - margin * 2) / whole.width, (height - margin * 2) / whole.height),
				0.001,
			);
		},
		// The wheel, the keys and fingers are the pattern's then (`CropOverlay`).
		...(cropping && { isStill: true, seenAs: viewToCrop }),
		// Two tiles on it's the same again, however they're laid.
		...(isEndless && {
			keepsIn: ({ x, y, ...kept }, level) => ({
				...kept,
				x: x % (own.width * level * 2),
				y: y % (own.height * level * 2),
			}),
		}),
	});
	const [left, top] = [Math.round(at.left), Math.round(at.top)];
	const [shownWidth, shownHeight] = [whole.width * zoom, whole.height * zoom];
	useArrows(canvas, {
		name: "Move view",
		onMove: (dx, dy) => moveTo(view.x - dx * VIEW_STEP, view.y - dy * VIEW_STEP),
	});
	// Another number of tiles is another picture: seen whole first.
	const tilesShown = tilesLook?.shown;
	useEffect(fit, [tilesShown]);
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
	 * makes it a pinch, which zooms and moves the picture, whatever the first was on, and picks no tile.
	 */
	const landFinger = (event: TFinger) => {
		if (!fingers.landed(event)) {
			return true;
		}

		for (const id of fingers.ids()) {
			canvas.current?.setPointerCapture(id);
		}

		drag.current = null;

		return false;
	};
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

			<div ref={stage} className={styles.stage} data-holds-canvas="" {...fingers.onStage}>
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

						if (!landFinger(event)) {
							return;
						}

						drag.current = {
							fromX: event.clientX,
							fromY: event.clientY,
							x: view.x,
							y: view.y,
							moved: false,
							isSwipe: !!onSwipe && isFitted && event.pointerType === "touch",
						};
					}}
					onPointerMove={(event) => {
						if (fingers.pinched(event)) {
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
						moveTo(grabbed.x + dx, grabbed.y + dy);
					}}
					onPointerUp={(event) => {
						// What's left of a pinch, until every finger is off, is neither a drag nor a pick.
						if (fingers.lifted(event)) {
							drag.current = null;

							return;
						}

						const dragged = drag.current;
						const wasDrag = dragged?.moved;
						drag.current = null;

						if (dragged?.isSwipe) {
							const [dx, dy] = [event.clientX - dragged.fromX, event.clientY - dragged.fromY];

							if (Math.abs(dx) > Math.max(SWIPE.least, Math.abs(dy) * SWIPE.straighter)) {
								onSwipe?.(dx < 0 ? 1 : -1);
							} else {
								fit();
							}

							return;
						}

						if (wasDrag || (!isGrid && !placing)) {
							return;
						}

						const [pressedX, pressedY] = placeOf(event);
						const x = (pressedX - left) / zoom;
						const y = (pressedY - top) / zoom;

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
					onPointerCancel={(event) => {
						fingers.lifted(event);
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

				{beside}

				{isBare && !isFitted && (
					<span className={`${styles.onPicture} ${styles.fitAgain}`}>
						<IconButton icon="fit" label="Fit picture" size="xl" onClick={fit} />
					</span>
				)}
			</div>

			{cropping ? (
				<CropBar cropping={cropping} size={cropRoom.size} />
			) : isBare ? (
				player && <BottomBar middle={player} />
			) : (
				<BottomBar
					start={controls}
					middle={player}
					end={
						<ZoomControls
							zoom={zoom}
							levels={ZOOMS}
							onZoomTo={zoomTo}
							onZoomIn={zoomIn}
							onZoomOut={zoomOut}
							onFit={fit}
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

/** Where a shared pattern's link stands while it's read. */
interface ISharedArrival {
	picture: IPatternPicture | null;
	expiresAt: string | null;
	secondsLeft: number | null;
	failure: string | null;
}

/**
 * A short link's pattern (`/p/<id>`), open to be looked at as a shared document is: the picture
 * alone under a bar with its name, a line on where it's from, and Export and Open in generator.
 * Nothing is kept in this browser until Open in generator, which opens it there as a long
 * link would (so Back to link brings it back).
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
			note={`${sharedByLinkWords(expiresAt)} Not kept in this browser until you open it in the generator.`}
			onOpen={() => void navigate({ to: "/patterns/generator", hash: patternToLink(picture) })}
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
	note?: ReactNode;
	/** The way to the page it belongs to, on that line, where there is one. */
	back?: ReactNode;
	/** The ways on to others like it, one at either side of the picture; a swipe goes there too. */
	steps?: { previous: ReactNode; next: ReactNode; onStep: (by: -1 | 1) => void };
	/** How many seconds into its loop it opens, still. */
	startsAt?: number;
	/** To the generator, with it in hand. */
	onOpen: () => void;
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
	back,
	steps,
	startsAt,
	onOpen,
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
	const controls = (
		<>
			<span className={styles.viewSize}>{`${whole.width} × ${whole.height}`}</span>

			{look && control}
		</>
	);

	return (
		<TooltipProvider>
			<div className={styles.viewPage}>
				<TopBar
					isRoomy
					keepsName={!isTiny}
					linksHome
					narrow="ends"
					middle={!isNarrow && <span className={styles.viewName}>{name}</span>}
					trail={
						<>
							{!isTiny && <SupportLink isCompact={isNarrow} />}

							<Button
								variant="ghost"
								icon="link"
								isDone={isCopied}
								isCompact={isSmall}
								onClick={() => void copyAddress(address, "Anyone who opens it sees this pattern.")}
							>
								Copy link
							</Button>

							<PatternExportMenu
								picture={picture}
								name={fileName}
								time={playhead}
								variant="soft"
								isCompact={isSmall}
								onHold={setHeld}
							/>

							<Button variant="primary" icon="wand" aria-label="Open in generator" onClick={onOpen}>
								{isSmall ? "Generator" : "Open in generator"}
							</Button>
						</>
					}
				/>

				<ViewNote back={back} name={isNarrow ? name : undefined}>
					{note}
				</ViewNote>

				<main className={styles.viewMain}>
					<PictureBoundary picture={shownPicture} controls={controls} player={player}>
						<Preview
							picture={shownPicture}
							pickedTile={null}
							controls={controls}
							player={player}
							loop={loop}
							isPlaying={isPlaying}
							isHeld={isHeld}
							tiles={look}
							onSwipe={steps?.onStep}
							beside={
								steps && (
									<nav aria-label="Other examples">
										<span className={`${styles.onPicture} ${styles.previous}`}>
											{steps.previous}
										</span>

										<span className={`${styles.onPicture} ${styles.next}`}>{steps.next}</span>
									</nav>
								)
							}
						/>
					</PictureBoundary>
				</main>
			</div>

			<Toaster />
		</TooltipProvider>
	);
};

interface IPatternPageProps {
	/** The generator: a pattern, its colors and the throws; else the editor, with every setting. */
	isGenerator?: boolean;
	/** A short link's id (`/p/<id>`): the page opens on the pattern it holds once it's read. */
	sharedId?: string;
}

export const PatternPage = ({ sharedId, isGenerator = false }: IPatternPageProps) => {
	// Each start over is a page of its own, which opens as a visit does.
	const [start, setStart] = useState(0);
	const startAnew = () => {
		startWithNewPattern();
		setStart(start + 1);
	};

	return sharedId ? (
		<SharedPatternView id={sharedId} />
	) : (
		<OwnPatternPage key={start} isGenerator={isGenerator} onStartAnew={startAnew} />
	);
};

/** The generator: the settings beside the picture, kept in this browser as it changes. */
const OwnPatternPage = ({
	isGenerator,
	onStartAnew,
}: Required<Pick<IPatternPageProps, "isGenerator">> & { onStartAnew: () => void }) => {
	const navigate = useNavigate();
	const [opening] = useState(openingOf);
	const { picture, setPicture, undoneTo, redoneTo, undo, redo, past, future, stepBy, endCrop } =
		usePictureHistory(opening.history, pageHistory);
	// The pattern as a link opened in this tab had it, so changes can be taken back to it.
	const [linkedPicture, setLinkedPicture] = useState(opening.linked);
	const [isSharing, setIsSharing] = useState(false);
	const [isAboutOpen, setIsAboutOpen] = useState(false);
	const [pickedTile, setPickedTile] = useState<number | null>(null);
	const [keepsProportion, setKeepsProportion] = useState(false);
	const isNarrow = useStackedLayout();
	const [isCustom, setIsCustom] = useState(false);
	const [sideWidth, setSideWidth] = useState(keptSideWidth);
	const { settings, grid, width, height } = picture;
	// One pattern is looked at alone or among variations of it; one a link brought,
	// alone.
	const [keptView, setView] = useState<TPatternView>(opening.fromLink ? "one" : readPatternView);
	const view = isGenerator ? "one" : keptView;
	const showView = (next: TPatternView) => {
		setView(next);
		rememberPatternView(next);
	};
	// The generator is the picture and a bar under it, for one pattern: a grid is the editor's.
	const [settingsMode, setSettingsMode] = useState<TFullSettingsMode>(() =>
		readSettingsMode() === "animate" ? "animate" : "all",
	);
	const isSimple = isGenerator && !grid.enabled;
	useEffect(() => {
		if (isGenerator && grid.enabled) {
			notify("A grid opens in the pattern editor.");
			void navigate({ to: "/patterns/editor", replace: true });
		}
	}, [isGenerator, grid.enabled]);
	const [shelf, setShelf] = useState<TShelf | null>(null);
	const showSettings = (mode: TFullSettingsMode) => {
		setSettingsMode(mode);
		rememberSettingsMode(mode);
	};
	const hasUndoInColumn = isNarrow;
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
	// The generator and the pattern editor are one page, kept from one to the other: what played on
	// the one is still on the other, until it's played there.
	useEffect(() => {
		setPlaying(false);
	}, [isGenerator]);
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
	// Asked once: it's gone from the address at the next render.
	const [hasBrought] = useState(
		() => opening.fromLink !== null || !!window.history.state?.isNewHere,
	);
	const tour = usePatternTour({
		settings,
		isNewcomer: opening.isNewcomer,
		hasBrought,
		isGenerator,
	});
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
	const hasDialog = useDialogInFront() !== null;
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
		{ enabled: !hasDialog },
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
	// A throw is new settings, a variation taken too: what moves the pattern is made again for it,
	// and of keyframes of one's own Remix (`keepsOwn`) keeps those it didn't change.
	const takeThrow = (taken: TPatternSettings, keepsOwn = true, size = { width, height }) => {
		const next = keepsOwn ? withMovingSkyKept(motion, settings, taken) : taken;

		if (motion.tracks.length === 0) {
			setPicture({ ...picture, ...size, settings: next });

			return;
		}

		const moved = motionAfterThrow(motion, settings, next, keepsOwn);
		setPicture({ ...picture, ...size, settings: next, motion: moved });
		followMotion(moved);
	};
	/** The generator's throws fit the phone it's on; a tile that repeats is the size it is. */
	const sizeToThrow = () =>
		isRepeating(settings) ? { width, height } : sizeOfThrow({ width, height });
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
	}, [grid.enabled, settings.kind, isSimple]);
	const pickedPlace =
		placedList && pickedIn(placedList.items, pickedPlaceIds[placedList.id] ?? null);
	// What a click adds: what was chosen for it, else another like the one picked.
	const adding = addingToPicture ?? pickedPlace?.addedAs ?? null;
	const placing: IPlacingOnPicture | undefined =
		placedList && view === "one"
			? {
					list: placedList,
					// A finish is on all of the picture, its margin too where it's filled.
					margin: placedList.isOnWhole ? unfinishedMarginOf(shownSettings) : shownSettings.margin,
					crop: placedList.isOnWhole ? null : cropOf(shownSettings),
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
	usePatternKept({ past, picture, future, linked: linkedPicture });
	// The address stays clean: a link that brought a pattern is taken off once it's applied.
	// Copy link makes the link to send.
	useEffect(() => {
		if (window.location.hash) {
			window.history.replaceState(window.history.state, "", window.location.pathname);
		}
	}, [picture]);
	const kindInHand = kindOfPicture(picture);
	const kindName = kindInHand && patternKindOf(kindInHand).name;
	// An example just as it came has a page of its own.
	const example = useMemo(
		() => (kindInHand ? exampleInHand(PATTERN_EXAMPLES, settings, motion) : null),
		[kindInHand, settings, motion],
	);
	useEffect(() => {
		// The editor is a click away: what it opens on is read in the meantime.
		readKeptSoon();

		if (opening.isUnreadable) {
			notifyUnreadableLink("pattern");
		}
	}, [opening]);
	// A link pasted into the address bar of this page, which doesn't load it again.
	useEffect(() => {
		const arrive = () => {
			if (window.location.hash.length < 2) {
				return;
			}

			const shared = patternFromLink(window.location.hash, picture);

			if (shared) {
				setPicture(shared);
				setLinkedPicture(shared);
				setView("one");
				setTime(0);
				setPlaying(false);
			} else {
				notifyUnreadableLink("pattern");
				forgetHash();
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
		void navigate({ to: "/editor" });
	};
	const openInPlayPage = (to: TPlayAddress) => {
		patternBrought.picture = picture;
		void navigate({ to });
	};
	/** By its name in the top bar, which works for a grid too: there's no one pattern to bring then. */
	const goToPlayPage = (to: TPlayAddress) =>
		grid.enabled ? void navigate({ to }) : openInPlayPage(to);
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
	}, [grid.enabled, tile, settings.kind, view, placingIn, isSimple, cropOff === null]);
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
	const presetField = (label: string) => (
		<SelectField
			label={label}
			hint="How large the picture is, by what it's for: with Repeats on, how large its tile is. Custom takes any width and height."
			value={sizeName}
			options={SIZE_OPTIONS}
			onChange={(name) => {
				const size = SIZES.find((one) => one.value === name);
				setIsCustom(name === "custom");

				if (size && name !== "custom") {
					rememberChosenSize(size);
					setPicture({ ...picture, width: size.width, height: size.height });
				}
			}}
		/>
	);
	const sidesField = (label: string) => (
		<VectorField
			label={label}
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
				about: "Linked, changing one changes the other by as much, so the shape stays the same.",
			}}
			onChange={([nextWidth, nextHeight]) => {
				setIsCustom(true);
				const sideOf = (side: number) =>
					Math.min(Math.max(Math.round(side), 16), MOST_PICTURE_SIDE);
				const size = { width: sideOf(nextWidth), height: sideOf(nextHeight) };
				rememberChosenSize(size);
				setPicture({ ...picture, ...size });
			}}
		/>
	);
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
					{presetField("Preset")}

					{sidesField("Size")}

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

	const shareItems = (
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
					void copyAddress(addressOfExample(example), "Anyone who opens it sees this example.")
				}
			/>
		</>
	);
	const openItems = PLAY_PAGES.map(({ id, name, icon, takesIn, address }) => (
		<MenuItem
			key={id}
			label={`Open in ${name}`}
			icon={icon}
			description={grid.enabled ? "For one pattern, not a grid" : takesIn}
			disabled={grid.enabled}
			onClick={() => openInPlayPage(address)}
		/>
	));

	return (
		<TooltipProvider>
			<div
				className={styles.page}
				data-view={isSimple ? "simple" : grid.enabled ? "grid" : view}
				style={
					{
						"--side-width": `${sideWidth}px`,
						"--picture-color": shownSettings.colors[0],
					} as CSSProperties
				}
			>
				<PatternBar
					at={isGenerator ? "/patterns/generator" : "/patterns/editor"}
					onPlay={goToPlayPage}
					className={styles.top}
					// On a phone they're beside the throws, under a thumb.
					undo={isNarrow ? undefined : undoButtons}
					copyLink={{ isDone: isCopied, onClick: () => void copyLink() }}
					back={
						linkedPicture && {
							about: BACK_TO_LINK_ABOUT,
							isThere: isAsLinked,
							onBack: () => goBackTo(linkedPicture),
						}
					}
					openIn={{ label: "Open in editor", icon: "edit", onClick: openInEditor }}
					exportMenu={(look) => (
						<PatternExportMenu
							picture={picture}
							time={playhead}
							onHold={setHeld}
							// The generator doesn't make them move, but one that came moving can be saved so.
							hasAnimation={!isGenerator || motion.tracks.length > 0}
							{...look}
						/>
					)}
					more={
						<>
							{openItems}

							<MenuSeparator />

							{shareItems}
						</>
					}
					onAbout={() => setIsAboutOpen(true)}
				/>

				{/* Beside what it's about, and out of the way of anything done on the picture. */}
				{tour.welcome && (
					<PatternWelcome {...tour.welcome} brought={tour.hasBrought ? shownPicture : null} />
				)}

				{tour.card && !grid.enabled && !cropping && !placing && !hasDialog && (
					<TourCard
						{...tour.card}
						side={isNarrow ? "bottom" : tour.card.side}
						howToReturn="To see it again, open About in the menu at the top right."
					>
						{tour.card.text}
					</TourCard>
				)}

				{isSimple ? (
					<SimpleBar
						settings={shownSettings}
						onChange={changeSettings}
						onRandomize={() => {
							const size = sizeToThrow();
							takeThrow(thrownApart(settings, size), false, size);
						}}
						onRemix={() => {
							const size = sizeToThrow();
							takeThrow(thrownFrom(settings, newThrow(), heldNow(), true, size), true, size);
						}}
						onShuffle={() =>
							changeSettings(
								withMovingSkyKept(
									motion,
									shownSettings,
									shuffled(shownSettings, undefined, picture),
								),
							)
						}
						undo={hasUndoInColumn ? undoButtons : undefined}
						pictureSize={{ width, height }}
						swatches={palette}
						sizeFields={
							<>
								{presetField("Image size")}

								{sizeName === "custom" && sidesField("Dimensions")}
							</>
						}
						onGoToEditor={() => void navigate({ to: "/patterns/editor" })}
						shelf={shelf}
						onShelfChange={setShelf}
						example={example}
						onExample={({ motion: its, settings: whole }) =>
							patternMoves.onChange(its, whole, true)
						}
						onFinish={(finishes) => {
							const next = { ...settings, finishes };
							patternMoves.onChange(motionAfterThrow(motion, settings, next, true), next);
						}}
						moves={patternMoves}
					/>
				) : (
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
										shown={{ mode: settingsMode, onChange: showSettings }}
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
										onRemix={() =>
											changeGrid(remixedGrid(picture, Math.floor(Math.random() * 1e9)))
										}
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
															Object.fromEntries(
																GRID_LAYOUT.map((key) => [key, DEFAULT_GRID[key]]),
															),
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
													That's too large to save as a PNG. SVG still works, or use fewer columns
													and rows.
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
										value={settingsMode}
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
									shown={{ mode: settingsMode, onChange: showSettings }}
									pictureSize={{ width, height }}
									onChange={changeSettings}
								/>
							)}
						</div>
					</aside>
				)}

				<main className={styles.main}>
					<PictureBoundary
						picture={shownPicture}
						controls={isSimple ? null : pictureControls}
						player={player}
						onStartAnew={onStartAnew}
					>
						{view === "variations" && !grid.enabled ? (
							<PatternVariations
								picture={shownPicture}
								loop={loop}
								settings={settings}
								onTake={(taken) => takeThrow(taken)}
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
								isBare={isSimple}
								isPeek={isSimple && shelf !== null && isNarrow}
							/>
						)}
					</PictureBoundary>
				</main>
			</div>

			<AboutDialog
				open={isAboutOpen}
				onOpenChange={setIsAboutOpen}
				// The generator needs no showing round: it's a picture and a few buttons.
				onShowAround={
					isGenerator
						? undefined
						: () => {
								setIsAboutOpen(false);
								tour.start();
							}
				}
				whyNoTour={grid.enabled ? "For one pattern, not a grid" : undefined}
			/>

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
