import { drawBlock, type IBlockImage, isMadeByCode, type TSets } from "./block";
import { builderHere, tellOfBuilt } from "./blockLoader";
import { keepLately } from "./keep";
import { blockOf } from "./library";
import type { TPlacedBlock } from "./schema";
import { valuesOfPlaced } from "./settings";
import { turnedImage } from "./turnedBlock";

/** The images made lately, by what they're of: a picture is drawn again at every move of a drag. */
const images = new Map<string, IBlockImage>();
const MOST_IMAGES = 600;

/** Which looks have come out the same at another moment: those are drawn once for every frame. */
const stills = new Map<string, boolean>();

/** A placed block without where it is. */
export type TBlockLook = Pick<
	TPlacedBlock,
	"block" | "version" | "seed" | "size" | "isFlipped" | "rotation" | "sets"
> & {
	/** Drawn roughly, while it's still being changed; only what's built has that. */
	isQuick?: boolean;
};

const isSameImage = (one: IBlockImage, other: IBlockImage) =>
	one.width === other.width &&
	one.height === other.height &&
	one.of.every((of, i) => of === other.of[i]) &&
	one.shade.every((shade, i) => shade === other.shade[i]);

const keyOf = ({ block, version, seed, size, isFlipped, rotation = 0, sets }: TBlockLook) =>
	`${block}/${version} ${seed} ${size} ${isFlipped} ${rotation} ${JSON.stringify(sets)}`;

/** A block drawn here and now, however long that takes; null for one there's none of here. */
export const drawLook = (
	{ block, version, seed, size, isFlipped, rotation = 0, sets, isQuick }: TBlockLook,
	time = 0,
): IBlockImage | null => {
	const recipe = blockOf(block);
	const image =
		recipe &&
		drawBlock(
			recipe,
			{ seed, scale: size, isFlipped, version, sets: sets as TSets, time, isQuick },
			blockOf,
		);
	return image ? turnedImage(image, rotation) : null;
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
	const { block, version, seed, size, isFlipped, rotation, sets, isQuick } = look;
	building.set(
		key,
		build({ block, version, seed, size, isFlipped, rotation, sets, isQuick }).then(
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
/** The looks each is having built, by its id: how many, and when the one it shows was asked for. */
const comingFor = new Map<string, { quick: number; full: number; shown: number }>();
/** How many at a time: a few quick ones follow a slider, and a true one once it rests. */
const MOST_COMING = { quick: 2, full: 1 };
let asked = 0;
/** From how many pixels a block is worth drawing roughly first. */
const SLOW_FROM = 12_000;

const isBuilt = (look: TBlockLook) => built.get(builtKeyOf(look)) ?? null;

/**
 * Has a look of a placed block built, and stands it there when it's done, unless a newer one is there by
 * then. With enough on their way it isn't begun: the next draw asks for whatever is wanted by then.
 */
const askFor = (id: string, look: TBlockLook) => {
	const key = builtKeyOf(look);
	const coming = comingFor.get(id) ?? { quick: 0, full: 0, shown: 0 };
	const kind = look.isQuick ? "quick" : "full";
	if (building.has(key) || coming[kind] >= MOST_COMING[kind]) {
		return;
	}
	comingFor.set(id, coming);
	coming[kind] += 1;
	asked += 1;
	const order = asked;
	imageOfBuilt(look);
	void building.get(key)?.then(() => {
		coming[kind] -= 1;
		const image = built.get(key);
		if (image && order > coming.shown) {
			coming.shown = order;
			lastSeen.set(id, { block: look.block, image }, image.width * image.height);
		}
		if (coming.quick + coming.full === 0) {
			comingFor.delete(id);
		}
	});
};

/**
 * A placed block to look at. While its new look is being built it stands there as it last was, a large
 * one soon drawn roughly in its new look, so a setting that's changed never leaves a hole and one that's
 * dragged is followed. What makes a file waits for the true one (`whenBuilt()`).
 */
export const imageToShow = (placed: TPlacedBlock, time = 0): IBlockImage | null => {
	const { id, block } = placed;
	const recipe = blockOf(block);
	const last = lastSeen.get(id);
	if (!recipe || !isMadeByCode(recipe) || !builderHere() || last?.block !== block) {
		const image = imageOfPlaced(placed, time);
		if (image && recipe && isMadeByCode(recipe)) {
			lastSeen.set(id, { block, image }, image.width * image.height);
		}
		return image;
	}
	const seen = (image: IBlockImage) => {
		if (image !== last.image) {
			lastSeen.set(id, { block, image }, image.width * image.height);
		}
		return image;
	};
	if (isReady(placed)) {
		return seen(imageOfPlaced(placed) ?? last.image);
	}
	const quick = { ...placed, isQuick: true };
	const rough = isBuilt(quick);
	const isSlow = recipe.solid !== undefined && last.image.width * last.image.height > SLOW_FROM;
	askFor(id, rough || !isSlow ? placed : quick);
	return rough ? seen(rough) : last.image;
};

const isStanding = ({ block }: TBlockLook) => {
	const recipe = blockOf(block);
	return recipe !== undefined && isMadeByCode(recipe);
};

/** Whether a placed block is there as it should be, and not one that stands in for it. */
export const isReady = (placed: TBlockLook) =>
	imagesOfPlaced.has(placed) ||
	(isStanding(placed) && builderHere() ? isBuilt(placed) !== null : imageOfPlaced(placed) !== null);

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
