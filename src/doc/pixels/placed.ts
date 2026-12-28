import { drawBlock, type IBlockImage } from "./block";
import { builderHere, tellOfBuilt } from "./blockNews";
import { keepLately } from "./keep";
import { blockOf } from "./library";
import { isMadeByCode, type TSets } from "./recipe";
import type { TPlacedBlock } from "./schema";
import { inVersion, valuesOfPlaced } from "./settings";
import { turnedImage } from "./turnedBlock";
import { hasAhead, imageAhead, keepAhead, MOST_AHEAD } from "./turnsAhead";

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

/** A rough one has a name of its own, or it would be taken for the true one. */
const keyOf = ({
	block,
	version,
	seed,
	size,
	isFlipped,
	rotation = 0,
	sets,
	isQuick = false,
}: TBlockLook) =>
	`${block}/${version} ${seed} ${size} ${isFlipped} ${rotation} ${isQuick ? "quick " : ""}${JSON.stringify(sets)}`;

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

/** What a look that has to be built here first is known by; null for one that's here, or that's drawn at once. */
export const keyIfUnbuilt = (look: TBlockLook) => {
	const recipe = blockOf(look.block);
	const key = recipe && isMadeByCode(recipe) ? builtKeyOf(look) : null;

	return key === null || built.get(key) ? null : key;
};

/** Takes in a look that was built before, somewhere else, as if it was built here. */
export const keepBuilt = (look: TBlockLook, image: IBlockImage) =>
	built.set(builtKeyOf(look), image, image.width * image.height);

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

/** Whether a block looks different from one moment to another by itself: a tree sways, a fire flickers. */
export const movesByItself = (placed: TBlockLook) => {
	const recipe = blockOf(placed.block);
	const [first, ...others] =
		recipe && !isMadeByCode(recipe)
			? [0, 0.25, 0.5, 0.75].map((time) => imageOfPlaced(placed, time))
			: [];

	return others.some((other) => first && other && !isSameImage(first, other));
};

/** Whether all it does by itself is lean in the wind, which one that's put down doesn't until it's asked to. */
export const onlySways = ({ block, version }: Pick<TBlockLook, "block" | "version">) => {
	const recipe = blockOf(block);
	const { sways, swings } = recipe ? inVersion(recipe, version).recipe : {};

	return Boolean(sways || swings);
};

/** A look with its angle and tilt as numbers, or null where it has none; and with others in their place. */
const viewOfLook = (look: TBlockLook) => {
	const recipe = blockOf(look.block);

	if (!recipe?.solid) {
		return null;
	}

	const { turn, tilt } = valuesOfPlaced(recipe, { ...look, sets: look.sets as TSets });

	return { turn: Number(turn), tilt: Number(tilt) };
};

const seenFrom = (look: TBlockLook, view: { turn: number; tilt: number }): TBlockLook => ({
	...look,
	isQuick: true,
	sets: { ...look.sets, ...view },
});

/** How far apart the angles and the tilts are that are made ahead, in degrees. */
const TURN_STEP = 5;
const TILT_STEP = 4;
const MOST_TILT = 80;

type TView = NonNullable<ReturnType<typeof viewOfLook>>;

const farBetween = (one: TView, other: TView) => {
	const turned = Math.abs(one.turn - other.turn) % 360;

	return Math.min(turned, 360 - turned) + Math.abs(one.tilt - other.tilt);
};

/** The rough look made ahead that's nearest to a look, with how far off it is, if one is there. */
const aheadOf = (look: TBlockLook) => {
	const view = viewOfLook(look);

	if (!view) {
		return null;
	}

	const turn = (Math.round(view.turn / TURN_STEP) * TURN_STEP) % 360;
	const tilt = Math.round(view.tilt / TILT_STEP) * TILT_STEP;
	const found = [
		{ ...view, turn },
		{ ...view, tilt },
	]
		.map((near) => ({
			key: builtKeyOf(seenFrom(look, near)),
			view: near,
			far: farBetween(view, near),
		}))
		.filter(({ key }) => hasAhead(key))
		.sort((one, other) => one.far - other.far)[0];

	return found ?? null;
};

/** The next angle or tilt worth making ahead for a block, the nearest first; null when there's enough. */
const nextAhead = (look: TBlockLook, making: ReadonlySet<string>) => {
	const view = viewOfLook(look);
	const size = built.get(builtKeyOf(look));

	if (!view || !size) {
		return null;
	}

	const turns = Array.from({ length: 360 / TURN_STEP }, (_, i) => {
		const seen = { ...view, turn: i * TURN_STEP };

		return { view: seen, far: farBetween(view, seen) };
	});
	const tilts = Array.from({ length: MOST_TILT / TILT_STEP + 1 }, (_, i) => {
		const tilt = i * TILT_STEP;

		// It's turned more often than tilted.
		return { view: { ...view, tilt }, far: Math.abs(tilt - view.tilt) * 3 };
	});
	const room = Math.floor((MOST_AHEAD * 0.9) / (size.width * size.height));

	return (
		[...turns, ...tilts]
			.sort((one, other) => one.far - other.far)
			.slice(0, room)
			.map((one) => seenFrom(look, one.view))
			.find((one) => !hasAhead(builtKeyOf(one)) && !making.has(builtKeyOf(one))) ?? null
	);
};

const making = new Set<string>();

/**
 * Makes the next of a block's rough looks from other angles, away from the page, and says whether there
 * was one left to make.
 */
export const makeOneAhead = async (look: TBlockLook) => {
	const build = builderHere();
	const next = build && nextAhead(look, making);

	if (!build || !next) {
		return false;
	}

	const key = builtKeyOf(next);
	making.add(key);

	try {
		const { block, version, seed, size, isFlipped, rotation, sets, isQuick } = next;
		const image = await build({ block, version, seed, size, isFlipped, rotation, sets, isQuick });

		if (image) {
			keepAhead(key, image);
		}

		return image !== null;
	} catch {
		return false;
	} finally {
		making.delete(key);
	}
};

interface ISeen {
	block: string;
	image: IBlockImage;
	/** The look it is, which one that stands in for it isn't quite. */
	look: TBlockLook;
}

/** What each placed block that's built was last seen as, by its id. */
const lastSeen = keepLately<string, ISeen>(4_000_000);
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
			lastSeen.set(id, { block: look.block, image, look }, image.width * image.height);
		}

		if (coming.quick + coming.full === 0) {
			comingFor.delete(id);
		}
	});
};

/** How far a look is turned from another; no telling where they differ in anything else. */
const farFrom = (look: TBlockLook, other: TBlockLook) => {
	const [view, wanted] = [viewOfLook(look), viewOfLook(other)];
	const isAlike =
		view && wanted && builtKeyOf(seenFrom(look, wanted)) === builtKeyOf(seenFrom(other, wanted));

	return isAlike ? farBetween(view, wanted) : Number.POSITIVE_INFINITY;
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
			lastSeen.set(id, { block, image, look: placed }, image.width * image.height);
		}

		return image;
	}

	const seen = (image: IBlockImage, look: TBlockLook = placed) => {
		if (image !== last.image) {
			lastSeen.set(id, { block, image, look }, image.width * image.height);
			// Those on their way were asked for before it: one of them would turn the block back again.
			const coming = comingFor.get(id);

			if (coming) {
				coming.shown = asked;
			}
		}

		return image;
	};

	if (isReady(placed)) {
		return seen(imageOfPlaced(placed) ?? last.image);
	}

	const quick = { ...placed, isQuick: true };
	const rough = isBuilt(quick);
	const isSlow = recipe.solid !== undefined && last.image.width * last.image.height > SLOW_FROM;

	if (rough || !isSlow) {
		const image = rough ? seen(rough) : last.image;
		askFor(id, placed);

		return image;
	}

	// One made ahead stands in for it, unless what's there is nearer already.
	const near = aheadOf(placed);
	const isNearer = near !== null && near.far < farFrom(last.look, placed);
	const image = isNearer ? imageAhead(near.key) : null;
	const shown = image && near ? seen(image, seenFrom(placed, near.view)) : last.image;
	askFor(id, near?.far === 0 ? placed : quick);

	return shown;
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
