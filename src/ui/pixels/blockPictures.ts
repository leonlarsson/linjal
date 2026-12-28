import type { TBlockLook } from "#/doc/pixels/blockKit";
import { blocksHere } from "#/doc/pixels/blockLoader";
import { drawPixels, pictureUrl } from "#/doc/pixels/draw";
import { blockAt, bodyOf } from "#/doc/pixels/layers/blocks";
import {
	newBlockLayer,
	newPixels,
	type TPixels,
	type TPlacedBlock,
	tableOf,
} from "#/doc/pixels/schema";

/** Pictures of blocks, each the block itself in a picture of its own size, in the palette in use. */

interface IBlockPicture {
	url: string;
	width: number;
	height: number;
}

/** The most kept at a time: a few hundred bytes each. */
const MOST_KEPT = 1500;
const made = new Map<string, IBlockPicture>();

/** Null for one there's none of here, and while it's being built: it's kept once it's there, so it's the same one each time. */
export const pictureOfBlock = (
	look: TBlockLook,
	dress: Pick<TPixels, "paletteId" | "palettes">,
): IBlockPicture | null => {
	const isOwn = dress.palettes.some(({ id }) => id === dress.paletteId);
	const key = JSON.stringify([dress.paletteId, look, isOwn && dress.palettes]);
	const known = made.get(key);

	if (known) {
		return known;
	}

	const placed: TPlacedBlock = { ...look, id: "one", x: 0, y: 0 };
	const at = blocksHere()?.imageOfPlaced(placed) ? blockAt(placed) : null;
	let picture: IBlockPicture | null = null;

	if (at) {
		const { left, top, right, bottom } = bodyOf(at.image);
		const [width, height] = [right - left, bottom - top];
		const pixels: TPixels = {
			...newPixels(width, height),
			paletteId: dress.paletteId,
			palettes: dress.palettes,
			layers: [
				{
					...newBlockLayer("Block"),
					blocks: [{ ...placed, x: -at.left - left, y: -at.top - top }],
				},
			],
		};
		picture = { url: pictureUrl({ ...drawPixels(pixels), table: tableOf(pixels) }), width, height };
	}

	if (picture) {
		if (made.size >= MOST_KEPT) {
			made.clear();
		}

		made.set(key, picture);
	}

	return picture;
};

/** A block as it comes, the same throw everywhere it's shown. */
export const lookOfVersion = (block: string, version: string): TBlockLook => ({
	block,
	version,
	seed: 1,
	size: 1,
	isFlipped: false,
	sets: {},
});
