import { localBoundsOf } from "#/doc/display/reach";
import { newId } from "#/doc/ids";
import {
	blockInFrame,
	blocksInFrame,
	gapBefore,
	heldStill,
	type INumberSet,
	type IPosing,
	withBlockChanged,
	withGapFilled,
} from "#/doc/pixels/blockFrames";
import { blocksHere, type TBlockKit } from "#/doc/pixels/blockLoader";
import { withBlocksStepped } from "#/doc/pixels/blockOrder";
import { areDrawable, blockAt, paintBlocksInto } from "#/doc/pixels/layers/blocks";
import { paintOf } from "#/doc/pixels/layers/paint";
import { copyOfPaint, type IPixelBox, packedPaint } from "#/doc/pixels/paint";
import type { TSets } from "#/doc/pixels/recipe";
import {
	colorIdsOf,
	isBlockLayer,
	isPaintLayer,
	type TBlockLayer,
	type TPixels,
	type TPlacedBlock,
} from "#/doc/pixels/schema";
import type { TSpot } from "#/doc/pixels/tools";
import { keptRotation } from "#/doc/pixels/turnedBlock";
import type { TDoc } from "#/doc/schema";
import { keepOnHotReload } from "#/lib/hot";
import { invert, type TVec } from "#/lib/math";

import { notify } from "../asking/toasts";
import { requestRedraw } from "../canvas/toolOverlay";
import { editor, NO_SELECTION, toDoc } from "../store/store";

import { noteUsed } from "./browser";
import { around, commitPixels, hideLive, type IFound, isShown, showLive } from "./live";
import { type IBlockInHand, PLACE_ID, pickTool, pixelOptions, usePixelOptions } from "./options";
import {
	blockLayerFor,
	canChange,
	changePixels,
	frameInHand,
	newPicture,
	paintLayerFor,
	pictureInHand,
	type TPixelShape,
} from "./pictures";
import { pixelUnder, placeOf } from "./stroke";

/**
 * Blocks in a pixel picture: putting them down, picking those that stand there, and changing them. While
 * one is moved or about to be placed, only the box it's in is drawn again; the document changes once,
 * when the pointer lets go.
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

/** An empty picture to place on, the same one for as long as the document is. */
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
	...(inHand.rotation && { rotation: inHand.rotation }),
	sets: inHand.sets,
	...(inHand.light && { light: inHand.light }),
	// Add frame makes one the same as the last, so nothing starts to sway by itself.
	...(blocksHere()?.onlySways(inHand) && { isStill: true }),
});

/** The run of blocks being put down while the button's held. */
let placing: { found: IFound; layer: TBlockLayer; pixels: TPixels; placed: TPlacedBlock[] } | null =
	null;
/** Where one was just put down: the next isn't shown on top of it until the pointer has left. */
let restsAt: TSpot | null = null;

/** Where on the page the pointer is with a block in hand; null while it's off the canvas. */
let heldAt: TVec | null = null;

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

// Another size, side or look of the block in hand shows at once, not at the pointer's next move.
keepOnHotReload("pixels-in-hand", () =>
	usePixelOptions.subscribe(({ block }, before) => {
		if (block && block !== before.block && heldAt && !placing) {
			restsAt = null;
			showBlockAt(heldAt);
		}
	}),
);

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

/** What a block was made smaller from, and to: the next one taken is the size asked for again. */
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
 * The pixel size at which the block in hand fits a new picture at its full size; null when there's a
 * picture already, or none is small enough.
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

// The blocks that stand in the picture.

/** Every block that can be picked in a picture, as it is in a frame, the front one first. */
const pickable = ({ pixels }: TPixelShape, frameId = frameInHand(pixels)) =>
	pixels.layers
		.filter((layer) => isBlockLayer(layer) && !layer.isHidden && !layer.isLocked)
		.flatMap((layer) =>
			isBlockLayer(layer) ? blocksInFrame(layer.blocks, pixels.frames, frameId) : [],
		)
		.reverse();

/** Those picked, of the picture in hand. */
export const pickedBlocks = (
	state: Parameters<typeof pictureInHand>[0] = editor(),
	ids: readonly string[] = pixelOptions().pickedBlockIds,
	frameId?: string,
) => {
	const shape = ids.length > 0 ? pictureInHand(state) : null;
	const blocks = shape ? pickable(shape, frameId).filter(({ id }) => ids.includes(id)) : [];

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

/** Picks a block by its row in Layers, with the Select tool in hand to move it; `isAdding` for one more, or one less. */
export const pickBlockInList = (
	shape: TPixelShape,
	{ layerId, blockId }: { layerId: string; blockId: string },
	isAdding: boolean,
) => {
	if (!editor().selection.shapeIds.includes(shape.id)) {
		editor().select({ ...NO_SELECTION, shapeIds: [shape.id] });
	}

	editor().setTool("select");
	pixelOptions().set({ layerId });
	const { pickedBlockIds } = pixelOptions();
	pickBlocks(
		!isAdding
			? [blockId]
			: pickedBlockIds.includes(blockId)
				? pickedBlockIds.filter((id) => id !== blockId)
				: [...pickedBlockIds, blockId],
	);
};

/** Puts a block that's dragged in Layers in front of another, or behind it, on that one's layer. */
export const dropBlock = (
	shape: TPixelShape,
	blockId: string,
	{ besideId, side }: { besideId: string; side: "above" | "below" },
) => {
	const has = (id: string) =>
		shape.pixels.layers.some(
			(layer) => isBlockLayer(layer) && layer.blocks.some((one) => one.id === id),
		);

	if (blockId === besideId || !has(blockId) || !has(besideId)) {
		return;
	}

	changePixels(shape.id, ({ layers }) => {
		const lists = layers.filter(isBlockLayer).map(({ blocks }) => blocks);
		const from = lists.find((blocks) => blocks.some(({ id }) => id === blockId));
		const to = lists.find((blocks) => blocks.some(({ id }) => id === besideId));
		const [dragged] =
			from?.splice(
				from.findIndex(({ id }) => id === blockId),
				1,
			) ?? [];

		if (to && dragged) {
			const beside = to.findIndex(({ id }) => id === besideId);
			to.splice(side === "above" ? beside + 1 : beside, 0, dragged);
		}
	});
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

/** Changes blocks from how they are in the frame that shows: from there on, or in every frame. */
const changeSome = (
	shape: TPixelShape,
	blocks: readonly TPlacedBlock[],
	recipe: (placed: TPlacedBlock) => void,
	coalesce?: string,
) => {
	const ids = blocks.map(({ id }) => id);
	const posing = posingIn(shape.pixels);
	changePixels(
		shape.id,
		({ layers }) => {
			for (const layer of layers) {
				if (isBlockLayer(layer)) {
					layer.blocks = layer.blocks.map((placed) => {
						const after = blocks.find(({ id }) => id === placed.id);

						if (!after) {
							return placed;
						}

						const changed = { ...after };
						recipe(changed);

						return withBlockChanged(placed, changed, posing);
					});
				}
			}
		},
		coalesce && `blocks:${ids.join()}:${posing.isAll ? "all" : posing.frameId}:${coalesce}`,
	);
};

/** Changes the picked blocks as one step of undo; a run of the same `coalesce` is one. */
export const changeBlocks = (recipe: (placed: TPlacedBlock) => void, coalesce?: string) => {
	const { shape, blocks } = pickedBlocks();

	if (!shape || blocks.length === 0) {
		return false;
	}

	changeSome(shape, blocks, recipe, coalesce);

	return true;
};

/** Changes one block, picked or not, in the frame that shows or in all of them. */
export const changeOneBlock = (
	shape: TPixelShape,
	id: string,
	change: (placed: TPlacedBlock) => Partial<TPlacedBlock>,
) => {
	const { frames, layers } = shape.pixels;
	const { frameId } = posingIn(shape.pixels);
	const stored = layers
		.filter(isBlockLayer)
		.flatMap(({ blocks }) => blocks)
		.find((one) => one.id === id);

	if (stored) {
		changeSome(shape, [blockInFrame(stored, frames, frameId)], (placed) =>
			Object.assign(placed, change(placed)),
		);
	}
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

/** Mirrored left to right as they're seen, so one that leans leans the other way. */
export const flipBlocks = () =>
	changeLooks(({ isFlipped, rotation = 0 }) => ({
		isFlipped: !isFlipped,
		rotation: keptRotation(-rotation),
	}));

export const nudgeBlocks = (dx: number, dy: number) =>
	changeBlocks((placed) => {
		placed.x += dx;
		placed.y += dy;
	}, "nudge");

/** Changes the picked blocks as they're stored, with all their frames, as one step of undo. */
const changeStored = (change: (placed: TPlacedBlock) => TPlacedBlock) => {
	const { shape, blocks } = pickedBlocks();
	const ids = new Set(blocks.map(({ id }) => id));

	if (shape && ids.size > 0) {
		changePixels(shape.id, ({ layers }) => {
			for (const layer of layers) {
				if (isBlockLayer(layer)) {
					layer.blocks = layer.blocks.map((placed) =>
						ids.has(placed.id) ? change(placed) : placed,
					);
				}
			}
		});
	}
};

/** The picked blocks are the same in every frame, as they are in this one. */
export const holdBlocksStill = () => {
	const pixels = pickedBlocks().shape?.pixels;

	if (pixels) {
		const frameId = frameInHand(pixels);
		changeStored((placed) => heldStill(placed, pixels.frames, frameId));
	}
};

/** Whether there are frames to fill between the change in a frame and the one before it. */
export const hasGap = ({ frames }: TPixels, blocks: readonly TPlacedBlock[], frameId: string) =>
	blocks.some((placed) => gapBefore(placed, frames, frameId) !== null);

/** What of a block's settings is a number, and so has steps between. */
export const numbersOf = (kit: TBlockKit, placed: TPlacedBlock): INumberSet[] => {
	const recipe = kit.blockOf(placed.block);
	const settings = recipe ? kit.settingsOf(recipe, placed.version) : [];

	return settings.flatMap((setting) =>
		recipe && setting.kind === "number"
			? [
					{
						id: setting.id,
						// An angle is shown by its fives, and can be any.
						step: setting.id === "turn" ? 1 : (setting.step ?? 1),
						valueIn: (one: TPlacedBlock) =>
							Number(kit.valuesOfPlaced(recipe, { ...one, sets: one.sets as TSets })[setting.id]),
					},
				]
			: [],
	);
};

/** The frames from the change before to this one get the steps between. */
export const fillFrames = () => {
	const kit = blocksHere();
	const pixels = pickedBlocks().shape?.pixels;

	if (!kit || !pixels) {
		return;
	}

	const frameId = frameInHand(pixels);
	changeStored((placed) => withGapFilled(placed, pixels.frames, frameId, numbersOf(kit, placed)));
};

/** Takes off what's painted on the picked blocks by hand. */
export const cleanBlocks = () =>
	changeBlocks((placed) => {
		delete placed.paints;
	});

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

/** A copy so far from its block in every frame. */
const copyBeside = (placed: TPlacedBlock, id: string, [across, down]: TSpot): TPlacedBlock => ({
	...placed,
	id,
	x: placed.x + across,
	y: placed.y + down,
	...(placed.inFrames && {
		inFrames: placed.inFrames.map((pose) => ({ ...pose, x: pose.x + across, y: pose.y + down })),
	}),
});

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

					return id ? [placed, copyBeside(placed, id, [6, 3])] : [placed];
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

	if (!shape || blocks.length === 0) {
		return false;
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

	return true;
};

/**
 * One step: just behind the first block they cover, or before the first that covers them, whatever
 * layer it's on. Says whether there were blocks picked at all.
 */
export const stepBlocks = (way: "forward" | "backward") => {
	const { shape, blocks } = pickedBlocks();

	if (!shape || blocks.length === 0) {
		return false;
	}

	const next = withBlocksStepped(
		shape.pixels,
		new Set(blocks.map(({ id }) => id)),
		way,
		frameInHand(shape.pixels),
	);

	if (next) {
		commitPixels({ shape, isNew: false }, next);
	} else {
		notify(way === "forward" ? "No block covers it" : "It covers no other block");
	}

	return true;
};

/** What Arrange does while blocks are picked; false when none are. */
export const arrangeBlocks = (how: "front" | "back" | "forward" | "backward") =>
	how === "front" || how === "back" ? orderBlocks(how) : stepBlocks(how);

/** The picked blocks as painted pixels, on the layer over theirs, to go on with by hand. */
export const paintBlocks = () => {
	const { shape, blocks } = pickedBlocks();
	const over = shape?.pixels.layers.find(
		(layer) => isBlockLayer(layer) && layer.blocks.some(({ id }) => id === blocks[0]?.id),
	);

	if (!shape || !over || !areDrawable(blocks)) {
		return;
	}

	const { pixels, layer } = paintLayerFor(shape.pixels, over.id);

	if (!canChange(shape, layer) || !layer) {
		return;
	}

	const ids = colorIdsOf(pixels);
	const picked = new Set(blocks.map(({ id }) => id));
	const stored = pixels.layers.flatMap((one) =>
		isBlockLayer(one) ? one.blocks.filter(({ id }) => picked.has(id)) : [],
	);
	/** A drawing with the blocks painted on it, from the back, as they stand. */
	const painted = (frameId: string) => {
		const paint = copyOfPaint(paintOf(pixels, layer, frameId));
		const there = blocksInFrame(stored, pixels.frames, frameId);
		paintBlocksInto(paint, there, { daylight: pixels.daylight, ids });

		return packedPaint(paint, ids);
	};
	// They stood in every frame, so they're in every drawing the layer has, and in one where they change.
	const isDrawn = (id: string) => layer.sheets.some(({ frameId }) => frameId === id);
	const changeIds = new Set(
		stored.flatMap(({ inFrames = [] }) => inFrames.map(({ frameId }) => frameId)),
	);
	const sheets = pixels.frames
		.filter(({ id }, i) => i === 0 || isDrawn(id) || changeIds.has(id))
		.map(({ id }) => ({ ...layer.sheets.find(({ frameId }) => frameId === id), frameId: id }));
	const next: TPixels = {
		...pixels,
		layers: pixels.layers.map((one) =>
			one.id === layer.id && isPaintLayer(one)
				? { ...one, sheets: sheets.map((sheet) => ({ ...sheet, paint: painted(sheet.frameId) })) }
				: isBlockLayer(one)
					? { ...one, blocks: one.blocks.filter(({ id }) => !picked.has(id)) }
					: one,
		),
	};
	commitPixels({ shape, isNew: false }, next);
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
	showThere(places, copies ? [across, down] : null);

	return true;
};

/** Shows the blocks that are dragged as they've come to be; with `copyAt`, copies of them that far away instead. */
const showThere = (places: ReadonlyMap<string, TPlacedBlock>, copyAt: TSpot | null = null) => {
	if (!moving) {
		return;
	}

	const { shape, blocks } = moving;
	const posing = posingIn(shape.pixels);
	const next: TPixels = {
		...shape.pixels,
		layers: shape.pixels.layers.map((layer) =>
			isBlockLayer(layer)
				? {
						...layer,
						blocks: layer.blocks.flatMap((placed) => {
							const there = places.get(placed.id);

							if (!there) {
								return [placed];
							}

							return copyAt
								? [placed, copyBeside(placed, there.id, copyAt)]
								: [withBlockChanged(placed, there, posing)];
						}),
					}
				: layer,
		),
	};
	const there = [...places.values()];
	moved = { shape, next, pickedIds: there.map(({ id }) => id) };
	showLive({ shape, isNew: false }, next, reachOfBlocks([...blocks, ...there]));
};

/** The blocks that are dragged by a handle, each made anew from how it was as the drag began. */
export const goOnShaping = (change: (placed: TPlacedBlock) => TPlacedBlock) => {
	if (moving) {
		showThere(new Map(moving.blocks.map((placed) => [placed.id, change(placed)])));
	}
};

export const endMoving = () => {
	const done = moved;
	moving = null;
	moved = null;

	// Undone while they were held, say: then there's nothing to put down.
	if (done && isShown(done.shape)) {
		commitPixels({ shape: done.shape, isNew: false }, done.next, { isAsShown: true });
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
			isBlockLayer(layer)
				? blocksInFrame(layer.blocks, shape.pixels.frames, frameInHand(shape.pixels)).filter(
						({ id }) => ids.has(id),
					)
				: [],
		),
	};
};
