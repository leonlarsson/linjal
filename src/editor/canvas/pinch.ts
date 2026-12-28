import type { TVec } from "#/lib/math";

/** Two fingers: how far apart they are (never less than a pixel) and the place between them. */
export const spanOf = (fingers: Map<number, TVec>): { span: number; middle: TVec } => {
	const [a, b] = [...fingers.values()];

	return {
		span: Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), 1),
		middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
	};
};

/** A pinch as it began: the fingers' span and middle, and the zoom and placing at that moment. */
export interface IPinchStart {
	span: number;
	middle: TVec;
	zoom: number;
	/** Where one fixed place of the picture (its 0,0, or its middle) was on the screen. */
	offset: TVec;
}

/**
 * The zoom and placing a pinch has come to with the fingers where they are now: zoomed by how
 * much further apart they are, within `range`, with the place that was between them when it
 * began still under the place between them now, so spreading zooms and moving both pans. The
 * editor's canvas and the patterns page's picture both pinch through this.
 */
export const pinchedTo = (
	start: IPinchStart,
	fingers: Map<number, TVec>,
	range: { min: number; max: number },
): { zoom: number; offset: TVec } => {
	const { span, middle } = spanOf(fingers);
	const zoom = Math.min(Math.max((start.zoom * span) / start.span, range.min), range.max);
	const ratio = zoom / start.zoom;

	return {
		zoom,
		offset: [
			middle[0] - (start.middle[0] - start.offset[0]) * ratio,
			middle[1] - (start.middle[1] - start.offset[1]) * ratio,
		],
	};
};
