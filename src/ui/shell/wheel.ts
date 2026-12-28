import type { TVec } from "#/lib/math";

/**
 * What a turn of the wheel means over a picture, as on the editor's canvas: a mouse's wheel zooms,
 * two fingers on a trackpad move it, a pinch there (which comes as Ctrl and the wheel) zooms, and
 * Shift makes a mouse's wheel move it across.
 */
export const zoomOfWheel = ({
	deltaX,
	deltaY,
	ctrlKey,
	metaKey,
	shiftKey,
}: Pick<WheelEvent, "deltaX" | "deltaY" | "ctrlKey" | "metaKey" | "shiftKey">):
	| { factor: number; by?: undefined }
	| { factor: null; by: TVec } => {
	const isMouseWheel = deltaX === 0 && Number.isInteger(deltaY) && Math.abs(deltaY) >= 50;

	if (ctrlKey || metaKey) {
		return { factor: Math.exp(-deltaY * (isMouseWheel ? 0.0025 : 0.012)) };
	}

	if (isMouseWheel && !shiftKey) {
		return { factor: Math.exp(-deltaY * 0.0018) };
	}

	return { factor: null, by: shiftKey && deltaX === 0 ? [deltaY, 0] : [deltaX, deltaY] };
};
