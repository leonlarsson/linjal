import { localBoundsOf } from "#/doc/displayList";
import { blockAt } from "#/doc/pixels/layers/blocks";
import type { TPlacedBlock } from "#/doc/pixels/schema";
import { applyMatrix, type TVec } from "#/lib/math";

import { HANDLE_CURSORS } from "../gizmo";
import { beginShaping, blockHandleAt, goOnWithHandle } from "../pixels/blockGizmo";
import {
	beginMoving,
	blockUnder,
	dropMoving,
	endMoving,
	goOnMoving,
	pickBlocks,
	pickBlocksIn,
	pickedAsShown,
	pickedBlocks,
} from "../pixels/blocks";
import { pixelOptions } from "../pixels/options";
import { sidesRound, type TSide } from "../pixels/outline";
import { pictureInHand, type TPixelShape } from "../pixels/pictures";
import { placeOf } from "../pixels/stroke";
import { editor, type IEditorState } from "../store";
import { notify } from "../toasts";
import { setOverlay } from "../toolOverlay";

import type { IPointer, ITool } from "./types";

const sides = new WeakMap<object, TSide[]>();

/** Lines on the page round blocks, pixel by pixel. */
export const outlineOf = (shape: TPixelShape, blocks: readonly TPlacedBlock[]): [TVec, TVec][] => {
	const matrix = placeOf(shape);
	const { minX, minY, maxX, maxY } = localBoundsOf(shape);
	const { width, height } = shape.pixels;
	const corner = (x: number, y: number): TVec =>
		applyMatrix(matrix, [minX + ((maxX - minX) * x) / width, minY + ((maxY - minY) * y) / height]);
	return blocks.flatMap((placed) => {
		const found = blockAt(placed);
		if (!found) {
			return [];
		}
		const { image, left, top } = found;
		let round = sides.get(image);
		if (!round) {
			const spots: [number, number][] = [];
			image.of.forEach((of, i) => {
				if (of >= 0) {
					spots.push([i % image.width, Math.floor(i / image.width)]);
				}
			});
			round = sidesRound(spots);
			sides.set(image, round);
		}
		return round.map(([ax, ay, bx, by]): [TVec, TVec] => [
			corner(left + ax, top + ay),
			corner(left + bx, top + by),
		]);
	});
};

/** Outlines a block on the canvas while its row in Layers is pointed at; null for none. */
export const pointAtBlock = (shape: TPixelShape, placed: TPlacedBlock | null) =>
	setOverlay({ brush: placed && { outline: outlineOf(shape, [placed]), resizing: null } });

/** Round the blocks that are picked, for the overlay. */
export const pickedOutline = (state: Pick<IEditorState, "isInPixels">) => {
	if (!state.isInPixels || pixelOptions().pickedBlockIds.length === 0) {
		return [];
	}
	const { shape, blocks } = pickedAsShown();
	return shape ? outlineOf(shape, blocks) : [];
};

/**
 * The Select tool among pixels: a press on a block picks it and drags it, and where there are blocks a
 * drag beside them boxes several. With Auto-select off it's as among shapes: a press moves what's picked,
 * wherever it lands, and Ctrl, Shift or a double click picks. Anywhere else, and among vector shapes, it's the tool it always is.
 */
export const withBlocks = (tool: ITool, isOnHandle: (pointer: IPointer) => boolean): ITool => {
	let boxFrom: TVec | null = null;
	let isMoving = false;
	/** What moves is a handle: they're resized or turned. */
	let isShaping = false;
	const letGo = () => {
		isMoving = false;
		if (isShaping) {
			isShaping = false;
			editor().setStatus(null);
		}
	};
	const shapeHere = () => (editor().isInPixels ? pictureInHand(editor()) : null);
	const isOver = (shape: TPixelShape, [x, y]: TVec) => {
		const [ax, ay] = applyMatrix(placeOf(shape), [
			localBoundsOf(shape).minX,
			localBoundsOf(shape).minY,
		]);
		const [bx, by] = applyMatrix(placeOf(shape), [
			localBoundsOf(shape).maxX,
			localBoundsOf(shape).maxY,
		]);
		return (
			x > Math.min(ax, bx) && x < Math.max(ax, bx) && y > Math.min(ay, by) && y < Math.max(ay, by)
		);
	};
	const hasAny = (shape: TPixelShape) =>
		shape.pixels.layers.some((layer) => layer.kind === "blocks" && !layer.isHidden);
	/** Whether a press picks what's under it. */
	const picksAt = ({ mod, shift, clickCount }: IPointer) =>
		editor().preferences.selectsOnClick || mod || shift || clickCount >= 2;
	return {
		...tool,
		onDown: (pointer) => {
			const shape = pointer.button === 0 ? shapeHere() : null;
			const handle = shape && blockHandleAt(pointer.doc);
			if (handle) {
				isMoving = true;
				isShaping = true;
				beginShaping(handle, pointer.doc);
				setOverlay({ brush: null });
				return;
			}
			const under = shape && blockUnder(shape, pointer.doc);
			const picked = pickedBlocks().blocks.map(({ id }) => id);
			if (
				shape &&
				hasAny(shape) &&
				isOver(shape, pointer.doc) &&
				!isOnHandle(pointer) &&
				!picksAt(pointer)
			) {
				if (picked.length > 0) {
					isMoving = true;
					beginMoving(pointer.doc, pointer.alt);
				} else if (under) {
					notify("Auto-select is off", "Pick a block in Layers, or hold Ctrl and click it.");
				}
				setOverlay({ brush: null });
				return;
			}
			if (under) {
				const isPicked = picked.includes(under.id);
				if (pointer.shift) {
					pickBlocks(isPicked ? picked.filter((id) => id !== under.id) : [...picked, under.id]);
				} else if (!isPicked) {
					pickBlocks([under.id]);
				}
				isMoving = !pointer.shift;
				if (isMoving) {
					beginMoving(pointer.doc, pointer.alt);
				}
				setOverlay({ brush: null });
				return;
			}
			if (shape && hasAny(shape) && isOver(shape, pointer.doc) && !isOnHandle(pointer)) {
				boxFrom = pointer.doc;
				pickBlocks([]);
				setOverlay({ brush: null });
				return;
			}
			pickBlocks([]);
			tool.onDown?.(pointer);
		},
		onMove: (pointer, isDown) => {
			if (isMoving) {
				if (isShaping) {
					editor().setStatus(goOnWithHandle(pointer.doc, pointer.shift));
				} else {
					goOnMoving(pointer.doc, pointer.shift);
				}
				setOverlay({ brush: null });
				return;
			}
			const shape = shapeHere();
			if (boxFrom && shape) {
				const [a, b] = [boxFrom, pointer.doc];
				pickBlocksIn(shape, a, b);
				setOverlay({
					isSelectionBox: true,
					box: {
						minX: Math.min(a[0], b[0]),
						minY: Math.min(a[1], b[1]),
						maxX: Math.max(a[0], b[0]),
						maxY: Math.max(a[1], b[1]),
					},
				});
				return;
			}
			const handle = !isDown && shape ? blockHandleAt(pointer.doc) : null;
			if (handle) {
				setOverlay({
					hover: null,
					cursor: handle === "turn" ? "grab" : HANDLE_CURSORS[handle],
					brush: null,
				});
				return;
			}
			const under = !isDown && shape && picksAt(pointer) ? blockUnder(shape, pointer.doc) : null;
			if (shape && under) {
				setOverlay({
					hover: null,
					cursor: "default",
					brush: { outline: outlineOf(shape, [under]), resizing: null },
				});
				return;
			}
			if (editor().isInPixels) {
				setOverlay({ brush: null });
			}
			tool.onMove?.(pointer, isDown);
		},
		onUp: (pointer) => {
			if (isMoving) {
				letGo();
				endMoving();
			} else if (boxFrom) {
				boxFrom = null;
				setOverlay({ box: null, isSelectionBox: false });
			} else {
				tool.onUp?.(pointer);
			}
		},
		onOut: () => setOverlay({ brush: null }),
		onCancel: () => {
			boxFrom = null;
			if (isMoving) {
				letGo();
				dropMoving();
				return true;
			}
			if (tool.onCancel?.()) {
				return true;
			}
			const hadAny = pixelOptions().pickedBlockIds.length > 0;
			pickBlocks([]);
			return hadAny;
		},
		onLeave: () => {
			boxFrom = null;
			letGo();
			dropMoving();
			setOverlay({ brush: null });
			if (tool.onLeave) {
				tool.onLeave();
			} else {
				tool.onCancel?.();
			}
		},
	};
};
