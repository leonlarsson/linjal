import { useMemo } from "react";

import { frameAt } from "#/doc/pixels/picture/frames";
import { newPixels, type TPixels } from "#/doc/pixels/schema";
import { usePixelOptions } from "#/editor/pixels/options";
import { pictureInHand, type TPixelShape } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store/store";

/** The picture being drawn on, and what's in it: an empty one's while there's none. */
export const usePicture = (): { shape: TPixelShape | null; pixels: TPixels } => {
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);
	const paletteId = usePixelOptions((s) => s.paletteId);
	const empty = useMemo(() => ({ ...newPixels(1, 1), paletteId }), [paletteId]);
	const shape = pictureInHand({ doc, selection });

	return { shape, pixels: shape?.pixels ?? empty };
};

/** The frame of a picture that shows. */
export const useFrameShown = (pixels: TPixels) =>
	useEditor((s) => frameAt(pixels, s.time, s.doc.animation.duration));
