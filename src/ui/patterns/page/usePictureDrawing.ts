import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";

import { type IPatternPicture, wholeSizeOf } from "#/editor/patterns/patternLink";
import type { ISize } from "#/lib/size";
import { drawDisplayList } from "#/render/canvas/drawCanvas";
import { holdsInk, INK_RESTS } from "#/render/canvas/drawMarbled";
import type { TInkCare } from "#/render/canvas/marbledShader";
import { newStillRuns } from "#/render/canvas/stillRuns";
import { canvasTokens } from "#/render/canvas/tokens";
import { newPictureFollower } from "#/render/pictures/pictureFollower";
import { isHeavy } from "#/render/pictures/pictureList";
import { drawRested, newRestedDrawing, putMoved } from "#/render/pictures/restedDrawing";
import { drawTiled, type IKeptTile, type ITiling, wholeTile } from "#/render/pictures/tiledPicture";
import { usePainter } from "#/render/pictures/usePainter";
import type { IPatternLoop } from "#/render/playing/patternLoop";
import { pictureOfList, usePatternList } from "#/render/playing/usePatternList";
import { isSmallDevice } from "#/render/workers/smallDevice";

import type { ITilesLook } from "../TilesLook";

import { drawGrid, type IDrawnTile } from "./drawGrid";

/** A phone has three pixels to a px: two look the same there, for less than half the work. */
const FINEST_ON_PHONE = 2;

/** Where the view puts the picture in its room, in px of the page. */
interface ISeen {
	zoom: number;
	left: number;
	top: number;
	room: ISize;
	middle: [number, number];
}

const tileSeen = (
	own: ISize,
	{ zoom, room, middle }: ISeen,
	sharpness: number,
	copies: ITilesLook,
) => {
	const tile = wholeTile(own, zoom * sharpness, copies.layout);

	return {
		...tile,
		x: Math.round((room.width / 2 + middle[0]) * sharpness - tile.width / 2),
		y: Math.round((room.height / 2 + middle[1]) * sharpness - tile.height / 2),
	};
};

interface IPictureDrawingProps {
	canvas: RefObject<HTMLCanvasElement | null>;
	picture: IPatternPicture;
	whole: ISize;
	copies: ITilesLook | null;
	loop?: IPatternLoop;
	isPlaying: boolean;
	isHeld: boolean;
	isCropping: boolean;
	seen: ISeen;
}

/** Draws the picture where the view has it, and says where that is once it's on whole pixels. */
export const usePictureDrawing = ({
	canvas,
	picture,
	whole,
	copies,
	loop,
	isPlaying,
	isHeld,
	isCropping,
	seen,
}: IPictureDrawingProps) => {
	const { zoom, left, top, room } = seen;
	const isGrid = picture.grid.enabled;
	const drawnTiles = useRef(new Map<number, IDrawnTile>());
	const keptTile = useRef<IKeptTile | null>(null);
	const stillRuns = useRef(newStillRuns());
	const rested = useRef(newRestedDrawing());
	const [isGripped, setIsGripped] = useState(false);
	const sharpness = Math.min(window.devicePixelRatio, isSmallDevice() ? FINEST_ON_PHONE : 4);
	const tile = copies && tileSeen(wholeSizeOf(picture), seen, sharpness, copies);
	const placing = {
		x: Math.round(left * sharpness),
		y: Math.round(top * sharpness),
		scale: zoom * sharpness,
	};
	// One pattern is drawn from its shapes each time, so it's sharp however close.
	// What would take the page long to draw is drawn by a worker, and the page only puts it where it goes.
	// A loop that plays is drawn here, from the lists it's kept as.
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
	// All of that's in the list, which comes a moment after the picture.
	// Going by the picture too, each frame of a loop would be drawn twice, first as the frame before.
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

		const clear = () => {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.clearRect(0, 0, width, height);
		};
		clear();

		if (copies && tile) {
			const { text, bg } = canvasTokens();
			const tiling: ITiling = {
				...tile,

				layout: copies.layout,
				sharpness,
				...(copies.shown === "nine" && {
					within: {
						x: tile.x - tile.width,
						y: tile.y - tile.height,
						width: tile.width * 3,
						height: tile.height * 3,
					},
				}),
				...(copies.showsEdges && { edgeColors: [bg, text] }),
			};
			keptTile.current = drawTiled(ctx, list, tiling, keptTile.current);

			return;
		}

		const drawPlaced = (inkCare: TInkCare) =>
			drawDisplayList(ctx, list, [placing.scale, 0, 0, placing.scale, placing.x, placing.y], {
				clipsToArtboard: true,
				...(loop && { stillRuns: stillRuns.current }),
				inkCare,
			});
		const hasInk = holdsInk(list);
		drawPlaced("quick");

		if (hasInk && !isPlaying) {
			const resting = window.setTimeout(() => {
				clear();
				drawPlaced("shown");
			}, INK_RESTS);

			return () => window.clearTimeout(resting);
		}
	}, [
		drawnFrom,
		list,
		isPainted,
		isPlaying,
		painter.count,
		zoom,
		left,
		top,
		room,
		copies?.shown,
		copies?.layout,
		copies?.showsEdges,
	]);
	// Dragged on the picture, a pattern that takes long to draw is moved as it was last meanwhile.
	// After every drawing, and after each change that has none yet.
	const follower = useRef(newPictureFollower());
	useLayoutEffect(() => {
		const shown = canvas.current;
		const drawn = isPainted ? painter.paintedNow()?.picture : list && pictureOfList(list);

		if (!(isGripped || isCropping) || !shown || !drawn || loop || isGrid || copies) {
			follower.current.stop();

			return;
		}

		follower.current.follow({
			canvas: shown,
			picture,
			drawn,
			whole,
			placing,
		});
	});

	return {
		setIsGripped,
		frame: tile
			? {
					left: (tile.x - tile.width) / sharpness,
					top: (tile.y - tile.height) / sharpness,
					width: (tile.width * 3) / sharpness,
					height: (tile.height * 3) / sharpness,
				}
			: {
					left,
					top,
					width: Math.round(whole.width * zoom),
					height: Math.round(whole.height * zoom),
				},
	};
};
