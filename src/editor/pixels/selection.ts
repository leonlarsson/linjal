import { localBoundsOf } from "#/doc/display/reach";
import { NOTHING, pictureOf, pictureUrl } from "#/doc/pixels/draw";
import { paintOf } from "#/doc/pixels/layers/paint";
import { copyOfPaint, type IPaint, type IPixelBox, restorePaint } from "#/doc/pixels/paint";
import { colorIdsOf, type TPaintLayer, type TPixels, tableOf } from "#/doc/pixels/schema";
import {
	type IMask,
	type IPiece,
	invertedMask,
	isEmptyPiece,
	isInMask,
	joinedMasks,
	maskBetween,
	maskInside,
	maskOfColor,
	maskOfPiece,
	pieceOf,
	putPiece,
	sidesOfMask,
	type TMaskJoin,
	type TPieceTurn,
	turnedPiece,
	wholeMask,
	wipe,
} from "#/doc/pixels/selection";
import type { TSpot } from "#/doc/pixels/tools";
import { applyMatrix, invert, type TVec } from "#/lib/math";

import { notifyOfStroke } from "../asking/toasts";
import { editor, type IEditorState, NO_SELECTION } from "../store/store";

import { around, boxInside, commitPixels, hideLive, showLive, withPaint } from "./live";
import { rememberMask, selectedMask, selectMask, usePixelMask } from "./mask";
import { pickTool, pixelOptions, SELECT_ID } from "./options";
import { otherFramesOf, withOthersPainted } from "./pickedFrames";
import {
	canChange,
	enterPixels,
	frameInHand,
	newPicture,
	paintLayerFor,
	pictureInHand,
	type TPixelShape,
} from "./pictures";
import { pixelUnder, placeOf } from "./stroke";

/**
 * Selecting pixels, and moving, copying, flipping and turning what's selected. What's moved is held
 * over the picture until something else is done to it, so what it passes over isn't lost.
 */
interface IHeld {
	shapeId: string;
	layerId: string;
	frameId: string;
	/** The picture as the document has it with this put down. */
	after: TPixels;
	/** The layer without it. */
	under: IPaint;
	piece: IPiece;
	at: TSpot;
	/** Where the layer differs from how it was when this was taken up, but for the piece itself. */
	hole: IPixelBox | null;
	/** The same taken up in the other picked frames, which it's put down in as well. */
	others: IHeldInFrame[];
}

interface IHeldInFrame {
	frameId: string;
	under: IPaint;
	piece: IPiece;
}

let held: IHeld | null = null;

const shapeHere = () => pictureInHand(editor());

/** What's selected, taken up: what's held already, or lifted off the layer in hand. */
const taken = (shape: TPixelShape, isCopy = false): (IHeld & { layer: TPaintLayer }) | null => {
	const mask = selectedMask(shape);
	const { pixels, layer } = paintLayerFor(shape.pixels, pixelOptions().layerId);

	if (!mask || !layer || !canChange(shape, layer)) {
		return null;
	}

	const frameId = frameInHand(pixels);
	const otherIds = otherFramesOf(pixels, layer.id);
	const isHeld =
		held?.after === shape.pixels &&
		held.layerId === layer.id &&
		held.frameId === frameId &&
		held.others.map((one) => one.frameId).join() === otherIds.join();

	if (held && isHeld && !isCopy) {
		return { ...held, layer };
	}

	const lifted = (id: string): IHeldInFrame => {
		const paint = paintOf(pixels, layer, id);
		const under = copyOfPaint(paint);

		if (!isCopy) {
			wipe(under, mask);
		}

		return { frameId: id, under, piece: pieceOf(paint, mask, colorIdsOf(pixels), pixels.colors) };
	};
	const here = lifted(frameId);

	return {
		shapeId: shape.id,
		layerId: layer.id,
		frameId,
		after: shape.pixels,
		under: here.under,
		// What's held may lie over the picture's own, which its place alone wouldn't tell apart.
		piece: held && isHeld ? held.piece : here.piece,
		others: otherIds.map((id) => ({
			...lifted(id),
			...(held && isHeld && { piece: held.others.find((one) => one.frameId === id)?.piece }),
		})),
		at: held && isHeld ? held.at : [mask.box.left, mask.box.top],
		hole: isCopy ? null : mask.box,
		layer,
	};
};

const boxAt = ({ paint }: IPiece, [left, top]: TSpot): IPixelBox => ({
	left,
	top,
	right: left + paint.width,
	bottom: top + paint.height,
});

/** Puts what's taken up down at a place, changed first if asked, as one step of undo, and holds on to it. */
const putDown = (
	shape: TPixelShape,
	layer: TPaintLayer,
	taken: IHeld,
	at: TSpot,
	{ changed: changedPiece = (piece: IPiece) => piece, isNew = false } = {},
) => {
	const piece = changedPiece(taken.piece);
	const others = taken.others.map((one) => ({ ...one, piece: changedPiece(one.piece) }));
	const up = { ...taken, others };
	const { width, height } = shape.pixels;
	const paint = copyOfPaint(up.under);
	putPiece(paint, piece, at, colorIdsOf(shape.pixels));
	const changed = boxInside(
		around(around(up.hole, boxAt(taken.piece, up.at)), boxAt(piece, at)),
		shape.pixels,
	);
	const { next: here, isSame: isSameHere } = withPaint(shape.pixels, layer, paint, changed);
	const next = withOthersPainted(here, layer.id, (other, frameId) => {
		const one = others.find((held) => held.frameId === frameId);

		if (!one || !changed) {
			return null;
		}

		restorePaint(other, one.under, changed);
		putPiece(other, one.piece, at, colorIdsOf(shape.pixels));

		return changed;
	});
	const isSame = isSameHere && next === here;
	const mask = maskOfPiece(width, height, piece, at);

	if (isSame && !isNew) {
		hideLive();
		selectMask(shape, mask);

		return;
	}

	rememberMask(shape.pixels, selectedMask(shape));
	rememberMask(next, mask);
	commitPixels({ shape, isNew }, next, { isAsShown: true });
	const after = editor().doc.shapes.find(({ id }) => id === shape.id)?.pixels ?? next;
	rememberMask(after, mask);
	held = { ...up, shapeId: shape.id, layerId: layer.id, after, piece, at };
	pixelOptions().set({ layerId: layer.id });
	selectMask(shape, mask);
};

// With the pointer.

type TDrag =
	| {
			kind: "select";
			shape: TPixelShape;
			from: TSpot;
			to: TSpot;
			line: TSpot[];
			how: TMaskJoin;
			before: IMask | null;
	  }
	| {
			kind: "move";
			shape: TPixelShape;
			from: TSpot;
			by: TSpot;
			mask: IMask;
			/** Null when there's nothing on those pixels: only what's selected moves then. */
			up: (IHeld & { layer: TPaintLayer }) | null;
			paint: IPaint | null;
			shown: IPixelBox | null;
	  };

let drag: TDrag | null = null;

const spotOn = (shape: TPixelShape, at: TVec) =>
	pixelUnder(shape, invert(placeOf(shape)), localBoundsOf(shape), at);

/** Whether a place on the page is on a selected pixel. */
export const isOnSelected = (at: TVec) => {
	const shape = shapeHere();
	const mask = shape && selectedMask(shape);

	return !!mask && isInMask(mask, ...spotOn(shape, at));
};

const maskDrawn = (
	{ shape: { pixels }, from, to, line }: Extract<TDrag, { kind: "select" }>,
	isEven: boolean,
) => {
	const { width, height } = pixels;
	const { selectKind, selectsAnywhere } = pixelOptions();

	if (selectKind === "color") {
		return maskOfColor(pictureOf(pixels, frameInHand(pixels)), from, selectsAnywhere);
	}

	if (selectKind === "lasso") {
		return maskInside(width, height, line);
	}

	const [across, down] = [to[0] - from[0], to[1] - from[1]];
	const side = Math.max(Math.abs(across), Math.abs(down));
	const end: TSpot = isEven
		? [from[0] + (across < 0 ? -side : side), from[1] + (down < 0 ? -side : side)]
		: to;

	return maskBetween(width, height, from, end, selectKind === "ellipse");
};

const showSelecting = (now: Extract<TDrag, { kind: "select" }>, isEven: boolean) =>
	selectMask(now.shape, joinedMasks(now.before, maskDrawn(now, isEven), now.how));

export const beginSelecting = (
	at: TVec,
	{ shift, alt, mod }: { shift: boolean; alt: boolean; mod: boolean },
) => {
	const shape = shapeHere();

	if (!shape) {
		return;
	}

	const from = spotOn(shape, at);
	const before = selectedMask(shape);
	const isCopy = alt && mod;

	if (before && isInMask(before, ...from) && !shift && (isCopy || !alt)) {
		const up = taken(shape, isCopy);
		const isBare = !up || isEmptyPiece(up.piece);

		if (up && isBare && seenIn(shape.pixels, before).some((value) => value !== NOTHING)) {
			notifyOfStroke(
				"This layer has nothing there",
				"Pick the layer it's on in Layers. Blocks are moved with the Select tool.",
			);
		}

		drag = {
			kind: "move",
			shape,
			from,
			by: [0, 0],
			mask: before,
			up: isBare ? null : up,
			paint: isBare ? null : copyOfPaint(up.under),
			shown: null,
		};

		return;
	}

	const how = shift ? "added" : alt ? "taken" : "alone";
	drag = { kind: "select", shape, from, to: from, line: [from], how, before };

	if (pixelOptions().selectKind === "color" || how !== "alone") {
		showSelecting(drag, false);
	} else {
		// A click lets go of what's selected; a drag selects from its first pixel.
		selectMask(shape, null);
	}
};

const movedMask = ({ width, height, at, box }: IMask, [dx, dy]: TSpot): IMask => {
	const moved = new Uint8Array(width * height);

	for (let y = Math.max(box.top, -dy); y < Math.min(box.bottom, height - dy); y++) {
		for (let x = Math.max(box.left, -dx); x < Math.min(box.right, width - dx); x++) {
			moved[(y + dy) * width + x + dx] = at[y * width + x];
		}
	}

	const inside = boxInside(
		{ left: box.left + dx, top: box.top + dy, right: box.right + dx, bottom: box.bottom + dy },
		{ width, height },
	);

	return { width, height, at: moved, box: inside ?? { left: 0, top: 0, right: 0, bottom: 0 } };
};

export const goOnSelecting = (at: TVec, isEven: boolean) => {
	const now = drag;

	if (!now) {
		return;
	}

	const spot = spotOn(now.shape, at);

	if (now.kind === "select") {
		const last = now.line.at(-1);

		if (last?.[0] !== spot[0] || last[1] !== spot[1]) {
			now.line.push(spot);
		}

		now.to = spot;

		if (pixelOptions().selectKind !== "color") {
			showSelecting(now, isEven && now.how === "alone");
		}

		return;
	}

	const [dx, dy] = [spot[0] - now.from[0], spot[1] - now.from[1]];
	// With Shift: only across or only down.
	const isAcross = Math.abs(dx) >= Math.abs(dy);
	const by: TSpot = isEven ? (isAcross ? [dx, 0] : [0, dy]) : [dx, dy];

	if (by[0] === now.by[0] && by[1] === now.by[1]) {
		return;
	}

	now.by = by;
	selectMask(now.shape, movedMask(now.mask, by));
	const { up, paint, shape } = now;

	if (!up || !paint) {
		return;
	}

	const { pixels } = shape;
	const last = boxInside(now.shown, pixels);

	if (last) {
		restorePaint(paint, up.under, last);
	}

	const to: TSpot = [up.at[0] + by[0], up.at[1] + by[1]];
	now.shown = putPiece(paint, up.piece, to, colorIdsOf(pixels));
	showLive(
		{ shape, isNew: false },
		pixels,
		around(around(up.hole, boxAt(up.piece, up.at)), now.shown),
		{ layerId: up.layerId, paint },
	);
};

export const endSelecting = () => {
	const now = drag;
	drag = null;

	if (now?.kind !== "move" || !now.up) {
		return;
	}

	if (now.by[0] === 0 && now.by[1] === 0) {
		// Back where it was.
		hideLive();

		return;
	}

	const { up, by, shape, mask } = now;
	// Undoing goes back to what was selected before it moved.
	selectMask(shape, mask);
	putDown(shape, up.layer, up, [up.at[0] + by[0], up.at[1] + by[1]]);
};

/** Ends a drag without a trace; false when there's none. */
export const dropSelecting = () => {
	if (!drag) {
		return false;
	}

	selectMask(drag.shape, drag.kind === "move" ? drag.mask : drag.before);
	drag = null;
	hideLive();

	return true;
};

// Commands. Each says whether it was meant for the pixels: false when none are selected.

/** Whether pixels are what's in hand: some are selected, and the pixel tools are out. */
const selectedHere = () => {
	const state = editor();
	const shape = state.isInPixels && state.tool === "pixels" ? pictureInHand(state) : null;
	const mask = shape && selectedMask(shape);

	return mask ? { shape, mask } : null;
};

export const deselectPixels = () => {
	const found = selectedHere();

	if (found) {
		selectMask(found.shape, null);
	}

	return found !== null;
};

export const selectAllPixels = () => {
	const state = editor();
	const shape = state.isInPixels && state.tool === "pixels" ? pictureInHand(state) : null;

	if (shape) {
		selectMask(shape, wholeMask(shape.pixels.width, shape.pixels.height));
	}

	return shape !== null;
};

export const invertPixels = () => {
	const found = selectedHere();

	if (found) {
		selectMask(found.shape, invertedMask(found.mask));
	}

	return found !== null;
};

export const removePixels = () => {
	const found = selectedHere();

	if (!found) {
		return false;
	}

	const { shape, mask } = found;
	const { pixels, layer } = paintLayerFor(shape.pixels, pixelOptions().layerId);

	if (!layer || !canChange(shape, layer)) {
		return true;
	}

	const paint = copyOfPaint(paintOf(pixels, layer, frameInHand(pixels)));
	wipe(paint, mask);
	const { next: here, isSame } = withPaint(pixels, layer, paint, mask.box);
	const next = withOthersPainted(here, layer.id, (other) => {
		wipe(other, mask);

		return mask.box;
	});

	if (!isSame || next !== here) {
		commitPixels({ shape, isNew: false }, next);
	}

	return true;
};

export const nudgePixels = (dx: number, dy: number) => {
	const found = selectedHere();
	const up = found && taken(found.shape);

	if (up) {
		putDown(found.shape, up.layer, up, [up.at[0] + dx, up.at[1] + dy]);
	}

	return found !== null;
};

/** Flips or turns what's selected about its middle. */
export const turnPixels = (how: TPieceTurn) => {
	const found = selectedHere();
	const up = found && taken(found.shape);

	if (up) {
		const piece = turnedPiece(up.piece, how);
		const { width, height } = up.piece.paint;
		const to: TSpot = [
			up.at[0] + Math.floor((width - piece.paint.width) / 2),
			up.at[1] + Math.floor((height - piece.paint.height) / 2),
		];
		putDown(found.shape, up.layer, up, to, { changed: (one) => turnedPiece(one, how) });
	}

	return found !== null;
};

/** What was copied last, and where from. */
let copied: { piece: IPiece; at: TSpot } | null = null;

/** Copies what's selected; gives it as an SVG that any other app can paste, or null when nothing is. */
export const copyPixels = () => {
	const found = selectedHere();

	if (!found) {
		return null;
	}

	const { shape, mask } = found;
	const { pixels, layer } = paintLayerFor(shape.pixels, pixelOptions().layerId);

	if (!layer) {
		return null;
	}

	const ids = colorIdsOf(pixels);
	const piece = pieceOf(paintOf(pixels, layer, frameInHand(pixels)), mask, ids, pixels.colors);
	copied = { piece, at: [mask.box.left, mask.box.top] };
	const { width, height } = piece.paint;
	const picture = { width, height, at: seenIn(pixels, mask), table: tableOf(pixels) };

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><image width="${width}" height="${height}" style="image-rendering:pixelated" href="${pictureUrl(picture)}"/></svg>`;
};

/** What's selected as it looks, all layers together. */
const seenIn = (pixels: TPixels, mask: IMask) => {
	const { at, width } = pictureOf(pixels, frameInHand(pixels));
	const { left, top, right, bottom } = mask.box;
	const seen = new Uint16Array((right - left) * (bottom - top)).fill(NOTHING);

	for (let y = top; y < bottom; y++) {
		for (let x = left; x < right; x++) {
			if (isInMask(mask, x, y)) {
				seen[(y - top) * (right - left) + x - left] = at[y * width + x];
			}
		}
	}

	return seen;
};

export const forgetCopiedPixels = () => {
	copied = null;
};

/** Puts what was copied down where it was, held, in the picture in hand; false when nothing was. */
export const pastePixels = () => {
	if (!copied) {
		return false;
	}

	if (!editor().isInPixels) {
		enterPixels();
	}

	const inHand = shapeHere();
	const found = inHand ?? newPicture(editor().doc);
	const { pixels: layered, layer } = paintLayerFor(found.pixels, pixelOptions().layerId);

	if (!layer || !canChange(found, layer)) {
		return true;
	}

	const { piece, at } = copied;
	const known = new Set(colorIdsOf(layered));
	const used = new Set(Array.from(piece.paint.of, (of) => piece.colorIds[of]));
	const colors = piece.colors.filter(({ id }) => used.has(id) && !known.has(id));
	const pixels =
		colors.length > 0 ? { ...layered, colors: [...layered.colors, ...colors] } : layered;
	const shape = { ...found, pixels };
	const { width, height } = piece.paint;
	// Where it was, or as near as a smaller picture has room for.
	const to: TSpot = [
		Math.max(Math.min(at[0], pixels.width - width), 0),
		Math.max(Math.min(at[1], pixels.height - height), 0),
	];
	const frameId = frameInHand(pixels);
	const up: IHeld = {
		shapeId: shape.id,
		layerId: layer.id,
		frameId,
		after: shape.pixels,
		under: copyOfPaint(paintOf(pixels, layer, frameId)),
		piece,
		at: to,
		hole: null,
		others: otherFramesOf(pixels, layer.id).map((id) => ({
			frameId: id,
			under: copyOfPaint(paintOf(pixels, layer, id)),
			piece,
		})),
	};
	pickTool(SELECT_ID);
	putDown(shape, layer, up, to, { isNew: inHand === null });

	if (!inHand) {
		editor().select({ ...NO_SELECTION, shapeIds: [shape.id] });
	}

	return true;
};

export const duplicatePixels = () => {
	const found = selectedHere();
	const up = found && taken(found.shape, true);

	if (up) {
		putDown(found.shape, up.layer, up, [up.at[0] + 4, up.at[1] + 4]);
	}

	return found !== null;
};

let sides: { mask: IMask; sides: ReturnType<typeof sidesOfMask> } | null = null;

/** The outline round what's selected on the page, for the overlay. */
export const selectedOutline = (
	state: Pick<IEditorState, "doc" | "selection" | "isInPixels">,
): [TVec, TVec][] => {
	const { shapeId, mask } = usePixelMask.getState();
	const shape = state.isInPixels && mask ? pictureInHand(state) : null;

	if (!shape || !mask || shape.id !== shapeId || !selectedMask(shape)) {
		return [];
	}

	if (sides?.mask !== mask) {
		sides = { mask, sides: sidesOfMask(mask) };
	}

	const matrix = placeOf(shape);
	const box = localBoundsOf(shape);
	const corner = (x: number, y: number): TVec =>
		applyMatrix(matrix, [
			box.minX + ((box.maxX - box.minX) * x) / mask.width,
			box.minY + ((box.maxY - box.minY) * y) / mask.height,
		]);

	return sides.sides.map(([ax, ay, bx, by]) => [corner(ax, ay), corner(bx, by)]);
};
