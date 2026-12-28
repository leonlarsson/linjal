import { sceneOf } from "#/doc/display/scene";
import { EMPTY_BOUNDS, isEmptyBounds, type TVec, unionBounds } from "#/lib/math";

import { editor, MAX_ZOOM, MIN_ZOOM } from "../store/store";

import { drawnBoundsOf } from "./hitTest";

/** Zooms by `factor`, keeping the document point under `around` (a screen point) where it is. */
export const zoomAt = (around: TVec, factor: number) => {
	const { view, setView } = editor();
	const zoom = Math.min(Math.max(view.zoom * factor, MIN_ZOOM), MAX_ZOOM);
	const applied = zoom / view.zoom;
	setView({
		zoom,
		x: around[0] - (around[0] - view.x) * applied,
		y: around[1] - (around[1] - view.y) * applied,
	});
};

const viewportCenter = (): TVec => {
	const { viewportSize } = editor();

	return [viewportSize.width / 2, viewportSize.height / 2];
};

export const zoomIn = () => zoomAt(viewportCenter(), 1.5);

export const zoomOut = () => zoomAt(viewportCenter(), 1 / 1.5);

/** Shows the whole artboard with some room around it. */
export const fitArtboard = () => {
	const { doc, viewportSize, setView } = editor();

	if (viewportSize.width === 0 || viewportSize.height === 0) {
		return;
	}

	const margin = 48;
	const zoom = Math.min(
		(viewportSize.width - margin * 2) / doc.width,
		(viewportSize.height - margin * 2) / doc.height,
	);
	// A fit that lands just under actual size is shown at actual size: every pixel stays sharp.
	const snapped = zoom >= 0.95 && zoom < 1 ? 1 : zoom;
	const fitted = Math.min(Math.max(snapped, MIN_ZOOM), MAX_ZOOM);
	setView({
		zoom: fitted,
		x: (viewportSize.width - doc.width * fitted) / 2,
		y: (viewportSize.height - doc.height * fitted) / 2,
	});
};

/** A part of the canvas, in screen pixels from its corner. */
export interface IRoom {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Room smaller than this on either side isn't worth moving the artboard into. */
const LEAST_ROOM = 120;

/**
 * Shows the whole artboard in a part of the canvas: what a panel lying over the rest leaves in
 * view. It's never brought closer than it is. Gives back a way to put the view back, for when
 * the panel goes, which does nothing where the view was moved since.
 */
export const fitArtboardInto = (room: IRoom): (() => void) => {
	const { doc, view: before, setView } = editor();
	const isInside =
		before.x >= room.x &&
		before.y >= room.y &&
		before.x + doc.width * before.zoom <= room.x + room.width &&
		before.y + doc.height * before.zoom <= room.y + room.height;

	if (isInside || room.width < LEAST_ROOM || room.height < LEAST_ROOM) {
		return () => {};
	}

	const margin = Math.min(32, Math.min(room.width, room.height) * 0.08);
	const zoom = Math.max(
		Math.min(
			(room.width - margin * 2) / doc.width,
			(room.height - margin * 2) / doc.height,
			before.zoom,
		),
		MIN_ZOOM,
	);
	setView({
		zoom,
		x: room.x + (room.width - doc.width * zoom) / 2,
		y: room.y + (room.height - doc.height * zoom) / 2,
	});
	const moved = editor().view;

	return () => {
		if (editor().view === moved) {
			setView(before);
		}
	};
};

/** Less of the canvas than this, along the side it's longest on, is too small to work on. */
const SMALLEST_SHARE = 0.25;

/**
 * Shows the whole artboard when some of it is off the canvas, or when it's only a speck there,
 * and leaves the view alone if not.
 */
export const fitArtboardIfLost = () => {
	const { doc, view, viewportSize } = editor();
	const isCut =
		view.x < 0 ||
		view.y < 0 ||
		view.x + doc.width * view.zoom > viewportSize.width ||
		view.y + doc.height * view.zoom > viewportSize.height;
	const share = Math.max(
		(doc.width * view.zoom) / viewportSize.width,
		(doc.height * view.zoom) / viewportSize.height,
	);

	if (isCut || share < SMALLEST_SHARE) {
		fitArtboard();
	}
};

/** The closest Zoom to selection goes: a dot isn't blown up to fill the canvas. */
const CLOSEST_ON_SELECTION = 8;

/**
 * Brings what's selected to the middle of the canvas, as large as fits with room around it:
 * for finding a layer picked in the list, or getting close to work on one.
 */
export const zoomToSelection = () => {
	const { doc, time, selection, viewportSize, setView } = editor();

	if (viewportSize.width === 0 || viewportSize.height === 0) {
		return;
	}

	const scene = sceneOf(doc, time);
	const box = selection.shapeIds
		.flatMap((id) => {
			const posed = scene.byId.get(id);

			return posed ? [drawnBoundsOf(scene, posed)] : [];
		})
		.reduce(unionBounds, EMPTY_BOUNDS);

	if (isEmptyBounds(box)) {
		return;
	}

	const margin = 64;
	const zoom = Math.min(
		(viewportSize.width - margin * 2) / Math.max(box.maxX - box.minX, 1),
		(viewportSize.height - margin * 2) / Math.max(box.maxY - box.minY, 1),
		CLOSEST_ON_SELECTION,
	);
	const fitted = Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM);
	setView({
		zoom: fitted,
		x: viewportSize.width / 2 - ((box.minX + box.maxX) / 2) * fitted,
		y: viewportSize.height / 2 - ((box.minY + box.maxY) / 2) * fitted,
	});
};

/** One screen pixel per document unit, the artboard in the middle. */
export const zoomToActualSize = () => {
	const { doc, viewportSize, setView } = editor();
	setView({
		zoom: 1,
		x: (viewportSize.width - doc.width) / 2,
		y: (viewportSize.height - doc.height) / 2,
	});
};

/** What the Space key is in the middle of: a tap plays and pauses, a hold with a drag pans. */
export const spaceGesture = { downAt: 0, hasPanned: false };
