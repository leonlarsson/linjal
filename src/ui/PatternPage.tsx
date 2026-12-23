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

import { buildDisplayList, type IDisplayList } from "#/doc/displayList";
import { newDoc } from "#/doc/makers";
import { motionAfterThrow, type TPatternMotion, withSettingsEdit } from "#/doc/patternMotion";
import { MOST_HOTSPOTS, newHotspot, withHotspotAt, withoutHotspot } from "#/doc/patternOwnSettings";
import { isRepeating } from "#/doc/patternRepeats";
import { DEFAULT_PATTERN, makePattern, PATTERN_KINDS, variantOf } from "#/doc/patterns";
import type { TDoc } from "#/doc/schema";
import { firstPattern } from "#/editor/firstPatterns";
import { FIRST_WORDS } from "#/editor/names/firstWords";
import { nameFromLink, nameToLink } from "#/editor/names/link";
import { ownPictureOf, wordOwning } from "#/editor/names/own";
import { readPatternView, rememberPatternView, type TPatternView } from "#/editor/patternChoices";
import { straightTileOf } from "#/editor/patternCss";
import {
	DEFAULT_GRID,
	docOfPicture,
	gridTilesOf,
	type IPatternPicture,
	MOST_GRID_SIDE,
	MOST_PICTURE_SIDE,
	patternFromLink,
	patternToLink,
	remixedGrid,
	settingsIn,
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
import { nearStepsOf, pageHistory } from "#/editor/pictureHistory";
import { type IPinchStart, pinchedTo, spanOf } from "#/editor/pinch";
import { fetchSharedPattern, patternShare, patternSourceOf, ShareError } from "#/editor/shares";
import { notify } from "#/editor/toasts";
import { unlessTyping } from "#/editor/typing";
import { useWordsRead } from "#/editor/useWordsRead";
import { readWords } from "#/editor/wordLetters";
import { hasTypedWords, withoutWords, wordWith } from "#/editor/wordLooks";
import { APP_NAME } from "#/lib/app";
import { downloadBlob, fileNameOf } from "#/lib/download";
import type { TVec } from "#/lib/math";
import { copyAsCss } from "#/render/copyCss";
import { copyAsPng } from "#/render/copyPng";
import { drawDisplayList, renderToCanvas } from "#/render/drawCanvas";
import { canExportVideo, exportDoc, fitsInCanvas } from "#/render/exports";
import { drawTiled, type IKeptTile, type ITiling, wholeTile } from "#/render/tiledPicture";
import { canvasTokens } from "#/render/tokens";
import { usePatternList } from "#/render/usePatternList";

import { AboutDialog } from "./AboutDialog";
import { BottomBar } from "./BottomBar";
import { ExportDocDialog } from "./ExportDialog";
import {
	HotspotHandles,
	type IHotspotPlacing,
	PlacingBar,
	placingWordsOf,
	shareInPicture,
} from "./HotspotHandles";
import {
	Button,
	ColorField,
	Hint,
	IconButton,
	Menu,
	MenuItem,
	MenuPopup,
	MenuSeparator,
	MenuTrigger,
	Popover,
	ResizeHandle,
	Section,
	Segmented,
	SegmentedField,
	SelectField,
	SliderField,
	SplitButton,
	TextField,
	Toaster,
	Tooltip,
	TooltipProvider,
	useDialogInFront,
	useDone,
	VectorField,
	ZoomControls,
} from "./kit";
import { LinkScreen } from "./LinkScreen";
import { PageSwitch } from "./PageSwitch";
import { type IPatternMoves, PatternSettings, SettingsShown, Throws } from "./PatternSettings";
import { PatternVariations } from "./PatternVariations";
import { ShareDialog } from "./ShareDialog";
import { ShareVideoDialog } from "./ShareVideoDialog";
import { SupportLink, SupportMenuItem } from "./SupportLink";
import { type ITilesLook, useTilesLook } from "./TilesLook";
import { TopBar } from "./TopBar";
import { type IUndoButtonsProps, UndoButtons } from "./UndoButtons";
import { useFoldsToFit } from "./useFoldsToFit";
import { useMediaQuery, useStackedLayout } from "./useMediaQuery";
import { usePatternPlayback } from "./usePatternPlayback";
import { usePictureHistory } from "./usePictureHistory";
import { usePictureSharing } from "./usePictureSharing";
import { sharedByLinkWords, ViewNote } from "./ViewNote";
import { MOST_IN_RUN } from "./variationLayout";
import { type IWordPlacing, WordHandles } from "./WordHandles";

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

/** The page's two addresses: the generator, and the same one opened ready for a word. */
type TPatternAddress = "/patterns" | "/name";

interface IOpening {
	picture: IPatternPicture;
	/** As the link had it, kept for Back to link. */
	fromLink: IPatternPicture | null;
	/** Nobody asked for the word it opens with, so its field is ready to be typed over. */
	isSample: boolean;
}

/** What the end of an address holds: a pattern, or at `/name` a word's own picture. */
const pictureInAddress = (address: TPatternAddress, fallback: IPatternPicture) => {
	const { hash } = window.location;
	const held = patternFromLink(hash, fallback);
	const word = held || address === "/patterns" ? null : nameFromLink(hash);
	return held ?? (word ? ownPictureOf(word, sizeForWindow()) : null);
};

/** A word's picture is first as this screen is: a phone's, or a desktop's. */
const sizeForWindow = () => {
	const isTall = window.innerHeight > window.innerWidth;
	const { width, height } =
		SIZES.find((size) => size.value === (isTall ? "phone" : "desktop")) ?? SIZES[0];
	return { width, height };
};

/** Whether the address is this page's own, written as its words changed, and not a link followed here. */
const isOwnAddress = () =>
	(window.history.state as { holdsOwnPattern?: boolean } | null)?.holdsOwnPattern === true;

/**
 * What the page opens with: the pattern a link it was opened by holds (someone's shared
 * pattern, which this browser then keeps), else the one this browser showed last, else, on a
 * first visit, one of those picked for it. At `/name`, a word's own picture: the address's word,
 * the one in hand a moment ago (back from the editor), or a name to type over.
 */
const openingOf = (address: TPatternAddress): IOpening => {
	const fallback = {
		settings: firstPattern(),
		grid: DEFAULT_GRID,
		width: SIZES[0].width,
		height: SIZES[0].height,
	};
	const held = pictureInAddress(address, fallback);
	if (held) {
		return { picture: held, fromLink: isOwnAddress() ? null : held, isSample: false };
	}
	// Words are kept nowhere but here, for this visit: what the browser keeps is without them.
	const before = pageHistory.history?.picture;
	if (before && hasTypedWords(before.settings)) {
		return { picture: before, fromLink: null, isSample: false };
	}
	if (address === "/name") {
		const word = FIRST_WORDS[Math.floor(Math.random() * FIRST_WORDS.length)];
		return { picture: ownPictureOf(word, sizeForWindow()), fromLink: null, isSample: true };
	}
	const picture = patternFromLink(lastPatternLink(), fallback) ?? fallback;
	return { picture, fromLink: null, isSample: false };
};

/** A picture with nothing written on it, which is all of it this browser keeps. */
const pictureWithoutWords = (picture: IPatternPicture): IPatternPicture => ({
	...picture,
	settings: withoutWords(picture.settings),
	grid: {
		...picture.grid,
		ownTiles: Object.fromEntries(
			Object.entries(picture.grid.ownTiles).map(([at, tile]) => [at, withoutWords(tile)]),
		),
	},
});

/** Whether anything is written on a picture. */
const isWritten = (picture: IPatternPicture) => settingsIn(picture).some(hasTypedWords);

/** A word's own picture with the word as it's typed, so its field keeps a space at its end. */
const ownPictureTyped = (text: string, size: { width: number; height: number }) => {
	const own = ownPictureOf(text, size);
	const words = own.settings.words.map((word) => ({ ...word, text }));
	return { ...own, settings: { ...own.settings, words } };
};

/** How long typing rests before a word's own picture takes the place of the one it's typed on. */
const OWN_PICTURE_REST_MS = 450;

/** How long changes rest before the address holds them: a browser only takes so many. */
const ADDRESS_REST_MS = 300;

/** Whether only the word's text differs between two pictures of a single word, or their size. */
const isSameButText = (from: IPatternPicture, to: IPatternPicture) => {
	const bare = ({ settings, grid, motion }: IPatternPicture) =>
		JSON.stringify([
			{ ...settings, words: settings.words.map((word) => ({ ...word, text: "" })) },
			grid,
			motion?.tracks ?? [],
		]);
	return bare(from) === bare(to);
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

/** Where the picture is on the canvas: its corner, and the canvas's pixels to one of its own. */
interface IPlacing {
	x: number;
	y: number;
	scale: number;
}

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
					newDoc({ width, height, ...makePattern({ ...tile, box }) }),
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
	onPickTile: (index: number | null) => void;
	/** What's said and set about the picture itself, at the left of the line under it. */
	controls: ReactNode;
	/** Play and the playhead, after them, for a pattern that moves. */
	player?: ReactNode;
	/** It moves: the picture at each frame of its loop, made in turn and kept (`usePatternList()`). */
	loop?: IPatternPicture[];
	/** Hotspots are placed on it: a click adds one, and each has a handle. */
	placing?: IHotspotPlacing;
	/** Its words are moved about on it. */
	moving?: IWordPlacing;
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
	placing,
	moving,
	tiles: tilesLook,
}: IPreviewProps) => {
	const stage = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const drawnTiles = useRef(new Map<number, IDrawnTile>());
	const keptTile = useRef<IKeptTile | null>(null);
	const drag = useRef<{ fromX: number; fromY: number; view: IPictureView; moved: boolean } | null>(
		null,
	);
	/** The fingers on the picture, where each is in the room. */
	const fingers = useRef(new Map<number, TVec>());
	/** Two fingers: as they were, and where the picture was, when the second landed. */
	const pinch = useRef<IPinchStart | null>(null);
	const [room, setRoom] = useState({ width: 0, height: 0 });
	const [view, setView] = useState(FITTED);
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
			const isMouseWheel =
				event.deltaX === 0 && Number.isInteger(event.deltaY) && Math.abs(event.deltaY) >= 50;
			const { zoomAt: zoomNow, held: holdNow, view: viewNow } = latest.current;
			if (event.ctrlKey || event.metaKey) {
				zoomNow(at, Math.exp(-event.deltaY * (isMouseWheel ? 0.0025 : 0.012)));
			} else if (isMouseWheel && !event.shiftKey) {
				zoomNow(at, Math.exp(-event.deltaY * 0.0018));
			} else {
				const dx = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
				const dy = event.shiftKey && event.deltaX === 0 ? 0 : event.deltaY;
				setView(holdNow({ ...viewNow, x: viewNow.x - dx, y: viewNow.y - dy }));
			}
		};
		element.addEventListener("wheel", onWheel, { passive: false });
		return () => {
			observer.disconnect();
			element.removeEventListener("wheel", onWheel);
		};
	}, []);
	useHotkeys([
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
	]);
	// Another number of tiles is another picture: seen whole first.
	const tilesShown = tilesLook?.shown;
	useEffect(() => setView(FITTED), [tilesShown]);
	const isGrid = picture.grid.enabled;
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
	const list = usePatternList(picture, loop);
	const canDraw = useWordsRead(settingsIn(picture));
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
		if (isGrid) {
			return canDraw ? drawGrid(shown, picture, placing, drawnTiles.current) : undefined;
		}
		if (!list) {
			return;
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
		});
	}, [
		picture,
		list,
		canDraw,
		zoom,
		left,
		top,
		room,
		tilesShown,
		copies?.layout,
		copies?.showsEdges,
	]);
	const tiles = isGrid ? gridTilesOf(picture) : [];
	const picked = pickedTile === null ? undefined : tiles[pickedTile]?.box;
	const isFitted = view.zoom === null && view.x === 0 && view.y === 0;
	return (
		<div className={styles.preview}>
			{placing && <PlacingBar words={placingWordsOf(placing)} onDone={placing.onDone} />}

			{moving && (
				<PlacingBar
					words="Drag the word to move it, and its corner to resize it."
					onDone={moving.onDone}
				/>
			)}

			<div ref={stage} className={styles.stage}>
				<canvas
					ref={canvas}
					className={styles.picture}
					aria-label={
						isGrid
							? "The patterns: click one to change it"
							: copies
								? "The pattern's tile, repeated"
								: "The pattern"
					}
					data-picks={isGrid || undefined}
					data-places={placing ? true : undefined}
					onPointerDown={(event) => {
						event.currentTarget.setPointerCapture(event.pointerId);
						if (event.pointerType === "touch") {
							const box = event.currentTarget.getBoundingClientRect();
							fingers.current.set(event.pointerId, [
								event.clientX - box.left,
								event.clientY - box.top,
							]);
							// A second finger makes it a pinch: it zooms and moves, and picks no tile.
							if (fingers.current.size === 2) {
								pinch.current = {
									...spanOf(fingers.current),
									zoom,
									offset: [room.width / 2 + view.x, room.height / 2 + view.y],
								};
								drag.current = null;
								return;
							}
							if (fingers.current.size > 2 || pinch.current) {
								return;
							}
						}
						drag.current = { fromX: event.clientX, fromY: event.clientY, view, moved: false };
					}}
					onPointerMove={(event) => {
						const pinched = pinch.current;
						if (event.pointerType === "touch" && fingers.current.has(event.pointerId)) {
							const box = event.currentTarget.getBoundingClientRect();
							fingers.current.set(event.pointerId, [
								event.clientX - box.left,
								event.clientY - box.top,
							]);
							if (pinched && fingers.current.size >= 2) {
								// Placed by the picture's middle, which is what the view's x and y move.
								const { zoom: next, offset } = pinchedTo(pinched, fingers.current, ZOOM_RANGE);
								setView(
									held({
										zoom: next,
										x: offset[0] - room.width / 2,
										y: offset[1] - room.height / 2,
									}),
								);
								return;
							}
						}
						if (pinched) {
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
						fingers.current.delete(event.pointerId);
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
							const at = shareInPicture(placing.settings, whole, [x, y]);
							if (at) {
								placing.onAdd(...at);
							}
							return;
						}
						const index = tiles.findIndex(
							({ box }) => x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY,
						);
						onPickTile(index < 0 ? null : index);
					}}
					onPointerCancel={(event) => {
						fingers.current.delete(event.pointerId);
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

					{placing && (
						<HotspotHandles placing={placing} width={whole.width} height={whole.height} />
					)}

					{moving && canDraw && (
						<WordHandles placing={moving} width={whole.width} height={whole.height} />
					)}
				</div>
			</div>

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
					/>
				}
			/>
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
const nameOfPicture = (picture: IPatternPicture) =>
	picture.grid.enabled
		? "Grid"
		: (PATTERN_KINDS.find((each) => each.id === picture.settings.kind)?.name ?? "Pattern");

/** The picture as a document, once the fonts its words are set in are read. */
const docWithWords = async (picture: IPatternPicture) => {
	await readWords(settingsIn(picture));
	return docOfPicture(picture);
};

interface IExportMenuProps {
	picture: IPatternPicture;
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
const ExportMenu = ({ picture, time = 0, isCompact, onHold }: IExportMenuProps) => {
	const { isDone, markDone } = useDone();
	const [isMaking, setIsMaking] = useState(false);
	const whole = wholeSizeOf(picture);
	const moves = !picture.grid.enabled && (picture.motion?.tracks.length ?? 0) > 0;
	// A moving pattern's loop is exported through the editor's own dialog, made for it.
	const [animated, setAnimated] = useState<TDoc | null>(null);
	const [filmed, setFilmed] = useState<TDoc | null>(null);
	const save = async (
		format: "png" | "svg",
		scale = 1,
		makeDoc: () => TDoc = () => docOfPicture(picture),
	) => {
		setIsMaking(true);
		try {
			await readWords(settingsIn(picture));
			const doc = makeDoc();
			const blob = await exportDoc(doc, { format, scale, time });
			downloadBlob(blob, `${fileNameOf(doc.name)}.${format}`);
			markDone("export");
		} catch {
			notify(`Couldn't make the ${format.toUpperCase()}`, "Try a smaller size.", "error");
		}
		setIsMaking(false);
	};
	const copy = async (copying: () => Promise<boolean>) => {
		setIsMaking(true);
		try {
			if (await copying()) {
				markDone("export");
			}
		} catch {
			notify("Couldn't copy the picture", "Try a smaller size.", "error");
		}
		setIsMaking(false);
	};
	const sharing = usePictureSharing(
		async () => exportDoc(await docWithWords(picture), { format: "png", scale: 1, time }),
		() => markDone("export"),
	);
	const isBusy = isMaking || sharing.isMaking;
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
			<Menu onOpenChange={(isOpen) => isOpen && sharing.prepare()}>
				<MenuTrigger button={{ icon: "download", isDone: isDone("export"), isBusy, isCompact }}>
					Export
				</MenuTrigger>

				<MenuPopup align="end">
					{sharing.isPossible && (
						<>
							<MenuItem
								label="Share picture…"
								description="To a chat, or into your photos"
								onClick={() => void sharing.share()}
							/>

							{moves && canExportVideo() && (
								<MenuItem
									label="Share video…"
									description="The moving picture, for a chat or a story"
									onClick={() => {
										onHold(true);
										setFilmed(docOfPicture(picture));
									}}
								/>
							)}

							<MenuSeparator />
						</>
					)}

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
								void save("png", 1, () => ({
									...straightTileOf(picture, time),
									name: nameOfPicture(picture),
								}))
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
							void copy(() => copyAsCss(picture, { name: nameOfPicture(picture), time }))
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
						onClick={() => void copy(() => copyAsPng(docOfPicture(picture), { time }))}
					/>

					<MenuSeparator />

					{/* Greyed while it's still: Motion, in the settings, makes it move. */}
					<MenuItem
						label="Export animation…"
						description={moves ? "GIF, video or animated SVG of the loop" : "Pick a motion first"}
						disabled={!moves}
						onClick={() => {
							onHold(true);
							setAnimated(docOfPicture(picture));
						}}
					/>

					<MenuSeparator />

					<SupportMenuItem />
				</MenuPopup>
			</Menu>

			{sharing.dialog}

			{filmed && (
				<ShareVideoDialog
					doc={filmed}
					onShare={sharing.handOver}
					onClose={() => {
						onHold(false);
						setFilmed(null);
					}}
				/>
			)}

			{animated && (
				<ExportDocDialog
					doc={animated}
					time={time}
					wantsAnimation
					onClose={() => {
						onHold(false);
						setAnimated(null);
					}}
				/>
			)}
		</>
	);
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
	const isSmall = useMediaQuery("(max-width: 600px)");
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
		<SharedPatternShown
			picture={picture}
			expiresAt={expiresAt}
			isSmall={isSmall}
			onClose={close}
			onEdit={() => void navigate({ to: "/patterns", hash: patternToLink(picture) })}
		/>
	);
};

interface ISharedPatternShownProps {
	picture: IPatternPicture;
	expiresAt: string | null;
	isSmall: boolean;
	onClose: () => void;
	onEdit: () => void;
}

/** A short link's pattern once it's read: playing at once, if it moves. */
const SharedPatternShown = ({
	picture,
	expiresAt,
	isSmall,
	onClose: close,
	onEdit: edit,
}: ISharedPatternShownProps) => {
	const name = nameOfPicture(picture);
	const whole = wholeSizeOf(picture);
	const { playhead, setHeld, shownPicture, player, loop } = usePatternPlayback(picture, true);
	const { look, control } = useTilesLook(picture);
	return (
		<TooltipProvider>
			<div className={styles.viewPage}>
				<TopBar
					keepsName
					linksToEditor
					narrow="ends"
					middle={!isSmall && <span className={styles.viewName}>{name}</span>}
					trail={
						<>
							<SupportLink isCompact={isSmall} />

							<Button variant="ghost" onClick={close}>
								Close
							</Button>

							<ExportMenu picture={picture} time={playhead} onHold={setHeld} />

							<Button variant="primary" icon="pen" onClick={edit}>
								Edit a copy
							</Button>
						</>
					}
				/>

				<ViewNote name={isSmall ? name : undefined}>
					{`${sharedByLinkWords(expiresAt)} Not kept in this browser until you edit a copy.`}
				</ViewNote>

				<main className={styles.viewMain}>
					<Preview
						picture={shownPicture}
						pickedTile={null}
						onPickTile={() => {}}
						controls={
							<>
								<span className={styles.viewSize}>{`${whole.width} × ${whole.height}`}</span>

								{look && control}
							</>
						}
						player={player}
						loop={loop}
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
	/** Which of its addresses it's at: `/name` opens it on a word, ready to be typed over. */
	address?: TPatternAddress;
}

export const PatternPage = ({ sharedId, address = "/patterns" }: IPatternPageProps) =>
	sharedId ? <SharedPatternView id={sharedId} /> : <OwnPatternPage address={address} />;

/** The generator: the settings beside the picture, kept in this browser as it changes. */
const OwnPatternPage = ({ address }: { address: TPatternAddress }) => {
	const navigate = useNavigate();
	const [opening] = useState(() => openingOf(address));
	const {
		picture,
		setPicture: putPicture,
		undoneTo,
		redoneTo,
		undo,
		redo,
		past,
		future,
		stepBy,
	} = usePictureHistory(opening.picture, pageHistory);
	// While a word's own picture has nothing changed on it, another word typed brings that one's own,
	// and another size the word's own at that size. From the first change on, it's all theirs.
	const [isOwn, setIsOwn] = useState(() => wordOwning(opening.picture) !== null);
	const setPicture = (next: IPatternPicture) => {
		const goesOn = isOwn && isSameButText(picture, next);
		const text = next.settings.words[0]?.text ?? "";
		const isResized = next.width !== picture.width || next.height !== picture.height;
		setIsOwn(goesOn);
		putPicture(goesOn && isResized && text.trim() !== "" ? ownPictureTyped(text, next) : next);
	};
	useEffect(() => {
		const text = picture.settings.words[0]?.text ?? "";
		if (!isOwn || text.trim() === "" || wordOwning(picture) !== null) {
			return;
		}
		const rest = window.setTimeout(
			() => putPicture(ownPictureTyped(text, picture)),
			OWN_PICTURE_REST_MS,
		);
		return () => window.clearTimeout(rest);
	}, [picture, isOwn]);
	// The pattern as a link opened in this visit had it, so changes can be taken back to it.
	const [linkedPicture, setLinkedPicture] = useState(opening.fromLink);
	const [isSharing, setIsSharing] = useState(false);
	// Beside the switch there's only room for the cup on a phone.
	const isPhone = useMediaQuery("(max-width: 420px)");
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
	// One pattern is looked at alone or among variations of it; one a link brought, alone, as is
	// the names page's word, which is what it's opened to see.
	const [view, setView] = useState<TPatternView>(
		opening.fromLink || address === "/name" ? "one" : readPatternView,
	);
	const showView = (next: TPatternView) => {
		setView(next);
		rememberPatternView(next);
	};
	const changeGrid = (patch: Partial<typeof grid>) =>
		setPicture({ ...picture, grid: { ...grid, ...patch } });
	// How one pattern moves, and where the playhead is: the settings column and the picture show
	// the settings as they are there. One that a link brought plays at once, as a short link's does.
	const {
		motion,
		playhead,
		setTime,
		setPlaying,
		setHeld,
		shownSettings,
		shownPicture,
		player,
		loop,
	} = usePatternPlayback(picture, !!opening.fromLink?.motion);
	// A pattern that starts moving plays, so the choice shows at once, as does an example put in
	// hand, from its start; one that stops, stops. A first keyframe set by hand moves nothing yet:
	// the playhead stays where it is, to be moved to where the next one goes.
	const followMotion = (next: TPatternMotion | undefined, startsOver = false) => {
		const moves = !!next && next.tracks.length > 0;
		const isFirstKey = !!next && next.tracks.every((track) => track.keys.length === 1);
		if (moves && !isFirstKey && (motion.tracks.length === 0 || startsOver)) {
			setTime(0);
			setPlaying(true);
		}
		if (!moves) {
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
	};
	// What's undone or redone is a picture as it was, named by its own size again.
	const step = (to: IPatternPicture | undefined, take: () => void) => {
		if (to) {
			take();
			setIsOwn(wordOwning(to) !== null);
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
	const takeVariation = (next: TPatternSettings) => {
		if (motion.tracks.length === 0) {
			setPicture({ ...picture, settings: next });
			return;
		}
		const moved = motionAfterThrow(motion, settings, next, true);
		setPicture({ ...picture, settings: next, motion: moved });
		followMotion(moved);
	};
	// Hotspots placed on the picture itself, a heat map's; it ends with the heat map.
	const hasHotspots = !grid.enabled && settings.kind === "heatmap";
	const [placesHotspots, setPlacesHotspots] = useState(false);
	const [pickedHotspot, setPickedHotspot] = useState<string | null>(null);
	useEffect(() => {
		if (!hasHotspots) {
			setPlacesHotspots(false);
		}
	}, [hasHotspots]);
	const { heat } = shownSettings;
	const placing: IHotspotPlacing | undefined =
		placesHotspots && hasHotspots && view === "one"
			? {
					settings: shownSettings,
					pickedId: pickedHotspot,
					onPick: setPickedHotspot,
					onAdd: (x, y) => {
						if (heat.points.length < MOST_HOTSPOTS) {
							const added = newHotspot(heat.points, { x, y });
							changeSettings({
								...shownSettings,
								heat: { ...heat, points: [...heat.points, added] },
							});
							setPickedHotspot(added.id);
						}
					},
					onMove: (id, x, y) =>
						changeSettings({ ...shownSettings, heat: withHotspotAt(heat, id, x, y) }),
					onRemove: (id) => changeSettings({ ...shownSettings, heat: withoutHotspot(heat, id) }),
					onDone: () => setPlacesHotspots(false),
				}
			: undefined;
	// Words moved on the picture itself; it ends with the last word that's there once.
	const hasPlacedWords =
		!grid.enabled &&
		hasTypedWords(settings) &&
		settings.words.some((word) => word.layout === "once");
	const [movesWords, setMovesWords] = useState(false);
	const [pickedWord, setPickedWord] = useState<string | null>(null);
	useEffect(() => {
		if (!hasPlacedWords) {
			setMovesWords(false);
		}
	}, [hasPlacedWords]);
	const moving: IWordPlacing | undefined =
		movesWords && hasPlacedWords && view === "one"
			? {
					settings: shownSettings,
					pickedId: pickedWord,
					onPick: setPickedWord,
					onChange: (id, patch) =>
						changeSettings({
							...shownSettings,
							words: shownSettings.words.map((word) =>
								word.id === id ? { ...word, ...patch } : word,
							),
						}),
					onDone: () => setMovesWords(false),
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
	const isBare =
		address === "/name" &&
		wordOwning(picture) !== null &&
		width === sizeForWindow().width &&
		height === sizeForWindow().height;
	/** The picture as the end of this page's address: a word alone while it's that word's own. */
	const linkOf = () =>
		isBare ? `/name#${nameToLink(settings.words[0].text)}` : `/patterns#${patternToLink(picture)}`;
	// The pattern in view is kept in this browser, so a reload or a later visit opens on it,
	// and the address stays clean: a link that brought one is taken off once it's applied.
	// Copy link makes the link to send. What's written on it is kept nowhere: while there are words
	// the address holds them instead, after its #, which a browser sends to no one.
	useEffect(() => {
		// The names page leaves the pattern kept for the patterns page alone, and holds its own there.
		const isHeld = address === "/name" || isWritten(picture);
		if (address === "/patterns") {
			rememberPatternPage(patternToLink(pictureWithoutWords(picture)));
		}
		const hold = (end: string) => {
			try {
				window.history.replaceState(
					{ ...window.history.state, holdsOwnPattern: end !== "" },
					"",
					`${window.location.pathname}${end}`,
				);
			} catch {
				// A browser that's had enough of them takes the next.
			}
		};
		if (!isHeld) {
			if (window.location.hash) {
				hold("");
			}
			return;
		}
		const rest = window.setTimeout(
			() => hold(isBare ? linkOf().slice("/name".length) : `#${patternToLink(picture)}`),
			ADDRESS_REST_MS,
		);
		return () => window.clearTimeout(rest);
	}, [picture]);
	// The editor is a click away: what it opens on is read in the meantime.
	useEffect(() => {
		readKeptSoon();
	}, []);
	// A link pasted into the address bar of this page, which doesn't load it again.
	useEffect(() => {
		const arrive = () => {
			const shared = pictureInAddress(address, picture);
			if (shared) {
				putPicture(shared);
				setIsOwn(wordOwning(shared) !== null);
				setLinkedPicture(shared);
				setView("one");
				setTime(0);
				setPlaying(!!shared.motion);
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
	const tileSettings = tile === null ? null : tileSettingsOf(grid, tile, settings);
	const setTile = (index: number, own: TPatternSettings | null) => {
		const { [index]: _dropped, ...others } = grid.ownTiles;
		changeGrid({ ownTiles: own ? { ...others, [index]: own } : others });
	};
	/** The word a grid's throws are of, which is its picture's own. */
	const typeInTiles = (text: string) => {
		const [first = wordWith(""), ...others] = settings.words;
		setPicture({
			...picture,
			settings: {
				...settings,
				words: text === "" && others.length === 0 ? [] : [{ ...first, text }, ...others],
			},
		});
	};
	const whole = wholeSizeOf(picture);
	const [firstTile] = grid.enabled ? gridTilesOf(picture) : [];
	const tileSize = firstTile
		? `${Math.round(firstTile.box.maxX - firstTile.box.minX)} × ${Math.round(firstTile.box.maxY - firstTile.box.minY)}`
		: "";
	const canSavePng = fitsInPng(whole, 1);
	const colorsShown = tileSettings?.colors ?? settings.colors;
	const palette = useMemo(() => [...new Set(colorsShown)], [colorsShown]);
	// Copy link leaves nothing else to see, so it shows a tick once it's done.
	const { isDone, markDone } = useDone();
	const copyLink = async () => {
		try {
			await navigator.clipboard.writeText(`${window.location.origin}${linkOf()}`);
			markDone("link");
			notify("Link copied", "Anyone who opens it sees this pattern.");
		} catch {
			notify("Couldn't copy the link", "This browser didn't allow it.", "error");
		}
	};
	// What a short link is listed as in this browser: the kind of pattern, or a grid.
	const shareName = nameOfPicture(picture);
	const isAsLinked =
		linkedPicture !== null && patternToLink(linkedPicture) === patternToLink(picture);
	const goBackTo = (linked: IPatternPicture) => {
		setPickedTile(null);
		putPicture(linked);
		setIsOwn(wordOwning(linked) !== null);
	};
	const openInEditor = async () => {
		// Without their font, the words are left out; the pattern opens all the same.
		openOnArrival(await docWithWords(picture).catch(() => docOfPicture(picture)));
		void navigate({ to: "/" });
	};
	const { look: tilesLook, control: tilesControl } = useTilesLook(picture);
	// Each of the variations is shown as one tile.
	const tilesShown = grid.enabled || view === "one" ? tilesControl : null;
	// What's set about the picture itself sits under it, apart from the pattern's settings: its
	// size in a popup (named by its preset and the size it comes out at), one pattern or a grid,
	// and how many of a tile's copies show.
	const pictureControls = (
		<div
			className={styles.controls}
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
								setPlacesHotspots(false);
								setMovesWords(false);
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
							<h1 className={styles.title}>{address === "/name" ? "Names" : "Patterns"}</h1>

							<PageSwitch current="patterns" />

							{/* On a phone the cup is at the right of the name's row. */}
							{isNarrow && (
								<span className={styles.cup}>
									{about}

									<SupportLink isCompact={isPhone} />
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
								isDone={isDone("link")}
								isCompact={folds >= 2}
								onClick={() => void copyLink()}
								moreLabel="More ways to share"
								menu={
									<MenuItem
										label="Share this pattern…"
										icon="link"
										description={
											isWritten(picture)
												? "A short link anyone can open; its words are kept with it"
												: "A short link anyone can open"
										}
										onClick={() => setIsSharing(true)}
									/>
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

							<Button
								variant="primary"
								icon="edit"
								isCompact={folds >= 4}
								onClick={() => void openInEditor()}
							>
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
										changeGrid(remixedGrid(grid, Math.floor(Math.random() * 1e9), settings))
									}
									onShuffle={() => changeGrid(shuffledGrid(grid, settings))}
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

										<TextField
											label="Word"
											hint="A name or any words, in every tile that hasn't a pattern of its own."
											value={settings.words[0]?.text ?? ""}
											placeholder="Type a name"
											onType={typeInTiles}
											onChange={typeInTiles}
										/>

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
								hotspotPlaces={{
									isOn: !!placing,
									// They're placed on the pattern alone, where it's large.
									onToggle: (isOn) => {
										setPlacesHotspots(isOn);
										if (isOn) {
											showView("one");
										}
									},
									pickedId: pickedHotspot,
									onPick: setPickedHotspot,
								}}
								wordPlaces={{
									isOn: !!moving,
									// As hotspots are, on the pattern alone.
									onToggle: (isOn) => {
										setMovesWords(isOn);
										if (isOn) {
											showView("one");
										}
									},
									pickedId: pickedWord,
									onPick: setPickedWord,
								}}
								startsTyping={opening.isSample && !isNarrow}
								isWordFirst={address === "/name"}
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
							placing={placing}
							moving={moving}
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
