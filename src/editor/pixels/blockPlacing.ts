import { localBoundsOf } from "#/doc/display/reach";
import { newId } from "#/doc/ids";
import { type IPosing } from "#/doc/pixels/block/blockFrames";
import { blocksHere } from "#/doc/pixels/block/blockLoader";
import { blockAt } from "#/doc/pixels/layers/blocks";
import { type IPixelBox } from "#/doc/pixels/paint/paint";
import {
	isBlockLayer,
	type TBlockLayer,
	type TPixels,
	type TPlacedBlock,
} from "#/doc/pixels/schema";
import { type TSpot } from "#/doc/pixels/tools";
import { type TDoc } from "#/doc/schema";
import { keepOnHotReload } from "#/lib/hot";
import { invert, type TVec } from "#/lib/math";

import { editor, NO_SELECTION, toDoc } from "../store/store";

import { noteUsed } from "./browser";
import { around, commitPixels, hideLive, type IFound, showLive } from "./live";
import { type IBlockInHand, PLACE_ID, pickTool, pixelOptions, usePixelOptions } from "./options";
import {
	blockLayerFor,
	canChange,
	frameInHand,
	newPicture,
	pictureInHand,
	type TPixelShape,
} from "./pictures";
import { pixelUnder, placeOf } from "./stroke";

/**
 * Blocks in a pixel picture: putting them down, picking those that stand there, and changing them.
 * While one is moved or about to be placed, only the box it's in is drawn again.
 * The document changes once, when the pointer lets go.
 */

export const newSeed = () => Math.floor(Math.random() * 0x7fffffff);

/** How far blocks change a picture: where they are, and as far as their lamps light it. */
export const reachOfBlocks = (blocks: readonly TPlacedBlock[]) => {
	let box: IPixelBox | null = null;

	for (const placed of blocks) {
		const at = blockAt(placed);

		if (at) {
			box = around(box, at);

			for (const { x, y, reach } of at.image.lamps) {
				box = around(box, {
					left: Math.floor(at.left + x - reach),
					top: Math.floor(at.top + y - reach),
					right: Math.ceil(at.left + x + reach),
					bottom: Math.ceil(at.top + y + reach),
				});
			}
		}
	}

	return box;
};

/** How a change to a block of a picture is made: from the frame that shows on, or in all of them. */
export const posingIn = (pixels: TPixels): IPosing => ({
	frames: pixels.frames,
	frameId: frameInHand(pixels),
	isAll: pixelOptions().changesAllFrames,
});

let empty: { doc: TDoc; key: string; shape: TPixelShape } | null = null;

export const pictureToPlaceOn = (): IFound => {
	const { doc, selection } = editor();
	const inHand = pictureInHand({ doc, selection });

	if (inHand) {
		return { shape: inHand, isNew: false };
	}

	const { pixelSize, paletteId } = pixelOptions();
	const key = `${pixelSize} ${paletteId}`;

	if (empty?.doc !== doc || empty.key !== key) {
		empty = { doc, key, shape: newPicture(doc) };
	}

	return { shape: empty.shape, isNew: true };
};

export const withBlocks = (pixels: TPixels, layerId: string, blocks: TPlacedBlock[]): TPixels => ({
	...pixels,
	layers: pixels.layers.map((layer) =>
		layer.id === layerId && isBlockLayer(layer) ? { ...layer, blocks } : layer,
	),
});

const placedOf = (inHand: IBlockInHand, [x, y]: TSpot, seed = inHand.seed): TPlacedBlock => ({
	id: newId(),
	block: inHand.block,
	version: inHand.version,
	x,
	y,
	seed,
	size: inHand.size,
	isFlipped: inHand.isFlipped,
	...(inHand.rotation && { rotation: inHand.rotation }),
	sets: inHand.sets,
	...(inHand.light && { light: inHand.light }),
	// Add frame makes one the same as the last, so nothing starts to sway by itself.
	...(blocksHere()?.onlySways(inHand) && { isStill: true }),
});

export let placing: {
	found: IFound;
	layer: TBlockLayer;
	pixels: TPixels;
	placed: TPlacedBlock[];
} | null = null;

/** Where one was just put down: the next isn't shown on top of it until the pointer has left. */
export let restsAt: TSpot | null = null;

/** Where on the page the pointer is with a block in hand; null while it's off the canvas. */
export let heldAt: TVec | null = null;

export const spotIn = ({ shape }: IFound, at: TVec) =>
	pixelUnder(shape, invert(placeOf(shape)), localBoundsOf(shape), at);

/** Shows the block in hand where it would stand. */
export const showBlockAt = (at: TVec) => {
	heldAt = at;
	const { block } = pixelOptions();

	if (!block || !blocksHere()) {
		return;
	}

	const found = pictureToPlaceOn();
	const spot = spotIn(found, at);

	if (restsAt && Math.hypot(spot[0] - restsAt[0], spot[1] - restsAt[1]) < 4) {
		return;
	}

	restsAt = null;

	if (found.shape.isHidden || found.shape.isLocked) {
		hideLive();

		return;
	}

	const { pixels, layer } = blockLayerFor(found.shape.pixels, pixelOptions().layerId);
	// The same one wherever the pointer goes, so its last look stands in while the next is built.
	const ghost = { ...placedOf(block, spot), id: "in-hand" };
	showLive(found, withBlocks(pixels, layer.id, [...layer.blocks, ghost]), reachOfBlocks([ghost]));
};

/** The block in hand with the look the next one gets: another throw of it, unless each is to be alike. */
const takeNextLook = () => {
	const { block, variesBlocks, set } = pixelOptions();

	if (block && variesBlocks) {
		set({ block: { ...block, seed: newSeed() } });
	}
};

const showPlaced = () => {
	if (placing) {
		const { found, pixels, layer, placed } = placing;
		showLive(
			found,
			withBlocks(pixels, layer.id, [...layer.blocks, ...placed]),
			reachOfBlocks(placed),
		);
	}
};

export const beginPlacing = (at: TVec) => {
	const { block, layerId } = pixelOptions();

	if (!block || !blocksHere()) {
		return;
	}

	const found = pictureToPlaceOn();
	const { pixels, layer } = blockLayerFor(found.shape.pixels, layerId);

	if (!canChange(found.shape, layer)) {
		return;
	}

	placing = { found, layer, pixels, placed: [placedOf(block, spotIn(found, at))] };
	takeNextLook();
	showPlaced();
};

/** Dragged on, there's another each time there's room for one beside the last; level with it, with Shift. */
export const goOnPlacing = (at: TVec, isLevel: boolean) => {
	const { block, blockSpacing } = pixelOptions();
	const last = placing?.placed.at(-1);
	const image = last && blockAt(last)?.image;

	if (!placing || !block || !last || !image) {
		return;
	}

	const [x, y] = spotIn(placing.found, at);
	const [across, down] = [x - last.x, isLevel ? 0 : y - last.y];
	const far = Math.hypot(across, down);
	const step = Math.max(2, image.width * blockSpacing);

	for (let i = 1; i <= Math.min(Math.floor(far / step), 64); i++) {
		const share = (i * step) / far;
		const spot: TSpot = [Math.round(last.x + across * share), Math.round(last.y + down * share)];
		const { block: next } = pixelOptions();
		placing.placed.push(placedOf(next ?? block, spot));
		takeNextLook();
	}

	if (far >= step) {
		showPlaced();
	}
};

export const endPlacing = () => {
	const now = placing;
	placing = null;

	if (!now) {
		return;
	}

	const { found, pixels, layer, placed } = now;
	const placedOn = withBlocks(pixels, layer.id, [...layer.blocks, ...placed]);
	// A picture that's begun with a block has no empty layer to paint on: the first stroke makes one.
	const next = found.isNew
		? { ...placedOn, layers: placedOn.layers.filter(({ id }) => id === layer.id) }
		: placedOn;
	commitPixels(found, next, { isAsShown: true });
	const last = placed.at(-1);
	restsAt = last ? [last.x, last.y] : null;

	if (found.isNew) {
		editor().select({ ...NO_SELECTION, shapeIds: [found.shape.id] });
	}

	pixelOptions().set({ layerId: layer.id });

	if (last) {
		noteUsed(last.version === "plain" ? last.block : `${last.block}/${last.version}`);
	}
};

/** Ends it without a trace. */
export const dropPlacing = () => {
	const wasPlacing = placing !== null;
	placing = null;
	heldAt = null;
	hideLive();

	return wasPlacing;
};

/** Nothing's about to be placed: the pointer is elsewhere, or another tool is in hand. */
export const hideBlock = () => {
	heldAt = null;

	if (!placing) {
		restsAt = null;
		hideLive();
	}
};

/** Where on the page a place in the window is; null when it isn't over the canvas. */
const onCanvas = ([x, y]: TVec): TVec | null => {
	const canvas = document.elementFromPoint(x, y)?.closest("[data-holds-canvas]");

	if (!canvas) {
		return null;
	}

	const { left, top } = canvas.getBoundingClientRect();

	return toDoc(editor().view, [x - left, y - top]);
};

/**
 * A press on a block's tile: dragged off onto the canvas, the block goes where it's let go of.
 * A press that never leaves the tile is the tile's own click.
 */
export const dragBlockOut = (from: TVec, take: () => void) => {
	let isOut = false;
	const listening = new AbortController();
	const { signal } = listening;
	const onMove = ({ clientX, clientY }: PointerEvent) => {
		if (!isOut && Math.hypot(clientX - from[0], clientY - from[1]) > 8) {
			isOut = true;
			take();
		}

		const at = isOut ? onCanvas([clientX, clientY]) : null;

		if (at) {
			showBlockAt(at);
		} else {
			hideBlock();
		}
	};
	const onUp = ({ clientX, clientY }: PointerEvent) => {
		listening.abort();
		const at = isOut ? onCanvas([clientX, clientY]) : null;

		if (at) {
			beginPlacing(at);
			endPlacing();
		}
	};
	const onCancel = () => {
		listening.abort();
		hideBlock();
	};
	window.addEventListener("pointermove", onMove, { signal });
	window.addEventListener("pointerup", onUp, { signal });
	window.addEventListener("pointercancel", onCancel, { signal });
};

let fitted: { from: number; to: number } | null = null;

/** A building larger than the picture starts as large as fits, or its towers would be out of sight. */
const fitToPicture = async (inHand: IBlockInHand) => {
	const kit = blocksHere();
	const recipe = kit?.blockOf(inHand.block);

	if (!kit || !recipe?.solid) {
		return;
	}

	await kit.whenBuilt(inHand);
	const image = kit.imageOfPlaced(inHand);
	const { width, height } = pictureToPlaceOn().shape.pixels;
	const fits = image ? Math.min(width / image.width, height / image.height) : 1;
	const { block: now, set } = pixelOptions();

	if (fits >= 1 || now?.block !== inHand.block || now.size !== inHand.size) {
		return;
	}

	const size = Math.max(Math.floor(inHand.size * fits * 20) / 20, 0.3);
	fitted = { from: inHand.size, to: size };
	set({ block: { ...now, size } });
};

/**
 * The pixel size at which the block in hand fits a new picture at its full size.
 * Null when there's a picture already, or none is small enough.
 */
export const finerPixelsFor = (inHand: IBlockInHand) => {
	const { doc, selection } = editor();
	const image = blocksHere()?.imageOfPlaced({ ...inHand, size: 1 });

	if (!image || pictureInHand({ doc, selection })) {
		return null;
	}

	const pixelSize = Math.floor(Math.min(doc.width / image.width, doc.height / image.height));

	return pixelSize >= 1 ? pixelSize : null;
};

/** Takes a block in hand, to put down on the canvas. */
export const takeBlock = (block: string, version = "plain") => {
	const { block: before, set } = pixelOptions();
	const isSame = before?.block === block;
	const isFitted = !isSame && fitted !== null && before?.size === fitted.to;
	const size = isFitted ? fitted?.from : before?.size;
	const inHand: IBlockInHand = {
		block,
		version,
		// Another version of the same keeps what was set about it.
		sets: isSame ? before.sets : {},
		seed: isSame ? before.seed : newSeed(),
		size: size ?? 1,
		isFlipped: isSame && before.isFlipped,
	};
	set({ pickedBlockIds: [], block: inHand });
	pickTool(PLACE_ID);

	if (!isSame) {
		void fitToPicture(inHand);
	}
};

// Another size, side or look of the block in hand shows at once, not at the pointer's next move.
keepOnHotReload("pixels-in-hand", () =>
	usePixelOptions.subscribe(({ block }, before) => {
		if (block && block !== before.block && heldAt && !placing) {
			restsAt = null;
			showBlockAt(heldAt);
		}
	}),
);
