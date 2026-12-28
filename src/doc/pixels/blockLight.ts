import type { IBlockImage } from "./block";
import type { IBlockRecipe, TSets } from "./recipe";
import type { TPlacedBlock } from "./schema";
import { inVersion, settingsOf, valuesOfPlaced } from "./settings";

/**
 * The light a block brings: a street lamp, a fire, a house with its windows lit. How far it reaches is
 * the block's own; what's set about it on one that's placed (`light`) goes on top of that, and is no part
 * of its image, so a light is turned down without the block being drawn or built again.
 */

type TLit = Pick<TPlacedBlock, "light">;

/** How a placed block's light is, with what isn't said as it starts. */
export const lightOf = ({ light }: TLit) => ({ shines: true, strength: 1, reach: 1, ...light });

/** What it lights and from where, in pixels of its image; nothing while it's off. */
export const lampsOfBlock = (placed: TLit, { lamps }: Pick<IBlockImage, "lamps">) => {
	const { shines, strength, reach } = lightOf(placed);

	return shines && strength > 0
		? lamps.map((lamp) => ({ ...lamp, reach: lamp.reach * reach, strength }))
		: [];
};

/** How much of the light its image has worked out on itself is there: only what's built has any. */
export const ownLightOf = (placed: TLit) => {
	const { shines, strength } = lightOf(placed);

	return shines ? strength : 0;
};

/** What such a setting is called: these say that a thing is lit and nothing else, unlike a fridge's Open. */
const SWITCHES = ["lit", "light"];

/**
 * The block's own setting that lights it, a lamp's On, where it has one: that puts the lamp itself out
 * too. Without one, a fire say, its light alone is turned off (`light.shines`).
 */
export const lightSwitchOf = (recipe: IBlockRecipe, version?: string) => {
	const lamps = [inVersion(recipe, version).recipe.lamp ?? []].flat();
	const names = lamps.length > 0 ? lamps.map(({ when }) => when) : recipe.solid ? ["lit"] : [];
	const [name] = names;

	return name !== undefined && SWITCHES.includes(name) && names.every((one) => one === name)
		? (settingsOf(recipe, version).find(({ id, kind }) => id === name && kind === "switch") ?? null)
		: null;
};

/** Whether a block's light is on, by its own setting and by what's set about its light. */
export const isLightOn = (
	recipe: IBlockRecipe,
	placed: Pick<TPlacedBlock, "version" | "seed" | "sets"> & TLit,
) => {
	const own = lightSwitchOf(recipe, placed.version);

	return (
		lightOf(placed).shines &&
		(!own || valuesOfPlaced(recipe, { ...placed, sets: placed.sets as TSets })[own.id] === true)
	);
};

/** What to change about a block to turn its light on or off. */
export const lightTurned = (
	recipe: IBlockRecipe,
	{ version, sets, light }: Pick<TPlacedBlock, "version" | "sets"> & TLit,
	isOn: boolean,
): Pick<TPlacedBlock, "sets"> & TLit => {
	const own = lightSwitchOf(recipe, version);

	return own
		? {
				sets: { ...sets, [own.id]: isOn },
				light: light && { ...light, shines: isOn || light.shines },
			}
		: { sets, light: { ...lightOf({ light }), shines: isOn } };
};
