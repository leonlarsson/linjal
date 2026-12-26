import { drawBlock, type IBlockImage, isMadeByCode, type TSets } from "./block";
import { builderHere, tellOfBuilt } from "./blockLoader";
import { keepLately } from "./keep";
import { blockOf } from "./library";
import type { TPlacedBlock } from "./schema";
import { valuesOfPlaced } from "./settings";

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

const keyOf = ({ block, version, seed, size, isFlipped, sets }: TBlockLook) =>
	`${block}/${version} ${seed} ${size} ${isFlipped} ${JSON.stringify(sets)}`;

/** A block drawn here and now, however long that takes; null for one there's none of here. */
export const drawLook = (
	{ block, version, seed, size, isFlipped, sets }: TBlockLook,
	time = 0,
): IBlockImage | null => {
	const recipe = blockOf(block);
	return (
		(recipe &&
			drawBlock(
				recipe,
				{ seed, scale: size, isFlipped, version, sets: sets as TSets, time },
				blockOf,
			)) ??
		null
	);
};

/** What's built goes by what its settings come to: one that's set to what it was already is the same. */
const builtKeyOf = (look: TBlockLook) => {
	const recipe = blockOf(look.block);
	return keyOf(
		recipe
			? { ...look, sets: valuesOfPlaced(recipe, { ...look, sets: look.sets as TSets }) }
			: look,
	);
};

/** The blocks that were built lately: large ones, so they're counted by their pixels. */
const built = keepLately<string, IBlockImage>(8_000_000);
/** Those being built elsewhere, and those that couldn't be, which aren't tried again. */
const building = new Map<string, Promise<unknown>>();

/** Makes a block that's built here and now, for one that changes at every move of a drag. */
export const buildHere = (look: TBlockLook) => {
	const key = builtKeyOf(look);
	const image = built.get(key) ?? drawLook(look);
	if (image) {
		built.set(key, image, image.width * image.height);
	}
	return image;
};

/** The image of a block that's built; null while someone else is at it (`buildBlocksWith()`). */
const imageOfBuilt = (look: TBlockLook): IBlockImage | null => {
	const key = builtKeyOf(look);
	const known = built.get(key);
	if (known || building.has(key)) {
		return known ?? null;
	}
	const keep = (image: IBlockImage | null) => {
		if (image) {
			built.set(key, image, image.width * image.height);
		}
		return image;
	};
	const build = builderHere();
	if (!build) {
		return keep(drawLook(look));
	}
	const { block, version, seed, size, isFlipped, sets } = look;
	building.set(
		key,
		build({ block, version, seed, size, isFlipped, sets }).then(
			(image) => {
				if (keep(image)) {
					building.delete(key);
					tellOfBuilt();
				}
			},
			() => {},
		),
	);
	return null;
};

/** A placed block drawn; null for one there's none of here, made in a later version, say. */
const imageOfLook = (look: TBlockLook, time = 0): IBlockImage | null => {
	const recipe = blockOf(look.block);
	if (recipe && isMadeByCode(recipe)) {
		// What's built stands still.
		return imageOfBuilt(look);
	}
	const name = keyOf(look);
	const isStill = time === 0 || stills.get(name);
	const key = isStill ? name : `${name} at ${time}`;
	const known = images.get(key);
	if (known) {
		images.delete(key);
		images.set(key, known);
		return known;
	}
	const made = drawLook(look, time);
	if (!made) {
		return null;
	}
	if (!isStill && !stills.has(name)) {
		const first = imageOfLook(look);
		if (stills.size > MOST_IMAGES * 10) {
			stills.clear();
		}
		stills.set(name, first !== null && isSameImage(first, made));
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

/** What each placed block that's built was last seen as, by its id. */
const lastSeen = keepLately<string, { block: string; image: IBlockImage }>(4_000_000);

/**
 * A placed block to look at. While its new look is being built it stands there as it last was, so a
 * setting that's changed never leaves a hole; what makes a file waits for the new one (`whenBuilt()`).
 */
export const imageToShow = (placed: TPlacedBlock, time = 0): IBlockImage | null => {
	const { id, block } = placed;
	const image = imageOfPlaced(placed, time);
	const last = lastSeen.get(id);
	if (!image) {
		return last?.block === block ? last.image : null;
	}
	const recipe = image !== last?.image && blockOf(block);
	if (recipe && isMadeByCode(recipe)) {
		lastSeen.set(id, { block, image }, image.width * image.height);
	}
	return image;
};

/** Has a look built before it's asked for; for a block that isn't built there's nothing to wait for. */
export const buildAhead = async (look: TBlockLook) => {
	const recipe = blockOf(look.block);
	if (recipe && isMadeByCode(recipe) && !imageOfBuilt(look)) {
		await building.get(builtKeyOf(look));
	}
};

/** Waits until a placed block can be drawn, for what makes a file. */
export const whenBuilt = async (placed: TBlockLook) => {
	if (!imageOfPlaced(placed)) {
		await building.get(builtKeyOf(placed));
		// Held on to by the block itself, so many large ones can't push each other out meanwhile.
		imageOfPlaced(placed);
	}
};
