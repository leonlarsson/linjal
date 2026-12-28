import { type ReactNode, useEffect, useRef } from "react";

import { gridTilesOf, type IPatternPicture, wholeSizeOf } from "#/editor/patterns/patternLink";
import type { IPatternLoop } from "#/render/playing/patternLoop";
import { IconButton, MenuCheckboxItem, pressWithoutFocus, useArrows, ZoomControls } from "#/ui/kit";
import { BottomBar } from "#/ui/shell/BottomBar";

import { CropBar, CropOverlay, type ICropping } from "../handles/CropOverlay";
import { type IPatternGripsProps, PatternGrips } from "../handles/PatternGrips";
import {
	type IPlacingOnPicture,
	PlaceHandles,
	PlacingBar,
	shareInPicture,
} from "../handles/PlaceHandles";
import type { ITilesLook } from "../TilesLook";
import { usePictureView } from "../usePictureView";

import { useWhatIsCropped, viewToCrop } from "./cropView";
import { shareOf, TileButtons } from "./TileButtons";
import { usePictureDrag } from "./usePictureDrag";
import { usePictureDrawing } from "./usePictureDrawing";

import styles from "../PatternPage.module.css";

/** The zooms offered by name, and how far the picture can be zoomed at all. */
const ZOOMS = [0.25, 0.5, 1, 2, 4, 8];

const ZOOM_RANGE = { min: 0.05, max: 32 };

/** How far one press of an arrow key moves the picture, in px; with Shift, ten times as far. */
const VIEW_STEP = 24;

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

/** The picture in the room it's given, zoomed and dragged about, redrawn as the pattern changes. */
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
		...(cropping && { isStill: true, seenAs: (room) => viewToCrop(room, whole, picked) }),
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
	useArrows(canvas, {
		name: "Move view",
		onMove: (dx, dy) => moveTo(view.x - dx * VIEW_STEP, view.y - dy * VIEW_STEP),
	});
	// Another number of tiles is another picture: seen whole first.
	const tilesShown = tilesLook?.shown;
	useEffect(fit, [tilesShown]);
	const { frame, setIsGripped } = usePictureDrawing({
		canvas,
		picture,
		whole,
		copies,
		loop,
		isPlaying,
		isHeld,
		isCropping: !!cropping,
		seen: { zoom, left, top, room, middle: [view.x, view.y] },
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
	const { cropRoom, patternToCrop } = useWhatIsCropped(picture, pickedPattern, gripSize);
	const { onPicture, landFinger } = usePictureDrag({
		canvas,
		fingers,
		view,
		isSwiped: !!onSwipe && isFitted,
		onMove: moveTo,
		onSwipe: (by) => (by === null ? fit() : onSwipe?.(by)),
		onPress: (event) => {
			const [pressedX, pressedY] = placeOf(event);
			const [x, y] = [(pressedX - left) / zoom, (pressedY - top) / zoom];

			if (placing) {
				const at = shareInPicture(placing, whole, [x, y]);

				if (at) {
					placing.onAdd(...at);
				}
			} else if (isGrid) {
				const index = tiles.findIndex(
					({ box }) => x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY,
				);
				onPickTile?.(index < 0 ? null : index);
			}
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
					{...onPicture}
				/>

				<div className={styles.frame} data-endless={isEndless || undefined} style={frame}>
					{picked && <div className={styles.picked} style={shareOf(picked, whole)} />}

					{isGrid && onPickTile && (
						<TileButtons
							tiles={tiles}
							columns={picture.grid.columns}
							whole={whole}
							pickedTile={pickedTile}
							onPick={onPickTile}
						/>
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
