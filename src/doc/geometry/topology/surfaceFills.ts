import { type TShape } from "#/doc/schema/shape";

import { isInsidePolygons, pointInsidePolygons } from "../bezier";

import { crossingAfter } from "./crossing";
import {
	edgeIdsOfSurfaceKey,
	freshTopologyOf,
	surfaceKeyOf,
	type TWalked,
	topologyOf,
} from "./findSurfaces";
import { indexShape, polygonsOfSurface } from "./shapeIndex";

/** What fills a surface: its own fill, or the shape's; null when it's empty (or kept empty). */
export const paintOfSurface = (shape: Pick<TShape, "surfaces" | "fill">, key: string) =>
	key in shape.surfaces ? shape.surfaces[key] : shape.fill;

/**
 * After an edit that changed which surfaces a shape has.
 * `after` is changed in place.
 */
export const carryOverSurfaces = (
	before: TWalked & Pick<TShape, "surfaces">,
	after: TWalked & Pick<TShape, "surfaces">,
) => {
	// Changed in place, so nothing about it is remembered.
	const crossing = crossingAfter(before, after, freshTopologyOf);

	if (crossing) {
		after.crossing = crossing;
	} else {
		delete after.crossing;
	}

	const now = freshTopologyOf(after);
	const keys = new Set(now.surfaces.map((surface) => surface.key));
	const hadFills = Object.keys(before.surfaces).length > 0;

	if (hadFills) {
		const beforeIndex = indexShape(before);
		const filledBefore = topologyOf(before)
			.surfaces.filter((surface) => surface.key in before.surfaces)
			.map((surface) => ({
				key: surface.key,
				polygons: polygonsOfSurface(surface, beforeIndex),
			}));
		const afterIndex = indexShape(after);

		for (const surface of now.surfaces) {
			if (surface.key in after.surfaces) {
				continue;
			}

			const spot = pointInsidePolygons(polygonsOfSurface(surface, afterIndex));
			const from = spot && filledBefore.find(({ polygons }) => isInsidePolygons(polygons, spot));

			if (from) {
				after.surfaces[surface.key] = before.surfaces[from.key];
			}
		}
	}

	for (const key of Object.keys(after.surfaces)) {
		if (!keys.has(key)) {
			delete after.surfaces[key];
		}
	}
};

/** An edge was cut in two (or two were joined into one): surfaces that named it name the new ones. */
export const renameEdgeInSurfaces = (
	surfaces: Record<string, unknown>,
	edgeId: string,
	becomes: string[],
) => {
	for (const key of Object.keys(surfaces)) {
		const ids = edgeIdsOfSurfaceKey(key);

		if (!ids.includes(edgeId)) {
			continue;
		}

		const renamed = surfaceKeyOf([...ids.filter((id) => id !== edgeId), ...becomes]);
		const fill = surfaces[key];
		delete surfaces[key];
		surfaces[renamed] = fill;
	}
};
