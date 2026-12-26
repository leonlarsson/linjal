import { localBoundsOf } from "#/doc/displayList";
import type { TSets } from "#/doc/pixels/block";
import { blocksHere } from "#/doc/pixels/blockLoader";
import { blockAt, bodyOf } from "#/doc/pixels/layers/blocks";
import type { IPixelBox } from "#/doc/pixels/paint";
import type { TPlacedBlock } from "#/doc/pixels/schema";
import type { TSpot } from "#/doc/pixels/tools";
import { keptRotation, wayOf } from "#/doc/pixels/turnedBlock";
import { applyMatrix, distance, type TVec } from "#/lib/math";

import { type IGizmo, TURN_GAP } from "../gizmo";
import { reachScale } from "../pointer";
import { editor, type IEditorState } from "../store";

import { beginMoving, goOnShaping, pickedAsShown, pickedBlocks, spotIn } from "./blocks";
import { around } from "./live";
import { pixelOptions } from "./options";
import { placeOf } from "./stroke";

/**
 * The handles round the blocks that are picked: a corner makes them larger or smaller, the one over the
 * box turns them. A block is drawn anew at its size, never stretched, so there are no handles along the
 * sides. One drawn from a 3D model turns on the ground it stands on, as its Turn setting has it.
 */

const CORNERS = ["nw", "ne", "se", "sw"] as const;
type TCorner = (typeof CORNERS)[number];
export type TBlockHandle = TCorner | "turn";

const SIZES = { least: 0.25, most: 4 };

const bodies = new WeakMap<object, IPixelBox>();

/** The box round blocks in the picture's pixels, without the shadows they throw. */
const boxOf = (blocks: readonly TPlacedBlock[]) => {
	let box: IPixelBox | null = null;
	for (const placed of blocks) {
		const found = blockAt(placed);
		if (found) {
			const body = bodies.get(found.image) ?? bodyOf(found.image);
			bodies.set(found.image, body);
			box = around(box, {
				left: found.left + body.left,
				top: found.top + body.top,
				right: found.left + body.right,
				bottom: found.top + body.bottom,
			});
		}
	}
	return box;
};

const cornerOf = ({ left, top, right, bottom }: IPixelBox, id: TCorner): TVec => [
	id === "nw" || id === "sw" ? left : right,
	id === "nw" || id === "ne" ? top : bottom,
];

const oppositeOf = (id: TCorner) => CORNERS[(CORNERS.indexOf(id) + 2) % 4];

/** Land that's drawn by hand is as large as it was drawn: its outline is what changes it. */
const isShaped = ({ sets }: TPlacedBlock) => Boolean(sets.area);

/** The frame round the picked blocks with its handles; null with none picked, or where they can't be shaped. */
export const blockGizmoOf = (
	state: Pick<IEditorState, "isInPixels" | "view" | "tool">,
): IGizmo | null => {
	if (!state.isInPixels || state.tool !== "select" || pixelOptions().pickedBlockIds.length === 0) {
		return null;
	}
	const { shape, blocks } = pickedAsShown();
	const box = shape && !shape.isLocked && !blocks.some(isShaped) ? boxOf(blocks) : null;
	if (!shape || !box) {
		return null;
	}
	const { minX, minY, maxX, maxY } = localBoundsOf(shape);
	const { width, height } = shape.pixels;
	const matrix = placeOf(shape);
	const handles = CORNERS.map((id) => {
		const [x, y] = cornerOf(box, id);
		const at = applyMatrix(matrix, [
			minX + ((maxX - minX) * x) / width,
			minY + ((maxY - minY) * y) / height,
		]);
		return { id, at };
	});
	const [across, down] = [handles.map(({ at }) => at[0]), handles.map(({ at }) => at[1])];
	const bounds = {
		minX: Math.min(...across),
		minY: Math.min(...down),
		maxX: Math.max(...across),
		maxY: Math.max(...down),
	};
	const center: TVec = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2];
	return {
		bounds,
		center,
		handles,
		turnAt: [center[0], bounds.minY - TURN_GAP / state.view.zoom],
	};
};

/** The handle of the picked blocks that's at a place on the page. */
export const blockHandleAt = (at: TVec): TBlockHandle | null => {
	const state = editor();
	const gizmo = blockGizmoOf(state);
	if (!gizmo) {
		return null;
	}
	const reach = (7 * reachScale()) / state.view.zoom;
	if (distance(gizmo.turnAt, at) <= reach * 1.2) {
		return "turn";
	}
	const found = gizmo.handles.find((handle) => distance(handle.at, at) <= reach);
	return CORNERS.find((id) => id === found?.id) ?? null;
};

/** What a drag began from: the handle, where it was pressed, and the box as it was. */
let shaping: { handle: TBlockHandle; from: TSpot; box: IPixelBox; blocks: TPlacedBlock[] } | null =
	null;

export const beginShaping = (handle: TBlockHandle, at: TVec) => {
	const { shape, blocks } = pickedBlocks();
	const box = boxOf(blocks);
	if (!shape || !box) {
		return;
	}
	beginMoving(at, false);
	shaping = { handle, from: spotIn({ shape, isNew: false }, at), box, blocks };
};

/** The angle a 3D block stands at, or null for one that's drawn flat. */
const groundTurnOf = (placed: TPlacedBlock) => {
	const kit = blocksHere();
	const recipe = kit?.blockOf(placed.block);
	return kit && recipe?.solid
		? Number(kit.valuesOfPlaced(recipe, { ...placed, sets: placed.sets as TSets }).turn)
		: null;
};

const resizedTo = (at: TSpot, corner: TCorner, isStepped: boolean) => {
	if (!shaping) {
		return null;
	}
	const { box, from, blocks } = shaping;
	const [ax, ay] = cornerOf(box, oppositeOf(corner));
	const [cx, cy] = cornerOf(box, corner);
	const [dx, dy] = [cx - ax, cy - ay];
	const [x, y] = [cx + at[0] - from[0] - ax, cy + at[1] - from[1] - ay];
	const sizes = blocks.map(({ size }) => size);
	const wanted = (x * dx + y * dy) / (dx * dx + dy * dy);
	const least = SIZES.least / Math.min(...sizes);
	const by = Math.min(Math.max(wanted, least), SIZES.most / Math.max(...sizes));
	const [first] = sizes;
	// Its own size is easy to come back to: a block has its best pixels there.
	const step = isStepped ? 0.25 : Math.abs(first * by - 1) < 0.03 ? 1 : 0.01;
	const share = Math.max(Math.round((first * by) / step) * step, SIZES.least) / first;
	const sizeOf = (size: number) =>
		Math.min(Math.max(Math.round(size * share * 100) / 100, SIZES.least), SIZES.most);
	goOnShaping((placed) => {
		const made = {
			...placed,
			size: sizeOf(placed.size),
			x: Math.round(ax + (placed.x - ax) * share),
			y: Math.round(ay + (placed.y - ay) * share),
		};
		// Drawn anew it's a pixel more or less than reckoned: the corner across from the pointer holds still.
		const isDrawnNow = blocks.length === 1 && groundTurnOf(placed) === null;
		const now = isDrawnNow ? boxOf([made]) : null;
		if (now) {
			const [nx, ny] = cornerOf(now, oppositeOf(corner));
			made.x += ax - nx;
			made.y += ay - ny;
		}
		return made;
	});
	return `Size ${Math.round(sizeOf(first) * 100)}%`;
};

const turnedTo = (at: TSpot, isStepped: boolean) => {
	if (!shaping) {
		return null;
	}
	const { box, from, blocks } = shaping;
	const [cx, cy] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
	const angleAt = ([x, y]: TSpot) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
	const by = angleAt(at) - angleAt(from);
	const [first] = blocks;
	const start = groundTurnOf(first) ?? first.rotation ?? 0;
	const step = isStepped ? 15 : 1;
	let to = Math.round((start + by) / step) * step;
	// A quarter turn moves its pixels and changes none, so it's easy to land on.
	const quarter = Math.round(to / 90) * 90;
	to = Math.abs(to - quarter) < 3 ? quarter : to;
	const turn = to - start;
	const [cos, sin] = wayOf(turn);
	goOnShaping((placed) => {
		const stands = groundTurnOf(placed);
		if (stands !== null) {
			const angle = ((Math.round(stands + turn) % 360) + 360) % 360;
			return { ...placed, sets: { ...placed.sets, turn: angle } };
		}
		const [x, y] = [placed.x - cx, placed.y - cy];
		return {
			...placed,
			rotation: keptRotation((placed.rotation ?? 0) + turn),
			x: Math.round(cx + x * cos - y * sin),
			y: Math.round(cy + x * sin + y * cos),
		};
	});
	return `Turned to ${((to % 360) + 360) % 360}°`;
};

/** Goes on with a drag of a handle; Shift goes in steps. Gives what it has come to, in words. */
export const goOnWithHandle = (at: TVec, isStepped: boolean) => {
	const { shape } = pickedBlocks();
	if (!shaping || !shape) {
		return null;
	}
	const spot = spotIn({ shape, isNew: false }, at);
	return shaping.handle === "turn"
		? turnedTo(spot, isStepped)
		: resizedTo(spot, shaping.handle, isStepped);
};
