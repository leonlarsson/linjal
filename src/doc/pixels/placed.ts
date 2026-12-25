import { drawBlock, type IBlockImage, type TSets } from "./block";
import { blockOf } from "./library";
import type { TPlacedBlock } from "./schema";

/** The images made lately, by what they're of: a picture is drawn again at every move of a drag. */
const images = new Map<string, IBlockImage>();
const MOST_IMAGES = 600;

/** A placed block without where it is. */
export type TBlockLook = Pick<
	TPlacedBlock,
	"block" | "version" | "seed" | "size" | "isFlipped" | "sets"
>;

/** A placed block drawn; null for one there's none of here, made in a later version, say. */
export const imageOfPlaced = ({
	block,
	version,
	seed,
	size,
	isFlipped,
	sets,
}: TBlockLook): IBlockImage | null => {
	const recipe = blockOf(block);
	if (!recipe) {
		return null;
	}
	const key = `${block}/${version} ${seed} ${size} ${isFlipped} ${JSON.stringify(sets)}`;
	const known = images.get(key);
	if (known) {
		images.delete(key);
		images.set(key, known);
		return known;
	}
	const made = drawBlock(
		recipe,
		{ seed, scale: size, isFlipped, version, sets: sets as TSets },
		blockOf,
	);
	images.set(key, made);
	if (images.size > MOST_IMAGES) {
		images.delete(images.keys().next().value as string);
	}
	return made;
};
