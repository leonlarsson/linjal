import { blocksHere, type TBlockKit } from "./pixels/blockLoader";
import { isBlockLayer, type TPlacedBlock } from "./pixels/schema";
import type { TShape } from "./schema/shape";

/** What a block in a picture is called; from its id until the blocks are here. */
export const nameOfPlaced = (
	{ block, version }: Pick<TPlacedBlock, "block" | "version">,
	kit: TBlockKit | null = blocksHere(),
) => {
	const words = block.replaceAll("-", " ");
	const recipe = kit?.blockOf(block);

	return kit && recipe
		? (kit.versionsOf(recipe).find(({ id }) => id === version)?.name ?? recipe.name)
		: words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * What a search for a layer looks in: its name, for a text the words it says, and
 * for a pixel picture the names of its own layers and of the blocks on them.
 */
export const searchTextOf = ({ name, text, pixels }: TShape) =>
	[
		name,
		text?.content,
		...(pixels?.layers ?? []).flatMap((layer) => [
			layer.name,
			...(isBlockLayer(layer) ? layer.blocks.map((placed) => nameOfPlaced(placed)) : []),
		]),
	]
		.filter((part) => part !== undefined)
		.join(" ");
