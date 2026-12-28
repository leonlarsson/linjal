import { type IPosedShape } from "#/doc/display/posed";
import { cornerAt, cornerRadiusOf } from "#/doc/geometry/corners";
import { applyMatrix, length, sub, type TVec } from "#/lib/math";

/**
 * The handle that rounds a corner, shown on each selected corner point while editing: a small
 * ring inside the corner. Dragging it into the corner makes the round larger. It sits at the
 * middle of the round's circle, a little further in so it's clear of the point at radius 0.
 */
export interface ICornerHandle {
	pointId: string;
	/** Where the handle is, and where its corner is, on the page. */
	at: TVec;
	corner: TVec;
	/** The way into the corner on the page, one unit long. */
	inward: TVec;
	/** How far the handle moves on the page for each unit of radius. */
	travel: number;
	radius: number;
}

/** How far inside the corner the handle sits at radius 0, in screen pixels. */
const PAD = 14;

/** More corners than this at once and the handles are in each other's way. */
const MOST = 60;

export const cornerHandlesOf = (
	posed: IPosedShape,
	pointIds: string[],
	zoom: number,
): ICornerHandle[] => {
	if (pointIds.length > MOST) {
		return [];
	}

	const handles: ICornerHandle[] = [];

	for (const pointId of pointIds) {
		const found = cornerAt(posed.shape, pointId);
		const point = posed.index.pointById.get(pointId);

		if (!found || !point) {
			continue;
		}

		const corner = applyMatrix(posed.matrix, found.at);
		const step = sub(
			applyMatrix(posed.matrix, [found.at[0] + found.inward[0], found.at[1] + found.inward[1]]),
			corner,
		);
		const size = length(step);

		if (size < 1e-9) {
			continue;
		}

		const inward: TVec = [step[0] / size, step[1] / size];
		const travel = size / Math.sin(found.between / 2);
		const radius = cornerRadiusOf(posed.shape, point);
		const away = PAD / zoom + radius * travel;
		handles.push({
			pointId,
			at: [corner[0] + inward[0] * away, corner[1] + inward[1] * away],
			corner,
			inward,
			travel,
			radius,
		});
	}

	return handles;
};

/** The radius a handle dragged to `at` (on the page) asks for, in whole units. */
export const radiusAtHandle = (handle: ICornerHandle, at: TVec, zoom: number) => {
	const along =
		(at[0] - handle.corner[0]) * handle.inward[0] + (at[1] - handle.corner[1]) * handle.inward[1];

	return Math.max(Math.round((along - PAD / zoom) / handle.travel), 0);
};
