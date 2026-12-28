import { matrixOfShape } from "#/doc/display/posed";
import { localBoundsOf } from "#/doc/display/reach";
import { blockInFrame } from "#/doc/pixels/blockFrames";
import { type IDrawnPixels, pictureOf, placeAt } from "#/doc/pixels/draw";
import { colorOfPlace } from "#/doc/pixels/drawn";
import { paintOf, rememberPaint } from "#/doc/pixels/layers/paint";
import { copyOfPaint, type IPaint, type IPixelBox, restorePaint } from "#/doc/pixels/paint";
import {
	colorIdsOf,
	isBlockLayer,
	type TPaintLayer,
	type TPixels,
	type TPlacedBlock,
} from "#/doc/pixels/schema";
import { type IMask, maskOfPainted } from "#/doc/pixels/selection";
import {
	type ICanvas,
	type IPixelTool,
	type IToolOptions,
	newCanvas,
	strokeWith,
	type TPenTip,
	type TSpot,
	toolOf,
} from "#/doc/pixels/tools";
import type { TShape } from "#/doc/schema/shape";
import { applyMatrix, type IBounds, invert, type TMatrix, type TVec } from "#/lib/math";

import { forgetStrokeNote, notifyOfStroke } from "../asking/toasts";
import { sceneShown } from "../canvas/shown";
import { NO_SELECTION, useEditor } from "../store/store";
import type { IPointer } from "../tools/types";

import { blockToPaint, closedAt, type IOnBlock, openedAt, sayIfOver } from "./blockPaint";
import { around, commitPixels, hideLive, showLive, withPaint } from "./live";
import { selectedMask } from "./mask";
import { penTip, pickColor, pixelOptions, pixelToolOf, tipOf } from "./options";
import { withBrushColors } from "./ownBrushes";
import { withOthersPainted } from "./pickedFrames";
import {
	canChange,
	frameInHand,
	newPicture,
	paintLayerFor,
	pictureInHand,
	type TPixelShape,
	withColorInHand,
} from "./pictures";
import { type IPress, layerToWorkOn, seenUnder, whyNothingAt } from "./under";

/**
 * A stroke with a pixel tool. While the pointer is down it's painted on a copy of the layer, and only
 * the box each move changed is drawn again and shown (through the store's `preview`), so it's as
 * quick on a large picture as on a small one. The document changes once, when the pointer lets go.
 */
interface IStep {
	spot: TSpot;
	/** The tip there, when a pen draws. */
	pen?: TPenTip;
}

interface IStroke {
	shape: TPixelShape;
	/** The picture isn't in the document yet: this stroke makes it. */
	isNew: boolean;
	layer: TPaintLayer;
	/** What it was begun over, until it's been said where the paint goes; null where that's plain. */
	over: { pixels: TPixels; press: IPress } | null;
	/** The block it's painted on, and the picture that's in, not opened up for the stroke. */
	onBlock: (IOnBlock & { whole: TPixels }) | null;
	tool: IPixelTool;
	options: IToolOptions;
	/** From the page to the shape's own space, as the shape lay when it was pressed. */
	inverse: TMatrix;
	box: IBounds;
	paint: IPaint;
	colorIds: readonly string[];
	/** What the tool sees: the picture as it was. */
	before: IDrawnPixels;
	canvas: ICanvas;
	/** What it keeps to: the pixels selected. */
	mask: IMask | null;
	/** Everything it has changed so far. */
	changed: IPixelBox | null;
	from: TSpot;
	last: TSpot;
	/** For what's drawn as one goes. */
	goTo: ReturnType<typeof strokeWith> | null;
	/** For what's drawn as one goes: every place it came to, but for the end of a straight part. */
	path: IStep[];
	/** With Shift: where the straight part from the last of the path ends for now. */
	straightTo: IStep | null;
	/** With Shift pressed first: the end of the stroke before, which a click draws a line from. */
	joinsFrom: TSpot | null;
	/** The paint without this stroke, for what's drawn again at every move. */
	unpainted: IPaint;
	/** What it's painted on in another frame; null where there's nothing it may paint on. */
	canvasIn: (paint: IPaint, frameId: string) => ICanvas | null;
}

let stroke: IStroke | null = null;

/** Where the last stroke drawn as one goes ended. */
let lastEnd: { shapeId: string; spot: TSpot } | null = null;

/** Which pixel of a picture a place on the page is; it can be off the picture. */
export const pixelUnder = (
	{ pixels }: TPixelShape,
	inverse: TMatrix,
	box: IBounds,
	at: TVec,
): TSpot => {
	const [x, y] = applyMatrix(inverse, at);

	return [
		Math.floor(((x - box.minX) / (box.maxX - box.minX)) * pixels.width),
		Math.floor(((y - box.minY) / (box.maxY - box.minY)) * pixels.height),
	];
};

/** Where a shape lies on the page at the playhead, with what moves it. */
export const placeOf = (shape: TShape): TMatrix => {
	return sceneShown(useEditor.getState()).byId.get(shape.id)?.matrix ?? matrixOfShape(shape);
};

/** Puts what's been drawn so far on the canvas, by the box it changed. */
const show = (now: IStroke) => {
	const box = now.canvas.takeChanged();

	if (box) {
		if (!now.changed) {
			forgetStrokeNote();
		}

		if (!now.changed && now.over) {
			sayIfOver(now.over.pixels, now.over.press);
			now.over = null;
		}

		now.changed = around(now.changed, box);
		const { layer, paint } = now;
		showLive(now, now.shape.pixels, now.changed, { layerId: layer.id, paint }, box);
	}
};

/** Takes the color under the pointer in hand. */
export const pickAt = (at: TVec) => {
	const shape = pictureInHand(useEditor.getState());

	if (!shape) {
		return;
	}

	const spot = pixelUnder(shape, invert(placeOf(shape)), localBoundsOf(shape), at);
	const place = placeAt(pictureOf(shape.pixels, frameInHand(shape.pixels)), spot);

	if (place !== null) {
		const ids = colorIdsOf(shape.pixels);
		const { color, shade } = colorOfPlace(place, ids.length);
		pickColor(ids[color] ?? "leaf", shade);
	}
};

/** What a tool pressed at a spot of the picture in hand paints on: a block, or else a layer. */
const targetAt = (shape: TPixelShape, tool: IPixelTool, spot: TSpot) => {
	const options = pixelOptions();
	const { layerId, pickedBlockIds: pickedIds } = options;
	const press = { spot, size: tipOf(options, tool).size, frameId: frameInHand(shape.pixels) };

	return { press, onBlock: blockToPaint(shape.pixels, tool, { ...press, layerId, pickedIds }) };
};

let pointed: { key: string; pixels: TPixels; blockId: string | null } | null = null;

/** The block that a stroke begun at a place would be painted on, or that the one going on is. */
export const blockStruckAt = (at: TVec): TPlacedBlock | null => {
	const shape = stroke?.shape ?? pictureInHand(useEditor.getState());
	const options = pixelOptions();
	const tool = pixelToolOf(options);

	if (!shape || !tool) {
		return null;
	}

	const pixels = stroke?.onBlock?.whole ?? shape.pixels;
	let blockId = stroke ? (stroke.onBlock?.blockId ?? null) : null;

	if (!stroke) {
		const spot = pixelUnder(shape, invert(placeOf(shape)), localBoundsOf(shape), at);
		const { layerId, pickedBlockIds } = options;
		const { size } = tipOf(options, tool);
		const key = [tool.id, size, layerId, frameInHand(pixels), ...pickedBlockIds, ...spot].join();

		if (pointed?.key !== key || pointed.pixels !== pixels) {
			pointed = { key, pixels, blockId: targetAt(shape, tool, spot).onBlock?.blockId ?? null };
		}

		blockId = pointed.blockId;
	}

	for (const layer of blockId === null ? [] : pixels.layers) {
		const placed = isBlockLayer(layer) && layer.blocks.find(({ id }) => id === blockId);

		if (placed) {
			return blockInFrame(placed, pixels.frames, frameInHand(pixels));
		}
	}

	return null;
};

/** What a stroke goes by of the pointer. */
type TPlace = Pick<IPointer, "doc" | "shift" | "pressure" | "passed" | "isEraser">;

export const beginStroke = ({ doc: at, shift: isStraight, pressure, isEraser }: TPlace) => {
	const state = useEditor.getState();
	const options = pixelOptions();
	const tool = isEraser ? toolOf("eraser") : pixelToolOf(options);

	if (state.isPlaying) {
		state.setPlaying(false);
	}

	const inHand = pictureInHand(state);
	const found = inHand ?? newPicture(state.doc);
	const isOnThings = tool?.sees === "thing";
	const pressed = pixelUnder(found, invert(placeOf(found)), localBoundsOf(found), at);
	const { press, onBlock } =
		tool && inHand
			? targetAt(found, tool, pressed)
			: { press: { spot: pressed, size: 1, frameId: frameInHand(found.pixels) }, onBlock: null };
	const { layerId } = options;
	const { pixels: layered, layer } = onBlock
		? openedAt(found.pixels, onBlock, press.frameId)
		: paintLayerFor(
				found.pixels,
				isOnThings ? (layerToWorkOn(found.pixels, layerId, press)?.id ?? null) : layerId,
				tool?.group === "nature" ? tool.name : undefined,
			);

	if (!tool || !canChange(found, layer) || !layer) {
		return;
	}

	const shape = { ...found, pixels: withBrushColors(withColorInHand(layered)) };
	const { pixels } = shape;
	const colorIds = colorIdsOf(pixels);
	const frameId = frameInHand(pixels);
	const shown = pictureOf(pixels, frameId);
	const paint = copyOfPaint(paintOf(pixels, layer, frameId));
	const { shade, texture, isLit, mirror, wraps, isFilled, letters, stamp } = options;
	const tip = tipOf(options, tool);
	const toolOptions: IToolOptions = {
		// One of another picture's own colors, say.
		of: colorIds.includes(options.of) ? options.of : "leaf",
		shade,
		texture,
		isLit,
		mirror,
		wraps,
		isFilled,
		letters,
		stamp,
		size: tip.size,
		tipShape: tip.shape,
		hardness: tip.hardness,
		sets: options.toolSets[tool.id] ?? {},
		seed: Math.floor(Math.random() * 0x7fffffff),
	};
	const before = isOnThings ? seenUnder(pixels, layer, frameId) : shown;
	const selected = inHand ? selectedMask(inHand) : null;
	const maskOn = (one: IPaint) => (layer.keepsEmpty ? maskOfPainted(one, selected) : selected);
	const mask = maskOn(paint);

	if (layer.keepsEmpty && !mask) {
		notifyOfStroke(
			selected ? "Nothing painted there" : "Nothing painted on this layer",
			"Its empty pixels are locked. Turn off Lock empty under Layer to paint on them.",
		);

		return;
	}

	const canvas = newCanvas(paint, before, colorIds, toolOptions, mask);
	const inverse = invert(placeOf(shape));
	const box = localBoundsOf(shape);
	const from = pixelUnder(shape, inverse, box, at);
	const pen = penTip(options, tip, pressure);

	if (pen && !options.hasPen) {
		options.set({ hasPen: true });
	}

	stroke = {
		shape,
		isNew: inHand === null,
		layer,
		over: onBlock || !inHand || tool.id === "eraser" ? null : { pixels: found.pixels, press },
		onBlock: onBlock && { ...onBlock, whole: withBrushColors(withColorInHand(found.pixels)) },
		tool,
		options: toolOptions,
		inverse,
		box,
		paint,
		colorIds,
		before,
		canvas,
		mask,
		changed: null,
		from,
		last: from,
		goTo: tool.dab ? strokeWith(tool, canvas) : null,
		path: [{ spot: from, pen }],
		straightTo: null,
		joinsFrom: isStraight && lastEnd?.shapeId === shape.id ? lastEnd.spot : null,
		unpainted: copyOfPaint(paint),
		canvasIn: (other, id) => {
			const mask = maskOn(other);
			const seen = isOnThings ? seenUnder(pixels, layer, id) : pictureOf(pixels, id);

			return layer.keepsEmpty && !mask ? null : newCanvas(other, seen, colorIds, toolOptions, mask);
		},
	};
	stroke.goTo?.(...from, pen);
	tool.press?.(canvas, ...from);
	tool.drag?.(canvas, from, from);
	show(stroke);
};

/**
 * With Shift: a square or a circle, or a line that comes out clean in pixels, which is level,
 * upright, at 45° or two along for every one across.
 */
const straightened = ([ax, ay]: TSpot, [bx, by]: TSpot, isLine: boolean): TSpot => {
	const [across, down] = [bx - ax, by - ay];
	const long = Math.max(Math.abs(across), Math.abs(down));
	const slope = long ? Math.min(Math.abs(across), Math.abs(down)) / long : 0;
	const isFlat = Math.abs(across) > Math.abs(down);
	const to = (x: number, y: number): TSpot => [
		ax + (across < 0 ? -x : x),
		ay + (down < 0 ? -y : y),
	];

	// Halfway between one of those and the next.
	if (isLine && slope < 0.236) {
		return isFlat ? to(long, 0) : to(0, long);
	}

	if (isLine && slope < 0.721) {
		// An odd length, so every step of it is two pixels.
		const short = Math.floor(long / 2);

		return isFlat ? to(short * 2 + 1, short) : to(short, short * 2 + 1);
	}

	return to(long, long);
};

/** Draws the whole stroke again from the paint as it was. */
const drawAgain = (now: IStroke, draw: (canvas: ICanvas) => void) => {
	// Where the one before was has to be drawn again too, though this one may not reach it.
	const undone = now.changed;

	if (undone) {
		restorePaint(now.paint, now.unpainted, undone);
	}

	now.canvas = newCanvas(now.paint, now.before, now.colorIds, now.options, now.mask);
	draw(now.canvas);
	const drawn = now.canvas.takeChanged();
	now.canvas.touch(around(undone, drawn));
	show(now);
	now.changed = drawn;
};

/** Draws what's drawn as one goes along other places, and can go on from the last of them. */
const goAlong = (now: IStroke, path: readonly IStep[]) =>
	drawAgain(now, (canvas) => {
		const goTo = strokeWith(now.tool, canvas);

		for (const { spot, pen } of path) {
			goTo(...spot, pen);
		}

		now.goTo = goTo;
	});

export const goOnWithStroke = ({ doc, shift: isStraight, pressure, passed = [] }: TPlace) => {
	const now = stroke;

	if (!now) {
		return;
	}

	const { tool, from, path } = now;
	const spotAt = (at: TVec) => pixelUnder(now.shape, now.inverse, now.box, at);
	const penAt = (hard: number | undefined) => penTip(pixelOptions(), now.options, hard);
	const under = spotAt(doc);
	const pen = penAt(pressure);
	// A straight part of a stroke starts where Shift was pressed, and one goes on by hand from its end.
	const start = (tool.dab && path.at(-1)?.spot) || from;
	const spot = isStraight ? straightened(start, under, !tool.isBoxed) : under;
	const isStraightStill = isStraight === (now.straightTo !== null);
	const isHere = spot[0] === now.last[0] && spot[1] === now.last[1];

	if (isHere && (tool.drag || (isStraightStill && !pen))) {
		return;
	}

	now.last = spot;

	if (tool.drag) {
		drawAgain(now, (canvas) => tool.drag?.(canvas, from, spot));
	} else if (tool.dab && isStraight) {
		now.straightTo = { spot, pen };
		goAlong(now, [...path, now.straightTo]);
	} else if (tool.dab) {
		if (now.straightTo) {
			path.push(now.straightTo);
			now.straightTo = null;
		}

		const steps = passed.map((one) => ({ spot: spotAt(one.doc), pen: penAt(one.pressure) }));

		for (const step of [...steps, { spot, pen }]) {
			path.push(step);
			now.goTo?.(...step.spot, step.pen);
		}

		show(now);
	}
};

/** Draws all of a stroke that's done, for a frame it wasn't drawn in. */
const drawWhole = ({ tool, from, last, path, straightTo }: IStroke, canvas: ICanvas) => {
	tool.press?.(canvas, ...from);
	tool.drag?.(canvas, from, last);

	if (tool.dab) {
		const goTo = strokeWith(tool, canvas);

		for (const { spot, pen } of straightTo ? [...path, straightTo] : path) {
			goTo(...spot, pen);
		}
	}
};

/** Ends it without a trace. */
export const dropStroke = () => {
	if (!stroke) {
		return false;
	}

	stroke = null;
	hideLive();

	return true;
};

/** Writes it into the document, as one step of undo. */
export const endStroke = () => {
	const now = stroke;
	stroke = null;

	if (!now) {
		return;
	}

	if (now.tool.dab) {
		if (now.joinsFrom && !now.straightTo && now.path.length === 1) {
			// Shift and a click: a line from where the last stroke ended.
			now.path = [{ spot: now.joinsFrom }, { spot: now.from }];
			goAlong(now, now.path);
		}

		lastEnd = { shapeId: now.shape.id, spot: now.last };
	}

	const state = useEditor.getState();
	const { shape, layer, changed, paint, colorIds } = now;
	const { next: here, boxes, isSame: isSameHere } = withPaint(shape.pixels, layer, paint, changed);
	const next = now.onBlock
		? here
		: withOthersPainted(here, layer.id, (other, frameId) => {
				const canvas = now.canvasIn(other, frameId);

				if (canvas) {
					drawWhole(now, canvas);
				}

				return canvas?.takeChanged() ?? null;
			});
	const isSame = isSameHere && next === here;

	if (isSame && (!now.isNew || now.tool.sees === "thing")) {
		hideLive();

		if (now.tool.sees === "thing" || now.tool.id === "eraser") {
			const { from: spot, options, tool } = now;
			notifyOfStroke(
				...whyNothingAt(shape.pixels, layer, {
					spot,
					size: options.size,
					frameId: frameInHand(shape.pixels),
					tool,
				}),
			);
		}

		return;
	}

	if (now.onBlock) {
		const { whole, layerId } = now.onBlock;
		commitPixels(now, closedAt(whole, now.onBlock, paint, frameInHand(whole)));
		pixelOptions().set({ layerId });

		return;
	}

	rememberPaint(boxes, paint, colorIds);
	commitPixels(now, next, { isAsShown: true });
	pixelOptions().set({ layerId: layer.id });

	if (now.isNew) {
		state.select({ ...NO_SELECTION, shapeIds: [shape.id] });
	}
};
