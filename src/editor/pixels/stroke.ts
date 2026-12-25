import { localBoundsOf, matrixOfShape } from "#/doc/displayList";
import {
	drawPixels,
	type IDrawnPixels,
	type IPixelPicture,
	paintOf,
	pictureOf,
	placeAt,
	rememberPaint,
	rememberPicture,
	showPicture,
} from "#/doc/pixels/draw";
import {
	copyOfPaint,
	type IPaint,
	type IPixelBox,
	packedPaint,
	restorePaint,
} from "#/doc/pixels/paint";
import { SHADES } from "#/doc/pixels/ramps";
import { colorIdsOf, sheetAt, type TPaintLayer, type TPixels } from "#/doc/pixels/schema";
import {
	type ICanvas,
	type IPixelTool,
	type IToolOptions,
	newCanvas,
	strokeWith,
	type TSpot,
} from "#/doc/pixels/tools";
import type { TDoc, TShape } from "#/doc/schema";
import { applyMatrix, type IBounds, invert, type TMatrix, type TVec } from "#/lib/math";

import { sceneShown } from "../shown";
import { NO_SELECTION, useEditor } from "../store";
import { notify } from "../toasts";

import { PICK_ID, pickColor, pickTool, pixelOptions, pixelToolOf, tipOf } from "./options";
import {
	layerInHand,
	newPicture,
	pictureInHand,
	type TPixelShape,
	withColorInHand,
} from "./pictures";

/**
 * A stroke with a pixel tool. While the pointer is down it's painted on a copy of the layer, and only
 * the box each move changed is drawn again and shown (through the store's `preview`), so it's as
 * quick on a large picture as on a small one. The document changes once, when the pointer lets go.
 */
interface IStroke {
	shape: TPixelShape;
	/** The picture isn't in the document yet: this stroke makes it. */
	isNew: boolean;
	layer: TPaintLayer;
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
	picture: IPixelPicture;
	/** Everything it has changed so far. */
	changed: IPixelBox | null;
	from: TSpot;
	last: TSpot;
	/** For what's drawn as one goes. */
	goTo: ((x: number, y: number) => void) | null;
	/** For what's drawn as one goes: every place it came to, but for the end of a straight part. */
	path: TSpot[];
	/** With Shift: where the straight part from the last of the path ends for now. */
	straightTo: TSpot | null;
	/** With Shift pressed first: the end of the stroke before, which a click draws a line from. */
	joinsFrom: TSpot | null;
	/** The paint without this stroke, for what's drawn again at every move. */
	unpainted: IPaint;
}

let stroke: IStroke | null = null;

/** Where the last stroke drawn as one goes ended. */
let lastEnd: { shapeId: string; spot: TSpot } | null = null;

/** The box round two. */
const around = (one: IPixelBox | null, other: IPixelBox | null): IPixelBox | null =>
	one && other
		? {
				left: Math.min(one.left, other.left),
				top: Math.min(one.top, other.top),
				right: Math.max(one.right, other.right),
				bottom: Math.max(one.bottom, other.bottom),
			}
		: (one ?? other);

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
	if (!box) {
		return;
	}
	now.changed = around(now.changed, box);
	const { at, width, height, table } = now.picture;
	const { shape, layer, paint } = now;
	drawPixels(shape.pixels, { into: now.picture, box, inHand: { layerId: layer.id, paint } });
	now.picture = { at, width, height, table, since: { picture: now.picture, box } };
	const pixels: TPixels = { ...shape.pixels };
	showPicture(pixels, now.picture);
	const isDrawn = ({ id, linkId }: TShape) =>
		id === shape.id || (linkId !== null && linkId === shape.linkId);
	const apply = ({ shapes, groups }: TDoc) => ({
		groups,
		shapes: now.isNew
			? [...shapes, { ...shape, pixels }]
			: shapes.map((one) => (isDrawn(one) ? { ...one, pixels } : one)),
	});
	useEditor.getState().setPreview({ apply, shapeCount: 1 });
};

/** Whether the picture can be drawn on; if not, says why. */
const canDrawOn = (shape: TPixelShape, layer: TPaintLayer | null): layer is TPaintLayer => {
	const why = shape.isHidden
		? ["The picture is hidden", "Show it in the layers list to draw on it."]
		: shape.isLocked
			? ["The picture is locked", "Unlock it in the layers list to draw on it."]
			: !layer
				? ["The picture has no layer to paint on", "Add one under Layers in the inspector."]
				: layer.isHidden
					? ["The layer is hidden", "Show it under Layers in the inspector to paint on it."]
					: layer.isLocked
						? ["The layer is locked", "Unlock it, or pick another, to paint."]
						: null;
	if (why) {
		notify(why[0], why[1]);
	}
	return why === null;
};

/** Takes the color under the pointer in hand. */
export const pickAt = (at: TVec) => {
	const shape = pictureInHand(useEditor.getState());
	if (!shape) {
		return;
	}
	const spot = pixelUnder(shape, invert(placeOf(shape)), localBoundsOf(shape), at);
	const place = placeAt(pictureOf(shape.pixels), spot);
	if (place !== null) {
		pickColor(colorIdsOf(shape.pixels)[Math.floor(place / SHADES)] ?? "leaf", place % SHADES);
	}
};

export const beginStroke = (at: TVec, isStraight = false) => {
	const state = useEditor.getState();
	const options = pixelOptions();
	if (options.toolId === PICK_ID) {
		pickAt(at);
		pickTool(options.toolBeforePick);
		return;
	}
	const tool = pixelToolOf(options);
	const inHand = pictureInHand(state);
	const found = inHand ?? newPicture(state.doc);
	const layer = layerInHand(found.pixels, options.layerId);
	if (!tool || !canDrawOn(found, layer)) {
		return;
	}
	const shape = { ...found, pixels: withColorInHand(found.pixels) };
	const { pixels } = shape;
	const colorIds = colorIdsOf(pixels);
	const shown = pictureOf(pixels);
	const paint = copyOfPaint(paintOf(pixels, layer));
	const { shade, texture, isLit, mirror, wraps, isFilled } = options;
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
		size: tip.size,
		tipShape: tip.shape,
		hardness: tip.hardness,
		seed: Math.floor(Math.random() * 0x7fffffff),
	};
	const before = tool.sees === "layer" ? drawPixels(pixels, { layerId: layer.id }) : shown;
	const canvas = newCanvas(paint, before, colorIds, toolOptions);
	const inverse = invert(placeOf(shape));
	const box = localBoundsOf(shape);
	const from = pixelUnder(shape, inverse, box, at);
	stroke = {
		shape,
		isNew: inHand === null,
		layer,
		tool,
		options: toolOptions,
		inverse,
		box,
		paint,
		colorIds,
		before,
		canvas,
		picture: { ...shown, at: shown.at.slice(), since: undefined },
		changed: null,
		from,
		last: from,
		goTo: tool.dab ? strokeWith(tool, canvas) : null,
		path: [from],
		straightTo: null,
		joinsFrom: isStraight && lastEnd?.shapeId === shape.id ? lastEnd.spot : null,
		unpainted: copyOfPaint(paint),
	};
	stroke.goTo?.(...from);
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
	now.canvas = newCanvas(now.paint, now.before, now.colorIds, now.options);
	draw(now.canvas);
	const drawn = now.canvas.takeChanged();
	now.canvas.touch(around(undone, drawn));
	show(now);
	now.changed = drawn;
};

/** Draws what's drawn as one goes along other places, and can go on from the last of them. */
const goAlong = (now: IStroke, path: readonly TSpot[]) =>
	drawAgain(now, (canvas) => {
		const goTo = strokeWith(now.tool, canvas);
		for (const spot of path) {
			goTo(...spot);
		}
		now.goTo = goTo;
	});

export const goOnWithStroke = (at: TVec, isStraight: boolean) => {
	const now = stroke;
	if (!now) {
		return;
	}
	const { tool, from, path } = now;
	const under = pixelUnder(now.shape, now.inverse, now.box, at);
	const isLine = !["rectangle", "ellipse"].includes(tool.id);
	// A straight part of a stroke starts where Shift was pressed, and one goes on by hand from its end.
	const start = (tool.dab && path.at(-1)) || from;
	const spot = isStraight ? straightened(start, under, isLine) : under;
	const isStraightStill = isStraight === (now.straightTo !== null);
	if (spot[0] === now.last[0] && spot[1] === now.last[1] && (tool.drag || isStraightStill)) {
		return;
	}
	now.last = spot;
	if (tool.drag) {
		drawAgain(now, (canvas) => tool.drag?.(canvas, from, spot));
	} else if (tool.dab && isStraight) {
		now.straightTo = spot;
		goAlong(now, [...path, spot]);
	} else if (tool.dab) {
		if (now.straightTo) {
			path.push(now.straightTo);
			now.straightTo = null;
		}
		path.push(spot);
		now.goTo?.(...spot);
		show(now);
	}
};

/** Ends it without a trace. */
export const dropStroke = () => {
	if (!stroke) {
		return false;
	}
	stroke = null;
	useEditor.getState().setPreview(null);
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
			goAlong(now, [now.joinsFrom, now.from]);
		}
		lastEnd = { shapeId: now.shape.id, spot: now.last };
	}
	const state = useEditor.getState();
	const { shape, layer, changed, paint, colorIds, picture } = now;
	const { pixels } = shape;
	const frameId = pixels.frames[0].id;
	const kept = sheetAt(pixels, layer, frameId)?.paint ?? [];
	const boxes = changed ? packedPaint(paint, colorIds, { kept, changed }) : kept;
	const isSame = boxes.length === kept.length && boxes.every((box, i) => box === kept[i]);
	if (isSame && !now.isNew) {
		state.setPreview(null);
		return;
	}
	const next: TPixels = {
		...pixels,
		layers: pixels.layers.map((one) =>
			one.id === layer.id
				? {
						...layer,
						sheets: [
							...layer.sheets.filter((sheet) => sheet.frameId !== frameId),
							{ ...layer.sheets.find((sheet) => sheet.frameId === frameId), frameId, paint: boxes },
						],
					}
				: one,
		),
	};
	rememberPaint(boxes, paint, colorIds);
	rememberPicture(next, picture);
	state.commit((doc) => {
		const known = doc.shapes.find(({ id }) => id === shape.id);
		if (known) {
			known.pixels = next;
		} else {
			doc.shapes.push({ ...shape, pixels: next });
		}
	});
	state.setPreview(null);
	if (now.isNew) {
		state.select({ ...NO_SELECTION, shapeIds: [shape.id] });
	}
};
