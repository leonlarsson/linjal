import { anchorOfSide, boxWithSideAt, type TSide } from "#/doc/artboard";
import type { TDoc } from "#/doc/schema";
import type { IBounds, TVec } from "#/lib/math";

import {
	artboardPartAt,
	draggedFrame,
	setDraggedFrame,
	snapPlacesNow,
	snapValues,
} from "../canvas/artboardFrame";
import { HANDLE_CURSORS, type TGizmoHandle } from "../canvas/gizmo";
import { setOverlay } from "../canvas/toolOverlay";
import { setArtboard } from "../commands/artboard";
import { editor } from "../store/store";

import type { IPointer, ITool } from "./types";

interface IDrag {
	/** The side or corner in hand, or null while the artboard is moved as it is. */
	side: TSide | null;
	from: TVec;
	/** How far off the edge it was taken, so it doesn't jump to the pointer. */
	off: TVec;
	places: ReturnType<typeof snapPlacesNow>;
	/** The document it began on: changed meanwhile (an undo), the drag is dropped. */
	doc: TDoc;
	hasMoved: boolean;
	isFromCenter: boolean;
}

let drag: IDrag | null = null;

/** How far a press must move before it drags, in screen px: a click changes nothing. */
const DRAG_AFTER = 3;

const HANDLES: Record<string, TGizmoHandle> = {
	"-1,-1": "nw",
	"0,-1": "n",
	"1,-1": "ne",
	"1,0": "e",
	"1,1": "se",
	"0,1": "s",
	"-1,1": "sw",
	"-1,0": "w",
};

const cursorFor = (part: ReturnType<typeof artboardPartAt>) =>
	part === null ? null : part === "inside" ? "move" : HANDLE_CURSORS[HANDLES[part.join()]];

const letGo = () => {
	const had = drag !== null;
	drag = null;
	setDraggedFrame(null);
	setOverlay({ cursor: null });
	editor().setStatus(null);

	return had;
};

const onDown = (pointer: IPointer) => {
	const { doc } = editor();
	const part = artboardPartAt(pointer.doc);

	if (part === null) {
		return;
	}

	const side = part === "inside" ? null : part;
	const [x, y] = pointer.doc;
	drag = {
		side,
		from: pointer.doc,
		off: side
			? [x - ((side[0] + 1) / 2) * doc.width, y - ((side[1] + 1) / 2) * doc.height]
			: [0, 0],
		places: snapPlacesNow(),
		doc,
		hasMoved: false,
		isFromCenter: false,
	};
	setOverlay({ cursor: cursorFor(part) });
};

/** The artboard with the side in hand where the pointer is. */
const resized = ({ side, off, places }: IDrag & { side: TSide }, pointer: IPointer) => {
	const { doc, toolOptions } = editor();
	const at: TVec = [pointer.doc[0] - off[0], pointer.doc[1] - off[1]];
	const across = snapValues([at[0]], "x", places, pointer.mod);
	const down = snapValues([at[1]], "y", places, pointer.mod);
	const box = boxWithSideAt(doc, side, [at[0] + across.by, at[1] + down.by], {
		keepsProportion: pointer.shift || toolOptions.artboardKeepsProportion,
		isFromCenter: pointer.alt,
	});
	// A side held to a proportion may have landed elsewhere than where it would have snapped.
	const isThere = (edge: number, place: number | null) =>
		place !== null && Math.abs(edge - place) < 1 ? place : null;

	return {
		box,
		snappedX: side[0] === 0 ? null : isThere(side[0] > 0 ? box.maxX : box.minX, across.place),
		snappedY: side[1] === 0 ? null : isThere(side[1] > 0 ? box.maxY : box.minY, down.place),
	};
};

/** The artboard moved over the artwork, as large as it was. */
const moved = ({ from, places }: IDrag, pointer: IPointer) => {
	const { doc } = editor();
	let dx = pointer.doc[0] - from[0];
	let dy = pointer.doc[1] - from[1];

	if (pointer.shift) {
		if (Math.abs(dx) > Math.abs(dy)) {
			dy = 0;
		} else {
			dx = 0;
		}
	}

	const sidesOf = (by: number, size: number) => [by, by + size / 2, by + size];
	const across = snapValues(sidesOf(dx, doc.width), "x", places, pointer.mod);
	const down = snapValues(sidesOf(dy, doc.height), "y", places, pointer.mod);
	const minX = Math.round(dx + across.by) + 0;
	const minY = Math.round(dy + down.by) + 0;

	return {
		box: { minX, minY, maxX: minX + doc.width, maxY: minY + doc.height },
		snappedX: across.place,
		snappedY: down.place,
	};
};

const statusOf = ({ minX, minY, maxX, maxY }: IBounds, side: TSide | null) =>
	side
		? `Artboard ${maxX - minX} × ${maxY - minY} · Shift: keep the proportion · Alt: from the center · Ctrl: don't snap`
		: `Artboard moved ${minX}, ${minY} · Shift: one way only · Ctrl: don't snap`;

const onMove = (pointer: IPointer, isDown: boolean) => {
	if (drag && drag.doc !== editor().doc) {
		letGo();
	}

	if (!isDown || !drag) {
		setOverlay({ cursor: isDown ? null : cursorFor(artboardPartAt(pointer.doc)) });

		return;
	}

	const { view, setStatus } = editor();
	const away = Math.hypot(pointer.doc[0] - drag.from[0], pointer.doc[1] - drag.from[1]);

	if (!drag.hasMoved && away * view.zoom < DRAG_AFTER) {
		return;
	}

	drag.hasMoved = true;
	drag.isFromCenter = pointer.alt;
	const { side } = drag;
	const frame = side ? resized({ ...drag, side }, pointer) : moved(drag, pointer);
	setDraggedFrame(frame);
	setStatus(statusOf(frame.box, side));
	setOverlay({});
};

const onUp = () => {
	const frame = draggedFrame();
	const done = drag;
	letGo();

	if (!done?.hasMoved || !frame || done.doc !== editor().doc) {
		return;
	}

	setArtboard(frame.box, {
		scalesArtwork: done.side !== null && editor().toolOptions.artboardScalesArtwork,
		anchor: done.side ? anchorOfSide(done.side, done.isFromCenter) : undefined,
	});
};

export const artboardTool: ITool = {
	id: "artboard",
	name: "Artboard",
	key: "Shift+O",
	hint: "Drag an edge or a corner: resize the artboard · Drag inside it: move it over the artwork · Shift: keep the proportion · Alt: from the center",
	cursor: "default",
	onDown,
	onMove,
	onUp,
	onCancel: letGo,
	onLeave: letGo,
};
