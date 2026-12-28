import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { boxInsideMargin } from "#/doc/patterns/sizes";
import {
	gridTilesOf,
	type IPatternPicture,
	pictureAcross,
	wholeSizeOf,
} from "#/editor/patterns/patternLink";
import { drawDisplayList } from "#/render/canvas/drawCanvas";
import { newStillRuns } from "#/render/canvas/stillRuns";
import { canvasTokens } from "#/render/canvas/tokens";
import { newPictureFollower } from "#/render/pictures/pictureFollower";
import { isHeavy } from "#/render/pictures/pictureList";
import { drawRested, newRestedDrawing, putMoved } from "#/render/pictures/restedDrawing";
import { drawTiled, type IKeptTile, type ITiling, wholeTile } from "#/render/pictures/tiledPicture";
import { usePainter } from "#/render/pictures/usePainter";
import { type IPatternLoop } from "#/render/playing/patternLoop";
import { pictureOfList, usePatternList } from "#/render/playing/usePatternList";
import { IconButton, MenuCheckboxItem, pressWithoutFocus, useArrows, ZoomControls } from "#/ui/kit";
import { BottomBar } from "#/ui/shell/BottomBar";

import { CropBar, CropOverlay, cropRoomAround, type ICropping } from "../handles/CropOverlay";
import { type IPatternGripsProps, PatternGrips } from "../handles/PatternGrips";
import {
	type IPlacingOnPicture,
	PlaceHandles,
	PlacingBar,
	shareInPicture,
} from "../handles/PlaceHandles";
import { type ITilesLook } from "../TilesLook";
import { type TFinger, usePictureView } from "../usePictureView";

import { drawGrid, type IDrawnTile } from "./drawGrid";

import styles from "../PatternPage.module.css";

/** The zooms offered by name, and how far the picture can be zoomed at all. */
const ZOOMS = [0.25, 0.5, 1, 2, 4, 8];

const ZOOM_RANGE = { min: 0.05, max: 32 };

/** How far one press of an arrow key moves the picture, in px; with Shift, ten times as far. */
const VIEW_STEP = 24;

/** How far the pointer travels, in px, before a press on the picture is a drag and not a click. */
const DRAG_START = 3;

/** The picture in the room it's given, zoomed and dragged about, redrawn as the pattern changes. */
export interface IPreviewProps {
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

export const Preview = ({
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
