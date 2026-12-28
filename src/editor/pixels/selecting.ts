import { localBoundsOf } from "#/doc/display/reach";
import { copyOfPaint, type IPaint, type IPixelBox, restorePaint } from "#/doc/pixels/paint/paint";
import { NOTHING, pictureOf } from "#/doc/pixels/picture/draw";
import {
	type IMask,
	isEmptyPiece,
	isInMask,
	joinedMasks,
	maskBetween,
	maskInside,
	maskOfColor,
	putPiece,
	type TMaskJoin,
} from "#/doc/pixels/picture/selection";
import { colorIdsOf, type TPaintLayer } from "#/doc/pixels/schema";
import { type TSpot } from "#/doc/pixels/tools";
import { invert, type TVec } from "#/lib/math";

import { notifyOfStroke } from "../asking/toasts";

import { seenIn } from "./copiedPixels";
import { shapeHere } from "./frames";
import { around, boxInside, hideLive, showLive } from "./live";
import { selectedMask, selectMask } from "./mask";
import { pixelOptions } from "./options";
import { frameInHand, type TPixelShape } from "./pictures";
import { boxAt, type IHeld, putDown, taken } from "./selectionHeld";
import { pixelUnder, placeOf } from "./stroke";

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
