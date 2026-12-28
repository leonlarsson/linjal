import { hexOf, NOTHING, pictureOf } from "#/doc/pixels/picture/draw";
import { colorOfPlace } from "#/doc/pixels/picture/drawn";
import { colorIdsOf, paletteOf, type TPixels } from "#/doc/pixels/schema";
import { capitalized } from "#/lib/words";

/** The color a pixel of a frame has, as the Color section calls it; null where there's nothing. */
export const colorAt = (pixels: TPixels, frameId: string, [x, y]: readonly [number, number]) => {
	const { at, table } = pictureOf(pixels, frameId);
	const value = at[y * pixels.width + x];

	if (value === undefined || value === NOTHING) {
		return null;
	}

	const ids = colorIdsOf(pixels);
	const { color, shade } = colorOfPlace(value, ids.length);
	const id = ids[color];
	const own = pixels.colors.find((one) => one.id === id);
	const palette = paletteOf(pixels);
	const isShared = "ramps" in palette && Array.isArray(palette.ramps);
	const name = own ? own.name || "Own color" : isShared ? "Palette" : capitalized(id ?? "");

	return { name: `${name} ${shade + 1}`, hex: hexOf(table, value) };
};
