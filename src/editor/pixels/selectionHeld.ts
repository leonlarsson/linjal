import { paintOf } from "#/doc/pixels/layers/paint";
import { copyOfPaint, type IPaint, type IPixelBox, restorePaint } from "#/doc/pixels/paint/paint";
import { type IPiece, maskOfPiece, pieceOf, putPiece, wipe } from "#/doc/pixels/picture/selection";
import { colorIdsOf, type TPaintLayer, type TPixels } from "#/doc/pixels/schema";
import { type TSpot } from "#/doc/pixels/tools";

import { editor } from "../store/store";

import { around, boxInside, commitPixels, hideLive, withPaint } from "./live";
import { rememberMask, selectedMask, selectMask } from "./mask";
import { pixelOptions } from "./options";
import { otherFramesOf, withOthersPainted } from "./pickedFrames";
import { canChange, frameInHand, paintLayerFor, type TPixelShape } from "./pictures";

/**
 * Selecting pixels, and moving, copying, flipping and turning what's selected.
 * What's moved is held over the picture until something else is done to it.
 * So what it passes over isn't lost.
 */
export interface IHeld {
	shapeId: string;
	layerId: string;
	frameId: string;
	after: TPixels;
	/** The layer without it. */
	under: IPaint;
	piece: IPiece;
	at: TSpot;
	/** Where the layer differs from how it was when this was taken up, but for the piece itself. */
	hole: IPixelBox | null;
	others: IHeldInFrame[];
}

interface IHeldInFrame {
	frameId: string;
	under: IPaint;
	piece: IPiece;
}

let held: IHeld | null = null;

/** What's selected, taken up: what's held already, or lifted off the layer in hand. */
export const taken = (
	shape: TPixelShape,
	isCopy = false,
): (IHeld & { layer: TPaintLayer }) | null => {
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

export const boxAt = ({ paint }: IPiece, [left, top]: TSpot): IPixelBox => ({
	left,
	top,
	right: left + paint.width,
	bottom: top + paint.height,
});

/** Puts what's taken up down at a place, changed first if asked, as one step of undo, and holds on to it. */
export const putDown = (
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
