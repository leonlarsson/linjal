import { useMemo } from "react";

import { newPixels, type TPixels } from "#/doc/pixels/schema";
import { usePixelOptions } from "#/editor/pixels/options";
import { pictureInHand, type TPixelShape } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store";

/** The picture being drawn on, and what's in it: an empty one's while there's none. */
export const usePicture = (): { shape: TPixelShape | null; pixels: TPixels } => {
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);
	const paletteId = usePixelOptions((s) => s.paletteId);
	const empty = useMemo(() => ({ ...newPixels(1, 1), paletteId }), [paletteId]);
	const shape = pictureInHand({ doc, selection });
	return { shape, pixels: shape?.pixels ?? empty };
};
