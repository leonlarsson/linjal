import { type IPosedShape } from "#/doc/display/posed";
import { localBoundsOf } from "#/doc/display/reach";
import {
	type IDrawnPixels,
	type IPixelPicture,
	NOTHING,
	pictureOf,
} from "#/doc/pixels/picture/draw";
import { type TToolSets } from "#/doc/pixels/tools";
import { sceneShown } from "#/editor/canvas/shown";
import { edgesFor } from "#/editor/pixels/edges";
import { useOnionSkin } from "#/editor/pixels/frames";
import { pixelOptions, pixelToolOf } from "#/editor/pixels/options";
import { pictureInHand } from "#/editor/pixels/pictures";
import { editor, toScreen } from "#/editor/store/store";
import { type IToolOverlay } from "#/editor/tools/types";
import { parseColor, withAlpha } from "#/lib/color";
import { chromeFont } from "#/lib/look";
import { clamp, multiply, type TVec } from "#/lib/math";

import { spareCanvas } from "../context";
import { changedSince, pixelCanvasOf } from "../pixelPictures";
import { canvasTokens } from "../tokens";

import { type TContext, type TState } from "./outlines";

/** A brush's pixels in one color, a pixel to a pixel: put there in one go, however many there are. */
const pictureOfTip = ({ size, inked }: { size: number; inked: Uint8Array }, color: string) => {
	const picture = spareCanvas();
	picture.width = size;
	picture.height = size;
	const ctx = picture.getContext("2d");

	if (ctx) {
		const image = ctx.createImageData(size, size);
		inked.forEach((one, i) => {
			image.data[i * 4 + 3] = one * 255;
		});
		ctx.putImageData(image, 0, 0);
		ctx.globalCompositeOperation = "source-in";
		ctx.fillStyle = color;
		ctx.fillRect(0, 0, size, size);
	}

	return picture;
};

/** What a brush touches: a thin line round its pixels, dark under light so it shows on any color. */
export const drawBrush = (
	ctx: TContext,
	state: TState,
	{ outline, resizing }: NonNullable<IToolOverlay["brush"]>,
) => {
	const tokens = canvasTokens();
	const onScreen = (p: TVec) => toScreen(state.view, p);
	ctx.save();

	if (resizing) {
		if ("tip" in resizing) {
			const { size, place } = resizing.tip;
			ctx.save();
			const { zoom, x, y } = state.view;
			ctx.transform(...multiply([zoom, 0, 0, zoom, x, y], place));
			ctx.imageSmoothingEnabled = false;
			ctx.drawImage(pictureOfTip(resizing.tip, withAlpha(tokens.hot, 0.65)), 0, 0, size, size);
			ctx.restore();
		} else {
			ctx.fillStyle = withAlpha(tokens.hot, 0.65);
			ctx.beginPath();

			for (const cell of resizing.cells) {
				cell.forEach((p, i) => {
					ctx[i === 0 ? "moveTo" : "lineTo"](...onScreen(p));
				});
				ctx.closePath();
			}

			ctx.fill();
		}
	}

	ctx.lineCap = "square";

	for (const [color, width] of [
		[withAlpha(tokens.bg, 0.8), 3],
		[tokens.text, 1],
	] as const) {
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.beginPath();

		for (const [from, to] of outline) {
			ctx.moveTo(...onScreen(from));
			ctx.lineTo(...onScreen(to));
		}

		ctx.stroke();
	}

	if (resizing) {
		const ends = outline.map(([from]) => onScreen(from));
		const right = Math.max(...ends.map(([x]) => x));
		const middle = (Math.min(...ends.map(([, y]) => y)) + Math.max(...ends.map(([, y]) => y))) / 2;
		ctx.font = chromeFont(11);
		const width = Math.ceil(Math.max(...resizing.words.map((one) => ctx.measureText(one).width)));
		const height = resizing.words.length * 16 + 8;
		const { viewportSize } = state;
		// Beside the brush, and always in the window however large it gets.
		const left = Math.round(clamp(right + 12, 4, Math.max(viewportSize.width - width - 20, 4)));
		const top = Math.round(
			clamp(middle - height / 2, 4, Math.max(viewportSize.height - height - 4, 4)),
		);
		ctx.fillStyle = tokens.surface;
		ctx.fillRect(left, top, width + 16, height);
		ctx.fillStyle = tokens.text;
		ctx.textBaseline = "middle";
		resizing.words.forEach((one, i) => {
			ctx.fillText(one, left + 8, top + 12 + i * 16 + 0.5);
		});
	}

	ctx.restore();
};

const ghosts = new Map<string, { of: IPixelPicture; under: IPixelPicture; ghost: IPixelPicture }>();

/** A picture in one color, where another has nothing: it never covers what's being drawn. */
const ghostOf = (key: string, of: IPixelPicture, under: IPixelPicture, color: string) => {
	const known = ghosts.get(key);

	if (known?.of === of && known.under === under) {
		return known.ghost;
	}

	const { width, height } = of;
	const isSameSize = known?.ghost.at.length === of.at.length && known.ghost.width === width;
	const at = isSameSize ? known.ghost.at : new Uint16Array(width * height);
	const whole = { left: 0, top: 0, right: width, bottom: height };
	// At a stroke's every move, only the little that it changed.
	const box = (isSameSize && known.of === of && changedSince(under, known.under)) || whole;

	for (let y = box.top; y < box.bottom; y++) {
		for (let i = y * width + box.left; i < y * width + box.right; i++) {
			at[i] = under.at[i] === NOTHING && of.at[i] !== NOTHING ? 0 : NOTHING;
		}
	}

	const { r, g, b } = parseColor(color);
	const ghost: IPixelPicture = {
		width,
		height,
		at,
		table: Uint8Array.from([r, g, b]),
		since: isSameSize ? { picture: known.ghost, box } : undefined,
	};
	ghosts.set(key, { of, under, ghost });

	return ghost;
};

const NO_SETS: TToolSets = {};

const putOver = (
	ctx: TContext,
	state: TState,
	posed: IPosedShape,
	picture: IPixelPicture,
	opacity: number,
) => {
	const { minX, minY, maxX, maxY } = localBoundsOf(posed.shape);
	ctx.save();
	ctx.translate(...toScreen(state.view, [0, 0]));
	ctx.scale(state.view.zoom, state.view.zoom);
	ctx.transform(...posed.matrix);
	ctx.imageSmoothingEnabled = false;
	ctx.globalAlpha = opacity;
	ctx.drawImage(pixelCanvasOf(picture), minX, minY, maxX - minX, maxY - minY);
	ctx.restore();
};

/** The frames next to the one that's drawn on, faint, where it has nothing itself. */
export const drawOnionSkin = (ctx: TContext, state: TState) => {
	const { showsBefore, showsAfter } = useOnionSkin.getState();
	const inHand = state.isInPixels && state.tool === "pixels" ? pictureInHand(state) : null;

	if (!inHand || inHand.pixels.frames.length < 2 || (!showsBefore && !showsAfter)) {
		return;
	}

	const posed = sceneShown(state).byId.get(inHand.id);
	const pixels = posed?.shape.pixels;
	const kept = pictureInHand(editor())?.pixels;

	if (!posed || !pixels || !kept) {
		return;
	}

	const { frames } = kept;
	const at = frames.findIndex(({ id }) => id === posed.pixelFrameId);
	const tokens = canvasTokens();
	const under = pictureOf(pixels, posed.pixelFrameId);

	for (const [key, frame, color] of [
		["before", showsBefore ? frames[at - 1] : undefined, tokens.hot],
		["after", showsAfter ? frames[at + 1] : undefined, tokens.accent],
	] as const) {
		if (frame) {
			const ghost = ghostOf(key, pictureOf(kept, frame.id), under, color);
			putOver(ctx, state, posed, ghost, 0.35);
		}
	}
};

/** The marked edges as a picture, kept with the edges they're of. */
const edgePictures = new WeakMap<IDrawnPixels, IPixelPicture>();

/** Where the tool in hand can work, for one that only works along edges. */
export const drawPixelEdges = (ctx: TContext, state: TState) => {
	const options = pixelOptions();
	const inHand = state.isInPixels && state.tool === "pixels" ? pictureInHand(editor()) : null;
	const tool = pixelToolOf(options);
	const posed = inHand && sceneShown(state).byId.get(inHand.id);

	if (!inHand || !posed || !tool?.worksAt || !options.showsEdges) {
		return;
	}

	const edges = edgesFor(inHand.pixels, {
		tool,
		sets: options.toolSets[tool.id] ?? NO_SETS,
		frameId: posed.pixelFrameId ?? inHand.pixels.frames[0].id,
		layerId: options.layerId,
	});
	let picture = edgePictures.get(edges);

	if (!picture) {
		const { r, g, b } = parseColor(canvasTokens().hot);
		picture = { ...edges, table: Uint8Array.from([r, g, b]) };
		edgePictures.set(edges, picture);
	}

	putOver(ctx, state, posed, picture, 0.85);
};
