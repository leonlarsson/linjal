import { newId } from "#/doc/ids";
import { withBlockChanged } from "#/doc/pixels/blockFrames";
import { blocksHere, loadBlocks } from "#/doc/pixels/blockLoader";
import {
	areaOfText,
	closeSmallHoles,
	fillDown,
	type IArea,
	textOfArea,
} from "#/doc/pixels/scenery/area";
import {
	isBlockLayer,
	type TBlockLayer,
	type TPixels,
	type TPlacedBlock,
} from "#/doc/pixels/schema";
import { alongLine, type TSpot, visitTip } from "#/doc/pixels/tools";
import type { TVec } from "#/lib/math";

import { editor, NO_SELECTION } from "../store/store";

import {
	blockUnder,
	newSeed,
	pickBlocks,
	pickedBlocks,
	pictureToPlaceOn,
	posingIn,
	reachOfBlocks,
	spotIn,
	withBlocks,
} from "./blocks";
import { commitPixels, hideLive, type IFound, showLive } from "./live";
import { LANDS, pixelOptions, pixelToolOf, tipOf } from "./options";
import { blockLayerFor, canChange } from "./pictures";

/**
 * Painting pieces of a landscape: what the brush has been over is a cliff, say, with its faces, ledges
 * and trees, drawn again as it grows. It's a block with an outline (`area` among its settings), so it
 * can be painted on, carved, moved and set for good.
 */

/** How far past the picture it can be painted, so what goes off its side isn't cut there. */
const MARGIN = 48;
/** Drawing it again takes at most this share of the time, however large it gets. */
const SHARE = 0.4;

/** The part of the page a piece is painted on, from `left` and `top` of the picture. */
interface ISheet extends IArea {
	/** How far the piece has been moved since it was drawn. */
	movedX: number;
	movedY: number;
}

interface IPainting {
	found: IFound;
	pixels: TPixels;
	layer: TBlockLayer;
	/** The piece as it was; null for a new one. */
	was: TPlacedBlock | null;
	placed: TPlacedBlock;
	sheet: ISheet;
	last: TSpot;
	isCarving: boolean;
	size: number;
	/** What was last shown of it. */
	shown: TPlacedBlock | null;
	next: number;
}

let painting: IPainting | null = null;

const landIds: readonly string[] = LANDS.map(({ id }) => id);

/** Whether a block is a piece that can be painted on: larger or smaller ones, and flipped ones, can't. */
const canPaintOn = ({ block, size, isFlipped, rotation, sets }: TPlacedBlock, land?: string) =>
	(land ? block === land : landIds.includes(block)) &&
	size === 1 &&
	!isFlipped &&
	!rotation &&
	areaOfText(sets.area) !== null;

/** The piece a press works on: the one picked, else the one under it, of the kind in hand. */
const pieceAt = ({ shape, isNew }: IFound, at: TVec, isCarving: boolean) => {
	if (isNew) {
		return null;
	}

	const { land } = pixelOptions();
	const kind = isCarving ? undefined : land;
	const under = blockUnder(shape, at);
	const [picked] = pickedBlocks().blocks.filter((one) => canPaintOn(one, kind));

	return picked ?? (under && canPaintOn(under, kind) ? under : null);
};

/** A sheet as large as the picture with its margin, and the piece on it. */
const sheetFor = ({ width, height }: TPixels, was: TPlacedBlock | null): ISheet => {
	const area = areaOfText(was?.sets.area);
	const at = { left: 0, top: 0 };

	if (was && area) {
		at.left = was.x - Math.round(area.width / 2);
		at.top = was.y - area.height;
	}

	const left = Math.min(-MARGIN, at.left);
	const top = Math.min(-MARGIN, at.top);
	const right = Math.max(width + MARGIN, at.left + (area?.width ?? 0));
	const bottom = Math.max(height + MARGIN, at.top + (area?.height ?? 0));
	const across = right - left;
	const sheet = new Uint8Array(across * (bottom - top));

	for (let y = 0; area && y < area.height; y++) {
		const row = area.at.subarray(y * area.width, (y + 1) * area.width);
		sheet.set(row, (at.top - top + y) * across + at.left - left);
	}

	return {
		left,
		top,
		width: across,
		height: bottom - top,
		at: sheet,
		movedX: area ? at.left - area.left : 0,
		movedY: area ? at.top - area.top : 0,
	};
};

/** What's been painted as the piece it is; null when nothing's left of it. */
const pieceOf = (sheet: ISheet, placed: TPlacedBlock): TPlacedBlock | null => {
	const { width, height, at } = sheet;
	let [left, top, right, bottom] = [width, height, 0, 0];

	for (let y = 0; y < height; y++) {
		const row = at.subarray(y * width, (y + 1) * width);
		const first = row.indexOf(1);

		if (first >= 0) {
			left = Math.min(left, first);
			right = Math.max(right, row.lastIndexOf(1) + 1);
			top = Math.min(top, y);
			bottom = y + 1;
		}
	}

	if (right <= left) {
		return null;
	}

	const area: IArea = {
		left: sheet.left + left - sheet.movedX,
		top: sheet.top + top - sheet.movedY,
		width: right - left,
		height: bottom - top,
		at: new Uint8Array((right - left) * (bottom - top)),
	};

	for (let y = 0; y < area.height; y++) {
		const from = (top + y) * width + left;
		area.at.set(at.subarray(from, from + area.width), y * area.width);
	}

	return {
		...placed,
		x: sheet.left + left + Math.round(area.width / 2),
		y: sheet.top + bottom,
		sets: { ...placed.sets, area: textOfArea(area) },
	};
};

const dab = ({ sheet, size, isCarving }: IPainting, [x, y]: TSpot) =>
	visitTip({ size, shape: "round" }, (u, v) => {
		const [i, j] = [x + u - sheet.left, y + v - sheet.top];

		if (i >= 0 && j >= 0 && i < sheet.width && j < sheet.height) {
			sheet.at[j * sheet.width + i] = isCarving ? 0 : 1;
		}
	});

const withPiece = ({ layer, pixels, was }: IPainting, piece: TPlacedBlock | null) => {
	const holds = was !== null && layer.blocks.some(({ id }) => id === was.id);
	const blocks = holds
		? layer.blocks.flatMap((one) =>
				one.id === was.id ? (piece ? withBlockChanged(one, piece, posingIn(pixels)) : []) : one,
			)
		: [...layer.blocks, ...(piece ? [piece] : [])];

	return withBlocks(pixels, layer.id, blocks);
};

const show = (now: IPainting) => {
	const began = performance.now();

	if (!now.isCarving) {
		closeSmallHoles(now.sheet, (now.size * now.size) / 3);

		if (LANDS.some((land) => land.id === now.placed.block && "fillsDown" in land)) {
			fillDown(now.sheet, Math.floor(now.sheet.at.lastIndexOf(1) / now.sheet.width) + 1);
		}
	}

	const piece = pieceOf(now.sheet, now.placed);

	if (piece) {
		// Here and not by a worker: it follows the brush.
		blocksHere()?.buildHere(piece);
	}

	const both = [now.was, now.shown, piece].filter((one) => one !== null);
	showLive(now.found, withPiece(now, piece), reachOfBlocks(both));
	now.shown = piece;
	const took = performance.now() - began;
	now.next = performance.now() + took * (1 / SHARE - 1);
};

let frame = 0;
/** Shows what's been painted at the next frame there's time for it. */
const showSoon = () => {
	cancelAnimationFrame(frame);
	frame = requestAnimationFrame(() => {
		if (!painting) {
			return;
		}

		if (performance.now() < painting.next) {
			showSoon();

			return;
		}

		show(painting);
	});
};

/** The tool's in hand: what it paints is fetched before the first press. */
export const readyLand = () => {
	if (!blocksHere()) {
		loadBlocks().catch(() => {});
	}
};

export const beginLand = (at: TVec, carves: boolean) => {
	if (!blocksHere()) {
		readyLand();

		return;
	}

	const { land, layerId } = pixelOptions();
	const found = pictureToPlaceOn();
	const was = pieceAt(found, at, carves);

	if (carves && !was) {
		return;
	}

	const own = found.shape.pixels.layers.find(
		(layer) => isBlockLayer(layer) && layer.blocks.some(({ id }) => id === was?.id),
	);
	const { pixels, layer } = blockLayerFor(found.shape.pixels, own?.id ?? layerId);
	const brush = pixelToolOf(pixelOptions());

	if (!brush || !canChange(found.shape, layer)) {
		return;
	}

	const from = spotIn(found, at);
	painting = {
		found,
		pixels,
		layer,
		was,
		placed: was ?? {
			id: newId(),
			block: land,
			version: "plain",
			x: 0,
			y: 0,
			seed: newSeed(),
			size: 1,
			isFlipped: false,
			sets: {},
		},
		sheet: sheetFor(pixels, was),
		last: from,
		isCarving: carves,
		size: tipOf(pixelOptions(), brush).size,
		shown: null,
		next: 0,
	};
	dab(painting, from);
	showSoon();
};

export const goOnWithLand = (at: TVec) => {
	const now = painting;

	if (!now) {
		return;
	}

	const to = spotIn(now.found, at);
	let step = 0;
	const gap = Math.max(1, Math.floor(now.size / 8));
	alongLine(now.last, to, (x, y) => {
		if (step++ % gap === 0) {
			dab(now, [x, y]);
		}
	});
	dab(now, to);
	now.last = to;
	showSoon();
};

export const dropLand = () => {
	cancelAnimationFrame(frame);
	const wasPainting = painting !== null;
	painting = null;

	if (wasPainting) {
		hideLive();
	}

	return wasPainting;
};

export const endLand = () => {
	const now = painting;

	if (!now) {
		return;
	}

	cancelAnimationFrame(frame);
	show(now);
	painting = null;
	const piece = now.shown;

	if (!piece && !now.was) {
		hideLive();

		return;
	}

	commitPixels(now.found, withPiece(now, piece), { isAsShown: true });

	if (now.found.isNew) {
		editor().select({ ...NO_SELECTION, shapeIds: [now.found.shape.id] });
	}

	pixelOptions().set({ layerId: now.layer.id });
	// Its settings are then beside it, and the next stroke goes on with it.
	pickBlocks(piece ? [piece.id] : []);
};
