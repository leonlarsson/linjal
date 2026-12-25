import { localBoundsOf } from "#/doc/displayList";
import { newId } from "#/doc/ids";
import { blocksHere } from "#/doc/pixels/blockLoader";
import { blockAt, drawPixels, type IPixelPicture, paintOf, pictureOf } from "#/doc/pixels/draw";
import {
	copyOfPaint,
	FACING_PARTS,
	type IPixelBox,
	packedPaint,
	SHADE_PARTS,
} from "#/doc/pixels/paint";
import {
	colorIdsOf,
	isBlockLayer,
	isPaintLayer,
	sheetAt,
	type TBlockLayer,
	type TPixels,
	type TPlacedBlock,
	tableOf,
} from "#/doc/pixels/schema";
import type { TSpot } from "#/doc/pixels/tools";
import type { TDoc } from "#/doc/schema";
import { invert, type TVec } from "#/lib/math";

import { editor, NO_SELECTION, toDoc } from "../store";
import { requestRedraw } from "../toolOverlay";

import { noteUsed } from "./browser";
import { type IBlockInHand, PLACE_ID, pixelOptions } from "./options";
import {
	blockLayerFor,
	canChange,
	changePixels,
	newPicture,
	paintLayerFor,
	pictureInHand,
	showInPlace,
	type TPixelShape,
} from "./pictures";
import { pixelUnder, placeOf } from "./stroke";

/**
 * Blocks in a pixel picture: putting them down, picking those that stand there, and changing them. While
 * one is moved or about to be placed, only the box it's in is drawn again; the document changes once,
 * when the pointer lets go.
 */

const newSeed = () => Math.floor(Math.random() * 0x7fffffff);

const around = (one: IPixelBox | null, other: IPixelBox | null): IPixelBox | null =>
	one && other
		? {
				left: Math.min(one.left, other.left),
				top: Math.min(one.top, other.top),
				right: Math.max(one.right, other.right),
				bottom: Math.max(one.bottom, other.bottom),
			}
		: (one ?? other);

/** How far blocks change a picture: where they are, and as far as their lamps light it. */
const reachOfBlocks = (blocks: readonly TPlacedBlock[]) => {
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

interface IFound {
	shape: TPixelShape;
	/** It isn't in the document yet. */
	isNew: boolean;
}

/** An empty picture to place on, the same one for as long as the document is. */
let empty: { doc: TDoc; key: string; shape: TPixelShape } | null = null;

const pictureToPlaceOn = (): IFound => {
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

/** What the canvas shows in the picture's place for now, and how far that differs from it. */
let live: { base: TPixels; picture: IPixelPicture; box: IPixelBox | null } | null = null;

const showLive = (found: IFound, next: TPixels, changed: IPixelBox | null) => {
	const { width, height } = next;
	if (live?.base !== found.shape.pixels) {
		const shown = pictureOf(found.shape.pixels);
		live = {
			base: found.shape.pixels,
			picture: { ...shown, at: shown.at.slice(), since: undefined },
			box: null,
		};
	}
	const wide = around(live.box, changed);
	const box = wide && {
		left: Math.max(wide.left, 0),
		top: Math.max(wide.top, 0),
		right: Math.min(wide.right, width),
		bottom: Math.min(wide.bottom, height),
	};
	if (box && box.right > box.left && box.bottom > box.top) {
		drawPixels(next, { into: live.picture, box });
		live.picture = {
			width,
			height,
			at: live.picture.at,
			table: tableOf(next),
			since: { picture: live.picture, box },
		};
	}
	live.box = changed;
	showInPlace(found, next, live.picture);
};

const hideLive = () => {
	if (live) {
		live = null;
		editor().setPreview(null);
	}
};

const withBlocks = (pixels: TPixels, layerId: string, blocks: TPlacedBlock[]): TPixels => ({
	...pixels,
	layers: pixels.layers.map((layer) =>
		layer.id === layerId && isBlockLayer(layer) ? { ...layer, blocks } : layer,
	),
});

// Placing.

const placedOf = (inHand: IBlockInHand, [x, y]: TSpot, seed = inHand.seed): TPlacedBlock => ({
	id: newId(),
	block: inHand.block,
	version: inHand.version,
	x,
	y,
	seed,
	size: inHand.size,
	isFlipped: inHand.isFlipped,
	sets: inHand.sets,
});

/** The run of blocks being put down while the button's held. */
let placing: { found: IFound; layer: TBlockLayer; pixels: TPixels; placed: TPlacedBlock[] } | null =
	null;
/** Where one was just put down: the next isn't shown on top of it until the pointer has left. */
let restsAt: TSpot | null = null;

const spotIn = ({ shape }: IFound, at: TVec) =>
	pixelUnder(shape, invert(placeOf(shape)), localBoundsOf(shape), at);

/** Shows the block in hand where it would stand. */
export const showBlockAt = (at: TVec) => {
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
	const ghost = placedOf(block, spot);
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
	const next = withBlocks(pixels, layer.id, [...layer.blocks, ...placed]);
	const state = editor();
	state.commit((doc) => {
		const known = doc.shapes.find(({ id }) => id === found.shape.id);
		if (known) {
			known.pixels = next;
		} else {
			doc.shapes.push({ ...found.shape, pixels: next });
		}
	});
	hideLive();
	const last = placed.at(-1);
	restsAt = last ? [last.x, last.y] : null;
	if (found.isNew) {
		state.select({ ...NO_SELECTION, shapeIds: [found.shape.id] });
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
	hideLive();
	return wasPlacing;
};

/** Nothing's about to be placed: the pointer is elsewhere, or another tool is in hand. */
export const hideBlock = () => {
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
 * A press on a block's tile: dragged off onto the canvas, the block goes where it's let go of. A press
 * that never leaves the tile is the tile's own click.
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

/** Takes a block in hand, to put down on the canvas. */
export const takeBlock = (block: string, version = "plain") => {
	const { block: before, set } = pixelOptions();
	const isSame = before?.block === block;
	set({
		toolId: PLACE_ID,
		pickedBlockIds: [],
		block: {
			block,
			version,
			// Another version of the same keeps what was set about it.
			sets: isSame ? before.sets : {},
			seed: isSame ? before.seed : newSeed(),
			size: before?.size ?? 1,
			isFlipped: isSame && before.isFlipped,
		},
	});
	editor().setTool("pixels");
};

// The blocks that stand in the picture.

/** Every block that can be picked in a picture, the front one first. */
const pickable = ({ pixels }: TPixelShape) =>
	pixels.layers
		.filter((layer) => isBlockLayer(layer) && !layer.isHidden && !layer.isLocked)
		.flatMap((layer) => (isBlockLayer(layer) ? layer.blocks : []))
		.reverse();

/** Those picked, of the picture in hand. */
export const pickedBlocks = (
	state: Parameters<typeof pictureInHand>[0] = editor(),
	ids: readonly string[] = pixelOptions().pickedBlockIds,
) => {
	const shape = ids.length > 0 ? pictureInHand(state) : null;
	const blocks = shape ? pickable(shape).filter(({ id }) => ids.includes(id)) : [];
	return { shape, blocks };
};

export const blockUnder = (shape: TPixelShape, at: TVec): TPlacedBlock | null => {
	const [x, y] = spotIn({ shape, isNew: false }, at);
	const isOn = (placed: TPlacedBlock) => {
		const found = blockAt(placed);
		return (
			found !== null &&
			x >= found.left &&
			y >= found.top &&
			x < found.right &&
			y < found.bottom &&
			found.image.of[(y - found.top) * found.image.width + x - found.left] >= 0
		);
	};
	return pickable(shape).find(isOn) ?? null;
};

export const pickBlocks = (ids: string[]) => {
	pixelOptions().set({ pickedBlockIds: ids });
	// The outline round them is drawn over the artwork.
	requestRedraw();
};

/** Those whose middle is in a box on the page. */
export const pickBlocksIn = (shape: TPixelShape, from: TVec, to: TVec) => {
	const [a, b] = [from, to].map((at) => spotIn({ shape, isNew: false }, at));
	const isIn = (value: number, one: number, other: number) =>
		value >= Math.min(one, other) && value <= Math.max(one, other);
	pickBlocks(
		pickable(shape)
			.filter((placed) => {
				const found = blockAt(placed);
				return (
					found !== null &&
					isIn((found.left + found.right) / 2, a[0], b[0]) &&
					isIn((found.top + found.bottom) / 2, a[1], b[1])
				);
			})
			.map(({ id }) => id),
	);
};

/** Changes the picked blocks as one step of undo; a run of the same `coalesce` is one. */
export const changeBlocks = (recipe: (placed: TPlacedBlock) => void, coalesce?: string) => {
	const { shape, blocks } = pickedBlocks();
	if (!shape || blocks.length === 0) {
		return false;
	}
	const ids = blocks.map(({ id }) => id);
	changePixels(
		shape.id,
		({ layers }) => {
			for (const layer of layers) {
				for (const placed of isBlockLayer(layer) ? layer.blocks : []) {
					if (ids.includes(placed.id)) {
						recipe(placed);
					}
				}
			}
		},
		coalesce && `blocks:${ids.join()}:${coalesce}`,
	);
	return true;
};

/** Changes how the picked blocks look, or else the one in hand. */
export const changeLooks = (
	change: (look: Omit<IBlockInHand, "block">) => Partial<Omit<IBlockInHand, "block">>,
	coalesce?: string,
) => {
	if (changeBlocks((placed) => Object.assign(placed, change(placed)), coalesce)) {
		return;
	}
	const { block, set } = pixelOptions();
	if (block) {
		set({ block: { ...block, ...change(block) } });
	}
};

/** Other throws of them: the same block, another look. */
export const shuffleLooks = () => changeLooks(() => ({ seed: newSeed() }));

export const flipBlocks = () => changeLooks(({ isFlipped }) => ({ isFlipped: !isFlipped }));

export const nudgeBlocks = (dx: number, dy: number) =>
	changeBlocks((placed) => {
		placed.x += dx;
		placed.y += dy;
	}, "nudge");

export const removeBlocks = () => {
	const { shape, blocks } = pickedBlocks();
	if (!shape || blocks.length === 0) {
		return false;
	}
	const ids = new Set(blocks.map(({ id }) => id));
	changePixels(shape.id, ({ layers }) => {
		for (const layer of layers) {
			if (isBlockLayer(layer)) {
				layer.blocks = layer.blocks.filter(({ id }) => !ids.has(id));
			}
		}
	});
	pickBlocks([]);
	return true;
};

/** A copy of each picked block just beside it, which are then the ones picked. */
export const duplicateBlocks = () => {
	const { shape, blocks } = pickedBlocks();
	if (!shape || blocks.length === 0) {
		return false;
	}
	const newIds = new Map(blocks.map(({ id }) => [id, newId()]));
	changePixels(shape.id, ({ layers }) => {
		for (const layer of layers) {
			if (isBlockLayer(layer)) {
				layer.blocks = layer.blocks.flatMap((placed) => {
					const id = newIds.get(placed.id);
					return id ? [placed, { ...placed, id, x: placed.x + 6, y: placed.y + 3 }] : [placed];
				});
			}
		}
	});
	pickBlocks([...newIds.values()]);
	return true;
};

/** To the front of their layer, or behind everything on it. */
export const orderBlocks = (to: "front" | "back") => {
	const { shape, blocks } = pickedBlocks();
	if (!shape) {
		return;
	}
	const ids = new Set(blocks.map(({ id }) => id));
	changePixels(shape.id, ({ layers }) => {
		for (const layer of layers) {
			if (isBlockLayer(layer)) {
				const moved = layer.blocks.filter(({ id }) => ids.has(id));
				const others = layer.blocks.filter(({ id }) => !ids.has(id));
				layer.blocks = to === "front" ? [...others, ...moved] : [...moved, ...others];
			}
		}
	});
};

/** The picked blocks as painted pixels, on the layer over theirs, to go on with by hand. */
export const paintBlocks = () => {
	const { shape, blocks } = pickedBlocks();
	const over = shape?.pixels.layers.find(
		(layer) => isBlockLayer(layer) && layer.blocks.some(({ id }) => id === blocks[0]?.id),
	);
	if (!shape || !over) {
		return;
	}
	const { pixels, layer } = paintLayerFor(shape.pixels, over.id);
	if (!layer) {
		return;
	}
	const ids = colorIdsOf(pixels);
	const paint = copyOfPaint(paintOf(pixels, layer));
	const { width, height } = pixels;
	// From the back, as they stand.
	for (const placed of [...blocks].reverse()) {
		const found = blockAt(placed);
		if (!found) {
			continue;
		}
		const { image, left, top } = found;
		image.of.forEach((of, i) => {
			const x = left + (i % image.width);
			const y = top + Math.floor(i / image.width);
			if (of >= 0 && x >= 0 && y >= 0 && x < width && y < height) {
				const to = y * width + x;
				paint.of[to] = of;
				paint.shade[to] = Math.round(image.shade[i] * SHADE_PARTS);
				paint.nx[to] = Math.round(image.nx[i] * FACING_PARTS);
				paint.ny[to] = Math.round(image.ny[i] * FACING_PARTS);
				paint.isFixed[to] = image.glows[i];
			}
		});
	}
	const picked = new Set(blocks.map(({ id }) => id));
	const frameId = pixels.frames[0].id;
	const painted: TPixels = {
		...pixels,
		layers: pixels.layers.map((one) =>
			one.id === layer.id && isPaintLayer(one)
				? {
						...one,
						sheets: [
							...one.sheets.filter((sheet) => sheet.frameId !== frameId),
							{ ...sheetAt(pixels, one, frameId), frameId, paint: packedPaint(paint, ids) },
						],
					}
				: isBlockLayer(one)
					? { ...one, blocks: one.blocks.filter(({ id }) => !picked.has(id)) }
					: one,
		),
	};
	editor().commit((doc) => {
		const known = doc.shapes.find(({ id }) => id === shape.id);
		if (known) {
			known.pixels = painted;
		}
	});
	pixelOptions().set({ layerId: layer.id, pickedBlockIds: [] });
};

// Moving them.

let moving: { shape: TPixelShape; from: TSpot; blocks: TPlacedBlock[]; copies: boolean } | null =
	null;
let moved: { shape: TPixelShape; next: TPixels; pickedIds: string[] } | null = null;

export const beginMoving = (at: TVec, copies: boolean) => {
	const { shape, blocks } = pickedBlocks();
	if (shape && blocks.length > 0 && canChange(shape, { isHidden: false, isLocked: false })) {
		moving = { shape, from: spotIn({ shape, isNew: false }, at), blocks, copies };
		moved = null;
	}
};

/** Shift keeps to one way, across or down. */
export const goOnMoving = (at: TVec, isStraight: boolean) => {
	if (!moving) {
		return false;
	}
	const { shape, from, blocks, copies } = moving;
	const [x, y] = spotIn({ shape, isNew: false }, at);
	let [across, down] = [x - from[0], y - from[1]];
	if (isStraight) {
		[across, down] = Math.abs(across) >= Math.abs(down) ? [across, 0] : [0, down];
	}
	if (!moved && across === 0 && down === 0) {
		return true;
	}
	const places = new Map(
		blocks.map((placed) => [
			placed.id,
			{
				...placed,
				id: copies ? newId() : placed.id,
				x: placed.x + across,
				y: placed.y + down,
			},
		]),
	);
	const next: TPixels = {
		...shape.pixels,
		layers: shape.pixels.layers.map((layer) =>
			isBlockLayer(layer)
				? {
						...layer,
						blocks: layer.blocks.flatMap((placed) => {
							const there = places.get(placed.id);
							return there ? (copies ? [placed, there] : [there]) : [placed];
						}),
					}
				: layer,
		),
	};
	const there = [...places.values()];
	moved = { shape, next, pickedIds: there.map(({ id }) => id) };
	showLive({ shape, isNew: false }, next, reachOfBlocks([...blocks, ...there]));
	return true;
};

export const endMoving = () => {
	const done = moved;
	moving = null;
	moved = null;
	if (done) {
		editor().commit((doc) => {
			const known = doc.shapes.find(({ id }) => id === done.shape.id);
			if (known) {
				known.pixels = done.next;
			}
		});
		pickBlocks(done.pickedIds);
	}
	hideLive();
};

export const dropMoving = () => {
	const wasMoving = moving !== null;
	moving = null;
	moved = null;
	hideLive();
	return wasMoving;
};

/** The picked blocks as they are while they're dragged, for the outline round them. */
export const pickedAsShown = () => {
	const { shape, blocks } = pickedBlocks();
	if (!moved || !shape) {
		return { shape, blocks };
	}
	const ids = new Set(moved.pickedIds);
	return {
		shape,
		blocks: moved.next.layers.flatMap((layer) =>
			isBlockLayer(layer) ? layer.blocks.filter(({ id }) => ids.has(id)) : [],
		),
	};
};
