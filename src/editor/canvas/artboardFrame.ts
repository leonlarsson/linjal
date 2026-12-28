import type { TSide } from "#/doc/artboard";
import { sceneOf } from "#/doc/display/scene";
import type { TDoc } from "#/doc/schema";
import { type IBounds, isEmptyBounds, snapTo, type TVec } from "#/lib/math";

import { guideSnapReach } from "../commands/guides";
import { editor } from "../store/store";

import { drawnBoundsOf } from "./hitTest";
import { reachScale } from "./pointer";
import { SNAP_REACH } from "./snapping";

/**
 * The artboard's frame while the Artboard tool is in hand: what's under the pointer, what a
 * drag of it snaps to, and the frame being dragged, for the overlay to draw. The document is
 * only changed once the drag ends.
 */

/** How near a press must be to an edge or a corner of the artboard to take hold of it, in screen px. */
const GRAB_REACH = 7;

export interface IArtboardFrame {
	box: IBounds;
	/** Where it has snapped to, as lines across the canvas. */
	snappedX: number | null;
	snappedY: number | null;
}

const held: { frame: IArtboardFrame | null } = { frame: null };

/** The frame being dragged, or null when none is. */
export const draggedFrame = () => held.frame;

export const setDraggedFrame = (frame: IArtboardFrame | null) => {
	held.frame = frame;
};

/** The side or corner of the artboard at a place on the page, `inside`, or null for off it. */
export const artboardPartAt = ([x, y]: TVec): TSide | "inside" | null => {
	const { doc, view } = editor();
	const reach = (GRAB_REACH * reachScale()) / view.zoom;

	if (x < -reach || y < -reach || x > doc.width + reach || y > doc.height + reach) {
		return null;
	}

	const sideOf = (at: number, size: number): -1 | 0 | 1 => {
		// On a small artboard both sides are in reach: the nearer one is meant, and a third of it
		// in the middle is still neither, so it can be moved.
		const near = Math.min(reach, size / 3);

		if (at > size / 2) {
			return at >= size - near ? 1 : 0;
		}

		return at <= near ? -1 : 0;
	};
	const across = sideOf(x, doc.width);
	const down = sideOf(y, doc.height);

	return across === 0 && down === 0 ? "inside" : [across, down];
};

/** The places a frame's sides snap to: each way, those of guides and those of the artwork. */
export interface ISnapPlaces {
	x: number[];
	y: number[];
}

/** With more shapes than this, only the artboard's own edges and middles are snapped to: every place would be near one. */
const MOST_SNAPPED = 400;

const artworkPlaces = (doc: TDoc, time: number): ISnapPlaces => {
	const places: ISnapPlaces = {
		x: [0, doc.width / 2, doc.width],
		y: [0, doc.height / 2, doc.height],
	};
	const add = ({ minX, minY, maxX, maxY }: IBounds) => {
		places.x.push(minX, (minX + maxX) / 2, maxX);
		places.y.push(minY, (minY + maxY) / 2, maxY);
	};
	const scene = sceneOf(doc, time);
	const shown = scene.shapes.filter((posed) => !posed.shape.isHidden);

	if (shown.length <= MOST_SNAPPED) {
		for (const posed of shown) {
			const box = drawnBoundsOf(scene, posed);

			if (!isEmptyBounds(box)) {
				add(box);
			}
		}
	}

	return places;
};

/** What a drag that begins now snaps to, by the snapping switches as they are. */
export const snapPlacesNow = (): { artwork: ISnapPlaces; guides: ISnapPlaces } => {
	const { doc, time, preferences } = editor();
	const none: ISnapPlaces = { x: [], y: [] };
	const positions = (axis: "vertical" | "horizontal") =>
		doc.guides.filter((guide) => guide.axis === axis).map((guide) => guide.position);

	return {
		artwork: preferences.snapsToPoints ? artworkPlaces(doc, time) : none,
		guides: { x: positions("vertical"), y: positions("horizontal") },
	};
};

/** How far to move so that one of `values` lands on the nearest of some places in reach. */
const pullTo = (values: number[], places: number[], reach: number) => {
	let best: { by: number; place: number } | null = null;

	for (const place of places) {
		for (const value of values) {
			const by = place - value;

			if (Math.abs(by) <= reach && (!best || Math.abs(by) < Math.abs(best.by))) {
				best = { by, place };
			}
		}
	}

	return best;
};

/**
 * How far to move some values (a side dragged, or both sides and the middle of a frame that's
 * moved) one way: onto a guide or a side of the artwork in reach, else the first of them onto
 * the grid, else onto a whole pixel. Says which place it took.
 */
export const snapValues = (
	values: number[],
	way: "x" | "y",
	places: ReturnType<typeof snapPlacesNow>,
	isOff: boolean,
): { by: number; place: number | null } => {
	const { preferences, view } = editor();
	const [first] = values;
	const toPixel = { by: Math.round(first) - first, place: null };

	if (isOff) {
		return toPixel;
	}

	const pull =
		pullTo(values, places.guides[way], guideSnapReach()) ??
		pullTo(values, places.artwork[way], (SNAP_REACH * reachScale()) / view.zoom);

	if (pull) {
		return pull;
	}

	return preferences.snapsToGrid
		? { by: snapTo(first, preferences.gridSize) - first, place: null }
		: toPixel;
};
