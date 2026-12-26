import { drawBlock, type IBlockImage, type TSets } from "./block";
import { blockOf } from "./library";
import type { TPlacedBlock } from "./schema";

/** The images made lately, by what they're of: a picture is drawn again at every move of a drag. */
const images = new Map<string, IBlockImage>();
const MOST_IMAGES = 600;

/** Which looks have come out the same at another moment: those are drawn once for every frame. */
const stills = new Map<string, boolean>();

/** A placed block without where it is. */
export type TBlockLook = Pick<
	TPlacedBlock,
	"block" | "version" | "seed" | "size" | "isFlipped" | "sets"
>;

const isSameImage = (one: IBlockImage, other: IBlockImage) =>
	one.width === other.width &&
	one.height === other.height &&
	one.of.every((of, i) => of === other.of[i]) &&
	one.shade.every((shade, i) => shade === other.shade[i]);

/** A placed block drawn; null for one there's none of here, made in a later version, say. */
const imageOfLook = (
	{ block, version, seed, size, isFlipped, sets }: TBlockLook,
	time = 0,
): IBlockImage | null => {
	const recipe = blockOf(block);
	if (!recipe) {
		return null;
	}
	const look = `${block}/${version} ${seed} ${size} ${isFlipped} ${JSON.stringify(sets)}`;
	const key = time === 0 || stills.get(look) ? look : `${look} at ${time}`;
	const known = images.get(key);
	if (known) {
		images.delete(key);
		images.set(key, known);
		return known;
	}
	const made = drawBlock(
		recipe,
		{ seed, scale: size, isFlipped, version, sets: sets as TSets, time },
		blockOf,
	);
	if (time !== 0 && !stills.has(look)) {
		const first = imageOfLook({ block, version, seed, size, isFlipped, sets });
		if (stills.size > MOST_IMAGES * 10) {
			stills.clear();
		}
		stills.set(look, first !== null && isSameImage(first, made));
	}
	images.set(key, made);
	if (images.size > MOST_IMAGES) {
		images.delete(images.keys().next().value as string);
	}
	return made;
};

/**
 * The images of the very blocks that stand in a picture, by when: one that's placed is never changed in
 * place, so finding its image again costs nothing, however many there are.
 */
const imagesOfPlaced = new WeakMap<TBlockLook, Map<number, IBlockImage>>();

export const imageOfPlaced = (placed: TBlockLook, time = 0): IBlockImage | null => {
	const known = imagesOfPlaced.get(placed)?.get(time);
	if (known) {
		return known;
	}
	const image = imageOfLook(placed, time);
	if (image) {
		const images = imagesOfPlaced.get(placed) ?? new Map<number, IBlockImage>();
		imagesOfPlaced.set(placed, images.set(time, image));
	}
	return image;
};
